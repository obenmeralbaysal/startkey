"use client";

import { useEffect, useState, type FormEvent } from "react";

import { educationCall, failureText, type EducationRow } from "@/components/portal/desk/education/api";
import { FieldError, FormSheet, Notice } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { fromIsoLocal, localeText, toIso, trainingErrors } from "@/lib/education";

export function TrainingForm({
  open,
  kind,
  kinds,
  row,
  onClose,
  onSaved,
  notice,
}: {
  open: boolean;
  kind: string;
  kinds: ReadonlyArray<readonly [string, string]>;
  row: EducationRow | null;
  onClose: () => void;
  onSaved: () => void;
  notice: (message: string) => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");
  const [busy, setBusy] = useState(false);
  const [formKind, setFormKind] = useState(kind);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setBanner("");
    setFormKind(typeof row?.kind === "string" ? row.kind : kind);
  }, [open, kind, row]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const titleTr = String(form.get("title_tr") ?? "");
    const startsAt = String(form.get("starts_at") ?? "");
    const endsAt = String(form.get("ends_at") ?? "");
    const isOnline = form.get("is_online") === "1";
    const onlineUrl = String(form.get("online_url") ?? "");
    const nextErrors = trainingErrors({ titleTr, startsAt, endsAt, isOnline, onlineUrl });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const message = "Formdaki alanları düzeltin.";
      setBanner(message);
      notice(message);
      return;
    }
    const title: Record<string, string> = {
      ...(row?.title && typeof row.title === "object" && !Array.isArray(row.title) ? row.title as Record<string, string> : {}),
      tr: titleTr.trim(),
    };
    const en = String(form.get("title_en") ?? "").trim();
    if (en) title.en = en;
    const body = {
      kind: String(form.get("kind") || formKind),
      title,
      description: {
        ...(row?.description && typeof row.description === "object" && !Array.isArray(row.description) ? row.description as Record<string, string> : {}),
        tr: String(form.get("description") ?? "").trim(),
      },
      country: String(form.get("country") ?? "").trim(),
      city: String(form.get("city") ?? "").trim(),
      district: String(form.get("district") ?? "").trim(),
      address: String(form.get("address") ?? "").trim(),
      is_online: isOnline,
      online_url: onlineUrl.trim(),
      starts_at: toIso(startsAt),
      ends_at: toIso(endsAt),
      application_starts_at: String(form.get("application_starts_at") ?? ""),
      application_ends_at: String(form.get("application_ends_at") ?? ""),
      capacity: String(form.get("capacity") ?? ""),
      status: String(form.get("status") || "active"),
      cover_path: String(form.get("cover_path") ?? "").trim(),
      show_on_web: form.get("show_on_web") === "1",
    };
    setBusy(true);
    try {
      await educationCall(row ? `trainings/${row.id}` : "trainings", { method: row ? "PUT" : "POST", body });
      const message = "Eğitim kaydedildi.";
      notice(message);
      onSaved();
      onClose();
    } catch (reason) {
      const message = failureText(reason);
      setBanner(message);
      notice(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormSheet open={open} title={row ? (formKind === "seminer" ? "Semineri düzenle" : "Eğitimi düzenle") : formKind === "seminer" ? "Yeni seminer" : "Yeni eğitim"} onClose={onClose}>
      <Notice message={banner} error />
      <form className="glass-form" onSubmit={(event) => void submit(event)}>
        <div className={styles.fields}>
          <label className={styles.stack}>Tür
            <select name="kind" value={formKind} onChange={(event) => setFormKind(event.target.value)}>
              {kinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className={styles.stack}>Durum
            <select name="status" defaultValue={typeof row?.status === "string" ? row.status : "active"}>
              <option value="active">Aktif</option>
              <option value="completed">Tamamlandı</option>
              <option value="cancelled">İptal</option>
            </select>
          </label>
          <label className={styles.stack}>Başlık (TR)
            <input name="title_tr" defaultValue={localeText(row?.title)} />
            <FieldError message={errors.titleTr} />
          </label>
          <label className={styles.stack}>Başlık (EN)
            <input name="title_en" defaultValue={textLocale(row?.title, "en")} />
          </label>
          <label className={styles.stack}>Ülke<input name="country" defaultValue={text(row?.country)} /></label>
          <label className={styles.stack}>İl<input name="city" defaultValue={text(row?.city)} /></label>
          <label className={styles.stack}>İlçe<input name="district" defaultValue={text(row?.district)} /></label>
          <label className={styles.stack}>Adres<input name="address" defaultValue={text(row?.address)} /></label>
          <label className={styles.stack}>Başlangıç
            <input name="starts_at" type="datetime-local" defaultValue={fromIsoLocal(row?.starts_at)} />
            <FieldError message={errors.startsAt} />
          </label>
          <label className={styles.stack}>Bitiş
            <input name="ends_at" type="datetime-local" defaultValue={fromIsoLocal(row?.ends_at)} />
            <FieldError message={errors.endsAt} />
          </label>
          <label className={styles.stack}>Başvuru başlangıcı
            <input name="application_starts_at" type="date" defaultValue={fromIsoLocal(row?.application_starts_at)} />
          </label>
          <label className={styles.stack}>Başvuru bitişi
            <input name="application_ends_at" type="date" defaultValue={fromIsoLocal(row?.application_ends_at)} />
          </label>
          <label className={styles.stack}>Kontenjan
            <input name="capacity" type="number" min={1} defaultValue={text(row?.capacity)} />
            <span className="glass-muted">Şimdilik sınır koymaz</span>
          </label>
          <label className={styles.stack}>Kapak yolu<input name="cover_path" defaultValue={text(row?.cover_path)} /></label>
          <label className={styles.stack}>Çevrimiçi
            <select name="is_online" defaultValue={row?.is_online === true || row?.is_online === 1 ? "1" : "0"}>
              <option value="0">Hayır</option>
              <option value="1">Evet</option>
            </select>
          </label>
          <label className={styles.stack}>Çevrimiçi bağlantı
            <input name="online_url" defaultValue={text(row?.online_url)} />
            <FieldError message={errors.onlineUrl} />
          </label>
          <label className={styles.stack}>{"Web'de göster"}
            <select name="show_on_web" defaultValue={row?.show_on_web === true || row?.show_on_web === 1 ? "1" : "0"}>
              <option value="0">Hayır</option>
              <option value="1">Evet</option>
            </select>
          </label>
        </div>
        <label className={styles.stack}>Açıklama (TR)
          <textarea name="description" rows={3} defaultValue={localeText(row?.description)} />
        </label>
        <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
      </form>
    </FormSheet>
  );
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function textLocale(value: unknown, locale: string): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const textValue = (value as Record<string, unknown>)[locale];
  return typeof textValue === "string" ? textValue : "";
}
