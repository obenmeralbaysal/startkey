"use client";

import { useEffect, useState, type FormEvent } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { financeGet, financeSend } from "@/components/portal/desk/finance/api";
import { FinanceTable } from "@/components/portal/desk/finance/table";
import { ConfirmDialog, Skeleton } from "@/components/portal/office/ui";
import {
  COLLECTION_LABELS,
  DOCUMENT_LABELS,
  canChangeCollectionStatus,
  collectionLabel,
  documentLabel,
  formatDate,
  formatMoney,
  moneyNumber,
  rowsOf,
} from "@/lib/finance";

type Notice = (message: string) => void;
type Kind = "cek" | "senet";

const NEXT = ["tahsil_edildi", "karsiliksiz"] as const;

export function InstrumentsTab({ kind, notice }: { kind: Kind; notice: Notice }) {
  const noun = kind === "cek" ? "Çek" : "Senet";
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ id: string; to: string } | null>(null);
  const [eventsFor, setEventsFor] = useState<string | null>(null);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    let cancelled = false;
    financeGet(`desk/finance/instruments?kind=${kind}&per_page=50`)
      .then((body) => {
        if (!cancelled) {
          setError("");
          setRows(rowsOf(body));
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setRows(null);
          setError(reason.message || `${noun} listesi alınamadı.`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [kind, noun, version]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await financeSend("desk/finance/instruments", "POST", {
        kind,
        debtor_name: String(form.get("debtor_name") ?? "").trim(),
        amount: moneyNumber(String(form.get("amount") ?? "")),
        due_date: String(form.get("due_date") ?? ""),
        document_no: String(form.get("document_no") ?? "").trim() || null,
        bank_name: String(form.get("bank_name") ?? "").trim() || null,
        document_status: String(form.get("document_status") ?? "portfoyde"),
        collection_status: "beklemede",
        note: String(form.get("note") ?? "").trim() || null,
        currency: "TRY",
      });
      notice(`${noun} kaydedildi.`);
      setOpen(false);
      setVersion((current) => current + 1);
    } catch (reason) {
      notice(`Hata: ${reason instanceof Error ? reason.message : `${noun} kaydedilemedi.`}`);
    } finally {
      setBusy(false);
    }
  }

  async function applyStatus() {
    if (!pending) return;
    try {
      await financeSend(`desk/finance/instruments/${pending.id}`, "PUT", { collection_status: pending.to });
      notice("Tahsilat durumu güncellendi. Ödeme kaydı oluşmadı.");
      setPending(null);
      setVersion((current) => current + 1);
    } catch (reason) {
      notice(`Hata: ${reason instanceof Error ? reason.message : "Durum güncellenemedi."}`);
    }
  }

  async function showEvents(id: string) {
    setEventsFor(id);
    setEvents([]);
    try {
      const body = await financeGet(`desk/finance/instruments/${id}/events`);
      setEvents(rowsOf(body));
    } catch (reason) {
      notice(`Hata: ${reason instanceof Error ? reason.message : "Geçmiş alınamadı."}`);
    }
  }

  return (
    <div>
      <p className="glass-muted">Çek ve senet tahsilat kaydı değildir. Ödemeye bağlanmaz.</p>
      <div className="sk-finance-actions">
        <button className="glass-btn" type="button" onClick={() => setOpen((value) => !value)}>{kind === "cek" ? "Yeni Çek" : "Yeni Senet"}</button>
      </div>
      {open ? (
        <form className="glass-card" onSubmit={(event) => { void create(event); }}>
          <h3>{kind === "cek" ? "Yeni Çek" : "Yeni Senet"}</h3>
          <label>Borçlu<input name="debtor_name" required /></label>
          <label>Fiyat<input name="amount" type="number" min="0.01" step="0.01" required /></label>
          <label>Vade Tarihi<input name="due_date" type="date" required /></label>
          <label>Evrak No<input name="document_no" /></label>
          <label>Banka<input name="bank_name" /></label>
          <label>
            Evrak Durumu
            <select name="document_status" defaultValue="portfoyde">
              {Object.entries(DOCUMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Not<input name="note" /></label>
          <div className="sk-finance-actions">
            <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
            <button className="glass-btn-lite" type="button" onClick={() => setOpen(false)}>Vazgeç</button>
          </div>
        </form>
      ) : null}
      {error ? <ErrorNote message={error} onRetry={() => setVersion((current) => current + 1)} /> : null}
      {rows === null && !error ? <Skeleton label={`${noun} listesi yükleniyor`} /> : null}
      {rows && rows.length === 0 ? <EmptyState message={`${noun} yok.`} /> : null}
      {rows && rows.length > 0 ? (
        <FinanceTable
          columns={[
            { key: "debtor", label: "Borçlu", render: (row) => String(row.debtor_name ?? "—") },
            { key: "amount", label: "Fiyat", render: (row) => formatMoney(moneyNumber(row.amount), String(row.currency ?? "TRY")) },
            { key: "due", label: "Vade Tarihi", render: (row) => formatDate(typeof row.due_date === "string" ? row.due_date : "") },
            { key: "document", label: "Evrak Durumu", render: (row) => documentLabel(String(row.document_status ?? ""), stringOrNull(row.document_status_label)) },
            { key: "collection", label: "Tahsilat Durumu", render: (row) => collectionLabel(String(row.collection_status ?? ""), stringOrNull(row.collection_status_label)) },
            {
              key: "action",
              label: "İşlem",
              render: (row) => {
                const status = String(row.collection_status ?? "");
                const id = String(row.id ?? "");
                return (
                  <div className="sk-finance-actions">
                    {NEXT.filter((next) => canChangeCollectionStatus(status, next)).map((next) => (
                      <button key={next} className="glass-btn-lite" type="button" onClick={() => setPending({ id, to: next })}>
                        {collectionLabel(next)}
                      </button>
                    ))}
                    <button className="glass-btn-lite" type="button" onClick={() => { void showEvents(id); }}>Geçmiş</button>
                  </div>
                );
              },
            },
          ]}
          rows={rows}
          rowKey={(row, index) => String(row.id ?? index)}
        />
      ) : null}
      {eventsFor ? (
        <section className="glass-card">
          <h3>Geçmiş</h3>
          {events.length === 0 ? <p className="glass-muted">Kayıt yok.</p> : (
            <ul className="ux-plain">
              {events.map((event, index) => (
                <li key={String(event.id ?? index)}>
                  {formatDate(typeof event.created_at === "string" ? event.created_at : "")}
                  {" · "}
                  {String(event.field ?? "durum")}
                  {": "}
                  {eventEnd(event.from)}
                  {" → "}
                  {eventEnd(event.to)}
                  {event.note ? ` · ${String(event.note)}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        title="Durumu değiştir"
        message={pending?.to === "karsiliksiz"
          ? "Evrak karşılıksız olarak işaretlenecek. Ödeme kaydı oluşmaz."
          : "Evrak tahsil edildi olarak işaretlenecek. Ödeme kaydı oluşmaz."}
        confirmLabel="Kaydet"
        onConfirm={() => { void applyStatus(); }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

function eventEnd(value: unknown): string {
  const code = String(value ?? "");
  if (code in COLLECTION_LABELS) return COLLECTION_LABELS[code];
  if (code in DOCUMENT_LABELS) return DOCUMENT_LABELS[code];
  return code || "—";
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}
