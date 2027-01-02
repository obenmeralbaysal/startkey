"use client";

import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, FileText, Star, Trash2, UploadCloud } from "lucide-react";

import { officeCall, rows, type OfficeRecord } from "@/components/portal/office/api";
import { RemoteState, useRemote } from "@/components/portal/office/portfolio-detail/shared";
import { useOffice } from "@/components/portal/office/ui";
import { isWatermarkedImage, WatermarkBadge } from "@/components/portal/office/watermark";
import { MEDIA_ACCEPT, mediaFileError, moveMedia } from "@/lib/portfolio-actions";
import { detailMedia, type DetailMedia } from "@/lib/portfolio-detail";

import styles from "./actions.module.css";

export function MediaManager({ id, portfolio, editable, onSaved }: { id: string; portfolio: OfficeRecord; editable: boolean; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const media = useRemote("portfolios/" + id + "/media");
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const list = detailMedia(rows(media.data));
  const coverId = list.find((m) => m.cover)?.id ?? list[0]?.id;

  async function run(task: () => Promise<void>) {
    if (busy || !editable) return;
    setBusy(true);
    setErrors([]);
    try {
      await task();
    } catch (error) {
      setErrors((current) => [...current, error instanceof Error ? error.message : "İşlem tamamlanamadı."]);
    } finally {
      setBusy(false);
      setProgress("");
      media.reload();
      onSaved();
    }
  }

  function upload(selected: File[]) {
    if (!editable || busy || selected.length === 0) return;
    const invalid = selected.flatMap((file) => { const e = mediaFileError(file); return e ? [e] : []; });
    const valid = selected.filter((file) => mediaFileError(file) === null);
    void run(async () => {
      const failed = [...invalid];
      let done = 0;
      for (let i = 0; i < valid.length; i++) {
        setProgress("Yükleniyor: " + (i + 1) + " / " + valid.length);
        const form = new FormData();
        form.append("files[]", valid[i]);
        try {
          await officeCall("portfolios/" + id + "/media", officeId, { method: "POST", form });
          done++;
        } catch (error) {
          failed.push(valid[i].name + ": " + (error instanceof Error ? error.message : "yüklenemedi."));
        }
      }
      if (done > 0) notice(done + " dosya yüklendi.");
      setErrors(failed);
      if (input.current) input.current.value = "";
    });
  }

  function reorder(from: number, to: number) {
    if (to < 0 || to >= list.length || from === to) return;
    const next = moveMedia(list, from, to);
    void run(async () => {
      await officeCall("portfolios/" + id + "/media/reorder", officeId, {
        method: "POST",
        body: { items: next.map((m, position) => ({ id: Number(m.id), position })) },
      });
      notice("Medya sırası kaydedildi.");
    });
  }

  function showcase(m: DetailMedia) {
    void run(async () => {
      await officeCall("portfolios/" + id + "/media/" + m.id + "/showcase", officeId, { method: "POST" });
      notice("Vitrin görseli değiştirildi.");
    });
  }

  function remove(m: DetailMedia) {
    if (!window.confirm("Bu medyayı silmek istediğinize emin misiniz?")) return;
    void run(async () => {
      await officeCall("portfolios/" + id + "/media/" + m.id, officeId, { method: "DELETE" });
      notice("Medya silindi.");
    });
  }

  const lapsed = portfolio.eids_status !== "exempt" && (portfolio.eids_status === "expired" || portfolio.eids_expired === true || portfolio.eids_expired === 1);

  return (
    <div className={styles.stack} data-screen="office-media">
      {lapsed ? <p className="glass-notice" role="status">Görsel yükleyebilirsiniz. Yayın yeni EİDS onayından sonra açılır.</p> : null}
      {editable ? (
        <div
          className={styles.drop}
          data-dragging={dragging ? "true" : undefined}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); upload(Array.from(event.dataTransfer.files)); }}
        >
          <UploadCloud size={30} aria-hidden="true" />
          <strong>Fotoğraf ve videolarınızı buraya sürükleyin</strong>
          <p className="glass-muted">JPG, PNG, WEBP, MP4 veya PDF. Her dosya en fazla 20 MB.</p>
          <div className={styles.picker}>
            <label className={styles.pickButton} htmlFor={inputId}>Dosya seç</label>
            <input ref={input} id={inputId} className={styles.hiddenInput} type="file" multiple accept={MEDIA_ACCEPT} disabled={busy} onChange={(event) => upload(Array.from(event.target.files ?? []))} />
            <span className={styles.fileName} role="status">{progress || (input.current?.files?.length ? input.current.files.length + " dosya seçildi" : "Dosya seçilmedi")}</span>
          </div>
        </div>
      ) : <p className="glass-muted">Bu portföyün medyasını değiştirme yetkiniz yok veya portföy kilitli.</p>}
      {errors.length > 0 ? <div className="glass-notice" data-tone="error" role="alert">{errors.map((e) => <p key={e}>{e}</p>)}</div> : null}
      <RemoteState remote={media} empty="Bu portföyde henüz görsel yok." isEmpty={list.length === 0} />
      {list.length > 0 ? (
        <ul className={styles.mediaGrid}>
          {list.map((m, index) => (
            <li key={m.id} className={styles.mediaItem} data-cover={m.id === coverId ? "true" : undefined}
              onDragOver={(event) => { if (editable) event.preventDefault(); }}
              onDrop={(event) => {
                const from = event.dataTransfer.getData("application/x-startkey-media");
                if (from === "") return;
                event.preventDefault();
                reorder(Number(from), index);
              }}>
              <div className={styles.mediaPreview} draggable={editable && !busy} onDragStart={(event) => event.dataTransfer.setData("application/x-startkey-media", String(index))}>
                {m.kind === "image" ? <img src={m.url} alt={"Portföy görseli " + (index + 1)} /> :
                  m.kind === "video" ? <video src={m.url} controls preload="metadata" /> :
                  <a href={m.url} target="_blank" rel="noopener noreferrer"><FileText size={32} aria-hidden="true" />Ek dosya</a>}
                <span className={styles.order}>{index + 1}</span>
                {m.id === coverId ? <span className={styles.cover}><Star size={13} aria-hidden="true" />Vitrin</span> : null}
                <WatermarkBadge flagged={isWatermarkedImage(m.source)} compact />
              </div>
              {editable ? (
                <div className={styles.mediaTools}>
                  <button type="button" className={styles.icon} disabled={busy || index === 0} onClick={() => reorder(index, index - 1)} aria-label={(index + 1) + ". medyayı öne al"}><ArrowUp size={16} /></button>
                  <button type="button" className={styles.icon} disabled={busy || index === list.length - 1} onClick={() => reorder(index, index + 1)} aria-label={(index + 1) + ". medyayı arkaya al"}><ArrowDown size={16} /></button>
                  <button type="button" className={styles.icon} disabled={busy || m.id === coverId} onClick={() => showcase(m)} aria-label={(index + 1) + ". medyayı vitrin yap"} aria-pressed={m.id === coverId}><Star size={16} /></button>
                  <button type="button" className={styles.icon} disabled={busy} onClick={() => remove(m)} aria-label={(index + 1) + ". medyayı sil"}><Trash2 size={16} /></button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
