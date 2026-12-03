"use client";

import { useEffect, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { Skeleton } from "@/components/portal/office/ui";
import { LOCALE_FALLBACK_NOTE, commitChips, filterNews, type NewsLocaleDraft, type NewsRow } from "@/lib/desk-website";

import { failureText, isRecord, itemsOf, p5, textOf } from "./api";

const DEFAULTS = { kind: "news", status: "", locale: "", q: "" };

const emptyLocale = (): NewsLocaleDraft => ({ title: "", summary: "", body: "", keywords: [] });

export function NewsPanel() {
  const filters = usePersistentFilters("p5-haberler", DEFAULTS);
  const [rows, setRows] = useState<NewsRow[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const path = filters.values.kind
      ? `admin/network-content?kind=${encodeURIComponent(filters.values.kind)}&per_page=50`
      : "admin/network-content?per_page=50";
    void p5(path).then((response) => {
      if (cancelled) return;
      if (!response.ok) {
        setRows([]);
        setError(failureText(response.status, response.body));
        return;
      }
      setError("");
      setRows(itemsOf(response.body).map(asNews).filter((row): row is NewsRow => row !== null && ["news", "blog", "announcement"].includes(row.kind)));
    });
    return () => {
      cancelled = true;
    };
  }, [filters.values.kind, reload]);

  const visible = filterNews(rows ?? [], filters.values);

  return (
    <div>
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
          <label>Tür<select value={filters.values.kind} onChange={(event) => filters.setValues({ ...filters.values, kind: event.target.value })}><option value="">Tümü</option><option value="news">Haber</option><option value="blog">Blog</option><option value="announcement">Duyuru</option></select></label>
          <label>Durum<select value={filters.values.status} onChange={(event) => filters.setValues({ ...filters.values, status: event.target.value })}><option value="">Tümü</option><option value="draft">Taslak</option><option value="published">Yayında</option><option value="scheduled">Zamanlanmış</option></select></label>
          <label>Dil<select value={filters.values.locale} onChange={(event) => filters.setValues({ ...filters.values, locale: event.target.value })}><option value="">Tümü</option><option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option></select></label>
          <label>Ara<input value={filters.values.q} onChange={(event) => filters.setValues({ ...filters.values, q: event.target.value })} /></label>
        </div>
      </section>
      <button className="glass-btn" type="button" onClick={() => setCreating(true)}>Yeni İçerik</button>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && visible.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      <table className="ux-table">
        <tbody>
          {visible.map((row) => (
            <tr key={row.id}>
              <td data-label="Başlık">{row.locales.find((locale) => locale.locale === "tr")?.title || row.locales[0]?.title}</td>
              <td data-label="Tür">{row.kind}</td>
              <td data-label="Durum">{row.scheduled || row.published_at && Date.parse(row.published_at) > Date.now() ? "Zamanlanmış" : row.status === "published" ? "Yayında" : "Taslak"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {creating ? <NewsForm onClose={() => setCreating(false)} onSaved={() => { setCreating(false); setReload((value) => value + 1); }} /> : null}
    </div>
  );
}

function NewsForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState("news");
  const [status, setStatus] = useState("draft");
  const [publishedAt, setPublishedAt] = useState("");
  const [locale, setLocale] = useState("tr");
  const [locales, setLocales] = useState<Record<string, NewsLocaleDraft>>({ tr: emptyLocale(), en: emptyLocale(), de: emptyLocale() });
  const [chip, setChip] = useState("");
  const [error, setError] = useState("");
  const current = locales[locale] ?? emptyLocale();
  const scheduled = status === "published" && publishedAt && Date.parse(publishedAt) > Date.now();

  async function save() {
    const payload = (["tr", "en", "de"] as const)
      .map((code) => ({ locale: code, ...locales[code] }))
      .filter((row) => row.title.trim() !== "");
    if (payload.length === 0) {
      setError("Kaydedilemedi, tekrar deneyin.");
      return;
    }
    const response = await p5("admin/network-content", {
      method: "POST",
      body: { kind, status, published_at: publishedAt || null, locales: payload },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    onSaved();
  }

  return (
    <form className="web-sheet" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      {error ? <p role="alert">{error}</p> : null}
      <div className="web-grid">
        <label>Tür<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="news">Haber</option><option value="blog">Blog</option><option value="announcement">Duyuru</option></select></label>
        <label>Yayın durumu<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="draft">Taslak</option><option value="published">Yayında</option></select></label>
        <label>Yayın tarihi<input type="datetime-local" value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} /></label>
      </div>
      {scheduled ? <span>Zamanlanmış</span> : null}
      <div className="web-row">
        {["tr", "en", "de"].map((code) => (
          <button key={code} className={locale === code ? "glass-btn" : "glass-btn-lite"} type="button" onClick={() => setLocale(code)}>{code.toUpperCase()}</button>
        ))}
      </div>
      <p>{LOCALE_FALLBACK_NOTE}</p>
      <div className="web-stack">
        <label>Başlık<input value={current.title} onChange={(event) => setLocales({ ...locales, [locale]: { ...current, title: event.target.value } })} /></label>
        <label>Özet<textarea value={current.summary} onChange={(event) => setLocales({ ...locales, [locale]: { ...current, summary: event.target.value } })} /></label>
        <label>İçerik<textarea value={current.body} onChange={(event) => setLocales({ ...locales, [locale]: { ...current, body: event.target.value } })} /></label>
        <label>
          Anahtar kelimeler
          <input
            value={chip}
            onChange={(event) => {
              const value = event.target.value;
              if (!value.includes(",")) {
                setChip(value);
                return;
              }
              setLocales({ ...locales, [locale]: { ...current, keywords: commitChips(current.keywords, value) } });
              setChip("");
            }}
            onBlur={() => {
              if (!chip.trim()) return;
              setLocales({ ...locales, [locale]: { ...current, keywords: commitChips(current.keywords, chip) } });
              setChip("");
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (!chip.trim()) return;
              setLocales({ ...locales, [locale]: { ...current, keywords: commitChips(current.keywords, chip) } });
              setChip("");
            }}
          />
        </label>
        <div className="web-row">
          {current.keywords.map((word, index) => (
            <span className="web-chip" key={`${word}-${index}`}>
              {word}
              <button
                type="button"
                aria-label="Kaldır"
                onClick={() => setLocales({ ...locales, [locale]: { ...current, keywords: current.keywords.filter((_, item) => item !== index) } })}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>
      <div className="web-row">
        <button className="glass-btn" type="submit">Kaydet</button>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
      </div>
    </form>
  );
}

function asNews(row: Record<string, unknown>): NewsRow | null {
  const id = Number(row.id);
  if (!Number.isFinite(id)) return null;
  const locales = Array.isArray(row.locales) ? row.locales.filter(isRecord).map((locale) => ({
    locale: textOf(locale, "locale"),
    title: textOf(locale, "title"),
    summary: textOf(locale, "summary"),
    body: textOf(locale, "body"),
    keywords: Array.isArray(locale.keywords) ? locale.keywords.filter((item): item is string => typeof item === "string") : [],
  })) : [];
  return {
    id,
    kind: textOf(row, "kind"),
    status: textOf(row, "status"),
    published_at: textOf(row, "published_at") || null,
    scheduled: row.scheduled === true,
    locales,
  };
}
