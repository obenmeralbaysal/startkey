"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { HqNotificationBell } from "@/components/portal/desk/HqNotificationBell";
import { officeCall } from "@/components/portal/office/api";
import { OfficeProvider } from "@/components/portal/office/ui";
import { AppShell, Icon, initials, ToastProvider, useToast } from "@/components/portal/shell";
import { PORTAL_CONTENT_COPY } from "@/content/portal-content";
import { deskPath, type DeskSection } from "@/lib/desk-routes";
import {
  hqDeskAccount,
  hqDeskLinks,
  loadPortfolioPendingCount,
  subscribePortfolioPending,
  type HqDeskAccount,
} from "@/lib/desk-shell";
import { UiLocaleProvider } from "@/components/portal/ui";
import type { Locale } from "@/lib/locales";
import { withLang } from "@/lib/portal-ux";
import { STARTKEY_LOGO_SRC } from "@/lib/startkey-brand";

export function HqDeskShell({
  current,
  screen,
  blocked,
  children,
}: {
  current: DeskSection | "icerik";
  screen: string;
  /** Shown instead of the desk redirect when this page keeps its own denial card. */
  blocked?: ReactNode;
  children: (user: HqDeskAccount) => ReactNode;
}) {
  return (
    <ToastProvider>
      <HqDeskChrome current={current} screen={screen} blocked={blocked}>
        {children}
      </HqDeskChrome>
    </ToastProvider>
  );
}

function HqDeskChrome({
  current,
  screen,
  blocked,
  children,
}: {
  current: DeskSection | "icerik";
  screen: string;
  blocked?: ReactNode;
  children: (user: HqDeskAccount) => ReactNode;
}) {
  const params = useSearchParams();
  const lang = (params.get("lang") === "en" || params.get("lang") === "de" ? params.get("lang") : "tr") as Locale;
  const toast = useToast();
  const [user, setUser] = useState<HqDeskAccount | null>(null);
  const [blockedGate, setBlockedGate] = useState(false);
  const [portfolioPending, setPortfolioPending] = useState<number | null>(null);

  useEffect(() => {
    document.title = "Startkey · Masa";
    let cancelled = false;
    (async () => {
      const session = await fetch("/api/v1/portal/session", { credentials: "include", headers: { Accept: "application/json" } });
      if (!session.ok) {
        if (!cancelled) setBlockedGate(true);
        return;
      }
      const body = (await session.json()) as { data?: { user?: unknown } };
      let payload: unknown = body.data?.user ?? {};
      try {
        payload = await officeCall("me", null);
      } catch {
        // session user is enough for role flags
      }
      if (cancelled) return;
      const account = hqDeskAccount(payload, body.data?.user);
      if (!account) {
        setBlockedGate(true);
        return;
      }
      setUser(account);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const keepBlocked = blocked !== undefined;
  useEffect(() => {
    if (!blockedGate || keepBlocked) return;
    window.location.href = "/portal";
  }, [blockedGate, keepBlocked]);

  useEffect(() => {
    if (!user?.canSeeHq) return;
    let cancelled = false;
    const load = () => {
      void loadPortfolioPendingCount().then((count) => {
        if (!cancelled) setPortfolioPending(count);
      });
    };
    load();
    const stop = subscribePortfolioPending(load);
    return () => {
      cancelled = true;
      stop();
    };
  }, [user?.canSeeHq]);

  if (!user) {
    if (blockedGate && blocked !== undefined) return blocked;
    return (
      <main className="glass-loading" aria-busy="true">
        <img className="glass-logo" alt="Startkey" src={STARTKEY_LOGO_SRC} />
        <span className="glass-spinner" />
      </main>
    );
  }

  const links = hqDeskLinks({
    lang,
    canSeeHq: user.canSeeHq,
    role: user.role,
    contentLabel: PORTAL_CONTENT_COPY[lang].menu,
    current,
    portfolioPending,
  });

  async function logout() {
    await fetch("/api/v1/portal/session", { method: "DELETE", credentials: "include" });
    window.location.href = "/portal";
  }

  return (
    <OfficeProvider
      value={{
        officeId: 0,
        office: { role: user.role, role_slug: user.role },
        isAdmin: user.is_admin,
        isSuperAdmin: false,
        firstName: user.first_name,
        jobTitle: "",
        locale: lang,
        userId: user.id,
        notice: (message) => toast(message),
        reload: () => undefined,
      }}
    >
      <UiLocaleProvider value={lang}>
      <AppShell
        links={links}
        homeHref={withLang(deskPath("panel"), lang)}
        toolbar={<HqNotificationBell />}
        footer={
          <div className="glass-side-group">
            <div className="glass-who">
              <span className="glass-avatar">{initials(user.first_name, user.last_name)}</span>
              <span>
                <strong>{user.first_name} {user.last_name}</strong>
                <small>{user.email}</small>
              </span>
            </div>
            <button className="glass-nav-item" type="button" onClick={() => { void logout(); }}>
              <Icon name="logout" />
              <span>Çıkış</span>
            </button>
          </div>
        }
      >
        <div className="glass-view" data-screen={screen}>
          {children(user)}
        </div>
      </AppShell>
      </UiLocaleProvider>
    </OfficeProvider>
  );
}
