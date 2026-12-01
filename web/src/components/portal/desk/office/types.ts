export type LimitCell = { used: number; limit: number };

export type DeskPortfolio = { id: number; title: string; held: boolean };

export type DeskInvoice = {
  id: number;
  invoice_no: string;
  status: string;
  total: number;
  outstanding: number;
  due_at: string | null;
  description: string | null;
};

export type DeskLimit = { id: number; resource: string; quantity: number; note: string; status: string };

export type DeskUser = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role: string | null;
  title?: string | null;
  has_photo?: boolean;
};

export type DeskOwner = {
  id: number;
  first_name?: string;
  last_name?: string;
  name?: string;
  title?: string | null;
};

export type Presence = "active" | "hidden" | "passive" | "archived";

export type DeskOffice = {
  id: number;
  name: string;
  presence: Presence;
  currency: string;
  phone?: string | null;
  email?: string | null;
  has_logo?: boolean;
  package_code?: string | null;
  package_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  location_needs_review?: boolean | null;
  location_note?: string | null;
  consultant_count: number;
  owners?: DeskOwner[];
  owner?: DeskOwner | null;
  balance: number;
  limits: Record<"portfolios" | "users" | "contacts" | "branches", LimitCell>;
  portfolios: DeskPortfolio[];
  invoices: DeskInvoice[];
  limit_requests: DeskLimit[];
};

export const RESOURCES = [
  ["portfolios", "Portföy"],
  ["users", "Danışman"],
  ["contacts", "Kişi"],
  ["branches", "Şube"],
] as const;

export const PRESENCES: Array<[Presence, string]> = [
  ["active", "Aktif"],
  ["hidden", "Gizli"],
  ["passive", "Pasif"],
  ["archived", "Arşiv"],
];

export const CURRENCIES = ["TRY", "USD", "EUR", "GBP", "AZN"];

export type OfficeSend = (url: string, payload: unknown, method?: string) => void;

export type OfficeTabScreenProps = {
  office: DeskOffice;
  send: OfficeSend;
  readOnly: boolean;
  onReload?: () => void;
};
