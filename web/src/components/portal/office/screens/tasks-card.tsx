"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { useOffice } from "@/components/portal/office/ui";
import { EmptyState, ErrorNote } from "@/components/portal/common";
import {
  formatStamp,
  recordList,
  spanRange,
  taskCounts,
  taskListPath,
  taskRangeLabel,
  type TaskRange,
} from "@/lib/calendar-p11";
import { withLang } from "@/lib/portal-ux";

const tap = { minHeight: "var(--tap)", minWidth: "var(--tap)" } as const;

export function TasksCard() {
  const { officeId, notice, locale } = useOffice();
  const [tab, setTab] = useState<"overdue" | "today" | "span">("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const range: TaskRange = tab === "span" ? spanRange(from, to) : tab;
  const summary = useOfficeList("tasks/summary");
  const list = useOfficeList(taskListPath(range, { from, to }));
  const counts = taskCounts(summary.data);
  const tasks = recordList(list.data);

  async function create(event: FormEvent<HTMLFormElement>) {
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
      summary.reload();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Görev kaydedilemedi. Başlığı kontrol edip tekrar deneyin.");
    }
  }

  return (
    <section className="ux-panel">
      <div className="ux-split-head">
        <h2>Yapılacak İşler & Görevler</h2>
        <Link href={withLang("/portal/office/calendar?view=week", locale)}>Haftanın programı</Link>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {(["overdue", "today", "span"] as const).map((item) => (
          <button key={item} className={tab === item ? "glass-btn" : "glass-btn-lite"} type="button" style={tap} onClick={() => setTab(item)}>
            {item === "overdue" ? `${taskRangeLabel("overdue")} (${counts.overdue})` : item === "today" ? `${taskRangeLabel("today")} (${counts.today})` : `Aralık (${counts.upcoming})`}
          </button>
        ))}
      </div>
      {tab === "span" ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <input type="date" style={tap} value={from} aria-label="Başlangıç" onChange={(event) => setFrom(event.target.value)} />
          <input type="date" style={tap} value={to} aria-label="Bitiş" onChange={(event) => setTo(event.target.value)} />
        </div>
      ) : null}
      <form onSubmit={(event) => void create(event)}>
        <input name="title" placeholder="Yeni Görev" aria-label="Yeni Görev" required style={tap} />
        <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
      </form>
      {error ? <ErrorNote message={error} /> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && tasks.length === 0 ? <EmptyState message="Tebrikler! Tamamlanmamış göreviniz yok" /> : null}
      <ul>
        {tasks.slice(0, 5).map((row) => (
          <li key={String(row.id)}>
            <Link href={withLang("/portal/office/tasks", locale)}>{String(row.title ?? "")}</Link>
            {typeof row.due_at === "string" ? <small className="glass-muted"> {formatStamp(row.due_at)}</small> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
