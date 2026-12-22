'use client';

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { officeCall, OfficeError } from "@/components/portal/office/api";
import { advisorExportQuery } from "@/lib/advisor-list";
import {
  KVKK_EXPORT_ERROR, KVKK_FIELDS, KVKK_LABELS, KVKK_REVEAL_SECONDS, KVKK_SAVE_ERROR, KVKK_UNSAVED_TEXT, displayBirth, kvkkFileName,
  type AuditRow, type KvkkField,
} from "@/lib/advisor-kvkk";

type MaskedField = { label: string; masked: string | null; filled: boolean };
type MaskedData = {
  user_id: number;
  fields: Record<KvkkField, MaskedField>;
  has_any: boolean;
  updated_at: string | null;
  updated_by_name: string | null;
};
type PlainFields = Record<KvkkField, string | null>;

type AuditMeta = {
  pagination: { page: number; per_page: number; total: number; last_page: number };
  options: { actions: { value: string; label: string }[]; subjects: { id: number; name: string }[] };
};

function errOf(e: unknown): { status: number; message: string; fields: Record<string, string> } {
  if (e instanceof OfficeError) {
    return { status: e.status, message: e.message, fields: Object.fromEntries(Object.entries((e.fields ?? {}) as Record<string, unknown>).map(([k, v]) => [k, Array.isArray(v) ? String(v[0] ?? "") : String(v ?? "")])) };
  }
  return { status: 0, message: "", fields: {} };
}

/** Yetki: yanıt gelene kadar false (yanıp sönme yok). Yetkisiz kullanıcıya hiçbir öğe gösterilmez. */
export function useKvkkAccess(officeId: number | null): boolean {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) setAllowed(false); });
    officeCall("reports/advisors/kvkk/access", officeId)
      .then((res) => { if (!cancelled) setAllowed((res.data as { can_view_kvkk?: boolean } | undefined)?.can_view_kvkk === true); })
      .catch(() => { if (!cancelled) setAllowed(false); });
    return () => { cancelled = true; };
  }, [officeId]);
  return allowed;
}

// ------------------------------------------------------------------ bölüm

export function KvkkSection({ userId, officeId, onOpenHistory }: { userId: number; officeId: number | null; onOpenHistory: (subjectId: number) => void }) {
  const [masked, setMasked] = useState<MaskedData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [plain, setPlain] = useState<PlainFields | null>(null);
  const [left, setLeft] = useState(0);
  const [revealing, setRevealing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState<PlainFields | null>(null);
  const [copied, setCopied] = useState<KvkkField | null>(null);
  const editingRef = useRef(false);
  editingRef.current = editing !== null;

  const loadMasked = useCallback(() => {
    setLoadError(null);
    return (officeCall("reports/advisors/" + userId + "/kvkk", officeId) as unknown as Promise<{ data: MaskedData }>)
      .then((res) => setMasked(res.data))
      .catch((e) => { const x = errOf(e); setMasked(null); setLoadError(x.status === 403 ? "Bu bilgilere erişim yetkiniz yok." : x.message || "Kişisel bilgiler alınamadı. Tekrar deneyin."); });
  }, [userId, officeId]);

  useEffect(() => {
    setPlain(null);
    setEditing(null);
    void loadMasked();
  }, [loadMasked]);

  const hide = useCallback(() => { setPlain(null); setLeft(0); setCopied(null); }, []);

  // Sekme arka plana geçince yeniden maskele.
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "hidden") hide(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [hide]);

  // Geri sayım; çekmece kapanınca bileşen sökülür ve açık değerler bellekten düşer.
  useEffect(() => {
    if (!plain) return;
    const t = window.setInterval(() => {
      setLeft((s) => {
        if (s <= 1) { setPlain(null); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [plain]);

  const reveal = async () => {
    setRevealing(true);
    setActionError(null);
    try {
      const res = await (officeCall("reports/advisors/" + userId + "/kvkk/reveal", officeId, { method: "POST" }) as unknown as Promise<{ data: { fields: PlainFields; expires_in?: number } }>);
      setPlain(res.data.fields);
      setLeft(res.data.expires_in ?? KVKK_REVEAL_SECONDS);
    } catch (e) {
      setActionError(errOf(e).message || "Kişisel bilgiler gösterilemedi. Tekrar deneyin.");
    } finally {
      setRevealing(false);
    }
  };

  const startEdit = async () => {
    setActionError(null);
    try {
      // Düzenleme formu açık değerlerle açılır; «Göster» ile aynı iz yazılır.
      const res = await (officeCall("reports/advisors/" + userId + "/kvkk/reveal", officeId, { method: "POST" }) as unknown as Promise<{ data: { fields: PlainFields } }>);
      const f = { ...res.data.fields };
      f.birth_date = f.birth_date ? displayBirth(f.birth_date) : null;
      hide();
      setEditing(f);
    } catch (e) {
      setActionError(errOf(e).message || "Kişisel bilgiler alınamadı. Tekrar deneyin.");
    }
  };

  const copy = async (f: KvkkField) => {
    const v = plain?.[f];
    if (!v) return;
    try {
      await navigator.clipboard.writeText(f === "birth_date" ? displayBirth(v) : v);
      setCopied(f);
    } catch { /* pano izni yok */ }
  };

  const valueOf = (f: KvkkField): string => {
    if (plain) {
      const v = plain[f];
      return v ? (f === "birth_date" ? displayBirth(v) : v) : "—";
    }
    return masked?.fields[f]?.masked ?? "—";
  };

  return (
    <section className="advk-section" aria-label="Kişisel Bilgiler (KVKK)">
      <style>{KVKK_CSS}</style>
      <div className="advk-head">
        <h4>Kişisel Bilgiler (KVKK)</h4>
        {masked && masked.has_any && !editing ? (
          <div className="advk-actions">
            {plain ? (
              <button type="button" className="adv-btn" onClick={hide}>Gizle · {left} sn sonra gizlenecek</button>
            ) : (
              <button type="button" className="adv-btn" disabled={revealing} onClick={reveal}>{revealing ? "Açılıyor…" : "Göster"}</button>
            )}
            <button type="button" className="adv-btn" onClick={startEdit}>Düzenle</button>
          </div>
        ) : null}
      </div>
      {loadError ? <p role="alert" className="adv-err">{loadError}</p> : null}
      {!masked && !loadError ? <p>Yükleniyor…</p> : null}
      {actionError ? <p role="alert" className="adv-err">{actionError}</p> : null}
      {masked && !editing && !masked.has_any ? (
        <div className="advk-empty">
          <p>Kişisel bilgi girilmemiş.</p>
          <button type="button" className="adv-btn" onClick={startEdit}>Bilgi ekle</button>
        </div>
      ) : null}
      {masked && !editing && masked.has_any ? (
        <dl className="advk-list">
          {KVKK_FIELDS.map((f) => (
            <div key={f} className="advk-row">
              <dt>{KVKK_LABELS[f]}</dt>
              <dd>
                <span>{valueOf(f)}</span>
                {plain && plain[f] ? (
                  <button type="button" className="advk-copy" onClick={() => copy(f)} aria-label={KVKK_LABELS[f] + " kopyala"}>{copied === f ? "Kopyalandı" : "Kopyala"}</button>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {masked && !editing ? (
        <p className="advk-meta">
          {masked.updated_at ? "Son güncelleme: " + masked.updated_at + (masked.updated_by_name ? " · " + masked.updated_by_name : "") + " · " : ""}
          <button type="button" className="adv-link advk-link" onClick={() => onOpenHistory(userId)}>Bu danışmanın erişim geçmişi</button>
        </p>
      ) : null}
      {editing ? (
        <KvkkEditForm
          userId={userId}
          officeId={officeId}
          initial={editing}
          onCancel={() => setEditing(null)}
          onSaved={(data) => { setEditing(null); setMasked(data); hide(); }}
        />
      ) : null}
    </section>
  );
}

function KvkkEditForm({ userId, officeId, initial, onCancel, onSaved }: { userId: number; officeId: number | null; initial: PlainFields; onCancel: () => void; onSaved: (data: MaskedData) => void }) {
  const start = useRef<Record<KvkkField, string>>(Object.fromEntries(KVKK_FIELDS.map((f) => [f, initial[f] ?? ""])) as Record<KvkkField, string>);
  const [form, setForm] = useState<Record<KvkkField, string>>(start.current);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [askLeave, setAskLeave] = useState(false);
  const dirty = KVKK_FIELDS.some((f) => form[f] !== start.current[f]);

  const cancel = () => { if (dirty) setAskLeave(true); else onCancel(); };

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    setErrors({});
    const body: Record<string, string> = {};
    KVKK_FIELDS.forEach((f) => { body[f] = form[f].trim(); });
    try {
      const res = await (officeCall("reports/advisors/" + userId + "/kvkk", officeId, { method: "PUT", body }) as unknown as Promise<{ data: MaskedData }>);
      onSaved(res.data);
    } catch (e) {
      const x = errOf(e);
      if (x.status === 422) {
        setErrors(x.fields);
        if (Object.keys(x.fields).length === 0) setSaveError(KVKK_SAVE_ERROR);
      } else {
        setSaveError(KVKK_SAVE_ERROR);
      }
    } finally {
      setSaving(false);
    }
  };

  const input = (f: KvkkField, extra: Record<string, string | number> = {}) => (
    <label key={f} className={"advk-field" + (f === "address" ? " advk-wide" : "")}>
      <span>{KVKK_LABELS[f]}</span>
      {f === "address" ? (
        <textarea rows={2} value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} {...extra} />
      ) : (
        <input value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} {...extra} />
      )}
      {errors[f] ? <small role="alert" className="adv-err">{errors[f]}</small> : null}
    </label>
  );

  return (
    <div className="advk-form">
      <div className="advk-grid">
        {input("tckn", { inputMode: "numeric", maxLength: 11, autoComplete: "off" })}
        {input("birth_date", { placeholder: "gg.aa.yyyy", inputMode: "numeric", autoComplete: "off" })}
        {input("address", { autoComplete: "off" })}
        {input("province", { autoComplete: "off" })}
        {input("district", { autoComplete: "off" })}
        {input("emergency_name", { autoComplete: "off" })}
        {input("emergency_relation", { autoComplete: "off" })}
        {input("emergency_phone", { inputMode: "tel", autoComplete: "off" })}
        {input("iban", { autoComplete: "off" })}
        {input("bank_name", { autoComplete: "off" })}
        {input("account_holder", { autoComplete: "off" })}
      </div>
      {errors.fields ? <p role="alert" className="adv-err">{errors.fields}</p> : null}
      {saveError ? <p role="alert" className="adv-err">{saveError}</p> : null}
      <div className="advk-actions advk-end">
        <button type="button" className="adv-btn" onClick={cancel} disabled={saving}>Vazgeç</button>
        <button type="button" className="adv-btn adv-primary" onClick={save} disabled={saving}>{saving ? "Kaydediliyor…" : "Kaydet"}</button>
      </div>
      {askLeave && typeof document !== "undefined" ? createPortal(
        <div className="adv-portal advk-modal-bg" role="alertdialog" aria-modal="true" aria-label="Kaydedilmemiş değişiklikler" onClick={() => setAskLeave(false)}>
          <div className="advk-modal" onClick={(e) => e.stopPropagation()}>
            <p>{KVKK_UNSAVED_TEXT}</p>
            <div className="advk-actions advk-end">
              <button type="button" className="adv-btn" onClick={() => setAskLeave(false)}>Vazgeç</button>
              <button type="button" className="adv-btn adv-primary" onClick={() => { setAskLeave(false); onCancel(); }}>Çık</button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ indirme onayı

export function KvkkExportButton({ filters, total, officeId }: { filters: Record<string, string>; total: number; officeId: number | null }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/portal/office/reports/advisors/kvkk/export?" + advisorExportQuery(filters), {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ...(officeId ? { "X-Portal-Office": String(officeId) } : {}) },
      });
      if (!response.ok) throw new Error("export");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = kvkkFileName(new Date());
      link.click();
      URL.revokeObjectURL(url);
      setOpen(false);
    } catch {
      setError(KVKK_EXPORT_ERROR);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="adv-btn" disabled={total === 0} onClick={() => { setError(null); setOpen(true); }}>KVKK Excel İndir</button>
      {open && typeof document !== "undefined" ? createPortal(
        <div className="adv-portal advk-modal-bg" role="dialog" aria-modal="true" aria-label="KVKK Excel İndir" onClick={() => { if (!busy) setOpen(false); }}>
          <style>{KVKK_CSS}</style>
          <div className="advk-modal" onClick={(e) => e.stopPropagation()}>
            <h3>KVKK Excel İndir</h3>
            <p>Bu dosya kişisel veriler içerir ve indirme işleminiz kayıt altına alınır.</p>
            <p className="advk-muted">{"Ekrandaki filtreye uyan " + total + " danışman indirilecek."}</p>
            {error ? <p role="alert" className="adv-err">{error}</p> : null}
            <div className="advk-actions advk-end">
              <button type="button" className="adv-btn" onClick={() => setOpen(false)} disabled={busy}>Vazgeç</button>
              <button type="button" className="adv-btn adv-primary" onClick={run} disabled={busy}>{busy ? "Hazırlanıyor…" : "İndir"}</button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}

// ------------------------------------------------------------------ erişim geçmişi

export function KvkkAuditDrawer({ subjectId, officeId, onClose }: { subjectId: number | null; officeId: number | null; onClose: () => void }) {
  const [subject, setSubject] = useState(subjectId ? String(subjectId) : "");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [meta, setMeta] = useState<AuditMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const p = new URLSearchParams();
    if (subject) p.set("subject_user_id", subject);
    if (action) p.set("action", action);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    p.set("page", String(page));
    (officeCall("reports/advisors/kvkk/audit?" + p.toString(), officeId) as unknown as Promise<{ data: AuditRow[]; meta: AuditMeta }>)
      .then((res) => { if (!cancelled) { setRows(res.data); setMeta(res.meta); } })
      .catch((e) => { if (!cancelled) { setRows([]); setError(errOf(e).message || "Erişim geçmişi alınamadı. Tekrar deneyin."); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [subject, action, from, to, page, officeId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  const pg = meta?.pagination;
  return createPortal(
    <div className="adv-portal advk-audit-bg" role="dialog" aria-modal="true" aria-label="Erişim Geçmişi" onClick={onClose}>
      <style>{KVKK_CSS}</style>
      <aside className="advk-audit" onClick={(e) => e.stopPropagation()}>
        <div className="adv-drawer-head">
          <h3>Erişim Geçmişi</h3>
          <button type="button" className="adv-btn" onClick={onClose} aria-label="Kapat">✕</button>
        </div>
        <div className="advk-filters">
          <label>Danışman
            <select value={subject} onChange={(e) => { setPage(1); setSubject(e.target.value); }}>
              <option value="">Tümü</option>
              {(meta?.options.subjects ?? []).map((s) => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
            </select>
          </label>
          <label>İşlem
            <select value={action} onChange={(e) => { setPage(1); setAction(e.target.value); }}>
              <option value="">Tümü</option>
              {(meta?.options.actions ?? []).map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </label>
          <label>Başlangıç<input type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} /></label>
          <label>Bitiş<input type="date" value={to} onChange={(e) => { setPage(1); setTo(e.target.value); }} /></label>
        </div>
        {error ? <p role="alert" className="adv-err">{error}</p> : null}
        {loading ? <p>Yükleniyor…</p> : null}
        {!loading && !error && rows.length === 0 ? <p className="adv-empty">Kayıt bulunamadı.</p> : null}
        {rows.length > 0 ? (
          <>
            <div className="advk-table-wrap advk-desktop">
              <table className="advk-table">
                <thead><tr><th>Tarih/saat</th><th>İşlemi yapan</th><th>Rol</th><th>Danışman</th><th>İşlem</th><th>Alanlar</th><th>IP</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.created_at}</td><td>{r.performed_by_name}</td><td>{r.performed_role_label}</td><td>{r.subject_name}</td><td>{r.action_label}</td>
                      <td>{r.field_labels.join(", ") || "—"}</td><td>{r.ip_address ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="advk-cards">
              {rows.map((r) => (
                <div key={r.id} className="advk-card">
                  <strong>{r.created_at} · {r.action_label}</strong>
                  <span>{r.performed_by_name} · {r.performed_role_label}</span>
                  <span>Danışman: {r.subject_name}</span>
                  <span>Alanlar: {r.field_labels.join(", ") || "—"}</span>
                  <span>IP: {r.ip_address ?? "—"}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {pg && pg.last_page > 1 ? (
          <div className="adv-pager">
            <button type="button" className="adv-btn" disabled={pg.page <= 1} onClick={() => setPage(pg.page - 1)}>Önceki</button>
            <span>{pg.page} / {pg.last_page}</span>
            <button type="button" className="adv-btn" disabled={pg.page >= pg.last_page} onClick={() => setPage(pg.page + 1)}>Sonraki</button>
          </div>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}

export const KVKK_CSS = [
  ".advk-section{border-top:1px solid rgba(0,33,114,.1);padding-top:8px}",
  ".advk-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.advk-head h4{margin:0}",
  ".advk-actions{display:flex;gap:6px;flex-wrap:wrap}.advk-end{justify-content:flex-end}",
  ".advk-list{margin:6px 0;display:grid;gap:4px}",
  ".advk-row{display:grid;grid-template-columns:150px minmax(0,1fr);gap:8px}.advk-row dt{color:#555;font-size:13px}.advk-row dd{margin:0;display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0;overflow-wrap:anywhere}",
  ".advk-copy{border:0;background:none;color:#002172;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer;padding:0}",
  ".advk-empty{display:grid;gap:6px;justify-items:start}",
  ".advk-meta{font-size:12px;color:#555}.advk-link{border:0;background:none;font:inherit;font-size:12px;color:#002172;text-decoration:underline;cursor:pointer;padding:0}",
  ".advk-form{margin-top:6px}.advk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}",
  ".advk-field{display:grid;gap:4px;font-size:12px;min-width:0}.advk-field input,.advk-field textarea{font:inherit;padding:6px;border:1px solid #ccd;border-radius:6px;width:100%;box-sizing:border-box;min-width:0}",
  ".advk-wide{grid-column:1 / -1}",
  ".advk-modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:3000;display:flex;align-items:center;justify-content:center;padding:16px}",
  ".advk-modal{background:#fff;border-radius:12px;padding:16px;max-width:440px;width:100%;display:grid;gap:8px}.advk-modal h3,.advk-modal p{margin:0}",
  ".advk-muted{color:#555;font-size:13px}",
  ".advk-audit-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:2000;display:flex;justify-content:flex-end}",
  ".advk-audit{width:860px;max-width:100%;height:100%;overflow-y:auto;background:#fff;padding:16px;display:grid;gap:10px;align-content:start}",
  ".advk-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.advk-filters label{display:grid;gap:4px;font-size:12px;min-width:0}.advk-filters select,.advk-filters input{font:inherit;padding:6px;border:1px solid #ccd;border-radius:6px;width:100%;box-sizing:border-box;min-width:0}",
  ".advk-table-wrap{overflow-x:auto}.advk-table{width:100%;border-collapse:collapse;font-size:13px}.advk-table th,.advk-table td{border-bottom:1px solid #eee;padding:6px;text-align:left;vertical-align:top}",
  ".advk-cards{display:none}",
  ".adv-head-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end}",
  "@media (max-width: 767px){.advk-audit{width:100%}.advk-grid{grid-template-columns:1fr}.advk-row{grid-template-columns:1fr;gap:2px}.advk-desktop{display:none}.advk-cards{display:grid;gap:8px}.advk-card{border:1px solid #eee;border-radius:8px;padding:8px;display:grid;gap:2px;font-size:13px}}",
].join("\n");
