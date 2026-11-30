"use client";

import { useEffect } from "react";

import { officeCall } from "@/components/portal/office/api";
import { deskPathFromHash } from "@/lib/desk-routes";
import { portalDeskHref } from "@/lib/desk-shell";
import { portalLandingHref, withLang } from "@/lib/portal-ux";

export type PortalOffice = { id: number; name: string; role: string | null };

export type PortalUser = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  is_admin: boolean;
  offices: PortalOffice[];
};

/** Post-login gate on /portal. Always leaves for the desk or the office home. */
export function PortalDesk({ user, lang = "tr", onLogout }: { user: PortalUser; lang?: string; onLogout: () => void }) {
  void onLogout;

  useEffect(() => {
    let cancelled = false;
    const desk = new URLSearchParams(window.location.search).get("desk");
    const hash = window.location.hash;
    const go = (href: string | null) => {
      if (cancelled) return;
      window.location.replace(portalDeskHref(href, lang));
    };
    if (hash) {
      go(withLang(deskPathFromHash(hash), lang));
      return () => {
        cancelled = true;
      };
    }
    officeCall("me", null)
      .then((me) => {
        go(portalLandingHref(me, lang, desk) ?? portalLandingHref(user, lang, desk));
      })
      .catch(() => {
        go(portalLandingHref(user, lang, desk));
      });
    return () => {
      cancelled = true;
    };
  }, [lang, user]);

  return (
    <main className="glass-loading" aria-busy="true">
      <img className="glass-logo" alt="StartKey" src="/portal/img/startkey_logo.png" />
      <span className="glass-spinner" />
    </main>
  );
}
