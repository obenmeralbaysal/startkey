"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { useDeskOffices } from "@/components/portal/desk/hq-pages";
import { Sheet, useToast } from "@/components/portal/shell";

export const HQ_TURNOVER_ON_BEHALF_PATH = "/api/v1/portal/office/admin/hq-requests/turnover-invoice";
const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
const MAX_BYTES = 10 * 1024 * 1024;

/** #3187: headquarters uploads a turnover invoice on behalf of an office in its network. */
export function HqTurnoverOnBehalf({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  if (role !== "franchise_admin" && role !== "franchise_staff") return null;
  return (
    <section className="glass-card" data-screen="hq-turnover-on-behalf">
      <h2>Ofis adına ciro faturası</h2>
      <p className="glass-muted">
        {role === "franchise_admin"
          ? "Merkez olarak ofis adına yüklenen ciro faturası doğrudan onaylı kaydedilir."
          : "Merkez olarak ofis adına yüklenen ciro faturası onay bekliyor olarak kaydedilir ve franchise yöneticisinin onayına düşer."}
      </p>
      <div className="glass-actions">
        <button className="glass-btn" type="button" onClick={() => setOpen(true)}>Ofis adına ciro faturası yükle</button>
      </div>
      <HqTurnoverOnBehalfSheet
        key={reloadKey}
        open={open}
        role={role}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          setReloadKey((value) => value + 1);
          window.dispatchEvent(new CustomEvent("hq-requests-changed"));
        }}
      />
    </section>
  );
}

function HqTurnoverOnBehalfSheet({ open, role, onClose, onSaved }: { open: boolean; role: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { offices, ready } = useDeskOffices({ networkOnly: true });
  const [officeId, setOfficeId] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setOfficeId("");
      setNote("");
    }
  }, [open]);

  function fail(message: string) {
    toast(message, "error");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    if (!officeId) {
      fail("Ofis seçilmelidir.");
      return;
    }
    const file = fileRef.current?.files?.[0];
    if (!file || file.size === 0) {
      fail("Ciro faturası dosyası seçin.");
      return;
    }
    if (file.size > MAX_BYTES) {
      fail("Dosya en fazla 10 MB olabilir.");
      return;
    }
    lock.current = true;
    setPending(true);
    try {
      const form = new FormData();
      form.set("office_id", officeId);
      form.set("file", file);
      if (note.trim() !== "") form.set("note", note.trim());
      const response = await fetch(HQ_TURNOVER_ON_BEHALF_PATH, {
        method: "POST",
        body: form,
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string; data?: { status?: string } };
      if (!response.ok) {
        fail(typeof body.message === "string" && body.message !== "" ? body.message : "Ciro faturası yüklenemedi.");
        return;
      }
      const approved = body.data?.status === "done";
      toast(approved ? "Ciro faturası ofis adına onaylı olarak kaydedildi." : "Ciro faturası ofis adına onay bekliyor olarak kaydedildi.");
      onSaved();
    } catch {
      fail("Ciro faturası yüklenemedi. Lütfen yeniden deneyin.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <Sheet open={open} title="Ofis adına ciro faturası yükle" onClose={onClose}>
      <form className="glass-form" data-screen="hq-turnover-on-behalf-form" onSubmit={(event) => { void submit(event); }}>
        <label className="ux-field">
          <span>Ofis *</span>
          <select value={officeId} onChange={(event) => setOfficeId(event.target.value)} disabled={pending}>
            <option value="">{ready && offices.length === 0 ? "Seçenek yok" : "Ofis seçin"}</option>
            {offices.map((office) => (
              <option key={office.id} value={String(office.id)}>{office.name}</option>
            ))}
          </select>
        </label>
        <label className="ux-field">
          <span>Ciro faturası dosyası (PDF veya görsel) *</span>
          <input ref={fileRef} type="file" accept={ACCEPT} disabled={pending} />
        </label>
        <label className="ux-field">
          <span>Not (isteğe bağlı)</span>
          <input type="text" maxLength={500} placeholder="Örn. E-posta ile iletildi" value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} />
        </label>
        <p className="glass-muted">
          {role === "franchise_admin" ? "Kayıt onaylı olarak oluşturulur." : "Kayıt onay bekliyor olarak oluşturulur."}
        </p>
        <div className="glass-actions">
          <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Yükleniyor…" : "Yükle"}</button>
          <button className="glass-btn-lite" type="button" onClick={onClose} disabled={pending}>Vazgeç</button>
        </div>
      </form>
    </Sheet>
  );
}
