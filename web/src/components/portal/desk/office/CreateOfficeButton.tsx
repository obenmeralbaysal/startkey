"use client";

import { useState, type FormEvent } from "react";

import { ConfirmDialog } from "@/components/portal/office/ui";
import { Sheet, useToast } from "@/components/portal/shell";

export function CreateOfficeButton({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);

  function close() {
    if (busy) return;
    setOpen(false);
    setConfirm(false);
    setDraft(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload: Record<string, string> = {};
    for (const key of ["office_name", "phone", "email", "address", "owner_first_name", "owner_last_name", "owner_email", "owner_phone"]) {
      const value = String(data.get(key) ?? "").trim();
      if (value !== "") payload[key] = value;
    }
    if (!payload.office_name) {
      toast("Ofis adı gerekli.", "error");
      return;
    }
    setDraft(payload);
    setConfirm(true);
  }

  async function confirmCreate() {
    if (!draft || busy) return;
    setBusy(true);
    const response = await fetch("/api/v1/portal/desk/offices", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(draft),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Ofis eklendi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    setBusy(false);
    if (!response.ok) {
      setConfirm(false);
      return;
    }
    setConfirm(false);
    setOpen(false);
    setDraft(null);
    onCreated();
  }

  const ownerFilled = Boolean(draft?.owner_email || draft?.owner_first_name || draft?.owner_last_name);

  return (
    <>
      <button className="glass-btn-lite" type="button" onClick={() => setOpen(true)}>Ofis ekle</button>
      <Sheet open={open} title="Ofis ekle" onClose={close}>
        <form className="glass-fields" onSubmit={onSubmit}>
          <label>
            Ofis adı
            <input name="office_name" required maxLength={200} />
          </label>
          <label>
            Telefon
            <input name="phone" maxLength={40} />
          </label>
          <label>
            E-posta
            <input name="email" type="email" maxLength={200} />
          </label>
          <label>
            Adres
            <input name="address" maxLength={500} />
          </label>
          <p className="glass-muted">İsterseniz hemen bir yetkili ekleyin. Boş bırakabilirsiniz.</p>
          <label>
            Yetkili adı
            <input name="owner_first_name" maxLength={100} />
          </label>
          <label>
            Yetkili soyadı
            <input name="owner_last_name" maxLength={100} />
          </label>
          <label>
            Yetkili e-posta
            <input name="owner_email" type="email" maxLength={200} />
          </label>
          <label>
            Yetkili telefon
            <input name="owner_phone" maxLength={40} />
          </label>
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={close}>Vazgeç</button>
            <button className="glass-btn" type="submit">Ekle</button>
          </div>
        </form>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        title="Ofis eklensin mi?"
        message={ownerFilled
          ? "Ofis ve yetkili kaydı oluşacak. Yeni yetkiliye giriş bilgisi e-posta ile gidebilir."
          : "Bu ofis ağa eklenecek. Yetkiliyi sonra danışman olarak ekleyebilirsiniz."}
        confirmLabel={busy ? "Ekleniyor…" : "Ekle"}
        onCancel={() => { if (!busy) setConfirm(false); }}
        onConfirm={() => { void confirmCreate(); }}
      />
    </>
  );
}
