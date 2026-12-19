"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { ErrorNote } from "@/components/portal/common";
import { Sheet, useToast } from "@/components/portal/shell";

import { hqCall, readOffices, type OfficeOption } from "./api";
import styles from "./ekip.module.css";
import { actionErrorMessage } from "./logic";
import { isDeskRole, type DeskRole } from "./roles";

const ROLE_LABELS: Record<string, string> = {
  agent: "Danışman",
  owner: "Broker",
  office_manager: "Ofis yöneticisi",
  manager: "Yönetici",
};

type TitleOption = { id: number; name: string };

export function NewUserSheet({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const search = useSearchParams();
  const presetOffice = search.get("office_id") ?? "";
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [roles, setRoles] = useState<DeskRole[]>([]);
  const [titles, setTitles] = useState<TitleOption[]>([]);
  const [officeId, setOfficeId] = useState(presetOffice);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roleChoice, setRoleChoice] = useState("agent");
  const [titleId, setTitleId] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");

  useEffect(() => {
    if (!open) return;
    setOfficeId(presetOffice);
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setRoleChoice("agent");
    setTitleId("");
    setFields({});
    setBanner("");
    let cancelled = false;
    Promise.all([
      hqCall<unknown[]>("/api/v1/portal/desk/offices"),
      hqCall<unknown[]>("/api/v1/portal/desk/roles"),
      hqCall<unknown[]>("/api/v1/portal/desk/titles"),
    ]).then(([officeResult, roleResult, titleResult]) => {
      if (cancelled) return;
      setOffices(officeResult.ok ? readOffices(officeResult.data) : []);
      setRoles(roleResult.ok && Array.isArray(roleResult.data) ? roleResult.data.filter(isDeskRole) : []);
      setTitles(titleResult.ok && Array.isArray(titleResult.data) ? titleResult.data.filter(isTitle) : []);
    });
    return () => {
      cancelled = true;
    };
  }, [open, presetOffice]);

  function close() {
    if (busy) return;
    setOpen(false);
  }

  const systemRoles = roles.filter((role) => role.kind === "system");
  const customRoles = roles.filter((role) => roleVisible(role, officeId));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const nextFields: Record<string, string> = {};
    if (!officeId) nextFields.office_id = "Ofis seçin.";
    if (!firstName.trim()) nextFields.first_name = "Ad gerekli.";
    if (!lastName.trim()) nextFields.last_name = "Soyad gerekli.";
    if (!email.trim()) nextFields.email = "E-posta gerekli.";
    if (Object.keys(nextFields).length > 0) {
      setFields(nextFields);
      setBanner("");
      return;
    }
    const choice = roleChoice || "agent";
    const body: Record<string, unknown> = {
      office_id: Number(officeId),
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
    };
    if (phone.trim()) body.phone = phone.trim();
    if (choice.startsWith("custom:")) body.role_id = Number(choice.slice(7));
    else body.role = choice;
    if (titleId) body.title_id = Number(titleId);
    setBusy(true);
    const result = await hqCall<unknown>("/api/v1/portal/desk/consultants", { method: "POST", body });
    setBusy(false);
    if (!result.ok) {
      setFields(result.errors);
      setBanner(bannerText(result.errors, result.message));
      return;
    }
    setOpen(false);
    toast("Kullanıcı eklendi.", "info");
    onCreated();
  }

  return (
    <>
      <button className={`glass-btn ${styles.tap} ${styles.newUser}`} type="button" onClick={() => setOpen(true)}>
        Yeni Kullanıcı
      </button>
      <Sheet open={open} title="Yeni Kullanıcı" onClose={close} className={styles.createSheet}>
        <form className={styles.createForm} onSubmit={(event) => { void onSubmit(event); }}>
          <div className={styles.createBody}>
            {banner ? <ErrorNote message={banner} /> : null}
            <div className="glass-fields">
              <label>
                Ofis
                <select name="office_id" value={officeId} aria-invalid={Boolean(fields.office_id)} required onChange={(event) => setOfficeId(event.target.value)}>
                  <option value="">Ofis seçin</option>
                  {offices.map((office) => (
                    <option key={office.id} value={office.id}>{office.name}</option>
                  ))}
                </select>
                <FieldNote message={fields.office_id} />
              </label>
              <label>
                Ad
                <input name="first_name" value={firstName} required maxLength={100} aria-invalid={Boolean(fields.first_name)} onChange={(event) => setFirstName(event.target.value)} />
                <FieldNote message={fields.first_name} />
              </label>
              <label>
                Soyad
                <input name="last_name" value={lastName} required maxLength={100} aria-invalid={Boolean(fields.last_name)} onChange={(event) => setLastName(event.target.value)} />
                <FieldNote message={fields.last_name} />
              </label>
              <label>
                E-posta
                <input name="email" type="email" value={email} required maxLength={200} aria-invalid={Boolean(fields.email)} onChange={(event) => setEmail(event.target.value)} />
                <FieldNote message={fields.email} />
              </label>
              <label>
                Telefon
                <input name="phone" value={phone} maxLength={40} aria-invalid={Boolean(fields.phone)} onChange={(event) => setPhone(event.target.value)} />
                <FieldNote message={fields.phone} />
              </label>
              <label>
                Rol
                <select name="role_choice" value={roleChoice} aria-invalid={Boolean(fields.role || fields.role_id)} onChange={(event) => setRoleChoice(event.target.value)}>
                  {systemRoles.some((role) => role.name === "agent") ? null : <option value="agent">Danışman</option>}
                  {systemRoles.map((role) => (
                    <option key={role.id} value={role.name}>{ROLE_LABELS[role.name] ?? role.name}</option>
                  ))}
                  {customRoles.length > 0 ? <option disabled value="">— Özel roller —</option> : null}
                  {customRoles.map((role) => (
                    <option key={role.id} value={`custom:${role.id}`}>{role.name}</option>
                  ))}
                </select>
                <FieldNote message={fields.role || fields.role_id} />
              </label>
              <label>
                Ünvan
                <select name="title_id" value={titleId} aria-invalid={Boolean(fields.title_id)} onChange={(event) => setTitleId(event.target.value)}>
                  <option value="">Yok</option>
                  {titles.map((title) => (
                    <option key={title.id} value={title.id}>{title.name}</option>
                  ))}
                </select>
                <FieldNote message={fields.title_id} />
              </label>
            </div>
            <p className="glass-muted">Yeni kullanıcıysa giriş bilgisi e-posta ile gidebilir.</p>
          </div>
          <div className={`${styles.createBar} glass-actions`}>
            <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={close}>Vazgeç</button>
            <button className={`glass-btn ${styles.tap}`} type="submit" disabled={busy}>{busy ? "Ekleniyor…" : "Ekle"}</button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

function FieldNote({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="glass-notice" data-tone="error" role="alert">{message}</p>;
}

function bannerText(errors: Record<string, string>, message: string): string {
  const banner = actionErrorMessage(errors, message);
  const shown = new Set(Object.values(errors).map((value) => value.trim()).filter((value) => value !== ""));
  if (banner !== "" && shown.has(banner)) return "";
  return banner;
}

function roleVisible(role: DeskRole, officeId: string): boolean {
  if (role.kind !== "custom") return false;
  if (role.scope_type === "network") return true;
  if (!officeId) return true;
  return String(role.scope_id ?? "") === officeId;
}

function isTitle(value: unknown): value is TitleOption {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const id = Number(record.id);
  const name = typeof record.name === "string" ? record.name.trim() : "";
  return Number.isFinite(id) && id > 0 && name !== "";
}
