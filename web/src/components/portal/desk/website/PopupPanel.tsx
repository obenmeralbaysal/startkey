"use client";

import { useRef, useState, useEffect } from "react";
import { createSubmitLock } from "@/lib/application-phone";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ConfirmDialog, Skeleton } from "@/components/portal/office/ui";
import {
  LOCALE_FALLBACK_NOTE,
  filterPopups,
  nextPopupStep,
  popupBadge,
  popupDraftFromRow,
  popupMediaFromUpload,
  popupTargetUrl,
  popupTranslationsPayload,
  type PopupLocaleDraft,
  type PopupStep,
} from "@/lib/desk-website";

import { failureText, isRecord, itemsOf, p5, p5Form, textOf } from "./api";

const DEFAULTS = { status: "", q: "" };

const BADGE: Record<string, string> = { live: "Canlı", scheduled: "Zamanlanmış", expired: "Süresi doldu", passive: "Pasif" };

const PREVIEW_LABELS = {
  tr: { close: "Kapat", forget: "Bir daha gösterme" },
  en: { close: "Close", forget: "Don't show again" },
  de: { close: "Schließen", forget: "Nicht mehr anzeigen" },
} as const;

type Lang = "tr" | "en" | "de";

const emptyDraft = (): PopupLocaleDraft => ({ title: "", body: "", image_media_path: "", image_url: "" });

export function PopupPanel() {
  const filters = usePersistentFilters("p5-popup", DEFAULTS);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState<PopupStep>("list");
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void p5("hq/site/popups?per_page=50").then((response) => {
      if (cancelled) return;
      if (!response.ok) {
        setRows([]);
        setError(failureText(response.status, response.body));
        return;
      }
      setError("");
      setRows(itemsOf(response.body));
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const visible = filterPopups(rows ?? [], filters.values);

  async function remove(id: string) {
    const response = await p5(`hq/site/popups/${id}`, { method: "DELETE" });
    if (!response.ok) setError(failureText(response.status, response.body));
    else setReload((value) => value + 1);
  }

  return (
    <div>
      {step === "form" ? (
        <PopupForm
          key={editing ? textOf(editing, "id") : "new"}
          row={editing}
          onClose={() => { setStep("list"); setEditing(null); }}
          onSaved={() => { setStep(nextPopupStep("form")); setEditing(null); setReload((value) => value + 1); }}
        />
      ) : null}
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
          <label>Durum<select value={filters.values.status} onChange={(event) => filters.setValues({ ...filters.values, status: event.target.value })}><option value="">Tümü</option><option value="live">Canlı</option><option value="scheduled">Zamanlanmış</option><option value="expired">Süresi doldu</option><option value="passive">Pasif</option></select></label>
          <label>Ara<input value={filters.values.q} onChange={(event) => filters.setValues({ ...filters.values, q: event.target.value })} /></label>
        </div>
      </section>
      <button className="glass-btn" type="button" onClick={() => { setEditing(null); setStep(nextPopupStep("list")); }}>Yeni Popup</button>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && visible.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      <table className="ux-table">
        <tbody>
          {visible.map((row) => {
            const badge = popupBadge({ status: textOf(row, "status"), starts_at: textOf(row, "starts_at") || null, ends_at: textOf(row, "ends_at") || null });
            const id = textOf(row, "id");
            return (
              <tr key={id}>
                <td data-label="Başlık">{textOf(row, "title")}</td>
                <td data-label="Durum">{BADGE[badge]}</td>
                <td data-label="Aktif">
                  <button
                    className="glass-btn-lite"
                    type="button"
                    onClick={() => void p5(`hq/site/popups/${id}/status`, { method: "POST", body: { status: textOf(row, "status") === "active" ? "passive" : "active" } }).then((response) => {
                      if (!response.ok) setError(failureText(response.status, response.body));
                      else setReload((value) => value + 1);
                    })}
                  >
                    {textOf(row, "status") === "active" ? "Pasif yap" : "Aktif yap"}
                  </button>
                </td>
                <td data-label="Düzenle"><button className="glass-btn-lite" type="button" onClick={() => { setEditing(row); setStep("form"); }}>Düzenle</button></td>
                <td data-label="Sil"><button className="glass-btn-lite" type="button" onClick={() => setPendingId(id)}>Sil</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ConfirmDialog
        open={pendingId !== null}
        title="Popup silinsin mi?"
        message="Popup silinsin mi?"
        confirmLabel="Sil"
        onCancel={() => setPendingId(null)}
        onConfirm={() => {
          const id = pendingId;
          setPendingId(null);
          if (id) void remove(id);
        }}
      />
    </div>
  );
}

function PopupForm({ row, onClose, onSaved }: { row: Record<string, unknown> | null; onClose: () => void; onSaved: () => void }) {
  const [drafts, setDrafts] = useState<Record<Lang, PopupLocaleDraft>>({
    tr: row ? popupDraftFromRow(row, "tr") : emptyDraft(),
    en: row ? popupDraftFromRow(row, "en") : emptyDraft(),
    de: row ? popupDraftFromRow(row, "de") : emptyDraft(),
  });
  const [lang, setLang] = useState<Lang>("tr");
  const [target, setTarget] = useState(textOf(row ?? {}, "target") || "none");
  const [targetUrl, setTargetUrl] = useState(textOf(row ?? {}, "target_url"));
  const [contentType, setContentType] = useState(textOf(row ?? {}, "content_type") || "text");
  const [starts, setStarts] = useState(localDate(textOf(row ?? {}, "starts_at")));
  const [ends, setEnds] = useState(localDate(textOf(row ?? {}, "ends_at")));
  const [audience, setAudience] = useState(textOf(row ?? {}, "audience") || "both");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const current = drafts[lang];

  function patch(next: Partial<PopupLocaleDraft>) {
    setDrafts({ ...drafts, [lang]: { ...current, ...next } });
  }

  async function upload(file: File | null) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const response = await p5Form("hq/site/media", form);
    const data = isRecord(response.body.data) ? response.body.data : null;
    if (response.ok && data) patch(popupMediaFromUpload(data));
    else setError(failureText(response.status, response.body));
  }

  const [saving, setSaving] = useState(false);
  const saveLock = useRef(createSubmitLock());

  async function save(status: "active" | "passive") {
    // Drop the second click of a double click before React re-renders.
    if (!saveLock.current.acquire()) return;
    setSaving(true);
    try {
      await savePopup(status);
    } catch {
      setError("Kaydedilemedi, tekrar deneyin.");
    } finally {
      setSaving(false);
      saveLock.current.release();
    }
  }

  async function savePopup(status: "active" | "passive") {
    if (!drafts.tr.title.trim()) {
      setLang("tr");
      setError("Alanları kontrol edin.");
      return;
    }
    const id = row ? textOf(row, "id") : "";
    const response = await p5(id ? `hq/site/popups/${id}` : "hq/site/popups", {
      method: id ? "PUT" : "POST",
      body: {
        title: drafts.tr.title,
        target,
        target_url: target === "custom" ? targetUrl : popupTargetUrl(target, "tr"),
        content_type: contentType,
        body: contentType === "text" ? drafts.tr.body : null,
        image_media_path: contentType === "image" ? drafts.tr.image_media_path : null,
        translations: popupTranslationsPayload(contentType, { en: drafts.en, de: drafts.de }),
        starts_at: starts || null,
        ends_at: ends || null,
        audience,
        status,
      },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    onSaved();
  }

  const preview = {
    title: current.title.trim() || drafts.tr.title,
    body: current.body.trim() || drafts.tr.body,
    image: current.image_url.trim() || drafts.tr.image_url,
  };
  const labels = PREVIEW_LABELS[lang];

  return (
    <form className="web-sheet" onSubmit={(event) => { event.preventDefault(); void save("active"); }}>
      {error ? <p role="alert">{error}</p> : null}
      <div className="web-popup-layout">
      <div className="web-grid">
        <div className="web-row">
          {(["tr", "en", "de"] as const).map((code) => (
            <button key={code} className={lang === code ? "glass-btn" : "glass-btn-lite"} type="button" onClick={() => setLang(code)}>{code.toUpperCase()}</button>
          ))}
        </div>
        <p>{LOCALE_FALLBACK_NOTE}</p>
        <label>Başlık<input value={current.title} onChange={(event) => patch({ title: event.target.value })} required={lang === "tr"} /></label>
        <label>Hedef<select value={target} onChange={(event) => setTarget(event.target.value)}><option value="none">Yok</option><option value="franchise">Franchise</option><option value="consulting">Danışmanlık</option><option value="seminar">Seminer</option><option value="custom">Özel bağlantı</option></select></label>
        {target === "custom" ? <label>Bağlantı<input value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} /></label> : null}
        <label>Tür<select value={contentType} onChange={(event) => setContentType(event.target.value)}><option value="image">Görsel</option><option value="text">Metin</option></select></label>
        {contentType === "image" ? (
          <label>
            Görsel
            <button className="glass-btn-lite" type="button" onClick={() => fileRef.current?.click()}>Görsel seç</button>
            <input ref={fileRef} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void upload(event.target.files?.[0] ?? null)} />
          </label>
        ) : (
          <label>Metin<textarea value={current.body} onChange={(event) => patch({ body: event.target.value })} /></label>
        )}
        <label>Başlangıç<input type="datetime-local" value={starts} onChange={(event) => setStarts(event.target.value)} /></label>
        <label>Bitiş<input type="datetime-local" value={ends} onChange={(event) => setEnds(event.target.value)} /></label>
        <label>Gösterim yeri<select value={audience} onChange={(event) => setAudience(event.target.value)}><option value="both">Her ikisi</option><option value="site">Site</option><option value="panel">Panel</option></select></label>
      </div>
      <aside className="web-preview" aria-label="Önizleme">
        <h3>{preview.title || "Başlık"}</h3>
        {contentType === "image" && preview.image ? <img src={preview.image} alt="" /> : null}
        {contentType === "text" && preview.body ? <p>{preview.body}</p> : null}
        <div className="web-row">
          <button className="glass-btn-lite" type="button">{labels.close}</button>
          <button className="glass-btn-lite" type="button">{labels.forget}</button>
        </div>
      </aside>
      </div>
      <div className="web-row">
        <button className="glass-btn" type="submit" disabled={saving} aria-busy={saving}>{saving ? "Kaydediliyor…" : "Kaydet ve yayınla"}</button>
        <button className="glass-btn-lite" type="button" disabled={saving} onClick={() => void save("passive")}>Taslak olarak kaydet</button>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
      </div>
    </form>
  );
}

function localDate(value: string): string {
  if (!value) return "";
  return value.includes("T") ? value.slice(0, 16) : value;
}
