"use client";

import { useState, type FormEvent } from "react";

import { EmptyState, ErrorNote, FilterBar } from "@/components/portal/common";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { DeleteConfirm, FormSheet, Notice, Pager } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { listQuery, localeText, videoUrlError } from "@/lib/education";

const FILTERS = { category_id: "", language: "", is_active: "", q: "" };

export function VideosPanel({ canWrite, notice }: { canWrite: boolean; notice: (message: string) => void }) {
  const categories = useEducationList("education-video-categories?per_page=100");
  return (
    <FilterBar filterKey="egitim-video" defaults={FILTERS}>
      {({ values, setValues }) => (
        <VideoList filters={values} setValues={setValues} categories={categories.rows} canWrite={canWrite} notice={notice} />
      )}
    </FilterBar>
  );
}

function VideoList({
  filters,
  setValues,
  categories,
  canWrite,
  notice,
}: {
  filters: typeof FILTERS;
  setValues: (next: typeof FILTERS) => void;
  categories: EducationRow[];
  canWrite: boolean;
  notice: (message: string) => void;
}) {
  const [page, setPage] = useState(1);
  const list = useEducationList(`education-videos?${listQuery(filters, page)}`);
  const [open, setOpen] = useState(false);
  const [row, setRow] = useState<EducationRow | null>(null);
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [banner, setBanner] = useState({ message: "", error: false });
  const [fieldError, setFieldError] = useState("");
  const [busy, setBusy] = useState(false);

  function tell(message: string, error = false) {
    setBanner({ message, error });
    notice(message);
  }

  function setFilter(key: keyof typeof FILTERS, value: string) {
    setValues({ ...filters, [key]: value });
    setPage(1);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const videoUrl = String(form.get("video_url") ?? "").trim();
    const urlError = videoUrlError(videoUrl);
    if (!title || urlError) {
      const message = !title ? "Başlık (TR) gerekli." : urlError || "Video adresi geçersiz.";
      setFieldError(message);
      tell(message, true);
      return;
    }
    setFieldError("");
    setBusy(true);
    try {
      await educationCall(row ? `education-videos/${row.id}` : "education-videos", {
        method: row ? "PUT" : "POST",
        body: {
          title: {
            ...(row?.title && typeof row.title === "object" && !Array.isArray(row.title) ? row.title as Record<string, string> : {}),
            tr: title,
          },
          video_url: videoUrl,
          language: String(form.get("language") || "tr"),
          category_id: String(form.get("category_id") || ""),
          is_active: form.get("is_active") === "1",
          position: Number(form.get("position") || 0),
        },
      });
      tell("Video kaydedildi.");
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
    <>
      <div className={styles.fields}>
        <label className={styles.stack}>Kategori
          <select value={filters.category_id} onChange={(event) => setFilter("category_id", event.target.value)}>
            <option value="">Tümü</option>
            {categories.map((item) => <option key={String(item.id)} value={String(item.id)}>{localeText(item.name)}</option>)}
          </select>
        </label>
        <label className={styles.stack}>Dil
          <select value={filters.language} onChange={(event) => setFilter("language", event.target.value)}>
            <option value="">Tümü</option>
            {["tr", "en", "ru", "ar", "de"].map((language) => <option key={language} value={language}>{language}</option>)}
          </select>
        </label>
        <label className={styles.stack}>Durum
          <select value={filters.is_active} onChange={(event) => setFilter("is_active", event.target.value)}>
            <option value="">Tümü</option>
            <option value="1">Aktif</option>
            <option value="0">Pasif</option>
          </select>
        </label>
        <label className={styles.stack}>Ara<input value={filters.q} onChange={(event) => setFilter("q", event.target.value)} /></label>
      </div>
      {canWrite ? <button className="glass-btn" type="button" onClick={() => { setRow(null); setOpen(true); }}>Yeni video</button> : null}
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Video yok." /> : null}
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead><tr><th>Başlık</th><th>Dil</th><th>Adres</th><th>Durum</th><th>İşlem</th></tr></thead>
            <tbody>
              {list.rows.map((item) => (
                <tr key={String(item.id)}>
                  <td data-label="Başlık">{localeText(item.title)}</td>
                  <td data-label="Dil">{text(item.language)}</td>
                  <td data-label="Adres">{text(item.video_url)}</td>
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
      <Pager page={page} total={list.meta.total} perPage={list.meta.perPage} onPage={setPage} />
      <FormSheet open={open} title={row ? "Videoyu düzenle" : "Yeni video"} onClose={() => setOpen(false)}>
        <form className="glass-form" onSubmit={(event) => void save(event)}>
          {fieldError ? <p className={styles.lock}>{fieldError}</p> : null}
          <div className={styles.fields}>
            <label className={styles.stack}>Başlık (TR)<input name="title" defaultValue={localeText(row?.title)} /></label>
            <label className={styles.stack}>Video adresi<input name="video_url" defaultValue={text(row?.video_url)} placeholder="https://" /></label>
            <label className={styles.stack}>Dil
              <select name="language" defaultValue={text(row?.language) || "tr"}>
                {["tr", "en", "ru", "ar", "de"].map((language) => <option key={language} value={language}>{language}</option>)}
              </select>
            </label>
            <label className={styles.stack}>Kategori
              <select name="category_id" defaultValue={text(row?.category_id)}>
                <option value="">Yok</option>
                {categories.map((item) => <option key={String(item.id)} value={String(item.id)}>{localeText(item.name)}</option>)}
              </select>
            </label>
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
        message="Video silinecek."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`education-videos/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Video silindi.");
              setRemove(null);
              list.reload();
            })
            .catch((reason) => tell(failureText(reason), true))
            .finally(() => setBusy(false));
        }}
      />
    </>
  );
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
