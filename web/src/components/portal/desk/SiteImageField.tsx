"use client";

import { useEffect, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/portal/office/ui";
import { useToast } from "@/components/portal/shell";
import { SITE_IMAGE_ACCEPT, siteImageError } from "@/lib/site-image";

type Props = {
  label: string;
  uploadUrl: string;
  fieldName: "logo" | "photo";
  previewUrl: string | null;
  hasImage: boolean;
  readOnly?: boolean;
  onChanged?: () => void;
};

export function SiteImageField({
  label,
  uploadUrl,
  fieldName,
  previewUrl,
  hasImage,
  readOnly = false,
  onChanged,
}: Props) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [localUrl]);

  const shown = localUrl || previewUrl;

  function pick() {
    if (readOnly || busy) return;
    inputRef.current?.click();
  }

  function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    const error = siteImageError(file);
    if (error) {
      toast(error, "error");
      return;
    }
    if (hasImage || localUrl) {
      setPendingFile(file);
      setConfirmReplace(true);
      return;
    }
    void upload(file);
  }

  async function upload(file: File) {
    const error = siteImageError(file);
    if (error) {
      toast(error, "error");
      setConfirmReplace(false);
      setPendingFile(null);
      return;
    }
    if (busy) return;
    setBusy(true);
    const body = new FormData();
    body.append(fieldName, file);
    const response = await fetch(uploadUrl, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
      body,
    });
    const payload = await response.json().catch(() => ({}));
    toast(payload.message || (response.ok ? "Görsel kaydedildi." : "Görsel kaydedilemedi."), response.ok ? "info" : "error");
    setBusy(false);
    setConfirmReplace(false);
    setPendingFile(null);
    if (!response.ok) return;
    if (localUrl) URL.revokeObjectURL(localUrl);
    setLocalUrl(URL.createObjectURL(file));
    onChanged?.();
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    const response = await fetch(uploadUrl, {
      method: "DELETE",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const payload = await response.json().catch(() => ({}));
    toast(payload.message || (response.ok ? "Görsel kaldırıldı." : "Görsel kaldırılamadı."), response.ok ? "info" : "error");
    setBusy(false);
    setConfirmRemove(false);
    if (!response.ok) return;
    if (localUrl) URL.revokeObjectURL(localUrl);
    setLocalUrl(null);
    onChanged?.();
  }

  return (
    <div className="glass-section" data-screen="site-image-field">
      <h4>{label}</h4>
      {shown ? (
        <img src={shown} alt={label} width={120} height={120} style={{ objectFit: "cover", borderRadius: 12 }} />
      ) : (
        <p className="glass-muted">Henüz görsel yok.</p>
      )}
      {readOnly ? null : (
        <div className="glass-actions">
          <input ref={inputRef} type="file" accept={SITE_IMAGE_ACCEPT} hidden onChange={onFile} />
          <button className="glass-btn-lite" type="button" disabled={busy} onClick={pick}>
            {hasImage || localUrl ? "Değiştir" : "Görsel ekle"}
          </button>
          {hasImage || localUrl ? (
            <button className="glass-btn-lite" type="button" disabled={busy} onClick={() => setConfirmRemove(true)}>
              Kaldır
            </button>
          ) : null}
        </div>
      )}
      <ConfirmDialog
        open={confirmReplace}
        title="Görsel değişsin mi?"
        message="Yayındaki görsel yeni dosyayla değişecek."
        confirmLabel={busy ? "Kaydediliyor…" : "Değiştir"}
        onCancel={() => { if (!busy) { setConfirmReplace(false); setPendingFile(null); } }}
        onConfirm={() => { if (pendingFile) void upload(pendingFile); }}
      />
      <ConfirmDialog
        open={confirmRemove}
        title="Görsel kaldırılsın mı?"
        message="Görsel siteden de kalkar."
        confirmLabel={busy ? "Kaldırılıyor…" : "Kaldır"}
        onCancel={() => { if (!busy) setConfirmRemove(false); }}
        onConfirm={() => { void remove(); }}
      />
    </div>
  );
}
