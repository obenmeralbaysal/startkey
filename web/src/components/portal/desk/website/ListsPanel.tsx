"use client";

import { useEffect, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { Skeleton } from "@/components/portal/office/ui";

import { failureText, itemsOf, p5, textOf } from "./api";

export function TestimonialsPanel() {
  return <CrudList kind="testimonials" filterKey="p5-yorumlar" />;
}

export function SuccessPanel() {
  return <CrudList kind="success" filterKey="p5-basari" />;
}

function CrudList({ kind, filterKey }: { kind: "testimonials" | "success"; filterKey: string }) {
  const defaults = kind === "testimonials" ? { status: "", locale: "", period: "" } : { status: "", locale: "", period: "" };
  const filters = usePersistentFilters(filterKey, defaults);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const path = kind === "testimonials" ? "hq/site/testimonials?per_page=50" : "hq/site/success-lists?per_page=50";
    void p5(path).then((response) => {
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
  }, [kind, reload]);

  const visible = (rows ?? []).filter((row) => {
    if (filters.values.status && textOf(row, "status") !== filters.values.status) return false;
    if (kind === "testimonials" && filters.values.locale && textOf(row, "locale") !== filters.values.locale) return false;
    if (kind === "success" && filters.values.period && textOf(row, "period_type") !== filters.values.period) return false;
    return true;
  });

  return (
    <div>
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
          <label>Durum<select value={filters.values.status} onChange={(event) => filters.setValues({ ...filters.values, status: event.target.value })}><option value="">Tümü</option><option value="draft">Taslak</option><option value="published">Yayında</option></select></label>
          {kind === "testimonials" ? (
            <label>Dil<select value={filters.values.locale} onChange={(event) => filters.setValues({ ...filters.values, locale: event.target.value })}><option value="">Tümü</option><option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option></select></label>
          ) : (
            <label>Dönem<select value={filters.values.period} onChange={(event) => filters.setValues({ ...filters.values, period: event.target.value })}><option value="">Tümü</option><option value="month">Ay</option><option value="quarter">Çeyrek</option><option value="year">Yıl</option></select></label>
          )}
        </div>
      </section>
      <button className="glass-btn" type="button" onClick={() => setOpen(true)}>Yeni İçerik</button>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && visible.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      <table className="ux-table">
        <tbody>
          {visible.map((row) => (
            <tr key={textOf(row, "id")}>
              <td data-label="Başlık">{textOf(row, kind === "testimonials" ? "full_name" : "title")}</td>
              <td data-label="Durum">{textOf(row, "status") === "published" ? "Yayında" : "Taslak"}</td>
              <td data-label="Sil">
                <button className="glass-btn-lite" type="button" onClick={() => void remove(textOf(row, "id"))}>Sil</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {open ? (
        kind === "testimonials" ? (
          <TestimonialForm onClose={() => setOpen(false)} onSaved={() => { setOpen(false); setReload((value) => value + 1); }} />
        ) : (
          <SuccessForm onClose={() => setOpen(false)} onSaved={() => { setOpen(false); setReload((value) => value + 1); }} />
        )
      ) : null}
    </div>
  );

  async function remove(id: string) {
    if (!window.confirm("Kayıt silinsin mi?")) return;
    const path = kind === "testimonials" ? `hq/site/testimonials/${id}` : `hq/site/success-lists/${id}`;
    const response = await p5(path, { method: "DELETE" });
    if (!response.ok) setError(failureText(response.status, response.body));
    else setReload((value) => value + 1);
  }
}

function TestimonialForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [error, setError] = useState("");
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await p5("hq/site/testimonials", {
      method: "POST",
      body: {
        full_name: String(form.get("full_name") ?? ""),
        role_title: String(form.get("role_title") ?? ""),
        body: String(form.get("body") ?? ""),
        locale: String(form.get("locale") ?? "tr"),
        status: String(form.get("status") ?? "draft"),
      },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    onSaved();
  }
  return (
    <form className="web-grid" onSubmit={(event) => void save(event)}>
      {error ? <p role="alert">{error}</p> : null}
      <label>Ad soyad<input name="full_name" required /></label>
      <label>Unvan<input name="role_title" /></label>
      <label>Yorum<textarea name="body" required /></label>
      <label>Dil<select name="locale" defaultValue="tr"><option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option></select></label>
      <label>Durum<select name="status" defaultValue="draft"><option value="draft">Taslak</option><option value="published">Yayında</option></select></label>
      <button className="glass-btn" type="submit">Kaydet</button>
      <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
    </form>
  );
}

function SuccessForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [entries, setEntries] = useState([{ rank: "1", name: "", office: "", metric: "" }]);
  const [error, setError] = useState("");
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await p5("hq/site/success-lists", {
      method: "POST",
      body: {
        title: String(form.get("title") ?? ""),
        period_type: String(form.get("period_type") ?? "month"),
        period_year: Number(form.get("period_year") ?? new Date().getFullYear()),
        period_index: Number(form.get("period_index") ?? 1),
        status: String(form.get("status") ?? "draft"),
        entries: entries.filter((entry) => entry.name.trim()).map((entry) => ({
          rank: Number(entry.rank) || null,
          name: entry.name,
          office: entry.office,
          metric: entry.metric,
        })),
      },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    onSaved();
  }
  return (
    <form className="web-stack" onSubmit={(event) => void save(event)}>
      {error ? <p role="alert">{error}</p> : null}
      <div className="web-grid">
        <label>Başlık<input name="title" required /></label>
        <label>Dönem<select name="period_type" defaultValue="month"><option value="month">Ay</option><option value="quarter">Çeyrek</option><option value="year">Yıl</option></select></label>
        <label>Yıl<input name="period_year" type="number" defaultValue={new Date().getFullYear()} /></label>
        <label>Dönem no<input name="period_index" type="number" defaultValue={1} /></label>
        <label>Durum<select name="status" defaultValue="draft"><option value="draft">Taslak</option><option value="published">Yayında</option></select></label>
      </div>
      {entries.map((entry, index) => (
        <div className="web-row" key={index}>
          <input aria-label="Sıra" value={entry.rank} onChange={(event) => setEntries(entries.map((item, itemIndex) => itemIndex === index ? { ...item, rank: event.target.value } : item))} />
          <input aria-label="Ad" value={entry.name} onChange={(event) => setEntries(entries.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} />
          <input aria-label="Ofis" value={entry.office} onChange={(event) => setEntries(entries.map((item, itemIndex) => itemIndex === index ? { ...item, office: event.target.value } : item))} />
          <input aria-label="Metrik" value={entry.metric} onChange={(event) => setEntries(entries.map((item, itemIndex) => itemIndex === index ? { ...item, metric: event.target.value } : item))} />
        </div>
      ))}
      <button className="glass-btn-lite" type="button" onClick={() => setEntries([...entries, { rank: String(entries.length + 1), name: "", office: "", metric: "" }])}>Satır ekle</button>
      <div className="web-row">
        <button className="glass-btn" type="submit">Kaydet</button>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
      </div>
    </form>
  );
}
