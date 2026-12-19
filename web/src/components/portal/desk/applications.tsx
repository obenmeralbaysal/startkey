"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { ApplicantsScreen } from "@/components/portal/desk/p4/ApplicantsScreen";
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
  office_name: string | null;
  position: number;
  status: string;
  ip?: string | null;
  read_at?: string | null;
};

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
  const toast = useToast();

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

  return (
      <section className="glass-card" id="danisman" data-screen="desk-consultants">
        <h2>Danışman başvuruları</h2>
        {canWrite && consultants && consultants.length === 0 ? <p className="glass-muted">Dışa aktarılacak kayıt yok.</p> : null}
        {canWrite && consultants && consultants.length > 0 ? <ExportButton report="danisman-basvurulari" href="/api/v1/portal/p4/hq/consultant-applications/export" /> : null}
        {consultantError ? <ErrorNote message={consultantError} onRetry={loadConsultants} /> : null}
        {consultants === null ? <Skeleton /> : consultants.length === 0 ? <EmptyState /> : null}
        {(consultants ?? []).map((row) => (
          <div key={row.id} className="glass-item">
            <p>
              <strong>{row.first_name} {row.last_name}</strong>
              <span className="glass-muted"> · {row.office_name} · {positionLabel(row.position)}</span>
            </p>
            <span className="glass-pill">{row.status}</span>
            {canWrite ? <span className="glass-pill">{row.read_at ? "Okundu" : "Okunmadı"}</span> : null}
            {canWrite ? <span className="glass-muted">IP {row.ip || "—"}</span> : null}
            {canWrite ? (
              <button
                className="glass-btn-lite"
                type="button"
                onClick={() => {
                  const action = row.read_at ? "unread" : "read";
                  portalSend(`/api/v1/portal/p4/hq/consultant-applications/${row.id}/${action}`, {}).then(() => loadConsultants());
                }}
              >
                {row.read_at ? "Okunmadı yap" : "Okundu işaretle"}
              </button>
            ) : null}
            {canWrite && row.status === "new" ? (
              <button
                className="glass-btn-lite"
                type="button"
                onClick={() =>
                  portalSend(`/api/v1/portal/consultant-applications/${row.id}/accept`, {}).then((body) =>
                    toast(body.message || "Başvuru kabul edildi."),
                  )
                }
              >
                Kabul et
              </button>
            ) : null}
          </div>
        ))}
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
