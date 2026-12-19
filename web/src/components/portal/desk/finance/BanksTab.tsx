"use client";

import { useEffect, useState, type FormEvent } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { financeGet, financeSend } from "@/components/portal/desk/finance/api";
import { FinanceTable } from "@/components/portal/desk/finance/table";
import { ConfirmDialog, Skeleton } from "@/components/portal/office/ui";
import { formatIban, isValidTrIban, rowsOf } from "@/lib/finance";

type Notice = (message: string) => void;

type BankForm = {
  bank_name: string;
  branch: string;
  customer_no: string;
  account_holder: string;
  iban: string;
  currency: string;
};

const EMPTY: BankForm = {
  bank_name: "",
  branch: "",
  customer_no: "",
  account_holder: "",
  iban: "",
  currency: "TRY",
};

export function BanksTab({ notice }: { notice: Notice }) {
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<BankForm>(EMPTY);
  const [formError, setFormError] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    financeGet("desk/finance/bank-accounts")
      .then((body) => {
        if (!cancelled) {
          setError("");
          setRows(rowsOf(body));
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setRows(null);
          setError(reason.message || "Banka hesapları alınamadı.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  function beginCreate() {
    setEditing(null);
    setForm(EMPTY);
    setFormError("");
    setOpen(true);
  }

  function beginEdit(row: Record<string, unknown>) {
    setEditing(String(row.id ?? ""));
    setForm({
      bank_name: String(row.bank_name ?? ""),
      branch: String(row.branch ?? ""),
      customer_no: String(row.customer_no ?? ""),
      account_holder: String(row.account_holder ?? ""),
      iban: String(row.iban ?? ""),
      currency: String(row.currency ?? "TRY"),
    });
    setFormError("");
    setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!isValidTrIban(form.iban)) {
      setFormError("IBAN TR ile başlamalı, 26 karakter olmalı ve kontrol hanesi tutmalı.");
      return;
    }
    setBusy(true);
    setFormError("");
    const payload = {
      bank_name: form.bank_name.trim(),
      branch: form.branch.trim() || null,
      customer_no: form.customer_no.trim() || null,
      account_holder: form.account_holder.trim(),
      iban: form.iban,
      currency: form.currency.trim() || "TRY",
    };
    try {
      if (editing) await financeSend(`desk/finance/bank-accounts/${editing}`, "PUT", payload);
      else await financeSend("desk/finance/bank-accounts", "POST", payload);
      notice(editing ? "Banka hesabı güncellendi." : "Banka hesabı kaydedildi.");
      setOpen(false);
      setVersion((current) => current + 1);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Banka hesabı kaydedilemedi.";
      setFormError(message);
      notice(`Hata: ${message}`);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: Record<string, unknown>) {
    try {
      await financeSend(`desk/finance/bank-accounts/${String(row.id)}/toggle`, "POST");
      notice("Hesap durumu güncellendi.");
      setVersion((current) => current + 1);
    } catch (reason) {
      notice(`Hata: ${reason instanceof Error ? reason.message : "Hesap durumu güncellenemedi."}`);
    }
  }

  async function remove() {
    if (!removeId) return;
    try {
      await financeSend(`desk/finance/bank-accounts/${removeId}`, "DELETE");
      notice("Banka hesabı silindi.");
      setRemoveId(null);
      setVersion((current) => current + 1);
    } catch (reason) {
      notice(`Hata: ${reason instanceof Error ? reason.message : "Banka hesabı silinemedi."}`);
    }
  }

  async function copyIban(iban: string) {
    try {
      await navigator.clipboard.writeText(iban.replace(/[\s-]+/g, ""));
      notice("IBAN kopyalandı.");
    } catch {
      notice("Hata: IBAN kopyalanamadı.");
    }
  }

  return (
    <div>
      <div className="sk-finance-actions sk-no-print">
        <button className="glass-btn" type="button" onClick={beginCreate}>Yeni Banka Hesabı</button>
      </div>
      {error ? <ErrorNote message={error} onRetry={() => setVersion((current) => current + 1)} /> : null}
      {rows === null && !error ? <Skeleton label="Banka hesapları yükleniyor" /> : null}
      {rows && rows.length === 0 ? <EmptyState message="Banka hesabı yok." /> : null}
      {rows && rows.length > 0 ? (
        <FinanceTable
          columns={[
            { key: "bank", label: "Banka", render: (row) => String(row.bank_name ?? "—") },
            { key: "branch", label: "Şube", render: (row) => String(row.branch ?? "—") },
            { key: "customer", label: "Müşteri No", render: (row) => String(row.customer_no ?? "—") },
            { key: "holder", label: "Hesap Sahibi", render: (row) => String(row.account_holder ?? "—") },
            {
              key: "iban",
              label: "IBAN",
              render: (row) => <span className="sk-iban">{formatIban(String(row.iban ?? ""))}</span>,
            },
            { key: "currency", label: "Para Birimi", render: (row) => String(row.currency ?? "TRY") },
            { key: "status", label: "Durumu", render: (row) => (active(row) ? "Aktif" : "Pasif") },
            {
              key: "action",
              label: "İşlem",
              render: (row) => (
                <div className="sk-finance-actions">
                  <button className="glass-btn-lite" type="button" onClick={() => beginEdit(row)}>Düzenle</button>
                  <button className="glass-btn-lite" type="button" onClick={() => { void toggle(row); }}>{active(row) ? "Pasifleştir" : "Aktifleştir"}</button>
                  <button className="glass-btn-lite" type="button" onClick={() => { void copyIban(String(row.iban ?? "")); }}>Kopyala</button>
                  <button className="glass-btn-danger" type="button" onClick={() => setRemoveId(String(row.id ?? ""))}>Sil</button>
                </div>
              ),
            },
          ]}
          rows={rows}
          rowKey={(row, index) => String(row.id ?? index)}
        />
      ) : null}
      {open ? (
        <form className="glass-card" onSubmit={(event) => { void save(event); }}>
          <h3>{editing ? "Banka hesabını düzenle" : "Yeni Banka Hesabı"}</h3>
          <label>Banka<input value={form.bank_name} required onChange={(event) => setForm({ ...form, bank_name: event.target.value })} /></label>
          <label>Şube<input value={form.branch} onChange={(event) => setForm({ ...form, branch: event.target.value })} /></label>
          <label>Müşteri No<input value={form.customer_no} onChange={(event) => setForm({ ...form, customer_no: event.target.value })} /></label>
          <label>Hesap Sahibi<input value={form.account_holder} required onChange={(event) => setForm({ ...form, account_holder: event.target.value })} /></label>
          <label>IBAN<input value={form.iban} required onChange={(event) => setForm({ ...form, iban: event.target.value })} /></label>
          <label>Para Birimi<input value={form.currency} maxLength={3} onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })} /></label>
          {formError ? <ErrorNote message={formError} /> : null}
          <div className="sk-finance-actions">
            <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
            <button className="glass-btn-lite" type="button" onClick={() => setOpen(false)}>Vazgeç</button>
          </div>
        </form>
      ) : null}
      <ConfirmDialog
        open={removeId !== null}
        title="Hesabı sil"
        message="Bu banka hesabı silinecek."
        confirmLabel="Sil"
        onConfirm={() => { void remove(); }}
        onCancel={() => setRemoveId(null)}
      />
    </div>
  );
}

function active(row: Record<string, unknown>): boolean {
  return row.is_active !== false && row.is_active !== 0 && row.is_active !== "0";
}
