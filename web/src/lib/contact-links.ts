import { portfolioStatusLabel } from "../components/portal/reos-portfolios/logic.ts";
import { demandStatusLabel, demandTypeLabel } from "./demand-form.ts";

export type ContactLinkRow = { id: string; href: string; title: string; detail: string };

/** Rows of GET contacts/{id}/activity. The API has already dropped records the viewer may not list. */
export function contactPortfolioRows(payload: unknown): ContactLinkRow[] {
  return listOf(payload, "portfolios").map((row) => ({
    id: String(row.id),
    href: `/portal/office/portfolios/${row.id}`,
    title: textOf(row.title) || `Portföy #${row.id}`,
    detail: join([demandTypeLabel(row.portfolio_type), priceOf(row.display_price ?? row.price, row.currency), portfolioStatusLabel(textOf(row.status))]),
  }));
}

export function contactDemandRows(payload: unknown): ContactLinkRow[] {
  return listOf(payload, "demands").map((row) => ({
    id: String(row.id),
    href: `/portal/office/demands/${row.id}`,
    title: `${demandTypeLabel(row.listing_type) || "Satılık / kiralık"} talebi #${row.id}`,
    detail: join([dateOf(row.created_at), demandStatusLabel(row.status)]),
  }));
}

function listOf(payload: unknown, key: string): Record<string, unknown>[] {
  const root = record(payload);
  const list = (record(root?.data) ?? root)?.[key];
  return Array.isArray(list) ? list.map(record).filter((item) => item !== null).filter((row) => /^[1-9]\d*$/.test(String(row.id))) : [];
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function join(parts: string[]): string {
  return parts.filter((part) => part !== "").join(" · ");
}

function priceOf(value: unknown, currency: unknown): string {
  const amount = value == null || value === "" ? NaN : Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  const code = textOf(currency) || "TRY";
  return `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(amount)} ${code === "TRY" ? "TL" : code}`;
}

function dateOf(value: unknown): string {
  const date = new Date(textOf(value));
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}
