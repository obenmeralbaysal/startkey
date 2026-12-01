export type DuesSettings = {
  vat_rate: number;
  dues_scheduler_enabled: boolean;
  default_royalty_rate: number;
  default_office_monthly_fee: number;
  late_fee_monthly_percent: number;
};

export type DuesAging = {
  current: number;
  days_1_30: number;
  days_31_60: number;
  days_61: number;
};

export type DuesOfficeSummary = {
  office_id: number;
  office_name: string;
  balance: number;
  overdue: number;
  aging?: DuesAging;
  currency?: string;
  monthly_dues?: number | null;
  effective_monthly_dues?: number;
};

export type DuesMovement = {
  id: number;
  type: string;
  description: string;
  debit: number;
  credit: number;
  balance_after: number;
  due_at: string | null;
  created_at: string | null;
};

export type DuesOfficeDetail = DuesOfficeSummary & {
  settings?: DuesSettings;
  open_debits?: Array<{ id: number; type: string; description: string; due_at: string | null; open: number; age_days: number }>;
  movements?: DuesMovement[];
};

async function parse(response: Response): Promise<unknown> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const message = String(record.message ?? record.error ?? "İşlem yapılamadı.");
    throw new Error(message);
  }
  return body;
}

function unwrap(body: unknown): unknown {
  if (body && typeof body === "object" && "data" in body) {
    return (body as { data: unknown }).data;
  }
  return body;
}

export async function duesGet(path: string): Promise<unknown> {
  const response = await fetch(`/api/v1/portal/${path}`, {
    credentials: "include",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  return unwrap(await parse(response));
}

export async function duesWrite(path: string, method: "POST" | "PUT", body: Record<string, unknown>): Promise<unknown> {
  const response = await fetch(`/api/v1/portal/${path}`, {
    method,
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return unwrap(await parse(response));
}

export function money(value: number, currency = "TRY"): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number.isFinite(value) ? value : 0);
}

export function typeLabel(type: string): string {
  const labels: Record<string, string> = {
    dues: "Ofis aidatı",
    royalty: "Royalty",
    agent_fee: "Ofis aidatı",
    late_fee: "Vade farkı",
    payment: "Tahsilat",
    adjustment: "Düzeltme",
    early_discount: "Erken ödeme iskontosu",
  };
  return labels[type] ?? type;
}
