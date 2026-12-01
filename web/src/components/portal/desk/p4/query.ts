export type InboxFilters = {
  read: string;
  date_from: string;
  date_to: string;
  search: string;
};

export type ApplicantFilters = {
  name: string;
  email: string;
  phone: string;
  city: string;
  district: string;
  status: string;
  follow_up_status: string;
  source: string;
  assigned_user_id: string;
  has_interview: string;
  referred_to_sales: string;
  office_formed: string;
  date_from: string;
  date_to: string;
};

const INBOX_TYPES = new Set(["contact", "newsletter", "training", "listing_inquiry"]);

/** The portal list searches one phrase across name, e-mail and phone. Email wins, then phone, then name. */
export function applicantSearch(filters: Pick<ApplicantFilters, "name" | "email" | "phone">): string {
  const email = filters.email.trim();
  if (email) return email;
  const phone = filters.phone.trim();
  if (phone) return phone;
  return filters.name.trim();
}

export function applicantQuery(filters: ApplicantFilters, page = 1): string {
  const params = new URLSearchParams();
  const search = applicantSearch(filters);
  if (search) params.set("search", search);
  const keys = [
    "city",
    "district",
    "status",
    "follow_up_status",
    "source",
    "assigned_user_id",
    "has_interview",
    "referred_to_sales",
    "office_formed",
    "date_from",
    "date_to",
  ] as const;
  for (const key of keys) {
    const value = filters[key].trim();
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function inboxListPath(tab: string, filters: InboxFilters, page = 1): string {
  const params = new URLSearchParams();
  if (INBOX_TYPES.has(tab)) params.set("type", tab);
  if (filters.read && tab !== "listing_inquiry") params.set("read", filters.read);
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  const suffix = query ? `?${query}` : "";
  if (tab === "career") return `hq/career-applications${suffix}`;
  if (tab === "appraisal") return `hq/appraisal-requests${suffix}`;
  return `hq/inbox${suffix}`;
}

export function inboxExportPath(tab: string, filters: InboxFilters): string {
  const list = inboxListPath(tab, filters, 1);
  const [path, query] = list.split("?");
  const base = path.endsWith("/export") ? path : `${path}/export`;
  return query ? `${base}?${query}` : base;
}

export function unreadBadge(counts: Record<string, number | undefined>, key: string): number {
  const value = counts[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}
