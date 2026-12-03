"use client";

import { useEffect, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { Skeleton } from "@/components/portal/office/ui";
import { filterPopups, nextPopupStep, popupBadge, type PopupStep } from "@/lib/desk-website";

import { failureText, isRecord, itemsOf, p5, p5Form, textOf } from "./api";

const DEFAULTS = { status: "", q: "" };

const BADGE: Record<string, string> = { live: "Canlı", scheduled: "Zamanlanmış", expired: "Süresi doldu", passive: "Pasif" };

export function PopupPanel() {
  const filters = usePersistentFilters("p5-popup", DEFAULTS);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState<PopupStep>("list");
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

  return (
    <div>
      {step === "form" ? <PopupForm onClose={() => setStep("list")} onSaved={() => { setStep(nextPopupStep("form")); setReload((value) => value + 1); }} /> : null}
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
          <label>Durum<select value={filters.values.status} onChange={(event) => filters.setValues({ ...filters.values, status: event.target.value })}><option value="">Tümü</option><option value="live">Canlı</option><option value="scheduled">Zamanlanmış</option><option value="expired">Süresi doldu</option><option value="passive">Pasif</option></select></label>
          <label>Ara<input value={filters.values.q} onChange={(event) => filters.setValues({ ...filters.values, q: event.target.value })} /></label>
        </div>
      </section>
      <button className="glass-btn" type="button" onClick={() => setStep(nextPopupStep("list"))}>Yeni Popup</button>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && visible.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      <table className="ux-table">
        <tbody>
          {visible.map((row) => {
            const badge = popupBadge({ status: textOf(row, "status"), starts_at: textOf(row, "starts_at") || null, ends_at: textOf(row, "ends_at") || null });
            return (
              <tr key={textOf(row, "id")}>
                <td data-label="Başlık">{textOf(row, "title")}</td>
                <td data-label="Durum">{BADGE[badge]}</td>
                <td data-label="Aktif">
                  <button
                    className="glass-btn-lite"
                    type="button"
                    onClick={() => void p5(`hq/site/popups/${textOf(row, "id")}/status`, { method: "POST", body: { status: textOf(row, "status") === "active" ? "passive" : "active" } }).then((response) => {
                      if (!response.ok) setError(failureText(response.status, response.body));
                      else setReload((value) => value + 1);
                    })}
                  >
                    {textOf(row, "status") === "active" ? "Pasif yap" : "Aktif yap"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const PREVIEW_LABELS = {
  tr: { close: "Kapat", forget: "Bir daha gösterme" },
  en: { close: "Close", forget: "Don't show again" },
  de: { close: "Schließen", forget: "Nicht mehr anzeigen" },
} as const;

function PopupForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("none");
  const [targetUrl, setTargetUrl] = useState("");
  const [contentType, setContentType] = useState("text");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [enTitle, setEnTitle] = useState("");
  const [deTitle, setDeTitle] = useState("");
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [audience, setAudience] = useState("both");
  const [previewLocale, setPreviewLocale] = useState<"tr" | "en" | "de">("tr");
  const [error, setError] = useState("");

  async function upload(file: File | null) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const response = await p5Form("hq/site/media", form);
    const data = isRecord(response.body.data) ? response.body.data : null;
    if (response.ok && data) setImage(textOf(data, "url") || textOf(data, "path"));
    else setError(failureText(response.status, response.body));
  }

  async function save(status: "active" | "passive") {
    const response = await p5("hq/site/popups", {
      method: "POST",
      body: {
        title,
        target,
        target_url: target === "custom" ? targetUrl : null,
        content_type: contentType,
        body: contentType === "text" ? body : null,
        image_media_path: contentType === "image" ? image : null,
        translations: { en: { title: enTitle }, de: { title: deTitle } },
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

  const titles = { tr: title, en: enTitle, de: deTitle };
  const previewTitle = titles[previewLocale].trim() || title;
  const labels = PREVIEW_LABELS[previewLocale];

  return (
    <form className="web-sheet" onSubmit={(event) => { event.preventDefault(); void save("active"); }}>
      {error ? <p role="alert">{error}</p> : null}
      <div className="web-popup-layout">
      <div className="web-grid">
        <label>Başlık<input value={title} onChange={(event) => setTitle(event.target.value)} required /></label>
        <label>Hedef<select value={target} onChange={(event) => setTarget(event.target.value)}><option value="none">Yok</option><option value="franchise">Franchise</option><option value="consulting">Danışmanlık</option><option value="seminar">Seminer</option><option value="custom">Özel bağlantı</option></select></label>
        {target === "custom" ? <label>Bağlantı<input value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} /></label> : null}
        <label>Tür<select value={contentType} onChange={(event) => setContentType(event.target.value)}><option value="image">Görsel</option><option value="text">Metin</option></select></label>
        {contentType === "image" ? <label>Görsel<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void upload(event.target.files?.[0] ?? null)} /></label> : <label>Metin<textarea value={body} onChange={(event) => setBody(event.target.value)} /></label>}
        <label>EN başlık<input value={enTitle} onChange={(event) => setEnTitle(event.target.value)} /></label>
        <label>DE başlık<input value={deTitle} onChange={(event) => setDeTitle(event.target.value)} /></label>
        <label>Başlangıç<input type="datetime-local" value={starts} onChange={(event) => setStarts(event.target.value)} /></label>
        <label>Bitiş<input type="datetime-local" value={ends} onChange={(event) => setEnds(event.target.value)} /></label>
        <label>Gösterim yeri<select value={audience} onChange={(event) => setAudience(event.target.value)}><option value="both">Her ikisi</option><option value="site">Site</option><option value="panel">Panel</option></select></label>
      </div>
      <aside className="web-preview" aria-label="Önizleme">
        <div className="web-row">
          {(["tr", "en", "de"] as const).map((code) => (
            <button key={code} className={previewLocale === code ? "glass-btn" : "glass-btn-lite"} type="button" onClick={() => setPreviewLocale(code)}>{code.toUpperCase()}</button>
          ))}
        </div>
        <h3>{previewTitle || "Başlık"}</h3>
        {contentType === "image" && image ? <img src={image} alt="" /> : null}
        {contentType === "text" && body ? <p>{body}</p> : null}
        <div className="web-row">
          <button className="glass-btn-lite" type="button">{labels.close}</button>
          <button className="glass-btn-lite" type="button">{labels.forget}</button>
        </div>
      </aside>
      </div>
      <div className="web-row">
        <button className="glass-btn" type="submit">Kaydet ve yayınla</button>
        <button className="glass-btn-lite" type="button" onClick={() => void save("passive")}>Taslak olarak kaydet</button>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
      </div>
    </form>
  );
}
