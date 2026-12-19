"use client";

import { useState, type FormEvent } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { DeleteConfirm, FormSheet, Notice } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { localeText } from "@/lib/education";

export function CategoriesPanel({ canWrite, notice }: { canWrite: boolean; notice: (message: string) => void }) {
  const list = useEducationList("education-video-categories?per_page=100");
  const [open, setOpen] = useState(false);
  const [row, setRow] = useState<EducationRow | null>(null);
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [banner, setBanner] = useState({ message: "", error: false });
  const [busy, setBusy] = useState(false);

  function tell(message: string, error = false) {
    setBanner({ message, error });
    notice(message);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) {
      tell("Kategori adı (TR) gerekli.", true);
      return;
    }
    setBusy(true);
    try {
      await educationCall(row ? `education-video-categories/${row.id}` : "education-video-categories", {
        method: row ? "PUT" : "POST",
        body: {
          name: {
            ...(row?.name && typeof row.name === "object" && !Array.isArray(row.name) ? row.name as Record<string, string> : {}),
            tr: name,
          },
          position: Number(form.get("position") || 0),
          is_active: form.get("is_active") === "1",
        },
      });
      tell("Kategori kaydedildi.");
      setOpen(false);
      setRow(null);
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.screen}>
      <div className={styles.actions}>
        {canWrite ? <button className="glass-btn" type="button" onClick={() => { setRow(null); setOpen(true); }}>Yeni kategori</button> : null}
      </div>
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Kategori yok." /> : null}
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead><tr><th>Ad</th><th>Sıra</th><th>Durum</th><th>İşlem</th></tr></thead>
            <tbody>
              {list.rows.map((item) => (
                <tr key={String(item.id)}>
                  <td data-label="Ad">{localeText(item.name)}</td>
                  <td data-label="Sıra">{text(item.position) || "0"}</td>
                  <td data-label="Durum">{item.is_active === false || item.is_active === 0 ? "Pasif" : "Aktif"}</td>
                  <td data-label="İşlem">
                    {canWrite ? (
                      <div className={styles.actions}>
                        <button className="glass-btn-lite" type="button" onClick={() => { setRow(item); setOpen(true); }}>Düzenle</button>
                        <button className="glass-btn-danger" type="button" onClick={() => setRemove(item)}>Sil</button>
                      </div>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <FormSheet open={open} title={row ? "Kategoriyi düzenle" : "Yeni kategori"} onClose={() => setOpen(false)}>
        <form className="glass-form" onSubmit={(event) => void save(event)}>
          <div className={styles.fields}>
            <label className={styles.stack}>Ad (TR)<input name="name" defaultValue={localeText(row?.name)} /></label>
            <label className={styles.stack}>Sıra<input name="position" type="number" min={0} defaultValue={text(row?.position) || "0"} /></label>
            <label className={styles.stack}>Durum
              <select name="is_active" defaultValue={row?.is_active === false || row?.is_active === 0 ? "0" : "1"}>
                <option value="1">Aktif</option>
                <option value="0">Pasif</option>
              </select>
            </label>
          </div>
          <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
        </form>
      </FormSheet>
      <DeleteConfirm
        open={remove !== null}
        busy={busy}
        message="Kategori silinecek. Video bağlıysa işlem durur."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`education-video-categories/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Kategori silindi.");
              setRemove(null);
              list.reload();
            })
            .catch((reason) => tell(failureText(reason), true))
            .finally(() => setBusy(false));
        }}
      />
    </section>
  );
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
