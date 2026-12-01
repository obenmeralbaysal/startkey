"use client";

import { rows, type OfficeRecord } from "@/components/portal/office/api";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { PageFrame, RecordTable, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import type { XlsxColumn } from "@/lib/xlsx";

export function ReportsHub({ parts, tab }: { parts: string[]; tab: string }) {
  void parts;
  void tab;
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  return (
    <PageFrame title={copy.reports} crumb={[copy.office, copy.reports]}>
      <ReportRows />
    </PageFrame>
  );
}

export function ReportRows() {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("reports/closings");
  const data = rows(list.data);
  return (
    <>
      {list.data !== undefined ? <ExportButton report="kapama-listesi" columns={closingColumns(data)} rows={data} /> : null}
      <RecordTable rows={data} loading={list.data === undefined} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
    </>
  );
}

function isExportScalar(value: unknown): boolean {
  return value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

const CLOSING_LABELS: Record<string, string> = {
  title: "Başlık",
  name: "Ad",
  status: "Durum",
  price: "Fiyat",
  amount: "Tutar",
  total: "Tutar",
  created_at: "Oluşturma tarihi",
  closed_at: "Kapama tarihi",
  updated_at: "Güncelleme tarihi",
  date: "Tarih",
};

function closingColumns(data: OfficeRecord[]): XlsxColumn[] {
  const keys: string[] = [];
  const seen = new Map<string, unknown[]>();
  for (const row of data) {
    for (const [key, value] of Object.entries(row)) {
      if (!isExportScalar(value)) continue;
      const list = seen.get(key);
      if (list) list.push(value);
      else {
        keys.push(key);
        seen.set(key, [value]);
      }
    }
  }
  return keys.map((key) => ({
    key,
    label: CLOSING_LABELS[key] ?? key,
    type: closingType(key, seen.get(key) ?? []),
  }));
}

function closingType(key: string, values: unknown[]): NonNullable<XlsxColumn["type"]> {
  if (key === "price" || key === "amount" || key === "total" || key.endsWith("_price") || key.endsWith("_amount")) return "money";
  if (key === "date" || key.endsWith("_at") || key.endsWith("_date")) return "date";
  if (values.some((value) => typeof value === "number")) return "number";
  return "text";
}
