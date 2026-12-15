"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { REPORT_DEFS, DEFAULT_REPORT, type ReportSlug } from "@/components/portal/desk/reports/defs";
import { ReportView } from "@/components/portal/desk/reports/ReportView";
import { isReportSlug, readCities, type ReportCity } from "@/lib/desk-reports";

export type OfficeOption = { id: number; name: string };

export function DeskReports() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("rapor") ?? "";
  const slug: ReportSlug = isReportSlug(raw) ? raw : DEFAULT_REPORT;
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [cities, setCities] = useState<ReportCity[]>([]);

  useEffect(() => {
    if (raw !== "" && !isReportSlug(raw)) {
      const next = new URLSearchParams(params.toString());
      next.set("rapor", DEFAULT_REPORT);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
  }, [raw, params, pathname, router]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/portal/desk/offices", { credentials: "include", headers: { Accept: "application/json" } })
      .then(async (response) => (response.ok ? response.json().catch(() => ({})) : {}))
      .then((body) => {
        if (!cancelled) setOffices(readOffices(body));
      })
      .catch(() => {
        if (!cancelled) setOffices([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/portal/office/locations/cities", { credentials: "include", headers: { Accept: "application/json" } })
      .then(async (response) => (response.ok ? response.json().catch(() => ({})) : {}))
      .then((body) => {
        if (!cancelled) setCities(readCities(body));
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function openReport(next: ReportSlug) {
    const query = new URLSearchParams();
    const lang = params.get("lang");
    if (lang) query.set("lang", lang);
    query.set("rapor", next);
    router.replace(`${pathname}?${query}`, { scroll: false });
  }

  return (
    <section className="ux-screen">
      <header className="ux-page-head">
        <h1>Raporlar</h1>
      </header>
      <div className="ux-tabs" role="tablist" aria-label="Raporlar">
        {REPORT_DEFS.map((item) => (
          <button key={item.slug} type="button" role="tab" aria-selected={item.slug === slug} onClick={() => openReport(item.slug)}>
            {item.title}
          </button>
        ))}
      </div>
      <ReportView key={slug} slug={slug} offices={offices} cities={cities} />
    </section>
  );
}

function readOffices(body: unknown): OfficeOption[] {
  const record = body && typeof body === "object" ? (body as { data?: unknown }) : {};
  const rows = Array.isArray(record.data) ? record.data : [];
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as { id?: unknown; name?: unknown; office_name?: unknown };
    const id = Number(item.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    const name = typeof item.name === "string" && item.name !== "" ? item.name : typeof item.office_name === "string" && item.office_name !== "" ? item.office_name : String(id);
    return [{ id, name }];
  });
}
