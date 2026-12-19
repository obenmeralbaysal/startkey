"use client";

import { useState, type FormEvent } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { DeleteConfirm, FormSheet, Notice, Pager } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { isManualPeriodLock, listQuery, localeText } from "@/lib/education";

export function RankingsPanel({
  metric,
  canWrite,
  isAdmin,
  notice,
}: {
  metric: "ciro" | "islem";
  canWrite: boolean;
  isAdmin: boolean;
  notice: (message: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [scope, setScope] = useState("");
  const [formScope, setFormScope] = useState("brand");
  const [formClub, setFormClub] = useState("");
  const list = useEducationList(`ranking-titles?${listQuery({ scope, q: "" }, page, { metric })}`);
  const clubs = useEducationList("clubs?per_page=100");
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
    const nextScope = String(form.get("scope") || "brand");
    const clubId = String(form.get("club_id") ?? "").trim();
    if (!name) {
      tell("Başlık (TR) gerekli.", true);
      return;
    }
    if (nextScope === "club" && !clubId) {
      tell("Kulüp seçin.", true);
      return;
    }
    setBusy(true);
    try {
      await educationCall(row ? `ranking-titles/${row.id}` : "ranking-titles", {
        method: row ? "PUT" : "POST",
        body: {
          name: {
            ...(row?.name && typeof row.name === "object" && !Array.isArray(row.name) ? row.name as Record<string, string> : {}),
            tr: name,
          },
          metric,
          scope: nextScope,
          club_id: clubId,
          listing_type: String(form.get("listing_type") ?? "").trim(),
          transaction_type: String(form.get("transaction_type") ?? "").trim(),
          period: "yearly",
          rank_count: Number(form.get("rank_count") || 25),
          show_on_web: form.get("show_on_web") === "1",
          is_active: form.get("is_active") === "1",
        },
      });
      tell("Sıralama kaydedildi.");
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
      <div className={styles.fields}>
        <label className={styles.stack}>Kapsam
          <select value={scope} onChange={(event) => { setScope(event.target.value); setPage(1); }}>
            <option value="">Tümü</option>
            <option value="brand">Marka</option>
            <option value="club">Kulüp</option>
          </select>
        </label>
      </div>
      {canWrite ? <button className="glass-btn" type="button" onClick={() => { setRow(null); setFormScope("brand"); setFormClub(""); setOpen(true); }}>Yeni sıralama</button> : null}
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Sıralama başlığı yok." /> : null}
      <p className="glass-muted">Bu sürümde yalnız başlık ayarı yapılır; dereceler henüz hesaplanmaz.</p>
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead><tr><th>Başlık</th><th>Kapsam</th><th>Adet</th><th>Web</th><th>İşlem</th></tr></thead>
            <tbody>
              {list.rows.map((item) => {
                const locked = isManualPeriodLock(item);
                const ranks = Array.isArray(item.ranks) ? item.ranks : null;
                return (
                  <tr key={String(item.id)}>
                    <td data-label="Başlık">
                      {localeText(item.name)}
                      {ranks && ranks.length > 0 ? <p className="glass-muted">{`${ranks.length} derece`}</p> : null}
                    </td>
                    <td data-label="Kapsam">{item.scope === "club" ? "Kulüp" : "Marka"}</td>
                    <td data-label="Adet">{text(item.rank_count) || "25"}</td>
                    <td data-label="Web">{item.show_on_web === true || item.show_on_web === 1 ? "Evet" : "Hayır"}</td>
                    <td data-label="İşlem">
                      {locked ? <p className={styles.lock}>Geçmiş dönem kilitli</p> : null}
                      <div className={styles.actions}>
                        {canWrite && !locked ? (
                          <>
                            <button className="glass-btn-lite" type="button" onClick={() => { setRow(item); setFormScope(text(item.scope) || "brand"); setFormClub(text(item.club_id)); setOpen(true); }}>Düzenle</button>
                            <button className="glass-btn-lite" type="button" onClick={() => void toggleWeb(item)}>{"Web'de göster"}</button>
                            <button className="glass-btn-danger" type="button" onClick={() => setRemove(item)}>Sil</button>
                          </>
                        ) : null}
                        {locked && isAdmin ? <button className="glass-btn-lite" type="button" onClick={() => void unlock(item)}>Kilidi aç</button> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager page={page} total={list.meta.total} perPage={list.meta.perPage} onPage={setPage} />
      <FormSheet open={open} title={row ? "Sıralamayı düzenle" : "Yeni sıralama"} onClose={() => setOpen(false)}>
        <form className="glass-form" onSubmit={(event) => void save(event)}>
          <div className={styles.fields}>
            <label className={styles.stack}>Başlık (TR)<input name="name" defaultValue={localeText(row?.name)} /></label>
            <label className={styles.stack}>Kapsam
              <select name="scope" value={formScope} onChange={(event) => setFormScope(event.target.value)}>
                <option value="brand">Marka</option>
                <option value="club">Kulüp</option>
              </select>
            </label>
            <label className={styles.stack}>Kulüp
              <select name="club_id" value={formClub} onChange={(event) => setFormClub(event.target.value)}>
                <option value="">Kulüp seçin</option>
                {clubs.rows.map((club) => (
                  <option key={String(club.id)} value={String(club.id)}>{localeText(club.name) || text(club.id)}</option>
                ))}
              </select>
            </label>
            <label className={styles.stack}>İlan türü<input name="listing_type" defaultValue={text(row?.listing_type)} /></label>
            <label className={styles.stack}>İşlem türü<input name="transaction_type" defaultValue={text(row?.transaction_type)} /></label>
            <label className={styles.stack}>Sıra adedi<input name="rank_count" type="number" min={1} max={100} defaultValue={text(row?.rank_count) || "25"} /></label>
            <label className={styles.stack}>{"Web'de göster"}
              <select name="show_on_web" defaultValue={flag(row?.show_on_web)}>
                <option value="0">Hayır</option>
                <option value="1">Evet</option>
              </select>
            </label>
            <label className={styles.stack}>Durum
              <select name="is_active" defaultValue={row?.is_active === false ? "0" : "1"}>
                <option value="1">Aktif</option>
                <option value="0">Pasif</option>
              </select>
            </label>
          </div>
          <p className="glass-muted">Dönem yıllık. Derece hesabı bu ekranda yapılmaz.</p>
          <button className="glass-btn" type="submit" disabled={busy || (row ? isManualPeriodLock(row) : false)}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
        </form>
      </FormSheet>
      <DeleteConfirm
        open={remove !== null}
        busy={busy}
        message="Sıralama başlığı silinecek."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`ranking-titles/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Sıralama silindi.");
              setRemove(null);
              list.reload();
            })
            .catch((reason) => tell(failureText(reason), true))
            .finally(() => setBusy(false));
        }}
      />
    </section>
  );

  async function toggleWeb(item: EducationRow) {
    const next = !(item.show_on_web === true || item.show_on_web === 1);
    try {
      await educationCall(`ranking-titles/${item.id}`, { method: "PUT", body: { show_on_web: next } });
      tell(next ? "Web'de göster açıldı." : "Web'de göster kapatıldı.");
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    }
  }

  async function unlock(item: EducationRow) {
    try {
      await educationCall(`ranking-titles/${item.id}`, { method: "PUT", body: { period_locked: false } });
      tell("Kilit açıldı.");
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    }
  }
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function flag(value: unknown): string {
  return value === true || value === 1 ? "1" : "0";
}
