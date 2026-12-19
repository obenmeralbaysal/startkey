"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { PageFrame, useOffice } from "@/components/portal/office/ui";
import { EmptyState, ErrorNote, FilterBar, usePersistentFilters } from "@/components/portal/common";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import {
  formatStamp,
  localInputToApi,
  namedOptions,
  recordList,
  spanRange,
  taskListPath,
  taskRangeLabel,
  type TaskRange,
} from "@/lib/calendar-p11";
import { withLang } from "@/lib/portal-ux";

const DEFAULTS = { range: "today", from: "", to: "", assigned_to: "", contact_id: "", portfolio_id: "" };
const tap = { minHeight: "var(--tap)", minWidth: "var(--tap)" } as const;

export function Tasks() {
  const { officeId, notice, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const filters = usePersistentFilters("office-tasks", DEFAULTS);
  const [detail, setDetail] = useState(false);
  const [error, setError] = useState("");
  const contacts = useOfficeList("contacts?limit=100");
  const portfolios = useOfficeList("portfolios?limit=100");
  const team = useOfficeList("team");
  const people = namedOptions(contacts.data);
  const homes = namedOptions(portfolios.data);
  const staff = namedOptions(team.data, ["user_id", "id"]);
  const range = apiRange(filters.values.range, filters.values.from, filters.values.to);
  const list = useOfficeList(taskListPath(range, filters.values));
  const tasks = recordList(list.data);

  async function quick(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("title") ?? "").trim();
    if (!title) return;
    setError("");
    try {
      await officeCall("tasks", officeId, { method: "POST", body: { title } });
      form.reset();
      notice("Görev kaydedildi.");
      list.reload();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Görev kaydedilemedi. Başlığı kontrol edip tekrar deneyin.");
    }
  }

  async function detailed(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("title") ?? "").trim();
    if (!title) return;
    setError("");
    try {
      await officeCall("tasks", officeId, {
        method: "POST",
        body: {
          title,
          description: text(form.get("description")),
          due_at: form.get("due_at") ? localInputToApi(String(form.get("due_at"))) : undefined,
          contact_id: numberOrNull(form.get("contact_id")),
          portfolio_id: numberOrNull(form.get("portfolio_id")),
          assigned_to: numberOrNull(form.get("assigned_to")),
          recurrence: form.get("recurrence") || "none",
          visibility: form.get("visibility") || "private",
        },
      });
      formElement.reset();
      notice("Görev kaydedildi.");
      setDetail(false);
      list.reload();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Görev kaydedilemedi. Alanları kontrol edip tekrar deneyin.");
    }
  }

  async function complete(id: string) {
    setError("");
    try {
      await officeCall(`tasks/${id}/complete`, officeId, { method: "POST", body: {} });
      notice("Görev tamamlandı.");
      list.reload();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Görev tamamlanamadı. Tekrar deneyin.");
    }
  }

  return (
    <PageFrame
      title="Yapılacak İşler & Görevler"
      action={<Link className="glass-btn-lite" style={{ ...tap, display: "inline-flex", alignItems: "center" }} href={withLang("/portal/office/calendar", locale)}>{copy.calendar}</Link>}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {(["overdue", "today", "span"] as const).map((item) => (
          <button key={item} className={filters.values.range === item ? "glass-btn" : "glass-btn-lite"} type="button" style={tap} onClick={() => filters.setValues({ ...filters.values, range: item })}>
            {item === "span" ? "Aralık" : taskRangeLabel(item)}
          </button>
        ))}
      </div>
      {filters.values.range === "span" ? (
        <div className="glass-fields" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <input type="date" style={tap} value={filters.values.from} onChange={(event) => filters.setValues({ ...filters.values, from: event.target.value })} />
          <input type="date" style={tap} value={filters.values.to} onChange={(event) => filters.setValues({ ...filters.values, to: event.target.value })} />
        </div>
      ) : null}
      <form className="glass-form" onSubmit={(event) => void quick(event)}>
        <input name="title" placeholder="Yeni Görev" required style={tap} aria-label="Yeni Görev" />
        <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
      </form>
      <button className="glass-btn-lite" type="button" style={tap} onClick={() => setDetail((value) => !value)}>{detail ? "Ayrıntıyı gizle" : "Ayrıntılı form"}</button>
      {detail ? (
        <form className="glass-form" onSubmit={(event) => void detailed(event)}>
          <h3>Yeni Görev</h3>
          <input name="title" placeholder="Başlık" required style={tap} />
          <textarea name="description" placeholder="Açıklama" />
          <input name="due_at" type="datetime-local" style={tap} />
          <Select name="contact_id" label="İlişkili kişi" options={people} />
          <Select name="portfolio_id" label="İlişkili portföy" options={homes} />
          <Select name="assigned_to" label="Atanan" options={staff} />
          <select name="recurrence" defaultValue="none" style={tap}>
            <option value="none">Tekrar yok</option>
            <option value="daily">Günlük</option>
            <option value="weekly">Haftalık</option>
            <option value="monthly">Aylık</option>
          </select>
          <select name="visibility" defaultValue="private" style={tap}>
            <option value="private">Bana özel</option>
            <option value="public">Herkese açık</option>
          </select>
          <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
        </form>
      ) : null}
      <FilterBar filterKey="office-tasks" defaults={DEFAULTS}>
        {() => (
          <div className="glass-fields" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Select name="assigned_to" label="Atanan" options={staff} value={filters.values.assigned_to} onChange={(value) => filters.setValues({ ...filters.values, assigned_to: value })} />
            <Select name="contact_id" label="Kişi" options={people} value={filters.values.contact_id} onChange={(value) => filters.setValues({ ...filters.values, contact_id: value })} />
            <Select name="portfolio_id" label="Portföy" options={homes} value={filters.values.portfolio_id} onChange={(value) => filters.setValues({ ...filters.values, portfolio_id: value })} />
          </div>
        )}
      </FilterBar>
      {error ? <ErrorNote message={error} /> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {range === "between" && (!filters.values.from || !filters.values.to) ? <p className="glass-notice">Aralık için başlangıç ve bitiş tarihi seçin.</p> : null}
      {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!list.loading && !list.error && tasks.length === 0 && pathOpen(range, filters.values.from, filters.values.to) ? (
        <EmptyState message="Tebrikler! Tamamlanmamış göreviniz yok" hint="Yeni Görev alanına başlık yazıp Enter'a basın." />
      ) : null}
      <ul className="ux-plain">
        {tasks.map((row) => {
          const id = String(row.id ?? "");
          return (
            <li key={id} style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
              <label style={{ ...tap, display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <input type="checkbox" aria-label="Tamamla" checked={false} onChange={() => void complete(id)} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{String(row.title ?? "")}</span>
              </label>
              <span className="glass-muted">{typeof row.due_at === "string" ? formatStamp(row.due_at) : ""}</span>
            </li>
          );
        })}
      </ul>
    </PageFrame>
  );
}

function apiRange(range: string, from: string, to: string): TaskRange {
  if (range === "overdue" || range === "today") return range;
  return spanRange(from, to);
}

function pathOpen(range: TaskRange, from: string, to: string): boolean {
  return range !== "between" || (Boolean(from) && Boolean(to));
}

function text(value: FormDataEntryValue | null): string | undefined {
  const next = String(value ?? "").trim();
  return next || undefined;
}

function numberOrNull(value: FormDataEntryValue | null): number | undefined {
  const next = String(value ?? "");
  if (!/^\d+$/.test(next)) return undefined;
  return Number(next);
}

function Select({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: { id: string; label: string }[];
  value?: string;
  onChange?: (value: string) => void;
}) {
  if (onChange) {
    return (
      <label style={tap}>
        {label}
        <select name={name} value={value ?? ""} onChange={(event) => onChange(event.target.value)} style={tap}>
          <option value="">Seçin</option>
          {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>
    );
  }
  return (
    <label style={tap}>
      {label}
      <select name={name} defaultValue="" style={tap}>
        <option value="">Seçin</option>
        {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    </label>
  );
}
