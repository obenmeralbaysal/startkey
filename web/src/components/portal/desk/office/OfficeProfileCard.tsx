"use client";

import { useEffect, useState } from "react";

import { hqCall, readOffices, type OfficeOption } from "@/components/portal/desk/ekip/api";
import { actionErrorMessage } from "@/components/portal/desk/ekip/logic";
import { ErrorNote } from "@/components/portal/common";
import { Skeleton } from "@/components/portal/office/ui";
import type { DeskOffice } from "@/components/portal/desk/office/types";

import {
  PROFILE_FIELDS,
  formatDisplayDate,
  localToday,
  profileFieldError,
  profilePayload,
  type ProfileDraft,
  type ProfileField,
} from "./office-profile-logic";
import styles from "./office-profile.module.css";

const LABELS: Record<ProfileField, string> = {
  name: "Ofis Adı",
  legal_title: "Ticari Ünvan",
  tax_office: "Vergi Dairesi",
  tax_number: "Vergi No",
  phone: "Telefon",
  email: "E-posta",
  address: "Adres",
  office_code: "Ofis Kodu",
  founded_at: "Kuruluş Tarihi",
  region_id: "Bölge",
};

const EMPTY: ProfileDraft = {
  name: "",
  legal_title: "",
  tax_office: "",
  tax_number: "",
  phone: "",
  email: "",
  address: "",
  office_code: "",
  founded_at: "",
  region_id: "",
};

type Region = { id: number; name: string };

export function OfficeProfileCard({ office, readOnly }: { office: DeskOffice; readOnly: boolean }) {
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY);
  const [saved, setSaved] = useState<ProfileDraft>(EMPTY);
  const [regionName, setRegionName] = useState("");
  const [regions, setRegions] = useState<Region[]>([]);
  const [editing, setEditing] = useState<ProfileField | "all" | null>(null);
  const [errors, setErrors] = useState<Partial<Record<ProfileField, string>>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    hqCall<Record<string, unknown>>(`/api/v1/portal/hq/offices/${office.id}/profile`).then((result) => {
      if (cancelled) return;
      if (!result.ok || !result.data) {
        setError(actionErrorMessage(result.errors, result.message) || "Ofis profili alınamadı. Yeniden deneyin.");
        setLoading(false);
        return;
      }
      const next = draftFrom(result.data);
      setDraft(next);
      setSaved(next);
      setRegionName(text(result.data.region_name));
      setError("");
      setLoading(false);
    });
    hqCall<unknown[]>("/api/v1/portal/hq/regions").then((result) => {
      if (cancelled || !result.ok || !Array.isArray(result.data)) return;
      setRegions(readOffices(result.data).map((item) => ({ id: item.id, name: item.name })));
    });
    return () => {
      cancelled = true;
    };
  }, [office.id, revision]);

  async function save(fields: readonly ProfileField[]) {
    const today = localToday();
    const nextErrors: Partial<Record<ProfileField, string>> = {};
    for (const field of fields) {
      const message = profileFieldError(field, draft[field], today);
      if (message) nextErrors[field] = message;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy(true);
    const result = await hqCall<Record<string, unknown>>(`/api/v1/portal/hq/offices/${office.id}/profile`, {
      method: "PUT",
      body: profilePayload(draft, fields),
    });
    setBusy(false);
    if (!result.ok || !result.data) {
      const merged = { ...nextErrors };
      for (const field of fields) {
        const message = result.errors[field];
        if (message) merged[field] = message;
      }
      setErrors(merged);
      setError(Object.keys(merged).length > 0 ? "" : actionErrorMessage(result.errors, result.message) || "Profil kaydedilemedi. Yeniden deneyin.");
      return;
    }
    const next = draftFrom(result.data);
    setDraft(next);
    setSaved(next);
    setRegionName(text(result.data.region_name));
    setEditing(null);
    setErrors({});
    setError("");
  }

  if (loading) return <Skeleton label="Ofis profili yükleniyor" />;
  if (error && editing === null && draft.name === "" && draft.phone === "") {
    return <ErrorNote message={error} onRetry={() => setRevision((current) => current + 1)} />;
  }

  const regionOptions = regions.length > 0 ? regions : draft.region_id ? [{ id: Number(draft.region_id), name: regionName || "Bölge" }] : [];

  return (
    <section className={`glass-card ${styles.card}`} aria-label="Ofis profili">
      {error ? <ErrorNote message={error} /> : null}
      {readOnly ? null : (
        <div className="glass-actions">
          {editing === "all" ? (
            <>
              <button className={`glass-btn ${styles.tap}`} type="button" disabled={busy} onClick={() => save(PROFILE_FIELDS)}>
                Kaydet
              </button>
              <button className={`glass-btn-lite ${styles.tap}`} type="button" disabled={busy} onClick={() => { setDraft(saved); setErrors({}); setEditing(null); }}>
                Vazgeç
              </button>
            </>
          ) : (
            <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { setErrors({}); setEditing("all"); }}>
              Tümünü düzenle
            </button>
          )}
        </div>
      )}
      {PROFILE_FIELDS.map((field) => (
        <div key={field} className="glass-item">
          <div>
            <p className="glass-muted">{LABELS[field]}</p>
            {editing === field || editing === "all" ? (
              <FieldEditor
                field={field}
                value={draft[field]}
                regions={regionOptions}
                error={errors[field] ?? ""}
                onChange={(value) => setDraft((current) => ({ ...current, [field]: value }))}
              />
            ) : (
              <Value field={field} draft={draft} regionName={regionName} />
            )}
          </div>
          {readOnly || editing === "all" ? null : editing === field ? (
            <div className="glass-actions">
              <button className={`glass-btn ${styles.tap}`} type="button" disabled={busy} onClick={() => save([field])}>
                Kaydet
              </button>
              <button className={`glass-btn-lite ${styles.tap}`} type="button" disabled={busy} onClick={() => { setDraft(saved); setErrors({}); setEditing(null); }}>
                Vazgeç
              </button>
            </div>
          ) : (
            <button className={`glass-btn-lite ${styles.tap}`} type="button" aria-label={`Düzenle ${LABELS[field]}`} onClick={() => { setErrors({}); setEditing(field); }}>
              Düzenle
            </button>
          )}
        </div>
      ))}
    </section>
  );
}

function Value({ field, draft, regionName }: { field: ProfileField; draft: ProfileDraft; regionName: string }) {
  if (field === "office_code" && draft.office_code.trim() === "") {
    return (
      <>
        <p>—</p>
        <p className="glass-muted">REOS ofis kodu henüz girilmedi</p>
      </>
    );
  }
  if (field === "region_id") return <p>{regionName || "—"}</p>;
  if (field === "founded_at") return <p>{draft.founded_at ? formatDisplayDate(draft.founded_at) : "—"}</p>;
  const value = draft[field].trim();
  return <p>{value || "—"}</p>;
}

function FieldEditor({
  field,
  value,
  regions,
  error,
  onChange,
}: {
  field: ProfileField;
  value: string;
  regions: OfficeOption[];
  error: string;
  onChange: (value: string) => void;
}) {
  const invalid = error !== "";
  const describedBy = invalid ? `profile-error-${field}` : undefined;
  return (
    <label>
      {field === "address" ? (
        <textarea name={field} value={value} aria-invalid={invalid} aria-describedby={describedBy} maxLength={500} onChange={(event) => onChange(event.target.value)} />
      ) : field === "region_id" ? (
        <select name={field} value={value} aria-invalid={invalid} aria-describedby={describedBy} onChange={(event) => onChange(event.target.value)}>
          <option value="">Bölge yok</option>
          {regions.map((region) => (
            <option key={region.id} value={region.id}>
              {region.name}
            </option>
          ))}
        </select>
      ) : (
        <input
          name={field}
          value={value}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          inputMode={field === "phone" || field === "tax_number" ? "tel" : undefined}
          maxLength={field === "name" ? 150 : field === "phone" ? 40 : field === "office_code" ? 10 : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {invalid ? (
        <p id={`profile-error-${field}`} className="glass-notice" data-tone="error" role="alert">
          {error}
        </p>
      ) : null}
    </label>
  );
}

function draftFrom(data: Record<string, unknown>): ProfileDraft {
  return {
    name: text(data.name),
    legal_title: text(data.legal_title),
    tax_office: text(data.tax_office),
    tax_number: text(data.tax_number),
    phone: text(data.phone),
    email: text(data.email),
    address: text(data.address),
    office_code: text(data.office_code),
    founded_at: text(data.founded_at).slice(0, 10),
    region_id: data.region_id == null || data.region_id === "" ? "" : String(data.region_id),
  };
}

function text(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}
