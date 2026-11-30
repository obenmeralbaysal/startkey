"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ConfirmDialog, EmptyState, Skeleton } from "@/components/portal/office/ui";
import { AppShell, Icon, initials, ToastProvider, useToast } from "@/components/portal/shell";
import { PORTAL_CONTENT_COPY } from "@/content/portal-content";
import { PORTAL_NETWORK_COPY } from "@/content/portal-network";
import {
  articleType,
  canReadContent,
  canWriteContent,
  contentHref,
  formatContentUpdatedAt,
  tabFromParts,
  type ContentTab,
} from "@/lib/desk-content";
import { deskPath } from "@/lib/desk-routes";
import { hqDeskLinks, loadPortfolioPendingCount, subscribePortfolioPending } from "@/lib/desk-shell";
import type { Locale } from "@/lib/locales";
import { networkLang, networkRole } from "@/lib/portal-network";
import { withLang } from "@/lib/portal-ux";

type Gate = {
  status: "loading" | "ready" | "denied";
  first: string;
  last: string;
  roleLabel: string;
  canWrite: boolean;
};

type Translation = {
  url_path?: string;
  heading?: string;
  title?: string;
  body_html?: string | null;
  image?: string;
  date_label?: string;
};

type ContentItem = {
  id: number;
  key?: string;
  type?: string;
  published: boolean;
  updated_at?: string | null;
  translations: Record<string, Translation>;
};

const LOCALES: Locale[] = ["tr", "en", "de"];

export function ContentApp({ parts }: { parts: string[] }) {
  return (
    <ToastProvider>
      <ContentScreen parts={parts} />
    </ToastProvider>
  );
}

function ContentScreen({ parts }: { parts: string[] }) {
  const params = useSearchParams();
  const lang = networkLang(params.get("lang"));
  const copy = PORTAL_CONTENT_COPY[lang];
  const networkCopy = PORTAL_NETWORK_COPY[lang];
  const tab = tabFromParts(parts);
  const toast = useToast();
  const [gate, setGate] = useState<Gate>({ status: "loading", first: "", last: "", roleLabel: "", canWrite: false });
  const [portfolioPending, setPortfolioPending] = useState<number | null>(null);
  const [items, setItems] = useState<ContentItem[] | null>(null);
  const [editing, setEditing] = useState<ContentItem | "new" | null>(null);
  const [error, setError] = useState("");

  const loadList = useCallback(async () => {
    setError("");
    const kind = articleType(tab);
    const url = kind
      ? `/api/v1/portal/desk/content/articles?type=${kind}`
      : "/api/v1/portal/desk/content/pages";
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) {
      setError(copy.denied);
      setItems([]);
      return;
    }
    const body = await response.json();
    setItems(Array.isArray(body.data) ? body.data : []);
  }, [copy.denied, tab]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const response = await fetch("/api/v1/portal/session", { credentials: "include" });
      const body = response.ok ? await response.json() : null;
      const user = body?.data?.user ?? body?.user ?? null;
      if (cancelled) return;
      if (!canReadContent(user)) {
        setGate({ status: "denied", first: "", last: "", roleLabel: "", canWrite: false });
        return;
      }
      const role = networkRole(user);
      setGate({
        status: "ready",
        first: String(user.first_name ?? ""),
        last: String(user.last_name ?? ""),
        roleLabel: user.is_admin === true || role === "franchise_admin" ? networkCopy.roleAdmin : networkCopy.roleStaff,
        canWrite: canWriteContent(user),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [networkCopy.roleAdmin, networkCopy.roleStaff]);

  useEffect(() => {
    if (gate.status !== "ready") return;
    setEditing(null);
    setItems(null);
    void loadList();
  }, [gate.status, loadList]);

  useEffect(() => {
    if (gate.status !== "ready" || !gate.canWrite) return;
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
  }, [gate.canWrite, gate.status]);

  const links = useMemo(
    () => hqDeskLinks({
      lang,
      canSeeHq: gate.canWrite,
      contentLabel: copy.menu,
      current: "icerik",
      portfolioPending,
    }),
    [copy.menu, gate.canWrite, lang, portfolioPending],
  );

  async function logout() {
    await fetch("/api/v1/portal/session", { method: "DELETE", credentials: "include" });
    window.location.href = "/portal";
  }

  if (gate.status === "loading") {
    return (
      <main className="glass-loading" aria-busy="true">
        <img className="glass-logo" alt="StartKey" src="/portal/img/startkey_logo.png" />
        <span className="glass-spinner" />
      </main>
    );
  }

  if (gate.status === "denied") {
    return (
      <main className="glass-view">
        <section className="glass-card">
          <p>{copy.denied}</p>
          <Link className="glass-btn-lite" href={withLang(deskPath("panel"), lang)}>Panel</Link>
        </section>
      </main>
    );
  }

  return (
    <AppShell
      links={links}
      homeHref={withLang(deskPath("panel"), lang)}
      footer={
        <div className="glass-side-group">
          <div className="glass-who">
            <span className="glass-avatar">{initials(gate.first, gate.last)}</span>
            <span>
              <strong>{`${gate.first} ${gate.last}`.trim() || copy.menu}</strong>
              <small>{gate.roleLabel}{gate.canWrite ? "" : ` · ${copy.readOnly}`}</small>
            </span>
          </div>
          <button className="glass-nav-item" type="button" onClick={logout}>
            <Icon name="logout" />
            <span>{networkCopy.logout}</span>
          </button>
        </div>
      }
    >
      <div className="glass-view">
        <nav className="glass-lang-row" aria-label={copy.menu}>
          {([
            ["pages", copy.pages],
            ["news", copy.news],
            ["announcement", copy.announcement],
            ["blog", copy.blog],
          ] as const).map(([id, label]) => (
            <Link key={id} className="glass-btn-lite" href={contentHref(id, lang)} aria-current={tab === id ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        {error ? <p className="glass-card">{error}</p> : null}
        {editing ? (
          <ContentForm
            lang={lang}
            tab={tab}
            item={editing === "new" ? null : editing}
            canWrite={gate.canWrite}
            onCancel={() => setEditing(null)}
            onSaved={async () => {
              toast(copy.saved);
              setEditing(null);
              await loadList();
            }}
          />
        ) : (
          <ContentList
            lang={lang}
            tab={tab}
            items={items}
            canWrite={gate.canWrite}
            onNew={() => setEditing("new")}
            onEdit={setEditing}
            onReload={loadList}
          />
        )}
      </div>
    </AppShell>
  );
}

function itemTitle(item: ContentItem, lang: Locale): string {
  const translation = item.translations[lang] ?? item.translations.tr ?? Object.values(item.translations)[0];
  return translation?.heading || translation?.title || item.key || `#${item.id}`;
}

function translationPayload(item: ContentItem): Record<string, Translation> {
  const translations: Record<string, Translation> = {};
  for (const code of LOCALES) {
    const row = item.translations[code];
    if (!row) continue;
    if (row.url_path || row.heading || row.title || row.body_html || row.image) translations[code] = row;
  }
  return translations;
}

function ContentList({
  lang,
  tab,
  items,
  canWrite,
  onNew,
  onEdit,
  onReload,
}: {
  lang: Locale;
  tab: ContentTab;
  items: ContentItem[] | null;
  canWrite: boolean;
  onNew: () => void;
  onEdit: (item: ContentItem) => void;
  onReload: () => Promise<void>;
}) {
  const copy = PORTAL_CONTENT_COPY[lang];
  const toast = useToast();
  const [pending, setPending] = useState<ContentItem | null>(null);
  const isPage = tab === "pages";
  const heading = copy[tab === "pages" ? "pages" : tab];

  async function unpublish(item: ContentItem) {
    const payload: Record<string, unknown> = {
      published: false,
      translations: translationPayload(item),
    };
    const url = `/api/v1/portal/desk/content/${isPage ? "pages" : "articles"}/${item.id}`;
    const response = await fetch(url, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (response.status === 403) {
      toast(copy.forbidden, "error");
      return;
    }
    if (!response.ok) {
      toast(copy.denied, "error");
      return;
    }
    toast(copy.unpublished);
    await onReload();
  }

  return (
    <section className="glass-card">
      <div className="glass-card-head desk-content-head">
        <h2>{heading}</h2>
        {canWrite ? (
          <button className="glass-btn-lite" type="button" onClick={onNew}>{copy.newItem}</button>
        ) : <span>{copy.readOnly}</span>}
      </div>
      {items === null ? <Skeleton label={copy.loading} /> : items.length === 0 ? <EmptyState message={copy.empty} /> : (
        <div className="desk-content-table-wrap">
          <table className="desk-content-table">
            <thead>
              <tr>
                <th>{copy.title}</th>
                <th>{copy.status}</th>
                <th>{copy.updatedAt}</th>
                <th>{copy.actions}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const title = itemTitle(item, lang);
                return (
                  <tr key={item.id}>
                    <td data-label={copy.title}>
                      <button className="desk-content-title" type="button" onClick={() => onEdit(item)}>{title}</button>
                    </td>
                    <td data-label={copy.status}>
                      <span className="glass-pill" {...(item.published ? { "data-tone": "active" } : {})}>
                        {item.published ? copy.published : copy.draft}
                      </span>
                    </td>
                    <td data-label={copy.updatedAt}>{formatContentUpdatedAt(item.updated_at, lang)}</td>
                    <td data-label={copy.actions}>
                      <div className="desk-content-actions">
                        <button
                          className="glass-btn-lite glass-btn-sm"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onEdit(item);
                          }}
                        >
                          {copy.edit}
                        </button>
                        <button
                          className="glass-btn-danger glass-btn-sm"
                          type="button"
                          disabled={!canWrite || !item.published}
                          onClick={(event) => {
                            event.stopPropagation();
                            setPending(item);
                          }}
                        >
                          {copy.unpublish}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={pending !== null}
        title={copy.unpublish}
        message={pending ? `${copy.unpublishConfirm} ${itemTitle(pending, lang)}` : copy.unpublishConfirm}
        confirmLabel={copy.unpublish}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const item = pending;
          setPending(null);
          if (item) void unpublish(item);
        }}
      />
    </section>
  );
}

function ContentForm({
  lang,
  tab,
  item,
  canWrite,
  onCancel,
  onSaved,
}: {
  lang: Locale;
  tab: ContentTab;
  item: ContentItem | null;
  canWrite: boolean;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const copy = PORTAL_CONTENT_COPY[lang];
  const isPage = tab === "pages";
  const [locale, setLocale] = useState<Locale>(lang);
  const [published, setPublished] = useState(item?.published ?? false);
  const [key, setKey] = useState(item?.key ?? "");
  const [rows, setRows] = useState<Record<Locale, Translation>>(() => {
    const next = { tr: {}, en: {}, de: {} } as Record<Locale, Translation>;
    for (const code of LOCALES) Object.assign(next[code], item?.translations[code] ?? {});
    return next;
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function patch(code: Locale, field: keyof Translation, value: string) {
    setRows((current) => ({ ...current, [code]: { ...current[code], [field]: value } }));
  }

  async function upload(file: File) {
    const data = new FormData();
    data.append("file", file);
    const response = await fetch("/api/v1/portal/desk/content/media", { method: "POST", credentials: "include", body: data });
    if (!response.ok) {
      setMessage(copy.denied);
      return;
    }
    const body = await response.json();
    const path = String(body.data?.path ?? "");
    if (path) patch(locale, "image", path);
  }

  async function save() {
    if (!canWrite) return;
    setBusy(true);
    setMessage("");
    const translations: Record<string, Translation> = {};
    for (const code of LOCALES) {
      const row = rows[code];
      if (row.url_path || row.heading || row.title || row.body_html || row.image) translations[code] = row;
    }
    const payload: Record<string, unknown> = { published, translations };
    if (isPage && !item) payload.key = key || undefined;
    if (!isPage && !item) payload.type = tab;
    const url = item
      ? `/api/v1/portal/desk/content/${isPage ? "pages" : "articles"}/${item.id}`
      : `/api/v1/portal/desk/content/${isPage ? "pages" : "articles"}`;
    const response = await fetch(url, {
      method: item ? "PUT" : "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    setBusy(false);
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const errors = body.errors ? Object.values(body.errors).flat() : [];
      setMessage(String(body.message || errors[0] || copy.denied));
      return;
    }
    await onSaved();
  }

  const current = rows[locale] ?? {};
  const titleField = isPage ? "heading" : "title";

  return (
    <section className="glass-form">
      <button className="glass-btn-lite" type="button" onClick={onCancel}>{copy.back}</button>
      <label className="glass-field">
        <span>{copy.published}</span>
        <input type="checkbox" checked={published} disabled={!canWrite} onChange={(event) => setPublished(event.target.checked)} />
      </label>
      {isPage && !item ? (
        <label className="glass-field">
          <span>{copy.key}</span>
          <input className="glass-input" value={key} disabled={!canWrite} onChange={(event) => setKey(event.target.value)} />
        </label>
      ) : null}
      <nav className="glass-lang-row" aria-label="Locale">
        {LOCALES.map((code) => (
          <button key={code} className="glass-btn-lite" type="button" onClick={() => setLocale(code)} aria-current={locale === code ? "true" : undefined}>
            {code}
          </button>
        ))}
      </nav>
      <label className="glass-field">
        <span>{copy.title}</span>
        <input className="glass-input" value={String(current[titleField] ?? "")} disabled={!canWrite} onChange={(event) => patch(locale, titleField, event.target.value)} />
      </label>
      <label className="glass-field">
        <span>{copy.path}</span>
        <input className="glass-input" value={current.url_path ?? ""} disabled={!canWrite} onChange={(event) => patch(locale, "url_path", event.target.value)} />
      </label>
      {!isPage ? (
        <label className="glass-field">
          <span>{copy.dateLabel}</span>
          <input className="glass-input" value={current.date_label ?? ""} disabled={!canWrite} onChange={(event) => patch(locale, "date_label", event.target.value)} />
        </label>
      ) : null}
      <label className="glass-field">
        <span>{copy.body}</span>
        <textarea className="glass-input" rows={8} value={current.body_html ?? ""} disabled={!canWrite} onChange={(event) => patch(locale, "body_html", event.target.value)} />
      </label>
      {!isPage ? (
        <label className="glass-field">
          <span>{copy.image}</span>
          <input className="glass-input" value={current.image ?? ""} disabled={!canWrite} onChange={(event) => patch(locale, "image", event.target.value)} />
          {canWrite ? (
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }} />
          ) : null}
        </label>
      ) : null}
      {message ? <p>{message}</p> : null}
      {canWrite ? (
        <button className="glass-btn" type="button" disabled={busy} onClick={() => void save()}>{copy.save}</button>
      ) : <p>{copy.readOnly}</p>}
    </section>
  );
}
