"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { ApplicantsScreen } from "@/components/portal/desk/p4/ApplicantsScreen";
import { P4Sheet } from "@/components/portal/desk/p4/P4Sheet";
import { createSubmitLock } from "@/lib/application-phone";
import { consultantStatusLabel } from "@/lib/consultant-status";
import { EmptyState, Skeleton } from "@/components/portal/office/ui";
import { useToast } from "@/components/portal/shell";
import { BASVURULAR_CONSULTANT_TAB } from "@/lib/desk-registry";
import { countPendingStatus, deskNamedTabPath, deskPath } from "@/lib/desk-routes";
import type { Locale } from "@/lib/locales";
import { withLang } from "@/lib/portal-ux";

type Application = {
  id: number;
  applicant_name: string;
  email: string;
  phone: string;
  city: string;
  district: string;
  status: string;
};

type ConsultantRow = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  city?: string | null;
  district?: string | null;
  notes?: string | null;
  nationwide?: boolean;
  office_name: string | null;
  position: number;
  status: string;
  ip?: string | null;
  read_at?: string | null;
  created_at?: string | null;
};

async function sendJson(url: string, payload: unknown, method = "POST"): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  const response = await fetch(url, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, status: response.status, body };
}

function errorText(body: Record<string, unknown>, fallback: string): string {
  if (typeof body.message === "string" && body.message) return body.message;
  const errors = body.errors;
  if (errors && typeof errors === "object") {
    for (const value of Object.values(errors as Record<string, unknown>)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    }
  }
  return fallback;
}

type PackageOption = { code: string; name: string };

export function BasvurularScreen({
  applicationId,
  namedTab,
  canWrite,
  showPackage,
  lang,
}: {
  applicationId: string | null;
  namedTab: string | null;
  canWrite: boolean;
  showPackage: boolean;
  lang: Locale;
}) {
  const consultant = namedTab === BASVURULAR_CONSULTANT_TAB;
  const detailDenied = !canWrite && applicationId != null;
  const showConsultant = !detailDenied && (!canWrite || consultant);
  const showFranchise = canWrite && !consultant;
  const current = consultant || (!canWrite && !detailDenied) ? "consultant" : "franchise";
  return (
    <>
      <nav className="desk-office-tabs" aria-label="Başvurular">
        {canWrite ? (
          <Link className="desk-office-tab" href={withLang(deskPath("basvurular"), lang)} aria-current={current === "franchise" ? "page" : undefined}>
            Franchise Müşterileri
          </Link>
        ) : null}
        <Link
          className="desk-office-tab"
          href={withLang(deskNamedTabPath("basvurular", BASVURULAR_CONSULTANT_TAB), lang)}
          aria-current={current === "consultant" ? "page" : undefined}
        >
          Danışman başvuruları
        </Link>
      </nav>
      {showFranchise ? <ApplicantsScreen applicationId={applicationId} canWrite={canWrite} lang={lang} /> : null}
      {showConsultant ? <ConsultantApplications canWrite={canWrite} /> : null}
      {detailDenied ? (
        <section className="glass-card">
          <p>Bu işlem için yetkiniz yok.</p>
        </section>
      ) : null}
      {showPackage && canWrite ? <DeskPackageForm /> : null}
    </>
  );
}

function ConsultantApplications({ canWrite }: { canWrite: boolean }) {
  const [consultants, setConsultants] = useState<ConsultantRow[] | null>(null);
  const [consultantError, setConsultantError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<ConsultantRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [accepting, setAccepting] = useState<ConsultantRow | null>(null);
  const locks = useRef(new Map<number, ReturnType<typeof createSubmitLock>>());
  const toast = useToast();

  function lockFor(id: number) {
    let lock = locks.current.get(id);
    if (!lock) {
      lock = createSubmitLock();
      locks.current.set(id, lock);
    }
    return lock;
  }

  const loadConsultants = useCallback(() => {
    const url = canWrite ? "/api/v1/portal/p4/hq/consultant-applications?per_page=100" : "/api/v1/portal/consultant-applications";
    fetch(url, { credentials: "include", headers: { Accept: "application/json" } })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { data?: ConsultantRow[]; message?: string };
        if (!response.ok) {
          setConsultantError(body.message || "Danışman başvuruları alınamadı.");
          setConsultants([]);
          return;
        }
        setConsultantError("");
        setConsultants(Array.isArray(body.data) ? body.data : []);
      })
      .catch(() => setConsultantError("Danışman başvuruları alınamadı."));
  }, [canWrite]);

  useEffect(() => {
    loadConsultants();
  }, [loadConsultants]);

  function patchRow(id: number, patch: Partial<ConsultantRow>) {
    setConsultants((rows) => (rows ? rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) : rows));
  }

  async function toggleRead(row: ConsultantRow) {
    const lock = lockFor(row.id);
    if (!lock.acquire()) return;
    const read = !row.read_at;
    setBusyId(row.id);
    try {
      const result = await sendJson("/api/v1/portal/p4/hq/consultant-applications/" + row.id + "/" + (read ? "read" : "unread"), {});
      if (!result.ok) {
        toast(errorText(result.body, "İşlem kaydedilemedi."));
        return;
      }
      const data = result.body.data && typeof result.body.data === "object" ? (result.body.data as Partial<ConsultantRow>) : null;
      patchRow(row.id, { read_at: data && "read_at" in data ? data.read_at ?? null : read ? new Date().toISOString() : null });
      toast(read ? "Başvuru okundu olarak işaretlendi." : "Başvuru okunmadı olarak işaretlendi.");
    } catch {
      toast("İşlem kaydedilemedi.");
    } finally {
      setBusyId(null);
      lock.release();
    }
  }

  async function accept(row: ConsultantRow) {
    const lock = lockFor(row.id);
    if (!lock.acquire()) return;
    setBusyId(row.id);
    try {
      const result = await sendJson("/api/v1/portal/consultant-applications/" + row.id + "/accept", {});
      if (!result.ok) {
        toast(errorText(result.body, "Başvuru kabul edilemedi."));
        return;
      }
      patchRow(row.id, { status: "accepted", read_at: row.read_at ?? new Date().toISOString() });
      toast(typeof result.body.message === "string" && result.body.message ? result.body.message : "Başvuru kabul edildi.");
    } catch {
      toast("Başvuru kabul edilemedi.");
    } finally {
      setBusyId(null);
      lock.release();
    }
  }

  async function reject() {
    const row = rejecting;
    if (!row) return;
    const lock = lockFor(row.id);
    if (!lock.acquire()) return;
    setBusyId(row.id);
    setRejectError("");
    try {
      const result = await sendJson("/api/v1/portal/p4/hq/consultant-applications/" + row.id + "/reject", { reason: rejectReason.trim() || null });
      if (!result.ok) {
        setRejectError(errorText(result.body, "Başvuru reddedilemedi."));
        return;
      }
      patchRow(row.id, { status: "rejected", read_at: row.read_at ?? new Date().toISOString() });
      setRejecting(null);
      setRejectReason("");
      toast("Başvuru reddedildi.");
    } catch {
      setRejectError("Başvuru reddedilemedi.");
    } finally {
      setBusyId(null);
      lock.release();
    }
  }

  const detail = detailId === null ? null : (consultants ?? []).find((row) => row.id === detailId) ?? null;
  const rejectBusy = rejecting !== null && busyId === rejecting.id;

  return (
      <section className="glass-card" id="danisman" data-screen="desk-consultants">
        <h2>Danışman başvuruları</h2>
        {canWrite && consultants && consultants.length === 0 ? <p className="glass-muted">Dışa aktarılacak kayıt yok.</p> : null}
        {canWrite && consultants && consultants.length > 0 ? <ExportButton report="danisman-basvurulari" href="/api/v1/portal/p4/hq/consultant-applications/export" /> : null}
        {consultantError ? <ErrorNote message={consultantError} onRetry={loadConsultants} /> : null}
        {consultantError ? null : consultants === null ? <Skeleton /> : consultants.length === 0 ? <EmptyState /> : null}
        {(consultants ?? []).map((row) => {
          const busy = busyId === row.id;
          return (
          <div key={row.id} className="glass-item" data-consultant-id={row.id}>
            <p>
              <strong>{row.first_name} {row.last_name}</strong>
              <span className="glass-muted"> · {row.office_name} · {positionLabel(row.position)}</span>
            </p>
            {row.email ? <p className="glass-muted" data-consultant-email="">{row.email}{row.phone ? " · " + row.phone : ""}</p> : null}
            <span className="glass-pill" data-consultant-status={row.status}>{consultantStatusLabel(row.status)}</span>
            {canWrite ? <span className="glass-pill" data-consultant-read={row.read_at ? "1" : "0"}>{row.read_at ? "Okundu" : "Okunmadı"}</span> : null}
            {canWrite ? <span className="glass-muted">IP {row.ip || "—"}</span> : null}
            <button className="glass-btn-lite" type="button" onClick={() => setDetailId(row.id)}>
              Detay
            </button>
            {canWrite ? (
              <button
                className="glass-btn-lite"
                type="button"
                disabled={busy}
                aria-busy={busy}
                onClick={() => void toggleRead(row)}
              >
                {busy ? "Kaydediliyor…" : row.read_at ? "Okunmadı yap" : "Okundu işaretle"}
              </button>
            ) : null}
            {canWrite && row.status === "new" ? (
              <button
                className="glass-btn-lite"
                type="button"
                disabled={busy}
                aria-busy={busy}
                onClick={() => setAccepting(row)}
              >
                {busy ? "Kaydediliyor…" : "Kabul et"}
              </button>
            ) : null}
            {canWrite && row.status === "new" ? (
              <button
                className="glass-btn-lite"
                type="button"
                disabled={busy}
                onClick={() => {
                  setRejectError("");
                  setRejectReason("");
                  setRejecting(row);
                }}
              >
                Reddet
              </button>
            ) : null}
          </div>
          );
        })}
        <P4Sheet open={detail !== null} title="Danışman başvurusu detayı" onClose={() => setDetailId(null)}>
          {detail ? (
            <dl className="glass-fields" data-consultant-detail="">
              <dt>Ad Soyad</dt><dd>{detail.first_name} {detail.last_name}</dd>
              <dt>E-posta</dt><dd>{detail.email || "—"}</dd>
              <dt>Telefon</dt><dd>{detail.phone || "—"}</dd>
              <dt>İl / İlçe</dt><dd>{detail.city || "—"}{detail.district ? " / " + detail.district : ""}</dd>
              <dt>Ofis</dt><dd>{detail.office_name || (detail.nationwide ? "Türkiye geneli" : "—")}</dd>
              <dt>Pozisyon</dt><dd>{positionLabel(detail.position)}</dd>
              <dt>Durum</dt><dd>{consultantStatusLabel(detail.status)}</dd>
              <dt>Okunma</dt><dd>{detail.read_at ? "Okundu" : "Okunmadı"}</dd>
              <dt>Başvuru tarihi</dt><dd>{detail.created_at ? new Date(detail.created_at).toLocaleString("tr-TR") : "—"}</dd>
              <dt>Not</dt><dd>{detail.notes || "—"}</dd>
              {canWrite ? <><dt>IP</dt><dd>{detail.ip || "—"}</dd></> : null}
            </dl>
          ) : null}
        </P4Sheet>
        <P4Sheet
          open={rejecting !== null}
          title="Danışman başvurusunu reddet"
          onClose={() => {
            if (!rejectBusy) setRejecting(null);
          }}
        >
          {rejecting ? (
            <div className="glass-fields">
              <p>
                <strong>{rejecting.first_name} {rejecting.last_name}</strong> ({rejecting.email}) başvurusu reddedilecek.
              </p>
              <label>
                Ret gerekçesi (isteğe bağlı)
                <textarea rows={3} maxLength={2000} value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} />
              </label>
              {rejectError ? <p className="glass-notice" data-tone="error" role="alert">{rejectError}</p> : null}
              <div className="p4-actions">
                <button className="glass-btn" type="button" disabled={rejectBusy} aria-busy={rejectBusy} onClick={() => void reject()}>
                  {rejectBusy ? "Kaydediliyor…" : "Reddet"}
                </button>
                <button className="glass-btn-lite" type="button" disabled={rejectBusy} onClick={() => setRejecting(null)}>
                  Vazgeç
                </button>
              </div>
            </div>
          ) : null}
        </P4Sheet>
        <P4Sheet
          open={accepting !== null}
          title="Danışman başvurusunu kabul et"
          onClose={() => {
            if (busyId === null) setAccepting(null);
          }}
        >
          {accepting ? (
            <div className="glass-fields">
              <p>
                <strong>{accepting.first_name} {accepting.last_name}</strong> ({accepting.email}) başvurusu kabul edilecek.
              </p>
              <div className="p4-actions">
                <button
                  className="glass-btn"
                  type="button"
                  disabled={busyId !== null}
                  aria-busy={busyId === accepting.id}
                  onClick={() => {
                    const row = accepting;
                    void accept(row).finally(() => setAccepting(null));
                  }}
                >
                  {busyId === accepting.id ? "Kaydediliyor…" : "Kabul et"}
                </button>
                <button className="glass-btn-lite" type="button" disabled={busyId !== null} onClick={() => setAccepting(null)}>
                  Vazgeç
                </button>
              </div>
            </div>
          ) : null}
        </P4Sheet>
      </section>
  );
}

function DeskPackageForm() {
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const toast = useToast();
  useEffect(() => {
    portalGet<PackageOption[]>("/api/v1/portal/packages").then(setPackages);
  }, []);
  return <PackageForm packages={packages} onDone={toast} />;
}

export async function loadApplicationCounts(): Promise<{ officeApplications: number; consultantApplications: number }> {
  const [applications, consultants] = await Promise.all([
    portalGet<Application[]>("/api/v1/portal/applications"),
    portalGet<ConsultantRow[]>("/api/v1/portal/consultant-applications"),
  ]);
  return {
    officeApplications: countPendingStatus(applications),
    consultantApplications: countPendingStatus(consultants),
  };
}

function PackageForm({ packages, onDone }: { packages: PackageOption[]; onDone: (message: string) => void }) {
  return (
    <form
      className="glass-card glass-form"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        portalSend(`/api/v1/portal/offices/${form.get("office_id")}/package`, { package: form.get("package") }, "PUT").then(
          (body) => onDone(body.message || "Paket güncellendi."),
        );
      }}
    >
      <h3>Paket</h3>
      <input name="office_id" placeholder="Ofis no" inputMode="numeric" required />
      <select name="package" required defaultValue="">
        <option value="">Paket</option>
        {packages.map((item) => (
          <option key={item.code} value={item.code}>
            {item.name}
          </option>
        ))}
      </select>
      <button className="glass-btn" type="submit">
        Paketi yaz
      </button>
    </form>
  );
}

function positionLabel(position: number): string {
  if (position === 2) return "Gayrimenkul Danışmanı";
  if (position === 4) return "Ofis Yöneticisi";
  if (position === 5) return "Ofis Asistanı";
  return String(position);
}

export async function portalGet<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } });
  const body = await response.json().catch(() => ({}));
  return ((body as { data?: T }).data ?? []) as T;
}

export async function portalSend(url: string, payload: unknown, method = "POST"): Promise<{ message?: string }> {
  const response = await fetch(url, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => ({}))) as { message?: string };
  return body;
}
