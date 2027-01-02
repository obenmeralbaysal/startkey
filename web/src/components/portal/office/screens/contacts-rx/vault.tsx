"use client";

import { FileText, Image as ImageIcon, Lock, Trash2, Upload, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { DOCUMENT_CATEGORIES, documentFileError, formatFileSize, isRow, str, type Row } from "@/lib/contacts-screen";

import styles from "./contacts.module.css";

async function fetchBlob(path: string, officeId: number): Promise<Blob> {
  const response = await fetch("/api/v1/portal/office/" + path, { credentials: "include", cache: "no-store", headers: { "X-Portal-Office": String(officeId) } });
  const type = (response.headers.get("Content-Type") ?? "").toLowerCase();
  if (!response.ok || type.includes("json")) {
    const payload = (await response.json().catch(() => null)) as unknown;
    throw new Error((isRow(payload) ? str(payload.message) : "") || "Evrak açılamadı");
  }
  return response.blob();
}

export function DocumentVault({ contactId }: { contactId: number }) {
  const { officeId, notice } = useOffice();
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState("identity");
  const [kvkk, setKvkk] = useState(true);
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await officeCall("contacts/" + contactId + "/documents", officeId);
      const data = (payload as Row).data;
      const list = isRow(data) && Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : [];
      setItems(list.filter(isRow));
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Evraklar yüklenemedi"));
    } finally {
      setLoading(false);
    }
  }, [contactId, officeId, notice]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;
    if (!kvkk) { notice("KVKK onayı olmadan kimlik/evrak yüklenemez."); return; }
    const bad = list.map(documentFileError).filter(Boolean);
    if (bad.length) { notice(bad.join(" ")); return; }
    setUploading(true);
    try {
      for (const file of list) {
        const form = new FormData();
        form.append("file", file);
        form.append("category", category);
        form.append("kvkk_consent", kvkk ? "1" : "0");
        await officeCall("contacts/" + contactId + "/documents", officeId, { method: "POST", form });
      }
      notice("Evrak kasaya eklendi");
      await load();
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Yükleme başarısız"));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function open(doc: Row) {
    try {
      const blob = await fetchBlob("contacts/documents/" + String(doc.id) + "/download", officeId);
      const url = URL.createObjectURL(blob);
      if (doc.is_image === true) {
        if (preview?.url) URL.revokeObjectURL(preview.url);
        setPreview({ url, name: str(doc.file_name) });
      } else {
        window.open(url, "_blank", "noopener");
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Evrak açılamadı"));
    }
  }

  async function remove(doc: Row) {
    if (!window.confirm("“" + str(doc.file_name) + "” silinsin mi?")) return;
    try {
      await officeCall("contacts/documents/" + String(doc.id), officeId, { method: "DELETE" });
      notice("Evrak silindi");
      setItems((current) => current.filter((i) => i.id !== doc.id));
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Silinemedi"));
    }
  }

  return (
    <div className={styles.formGrid}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Lock size={18} aria-hidden="true" />
        <h3 style={{ margin: 0, fontSize: 14 }}>🔒 Evrak & Fotoğraf Kasası</h3>
      </div>
      <p className={styles.hint}>
        Kimlik, vekaletname ve gelir belgesi gibi KVKK kapsamındaki dosyalar özel depoda tutulur.
        Doğrudan public URL ile erişilemez; yalnız oturumunuz ve ofis yetkinizle açılır.
      </p>
      <div className={styles.pair}>
        <label className={styles.field}>Kategori
          <select data-ui="" value={category} onChange={(e) => setCategory(e.target.value)}>
            {DOCUMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
        <label className={styles.check} style={{ alignSelf: "end", minHeight: 44, alignItems: "center" }}>
          <input data-ui="" type="checkbox" checked={kvkk} onChange={(e) => setKvkk(e.target.checked)} />
          Müvekkil KVKK saklama onayını verdi
        </label>
      </div>
      <div
        className={styles.drop}
        data-over={over ? "true" : "false"}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files?.length) void upload(e.dataTransfer.files); }}
      >
        <Upload size={22} aria-hidden="true" />
        <p style={{ margin: 0, fontWeight: 600 }}>Sürükle-bırak veya dosya seç</p>
        <p className={styles.muted}>PDF, JPEG, PNG, WebP · max 10 MB</p>
        <button type="button" className={styles.secondary} disabled={uploading} onClick={() => inputRef.current?.click()}>{uploading ? "Yükleniyor…" : "Dosya Seç"}</button>
        <input data-ui="" ref={inputRef} type="file" accept=".pdf,image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => e.target.files && void upload(e.target.files)} />
      </div>
      {loading ? <p className={styles.muted}>Yükleniyor…</p> : items.length === 0 ? <p className={styles.muted}>Henüz evrak yok.</p> : (
        <ul className={styles.docList}>
          {items.map((doc) => (
            <li key={String(doc.id)} className={styles.docItem}>
              <button type="button" className={styles.docOpen} onClick={() => { void open(doc); }}>
                <span className={styles.menuIcon}>{doc.is_pdf === true ? <FileText size={20} aria-hidden="true" /> : <ImageIcon size={20} aria-hidden="true" />}</span>
                <span className={styles.docText}>
                  <strong>{str(doc.file_name)}</strong>
                  <span className={styles.muted}>{str(doc.category_label)} · {formatFileSize(doc.file_size)}</span>
                </span>
                <span className={styles.kvkk}>🔒 KVKK Korumalı</span>
              </button>
              <button type="button" className={styles.smallBtn} title="Sil" aria-label={"Sil: " + str(doc.file_name)} onClick={() => { void remove(doc); }}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {preview ? (
        <div role="dialog" aria-modal="true" aria-label={preview.name} onClick={() => setPreview(null)} style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: 16, maxWidth: "90vw" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
              <p style={{ margin: 0, fontWeight: 700 }}>{preview.name}</p>
              <button type="button" className={styles.smallBtn} aria-label="Kapat" onClick={() => setPreview(null)}><X size={20} aria-hidden="true" /></button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt={preview.name} className={styles.preview} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
