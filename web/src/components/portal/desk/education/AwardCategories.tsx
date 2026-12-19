"use client";

import { useState, type FormEvent } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { DeleteConfirm, FormSheet, Notice } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { CALC_RULES, localeText } from "@/lib/education";

export function AwardCategories({ canWrite, notice }: { canWrite: boolean; notice: (message: string) => void }) {
  const list = useEducationList("award-categories?per_page=100");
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
      await educationCall(row ? `award-categories/${row.id}` : "award-categories", {
        method: row ? "PUT" : "POST",
        body: {
          name: {
            ...(row?.name && typeof row.name === "object" && !Array.isArray(row.name) ? row.name as Record<string, string> : {}),
            tr: name,
          },
          award_type: String(form.get("award_type") || "office"),
          calc_type: String(form.get("calc_type") || "top_gci"),
          transaction_type: String(form.get("transaction_type") ?? "").trim(),
          position: Number(form.get("position") || 0),
          is_active: form.get("is_active") === "1",
        },
      });
      tell("Ödül kategorisi kaydedildi.");
      setOpen(false);
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.screen}>
      {canWrite ? <button className="glass-btn" type="button" onClick={() => { setRow(null); setOpen(true); }}>Yeni kategori</button> : null}
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Ödül kategorisi yok." /> : null}
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead><tr><th>Ad</th><th>Tür</th><th>Kural</th><th>Durum</th><th>İşlem</th></tr></thead>
            <tbody>
              {list.rows.map((item) => (
                <tr key={String(item.id)}>
                  <td data-label="Ad">{localeText(item.name)}</td>
                  <td data-label="Tür">{item.award_type === "agent" ? "Danışman" : "Ofis"}</td>
                  <td data-label="Kural">{CALC_RULES.find((rule) => rule.id === item.calc_type)?.label ?? text(item.calc_type)}</td>
                  <td data-label="Durum">{item.is_active === false ? "Pasif" : "Aktif"}</td>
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
            <label className={styles.stack}>Tür
              <select name="award_type" defaultValue={text(row?.award_type) || "office"}>
                <option value="office">Ofis</option>
                <option value="agent">Danışman</option>
              </select>
            </label>
            <label className={styles.stack}>Kural
              <select name="calc_type" defaultValue={text(row?.calc_type) || "top_gci"}>
                {CALC_RULES.map((rule) => <option key={rule.id} value={rule.id}>{rule.label}</option>)}
              </select>
            </label>
            <label className={styles.stack}>İşlem türü<input name="transaction_type" defaultValue={text(row?.transaction_type)} /></label>
            <label className={styles.stack}>Sıra<input name="position" type="number" min={0} defaultValue={text(row?.position) || "0"} /></label>
            <label className={styles.stack}>Durum
              <select name="is_active" defaultValue={row?.is_active === false ? "0" : "1"}>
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
        message="Ödül kategorisi silinecek."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`award-categories/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Ödül kategorisi silindi.");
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
