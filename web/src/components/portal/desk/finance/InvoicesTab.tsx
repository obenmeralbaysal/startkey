"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { EmptyState, ErrorNote, ExportButton } from "@/components/portal/common";
import { openDebtOf, overpayWarning, prepaidCredit } from "@/components/portal/dues/overpay";
import { Skeleton } from "@/components/portal/office/ui";
import { financeGet, financeSend } from "@/components/portal/desk/finance/api";
import { FinanceTable, Pager } from "@/components/portal/desk/finance/table";
import { FilterBar } from "@/components/portal/common/FilterBar";
import {
  INVOICE_FILTER_DEFAULTS,
  INVOICE_QUERY_KEYS,
  INVOICE_STATUS_OPTIONS,
  filtersToQuery,
  formatDate,
  formatMoney,
  moneyNumber,
  pageMeta,
  paymentPrefill,
  rowsOf,
  type InvoiceFilterValues,
} from "@/lib/finance";

type Notice = (message: string) => void;

const COLUMNS = [
  { key: "office", label: "Ofis" },
  { key: "number", label: "Ft. No" },
  { key: "type", label: "Ft. Tipi" },
  { key: "total", label: "Ft. Tutarı" },
  { key: "paid", label: "Ödenen Tutar" },
  { key: "adjustment", label: "Vade Farkı/İndirimi" },
  { key: "remaining", label: "Kalan Tutar" },
  { key: "status", label: "Durumu" },
  { key: "invoice_date", label: "Ft. Tarihi" },
  { key: "due_date", label: "Vade Tarihi" },
] as const;

export function InvoicesTab({ notice }: { notice: Notice }) {
  return (
    <FilterBar filterKey="hq-finans-faturalar" defaults={INVOICE_FILTER_DEFAULTS}>
      {({ values, setValues }) => <InvoicePanel values={values} setValues={setValues} notice={notice} />}
    </FilterBar>
  );
}

function InvoicePanel({
  values,
  setValues,
  notice,
}: {
  values: InvoiceFilterValues;
  setValues: (next: InvoiceFilterValues) => void;
  notice: Notice;
}) {
  const [offices, setOffices] = useState<Array<{ id: string; name: string }>>([]);
  useEffect(() => {
    let cancelled = false;
    financeGet("desk/finance/cari?include_passive=1&per_page=100")
      .then((body) => {
        if (cancelled) return;
        setOffices(rowsOf(body).map((row) => ({
          id: String(row.office_id ?? ""),
          name: String(row.office_name ?? row.office_id ?? ""),
        })).filter((row) => row.id !== ""));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <label>
        Ofis
        <select value={values.office_id} onChange={(event) => setValues({ ...values, office_id: event.target.value })}>
          <option value="">Tüm ofisler</option>
          {offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}
        </select>
      </label>
      <label>
        Durumu
        <select value={values.status} onChange={(event) => setValues({ ...values, status: event.target.value })}>
          <option value="">Tümü</option>
          {INVOICE_STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label>
        Ft. tarihi
        <input type="date" aria-label="Başlangıç tarihi" value={values.date_from} onChange={(event) => setValues({ ...values, date_from: event.target.value })} />
      </label>
      <label>
        <span className="glass-muted">Bitiş</span>
        <input type="date" aria-label="Bitiş tarihi" value={values.date_to} onChange={(event) => setValues({ ...values, date_to: event.target.value })} />
      </label>
      <label>
        Tutar
        <input inputMode="decimal" aria-label="En az tutar" placeholder="En az" value={values.amount_min} onChange={(event) => setValues({ ...values, amount_min: event.target.value })} />
      </label>
      <label>
        <span className="glass-muted">En çok</span>
        <input inputMode="decimal" aria-label="En çok tutar" placeholder="En çok" value={values.amount_max} onChange={(event) => setValues({ ...values, amount_max: event.target.value })} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={values.include_passive === "1"}
          onChange={(event) => setValues({ ...values, include_passive: event.target.checked ? "1" : "" })}
        />
        Pasif ofisleri göster
      </label>
      <div className="sk-finance-body">
        <InvoiceResults values={values} notice={notice} />
      </div>
    </>
  );
}

function InvoiceResults({ values, notice }: { values: InvoiceFilterValues; notice: Notice }) {
  const signature = JSON.stringify(values);
  const [page, setPage] = useState(1);
  const [seen, setSeen] = useState(signature);
  if (seen !== signature) {
    setSeen(signature);
    setPage(1);
  }
  const [body, setBody] = useState<unknown>(undefined);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [pay, setPay] = useState<Record<string, unknown> | null>(null);
  const [cari, setCari] = useState<Record<string, unknown> | null>(null);
  const [cariStatus, setCariStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"eft" | "havale">("eft");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const payRequest = useRef(0);
  const payFormRef = useRef<HTMLFormElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pay) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    payFormRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    amountRef.current?.focus({ preventScroll: true });
  }, [pay]);

  useEffect(() => {
    let cancelled = false;
    const query = filtersToQuery(values, INVOICE_QUERY_KEYS, { page: String(page), per_page: "20" });
    setError("");
    financeGet(`desk/finance/invoices${query}`)
      .then((next) => {
        if (!cancelled) setBody(next);
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setBody(null);
          setError(reason.message || "Faturalar alınamadı.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [values, page, version]);

  const rows = rowsOf(body);
  const exportRows = rows.map((row) => ({
    office: String(row.office_name ?? ""),
    number: String(row.number ?? ""),
    type: String(row.type_label ?? row.type ?? ""),
    total: moneyNumber(row.total),
    paid: moneyNumber(row.paid),
    adjustment: moneyNumber(row.adjustment),
    remaining: moneyNumber(row.remaining),
    status: String(row.status_label ?? row.status ?? ""),
    invoice_date: String(row.invoice_date ?? ""),
    due_date: String(row.due_date ?? ""),
  }));

  async function openPay(row: Record<string, unknown>) {
    const token = payRequest.current + 1;
    payRequest.current = token;
    const officeId = String(row.office_id ?? "");
    setPay(row);
    setCari(null);
    setCariStatus("loading");
    setAmount("");
    setMethod("eft");
    setDescription("");
    try {
      const found = await fetchCariRow(officeId);
      if (payRequest.current !== token) return;
      setCari(found);
      setCariStatus("ready");
      setAmount(String(paymentPrefill(row.remaining, found?.open_debt)));
    } catch (reason) {
      if (payRequest.current !== token) return;
      setCari(null);
      setCariStatus("error");
      notice(`Hata: ${reason instanceof Error ? reason.message : "Cari satırı alınamadı."}`);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!pay || busy || cariStatus !== "ready") return;
    const officeId = Number(pay.office_id);
    const openDebt = moneyNumber(cari?.open_debt);
    const value = moneyNumber(amount);
    if (!officeId || openDebt <= 0 || value < 0.01) return;
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { amount: value, method };
      if (description.trim()) payload.description = description.trim();
      await financeSend(`desk/finance/offices/${officeId}/collections`, "POST", payload);
      const extra = prepaidCredit(value, openDebtOf(openDebt));
      setVersion((current) => current + 1);
      let cariError = "";
      try {
        const fresh = await fetchCariRow(String(officeId));
        setCari(fresh);
        setCariStatus("ready");
      } catch (reason) {
        cariError = reason instanceof Error ? reason.message : "Cari satırı alınamadı.";
      }
      notice(cariError
        ? `Tahsilat kaydedildi. Cari satırı yenilenemedi: ${cariError}`
        : extra > 0
          ? "Tahsilat kaydedildi. Fazlası peşin bakiye olarak kaldı."
          : "Tahsilat kaydedildi.");
      setPay(null);
    } catch (reason) {
      notice(`Hata: ${reason instanceof Error ? reason.message : "Tahsilat kaydedilemedi."}`);
    } finally {
      setBusy(false);
    }
  }

  const openDebt = moneyNumber(cari?.open_debt);
  const noDebt = cariStatus === "ready" && openDebt <= 0;
  const warning = pay && openDebt > 0 ? overpayWarning(moneyNumber(amount), openDebt) : null;

  return (
    <>
      {rows.length > 0 ? (
        <div className="sk-no-print">
          <ExportButton
            report="ofis-faturalari"
            columns={COLUMNS.map((column) => ({
              key: column.key,
              label: column.label,
              type: column.key === "invoice_date" || column.key === "due_date" ? "date" : column.key === "office" || column.key === "number" || column.key === "type" || column.key === "status" ? "text" : "money",
            }))}
            rows={exportRows}
          />
        </div>
      ) : null}
      {error ? <ErrorNote message={error} onRetry={() => setVersion((current) => current + 1)} /> : null}
      {body === undefined && !error ? <Skeleton label="Faturalar yükleniyor" /> : null}
      {body !== undefined && !error && rows.length === 0 ? (
        <EmptyState message="Bu filtrelerle fatura yok. Filtreleri temizleyin." />
      ) : null}
      {rows.length > 0 ? (
        <FinanceTable
          columns={[
            ...COLUMNS.map((column) => ({
              key: column.key,
              label: column.label,
              render: (row: Record<string, unknown>) => cell(row, column.key),
            })),
            {
              key: "action",
              label: "İşlem",
              render: (row) => (
                <button className="glass-btn-lite" type="button" onClick={() => { void openPay(row); }}>Ödeme Ekle</button>
              ),
            },
          ]}
          rows={rows}
          rowKey={(row, index) => String(row.id ?? index)}
          footer={totalsRow(body)}
        />
      ) : null}
      <Pager body={body} page={page} onPage={setPage} />
      {pay ? (
        <form ref={payFormRef} className="glass-card sk-no-print" onSubmit={(event) => { void save(event); }}>
          <h3>Ödeme Ekle</h3>
          <p className="glass-muted">{String(pay.office_name ?? "")} · {String(pay.number ?? "")}. Tutar, fatura kalanı ile ofisin açık borcundan küçük olanıdır. Yalnız EFT/havale.</p>
          {cariStatus === "loading" ? <p className="glass-muted">Cari satırı yükleniyor.</p> : null}
          {noDebt ? <p>Bu ofisin açık borcu yok.</p> : null}
          <label>
            Tutar
            <input ref={amountRef} type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required={!noDebt} disabled={noDebt} />
          </label>
          <label>
            Yöntem
            <select value={method} onChange={(event) => setMethod(event.target.value === "havale" ? "havale" : "eft")}>
              <option value="eft">EFT</option>
              <option value="havale">Havale</option>
            </select>
          </label>
          <label>
            Açıklama
            <input value={description} maxLength={255} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {warning ? <p className="glass-muted">{warning}</p> : null}
          <div className="sk-finance-actions">
            <button className="glass-btn" type="submit" disabled={busy || cariStatus !== "ready" || noDebt || moneyNumber(amount) < 0.01}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
            <button className="glass-btn-lite" type="button" onClick={() => setPay(null)}>Vazgeç</button>
          </div>
        </form>
      ) : null}
    </>
  );
}

async function fetchCariRow(officeId: string): Promise<Record<string, unknown> | null> {
  if (!officeId) return null;
  for (let page = 1; page <= 10; page += 1) {
    const body = await financeGet(`desk/finance/cari?include_passive=1&per_page=100&page=${page}`);
    const rows = rowsOf(body);
    const match = rows.find((row) => String(row.office_id ?? "") === officeId);
    if (match) return match;
    const meta = pageMeta(body);
    if (rows.length === 0 || !meta || page * meta.perPage >= meta.total) return null;
  }
  return null;
}

function cell(row: Record<string, unknown>, key: string) {
  if (key === "office") return String(row.office_name ?? "—");
  if (key === "number") return String(row.number ?? "—");
  if (key === "type") return String(row.type_label ?? row.type ?? "—");
  if (key === "status") return String(row.status_label ?? row.status ?? "—");
  if (key === "invoice_date") return formatDate(typeof row.invoice_date === "string" ? row.invoice_date : "");
  if (key === "due_date") return formatDate(typeof row.due_date === "string" ? row.due_date : "");
  if (key === "total" || key === "paid" || key === "adjustment" || key === "remaining") return formatMoney(moneyNumber(row[key]));
  return "—";
}

function totalsRow(body: unknown) {
  const totals = body && typeof body === "object" ? (body as { totals?: unknown }).totals : null;
  if (!totals || typeof totals !== "object") return null;
  const record = totals as Record<string, unknown>;
  return (
    <tfoot>
      <tr>
        <td data-label="Ofis">Toplam</td>
        <td data-label="Ft. No" />
        <td data-label="Ft. Tipi" />
        <td data-label="Ft. Tutarı">{formatMoney(moneyNumber(record.total))}</td>
        <td data-label="Ödenen Tutar">{formatMoney(moneyNumber(record.paid))}</td>
        <td data-label="Vade Farkı/İndirimi">{formatMoney(moneyNumber(record.adjustment))}</td>
        <td data-label="Kalan Tutar">{formatMoney(moneyNumber(record.remaining))}</td>
        <td data-label="Durumu" />
        <td data-label="Ft. Tarihi" />
        <td data-label="Vade Tarihi" />
        <td data-label="İşlem" />
      </tr>
    </tfoot>
  );
}
