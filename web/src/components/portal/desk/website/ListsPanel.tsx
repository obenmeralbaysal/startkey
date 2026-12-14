"use client";

import { useEffect, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ConfirmDialog, Skeleton } from "@/components/portal/office/ui";

import { failureText, isRecord, itemsOf, p5, textOf } from "./api";

const PERIOD: Record<string, string> = { month: "Ay", quarter: "Çeyrek", year: "Yıl" };

export function TestimonialsPanel() {
  return (
    <CrudList
      kind="testimonials"
      filterKey="p5-yorumlar"
      heading="Website Yorumları"
      note="Sitede gösterilen referanslar. Danışman müşteri yorumları için «Danışman Müşteri Yorumları» menüsüne bakın."
    />
  );
}

export function SuccessPanel() {
  return <CrudList kind="success" filterKey="p5-basari" />;
}

function CrudList({
  kind,
  filterKey,
  heading,
  note,
}: {
  kind: "testimonials" | "success";
  filterKey: string;
  heading?: string;
  note?: string;
}) {
  const defaults = { status: "", locale: "", period: "" };
  const filters = usePersistentFilters(filterKey, defaults);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [creating, setCreating] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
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

  async function remove(id: string) {
    const path = kind === "testimonials" ? `hq/site/testimonials/${id}` : `hq/site/success-lists/${id}`;
    const response = await p5(path, { method: "DELETE" });
    if (!response.ok) setError(failureText(response.status, response.body));
    else setReload((value) => value + 1);
  }

  async function toggle(row: Record<string, unknown>) {
    const id = textOf(row, "id");
    const status = textOf(row, "status") === "published" ? "draft" : "published";
    const path = kind === "testimonials" ? `hq/site/testimonials/${id}` : `hq/site/success-lists/${id}`;
    const body = kind === "testimonials"
      ? {
          full_name: textOf(row, "full_name"),
          role_title: textOf(row, "role_title"),
          body: textOf(row, "body"),
          locale: textOf(row, "locale") || "tr",
          status,
        }
      : {
          title: textOf(row, "title"),
          period_type: textOf(row, "period_type") || "month",
          period_year: Number(textOf(row, "period_year")) || new Date().getFullYear(),
          period_index: Number(textOf(row, "period_index")) || 1,
          status,
          entries: Array.isArray(row.entries) ? row.entries : [],
        };
    const response = await p5(path, { method: "PUT", body });
    if (!response.ok) setError(failureText(response.status, response.body));
    else setReload((value) => value + 1);
  }

  const form = creating || editing ? (
    kind === "testimonials" ? (
      <TestimonialForm
        key={editing ? textOf(editing, "id") : "new"}
        row={editing}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSaved={() => { setCreating(false); setEditing(null); setReload((value) => value + 1); }}
      />
    ) : (
      <SuccessForm
        key={editing ? textOf(editing, "id") : "new"}
        row={editing}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSaved={() => { setCreating(false); setEditing(null); setReload((value) => value + 1); }}
      />
    )
  ) : null;

  return (
    <div>
      {heading ? <h3>{heading}</h3> : null}
      {note ? <p>{note}</p> : null}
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
      <button className="glass-btn" type="button" onClick={() => { setEditing(null); setCreating(true); }}>Yeni İçerik</button>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && visible.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      <table className="ux-table">
        <tbody>
          {visible.map((row) => {
            const published = textOf(row, "status") === "published";
            return (
              <tr key={textOf(row, "id")}>
                <td data-label="Başlık">{textOf(row, kind === "testimonials" ? "full_name" : "title")}</td>
                {kind === "success" ? <td data-label="Dönem">{PERIOD[textOf(row, "period_type")] || textOf(row, "period_type")} {textOf(row, "period_year")}</td> : null}
                <td data-label="Durum">{published ? "Yayında" : "Taslak"}</td>
                <td data-label="Yayın">
                  <button className="glass-btn-lite" type="button" onClick={() => void toggle(row)}>{published ? "Taslak" : "Yayında"}</button>
                </td>
                <td data-label="Düzenle"><button className="glass-btn-lite" type="button" onClick={() => { setCreating(false); setEditing(row); }}>Düzenle</button></td>
                <td data-label="Sil"><button className="glass-btn-lite" type="button" onClick={() => setPendingId(textOf(row, "id"))}>Sil</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {form}
      <ConfirmDialog
        open={pendingId !== null}
        title="Kayıt silinsin mi?"
        message="Kayıt silinsin mi?"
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

function TestimonialForm({
  row,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown> | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const id = row ? textOf(row, "id") : "";
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await p5(id ? `hq/site/testimonials/${id}` : "hq/site/testimonials", {
      method: id ? "PUT" : "POST",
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
      <label>Ad soyad<input name="full_name" defaultValue={textOf(row ?? {}, "full_name")} required /></label>
      <label>Unvan<input name="role_title" defaultValue={textOf(row ?? {}, "role_title")} /></label>
      <label>Yorum<textarea name="body" defaultValue={textOf(row ?? {}, "body")} required /></label>
      <label>Dil<select name="locale" defaultValue={textOf(row ?? {}, "locale") || "tr"}><option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option></select></label>
      <label>Durum<select name="status" defaultValue={textOf(row ?? {}, "status") || "draft"}><option value="draft">Taslak</option><option value="published">Yayında</option></select></label>
      <button className="glass-btn" type="submit">Kaydet</button>
      <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
    </form>
  );
}

function entriesOf(row: Record<string, unknown> | null): { rank: string; name: string; office: string; metric: string }[] {
  if (!row || !Array.isArray(row.entries)) return [{ rank: "1", name: "", office: "", metric: "" }];
  const entries = row.entries.filter(isRecord).map((entry) => ({
    rank: textOf(entry, "rank") || "",
    name: textOf(entry, "name"),
    office: textOf(entry, "office"),
    metric: textOf(entry, "metric"),
  }));
  return entries.length > 0 ? entries : [{ rank: "1", name: "", office: "", metric: "" }];
}

function SuccessForm({
  row,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown> | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [entries, setEntries] = useState(() => entriesOf(row));
  const [error, setError] = useState("");
  const id = row ? textOf(row, "id") : "";
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await p5(id ? `hq/site/success-lists/${id}` : "hq/site/success-lists", {
      method: id ? "PUT" : "POST",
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
        <label>Başlık<input name="title" defaultValue={textOf(row ?? {}, "title")} required /></label>
        <label>Dönem<select name="period_type" defaultValue={textOf(row ?? {}, "period_type") || "month"}><option value="month">Ay</option><option value="quarter">Çeyrek</option><option value="year">Yıl</option></select></label>
        <label>Yıl<input name="period_year" type="number" defaultValue={textOf(row ?? {}, "period_year") || new Date().getFullYear()} /></label>
        <label>Dönem no<input name="period_index" type="number" defaultValue={textOf(row ?? {}, "period_index") || 1} /></label>
        <label>Durum<select name="status" defaultValue={textOf(row ?? {}, "status") || "draft"}><option value="draft">Taslak</option><option value="published">Yayında</option></select></label>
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
