/** Pure helpers for office portfolio extras (projects, services, presentations, portfolio tasks). */

import { exportFileName } from "./xlsx.ts";

export const PRESENTATION_MAX = 10;
export const SERVICES_EXPORT_REPORT = "ek-hizmetler";

export const PROJECT_TYPES = [
  { id: "konut", label: "Konut" },
  { id: "ticari", label: "Ticari" },
  { id: "karma", label: "Karma" },
  { id: "arsa", label: "Arsa" },
  { id: "diger", label: "Diğer" },
] as const;

export const PROJECT_STAGES = [
  { id: "proje", label: "Proje" },
  { id: "insaat", label: "İnşaat" },
  { id: "tamamlandi", label: "Tamamlandı" },
  { id: "teslim", label: "Teslim" },
] as const;

export const PROJECT_STATUSES = [
  { id: "active", label: "Aktif" },
  { id: "passive", label: "Pasif" },
  { id: "archived", label: "Arşiv" },
] as const;

export const CURRENCIES = [
  { id: "TRY", label: "TRY" },
  { id: "USD", label: "USD" },
  { id: "EUR", label: "EUR" },
] as const;

export const SERVICE_TYPES = [
  { id: "ekspertiz", label: "Ekspertiz" },
  { id: "fotograf", label: "Profesyonel Fotoğraf" },
  { id: "video", label: "Video Çekimi" },
  { id: "tapu_takip", label: "Tapu Takibi" },
  { id: "hukuki", label: "Hukuki Danışmanlık" },
  { id: "kredi", label: "Kredi Danışmanlığı" },
  { id: "tadilat", label: "Tadilat" },
  { id: "nakliye", label: "Nakliye" },
  { id: "diger", label: "Diğer" },
] as const;

export const MARKETING_CHANNELS = [
  { id: "portal", label: "Portal" },
  { id: "sosyal_medya", label: "Sosyal medya" },
  { id: "gazete", label: "Gazete" },
  { id: "brosur", label: "Broşür" },
  { id: "afis", label: "Afiş" },
  { id: "branda", label: "Branda" },
  { id: "eposta", label: "E-posta" },
  { id: "sms", label: "SMS" },
  { id: "diger", label: "Diğer" },
] as const;

export const COMPETITOR_SOURCES = [
  { id: "sahibinden", label: "Sahibinden" },
  { id: "hepsiemlak", label: "Hepsiemlak" },
  { id: "emlakjet", label: "Emlakjet" },
  { id: "diger", label: "Diğer" },
] as const;

export type ProjectFilters = {
  q: string;
  type: string;
  stage: string;
  status: string;
  company_id: string;
  city_id: string;
  district_id: string;
};

export const PROJECT_FILTER_DEFAULTS: ProjectFilters = {
  q: "",
  type: "",
  stage: "",
  status: "active",
  company_id: "",
  city_id: "",
  district_id: "",
};

export type ServiceFilters = {
  q: string;
  service_type: string;
  portfolio_id: string;
  contact_id: string;
  consultant_id: string;
  from: string;
  to: string;
};

export const SERVICE_FILTER_DEFAULTS: ServiceFilters = {
  q: "",
  service_type: "",
  portfolio_id: "",
  contact_id: "",
  consultant_id: "",
  from: "",
  to: "",
};

export type ProjectInput = {
  name: string;
  subtitle: string;
  type: string;
  stage: string;
  minPrice: string;
  currency: string;
  downPayment: string;
  months: string;
  cityId: string;
  districtId: string;
  address: string;
  companyId: string;
  agencyId: string;
  consultantId: string;
  description: string;
  inPool: boolean;
};

export type ProjectCard = {
  id: string;
  officeId: string;
  name: string;
  subtitle: string;
  typeLabel: string;
  stageLabel: string;
  minPrice: string;
  place: string;
  company: string;
  consultant: string;
  payment: string;
  status: string;
  statusLabel: string;
  inPool: boolean;
};

export type CompanyRow = {
  id: string;
  name: string;
  phone: string;
  website: string;
  email: string;
  note: string;
  logo: string;
  projects: string;
};

export type AgencyRow = {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  website: string;
  note: string;
};

export type ServiceRow = {
  id: string;
  typeKey: string;
  typeLabel: string;
  price: string;
  rawPrice: string;
  currency: string;
  portfolioId: string;
  portfolio: string;
  contactId: string;
  contact: string;
  consultantId: string;
  createdBy: string;
  consultant: string;
  office: string;
  description: string;
  createdAt: string;
};

export type ShowcaseRow = {
  id: string;
  title: string;
  price: string;
  area: string;
  date: string;
  status: string;
  photo: string;
};

export type TvSlide = {
  id: string;
  title: string;
  price: string;
  area: string;
  rooms: string;
  place: string;
  features: string[];
  photos: string[];
  consultant: string;
  office: string;
};

export type TaskTemplate = {
  id: string;
  title: string;
  days: string;
  quantity: string;
  required: boolean;
  active: boolean;
  sort: number;
};

export type TemplateTaskRow = {
  id: string;
  title: string;
  due: string;
  days: string;
  quantity: string;
  required: boolean;
  status: string;
};

export type MarketingRow = {
  id: string;
  action: string;
  channel: string;
  channelLabel: string;
  planned: string;
  done: string;
  budget: string;
  note: string;
  author: string;
};

export type CompetitorRow = {
  id: string;
  title: string;
  source: string;
  sourceLabel: string;
  url: string;
  price: string;
  rawPrice: string;
  currency: string;
  area: string;
  rooms: string;
  distance: string;
  note: string;
};

export type PersonOption = { id: string; name: string };

export type RpaSummary = {
  count: number;
  avgPrice: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  avgPricePerM2: number | null;
  ownPrice: number | null;
  ownPricePerM2: number | null;
};

export type LinkedPortfolio = {
  id: string;
  title: string;
  price: string;
  status: string;
  stage: string;
  block: string;
  unit: string;
};

export type NamedOption = { id: string; label: string };

const MANAGER_ROLES = new Set(["owner", "manager", "office_manager", "franchise_admin", "broker"]);

export function canWritePortfolioExtras(role: string, isAdmin = false): boolean {
  if (isAdmin) return true;
  return MANAGER_ROLES.has(role.trim().toLowerCase());
}

export function canWriteProject(role: string, isAdmin: boolean, projectOfficeId: string, currentOfficeId: number, pool: boolean): boolean {
  if (!canWritePortfolioExtras(role, isAdmin)) return false;
  if (!pool) return true;
  return projectOfficeId !== "" && projectOfficeId === String(currentOfficeId);
}

export function canEditAdditionalService(role: string, isAdmin: boolean, userId: number, consultantId: string, createdBy: string): boolean {
  if (canWritePortfolioExtras(role, isAdmin)) return true;
  const me = String(userId);
  if (!/^\d+$/.test(me) || me === "0") return false;
  return consultantId === me || createdBy === me;
}

export function presentationLimitMessage(count: number): string {
  return `Sunuma en fazla 10 portföy eklenebilir. Seçili: ${count}.`;
}

export const PRESENTATION_EMPTY_MESSAGE = "En az 1 portföy seçin.";

export function togglePortfolioSelection(selected: readonly string[], id: string): { selected: string[]; notice: string } {
  if (selected.includes(id)) return { selected: selected.filter((item) => item !== id), notice: "" };
  if (selected.length >= PRESENTATION_MAX) return { selected: [...selected], notice: presentationLimitMessage(selected.length) };
  return { selected: [...selected, id], notice: "" };
}

export function presentationBody(ids: readonly string[]): { portfolio_ids: number[] } | { error: string } {
  const portfolioIds = ids.flatMap((id) => (/^\d+$/.test(id) ? [Number(id)] : []));
  if (portfolioIds.length === 0) return { error: PRESENTATION_EMPTY_MESSAGE };
  if (portfolioIds.length > PRESENTATION_MAX) return { error: presentationLimitMessage(portfolioIds.length) };
  return { portfolio_ids: portfolioIds };
}

export function presentationFileName(kind: "pdf" | "zip", date = new Date()): string {
  return `sunum-${stamp(date)}.${kind}`;
}

export function servicesExportFileName(date = new Date()): string {
  return exportFileName(SERVICES_EXPORT_REPORT, date);
}

export function templateTaskTitle(title: string, quantity: number): string {
  const name = title.trim();
  const count = Number.isFinite(quantity) ? Math.floor(quantity) : 1;
  if (count <= 1) return name;
  if (name.includes(`(${count} adet)`)) return name;
  return `${name} (${count} adet)`;
}

export function formatRpaSummary(summary: RpaSummary): string {
  const diff = summary.ownPrice != null && summary.avgPrice != null ? summary.ownPrice - summary.avgPrice : null;
  const parts = [
    `${summary.count} ilan`,
    `Ortalama ${money(summary.avgPrice)}`,
    `En düşük ${money(summary.minPrice)}`,
    `En yüksek ${money(summary.maxPrice)}`,
    `Ortalama m² ${money(summary.avgPricePerM2)}`,
    `Kendi fiyat ${money(summary.ownPrice)}`,
    `Kendi m² fiyatı ${money(summary.ownPricePerM2)}`,
  ];
  if (diff != null) parts.push(`Fark ${signed(diff)}`);
  return parts.join(" · ");
}

export function readRpaSummary(payload: unknown): RpaSummary {
  const meta = readMeta(payload);
  return {
    count: numberOrNull(meta.count) ?? recordList(payload).length,
    avgPrice: numberOrNull(meta.avg_price),
    minPrice: numberOrNull(meta.min_price),
    maxPrice: numberOrNull(meta.max_price),
    avgPricePerM2: numberOrNull(meta.avg_price_per_m2),
    ownPrice: numberOrNull(meta.price),
    ownPricePerM2: numberOrNull(meta.price_per_m2),
  };
}

export function applyResultText(payload: unknown): string {
  const data = payloadData(payload);
  const created = Array.isArray(data.created) ? data.created.length : 0;
  const skipped = Array.isArray(data.skipped) ? data.skipped.length : 0;
  return `${created} görev oluşturuldu. ${skipped} görev zaten vardı, atlandı.`;
}

export function applyCreatedTitles(payload: unknown): string[] {
  const data = payloadData(payload);
  if (!Array.isArray(data.created)) return [];
  return data.created.flatMap((item) => {
    if (!isRecord(item)) return [];
    const title = textOf(item.title);
    return title ? [title] : [];
  });
}

export function projectsPath(pool: boolean, filters: ProjectFilters, page: number): string {
  return withQuery(pool ? "portfolio-extras/projects/pool" : "portfolio-extras/projects", {
    q: filters.q.trim(),
    type: known(filters.type, PROJECT_TYPES),
    stage: known(filters.stage, PROJECT_STAGES),
    status: known(filters.status, PROJECT_STATUSES),
    company_id: digits(filters.company_id),
    city_id: digits(filters.city_id),
    district_id: digits(filters.district_id),
    page: page > 1 ? String(page) : "",
    per_page: "20",
  });
}

export function servicesPath(filters: ServiceFilters, page: number): string {
  return withQuery("portfolio-extras/additional-services", {
    q: filters.q.trim(),
    service_type: filters.service_type.trim(),
    portfolio_id: digits(filters.portfolio_id),
    contact_id: digits(filters.contact_id),
    consultant_id: digits(filters.consultant_id),
    from: dateOrEmpty(filters.from),
    to: dateOrEmpty(filters.to),
    page: page > 1 ? String(page) : "",
    per_page: "20",
  });
}

export function tvPath(ids: readonly number[]): string {
  return `portfolio-extras/presentations/tv?ids=${ids.join(",")}`;
}

export function projectPayload(input: ProjectInput, mode: "create" | "update"): { body: Record<string, unknown> } | { error: string } {
  const name = input.name.trim();
  if (!name) return { error: "Proje adı gerekli." };
  if (!known(input.type, PROJECT_TYPES)) return { error: "Proje türü seçin." };
  if (!known(input.stage, PROJECT_STAGES)) return { error: "Aşama seçin." };
  const minPrice = numberOrNull(input.minPrice);
  if (minPrice == null || minPrice < 0) return { error: "Min. fiyat sayı olmalı." };
  const downRaw = input.downPayment.trim();
  const down = downRaw === "" ? null : numberOrNull(downRaw);
  if (downRaw !== "" && (down == null || down < 0 || down > 100)) return { error: "Peşinat 0 ile 100 arasında olmalı." };
  const monthsRaw = input.months.trim();
  const months = monthsRaw === "" ? null : numberOrNull(monthsRaw);
  if (monthsRaw !== "" && (months == null || months < 0)) return { error: "Vade ay sayısı geçersiz." };
  const currency = known(input.currency, CURRENCIES) || "TRY";
  const body: Record<string, unknown> = {
    name,
    subtitle: input.subtitle.trim(),
    type: input.type,
    stage: input.stage,
    min_price: minPrice,
    currency,
    down_payment_rate: down,
    installment_months: months == null ? null : Math.floor(months),
    address_note: input.address.trim(),
    description: input.description.trim(),
    in_pool: input.inPool,
  };
  const city = optionalId(input.cityId, mode);
  const district = optionalId(input.districtId, mode);
  const company = optionalId(input.companyId, mode);
  const agency = optionalId(input.agencyId, mode);
  const consultant = optionalId(input.consultantId, mode);
  if (city === "bad" || district === "bad" || company === "bad" || agency === "bad" || consultant === "bad") {
    return { error: "Seçimler sayısal kimlik olmalı." };
  }
  if (city !== undefined) body.city_id = city;
  if (district !== undefined) body.district_id = district;
  if (company !== undefined) body.company_id = company;
  if (agency !== undefined) body.agency_id = agency;
  if (consultant !== undefined) body.consultant_id = consultant;
  return { body };
}

export function templatePayload(input: { title: string; days: string; quantity: string; required: boolean; active: boolean }): { body: Record<string, unknown> } | { error: string } {
  const title = input.title.trim();
  if (!title || title.length > 120) return { error: "Görev adı gerekli ve en fazla 120 karakter." };
  const days = numberOrNull(input.days);
  if (days == null || days < 0 || days > 365 || Math.floor(days) !== days) return { error: "Gün 0 ile 365 arasında olmalı." };
  const quantity = numberOrNull(input.quantity);
  if (quantity == null || quantity < 1 || quantity > 100 || Math.floor(quantity) !== quantity) return { error: "Adet 1 ile 100 arasında olmalı." };
  return { body: { title, days: Math.floor(days), quantity, is_required: input.required, is_active: input.active } };
}

export function servicePayload(input: {
  type: string;
  price: string;
  currency: string;
  portfolioId: string;
  contactId: string;
  consultantId: string;
  description: string;
}, mode: "create" | "update"): { body: Record<string, unknown> } | { error: string } {
  const type = input.type.trim();
  if (!type) return { error: "Hizmet türü seçin." };
  const price = numberOrNull(input.price);
  if (price == null || price < 0) return { error: "Fiyat sayı olmalı." };
  const portfolio = optionalId(input.portfolioId, mode);
  const contact = optionalId(input.contactId, mode);
  const consultant = optionalId(input.consultantId, mode);
  if (portfolio === "bad" || contact === "bad" || consultant === "bad") return { error: "Seçimler sayısal kimlik olmalı." };
  const body: Record<string, unknown> = {
    service_type: type,
    price,
    currency: known(input.currency, CURRENCIES) || "TRY",
    description: input.description.trim(),
  };
  if (portfolio !== undefined) body.portfolio_id = portfolio;
  if (contact !== undefined) body.contact_id = contact;
  if (consultant !== undefined) body.consultant_id = consultant;
  return { body };
}

export function marketingPayload(input: { action: string; channel: string; planned: string; done: string; budget: string; note: string }): { body: Record<string, unknown> } | { error: string } {
  const action = input.action.trim();
  if (!action) return { error: "Hareket adı gerekli." };
  if (!known(input.channel, MARKETING_CHANNELS)) return { error: "Kanal seçin." };
  if (!dateOrEmpty(input.planned)) return { error: "Plan tarihi seçin." };
  const done = input.done.trim();
  if (done && !dateOrEmpty(done)) return { error: "Bitiş tarihi geçersiz." };
  const budgetRaw = input.budget.trim();
  const budget = budgetRaw === "" ? null : numberOrNull(budgetRaw);
  if (budgetRaw !== "" && (budget == null || budget < 0)) return { error: "Bütçe sayı olmalı." };
  return {
    body: {
      action,
      channel: input.channel,
      planned_at: input.planned,
      done_at: done ? done : null,
      budget,
      note: input.note.trim(),
    },
  };
}

export function competitorPayload(input: {
  title: string;
  source: string;
  url: string;
  price: string;
  currency: string;
  area: string;
  rooms: string;
  distance: string;
  note: string;
}): { body: Record<string, unknown> } | { error: string } {
  const title = input.title.trim();
  if (!title) return { error: "Rakip ilan başlığı gerekli." };
  if (!known(input.source, COMPETITOR_SOURCES)) return { error: "Kaynak seçin." };
  const url = httpUrlOrEmpty(input.url);
  if (url == null) return { error: "Adres http veya https ile başlamalı." };
  const price = numberOrNull(input.price);
  if (price == null || price < 0) return { error: "Fiyat sayı olmalı." };
  const area = optionalNumber(input.area);
  const rooms = optionalNumber(input.rooms);
  const distance = optionalNumber(input.distance);
  if (area === "bad" || rooms === "bad" || distance === "bad") return { error: "Sayısal alanlar geçersiz." };
  return {
    body: {
      title,
      source: input.source,
      url: url || null,
      price,
      currency: known(input.currency, CURRENCIES) || "TRY",
      m2: area ?? null,
      room_count: rooms ?? null,
      distance_m: distance ?? null,
      note: input.note.trim(),
    },
  };
}

export function httpUrlOrEmpty(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export function readPageMeta(payload: unknown): { page: number; last: number; total: number } {
  const meta = readMeta(payload);
  return {
    page: Math.max(1, Math.floor(numberOrNull(meta.current_page) ?? 1)),
    last: Math.max(1, Math.floor(numberOrNull(meta.last_page) ?? 1)),
    total: Math.max(0, Math.floor(numberOrNull(meta.total) ?? 0)),
  };
}

export function readProjectCard(payload: unknown): ProjectCard | null {
  const row = readRecord(payload);
  if (!row || !/^\d+$/.test(textOf(row.id))) return null;
  return readProjects({ data: [row] })[0] ?? null;
}

export function readProjects(payload: unknown): ProjectCard[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    const city = nestedText(row, "city");
    const district = nestedText(row, "district");
    const status = textOf(row.status) || "active";
    return [{
      id,
      officeId: textOf(row.office_id),
      name: textOf(row.name) || `Proje ${id}`,
      subtitle: textOf(row.subtitle),
      typeLabel: optionLabel(PROJECT_TYPES, textOf(row.type)),
      stageLabel: optionLabel(PROJECT_STAGES, textOf(row.stage)),
      minPrice: formatMoney(row.min_price, row.currency),
      place: [city, district].filter(Boolean).join(" / "),
      company: nestedText(row, "company"),
      consultant: personName(row, "consultant"),
      payment: paymentLine(row.down_payment_rate, row.installment_months),
      status,
      statusLabel: optionLabel(PROJECT_STATUSES, status),
      inPool: flag(row.in_pool),
    }];
  });
}

export function readProjectForm(payload: unknown): ProjectInput | null {
  const row = readRecord(payload);
  if (!row || !textOf(row.id)) return null;
  return {
    name: textOf(row.name),
    subtitle: textOf(row.subtitle),
    type: textOf(row.type),
    stage: textOf(row.stage),
    minPrice: numberText(row.min_price),
    currency: textOf(row.currency) || "TRY",
    downPayment: numberText(row.down_payment_rate),
    months: numberText(row.installment_months),
    cityId: textOf(row.city_id) || nestedId(row.city),
    districtId: textOf(row.district_id) || nestedId(row.district),
    address: textOf(row.address_note),
    companyId: textOf(row.company_id) || nestedId(row.company),
    agencyId: textOf(row.agency_id) || nestedId(row.agency),
    consultantId: textOf(row.consultant_id) || nestedId(row.consultant),
    description: textOf(row.description),
    inPool: flag(row.in_pool),
  };
}

export function readCompanies(payload: unknown): CompanyRow[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    return [{
      id,
      name: textOf(row.name) || `Firma ${id}`,
      phone: textOf(row.office_phone),
      website: textOf(row.website),
      email: textOf(row.email),
      note: textOf(row.note),
      logo: textOf(row.logo_url),
      projects: textOf(row.project_count),
    }];
  });
}

export function readAgencies(payload: unknown): AgencyRow[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    return [{
      id,
      name: textOf(row.name) || `Acente ${id}`,
      contact: textOf(row.contact_person),
      phone: textOf(row.phone),
      email: textOf(row.email),
      website: textOf(row.website),
      note: textOf(row.note),
    }];
  });
}

export function readServices(payload: unknown): ServiceRow[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    const typeKey = textOf(row.service_type);
    return [{
      id,
      typeKey,
      typeLabel: textOf(row.service_type_label) || optionLabel(SERVICE_TYPES, typeKey),
      price: formatMoney(row.price, row.currency),
      rawPrice: numberText(row.price),
      currency: textOf(row.currency) || "TRY",
      portfolioId: textOf(row.portfolio_id),
      portfolio: textOf(row.portfolio_title),
      contactId: textOf(row.contact_id),
      contact: textOf(row.contact_name),
      consultantId: textOf(row.consultant_id) || nestedId(row.consultant),
      createdBy: textOf(row.created_by) || nestedId(row.created_by),
      consultant: textOf(row.consultant_name) || personName(row, "consultant"),
      office: textOf(row.office_name),
      description: textOf(row.description),
      createdAt: formatStamp(row.created_at),
    }];
  });
}

export function serviceExportRows(rows: readonly ServiceRow[]): Record<string, string>[] {
  return rows.map((row) => ({
    id: row.id,
    service_type: row.typeLabel,
    price: row.price,
    portfolio: row.portfolio,
    contact: row.contact,
    consultant: row.consultant,
    office: row.office,
    description: row.description,
    created_at: row.createdAt,
  }));
}

export function readServiceTypes(payload: unknown): NamedOption[] {
  const rows = recordList(payload).flatMap((row) => {
    const id = textOf(row.key) || textOf(row.id);
    const label = textOf(row.label);
    if (!id || !label) return [];
    return [{ id, label }];
  });
  return rows.length > 0 ? rows : SERVICE_TYPES.map((item) => ({ id: item.id, label: item.label }));
}

export function readShowcaseRows(payload: unknown): ShowcaseRow[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    const area = textOf(row.m2) || textOf(row.gross_m2) || textOf(row.net_m2) || textOf(row.area);
    const status = textOf(row.status) || textOf(row.state);
    const explicitLabel = textOf(row.status_label);
    const mappedStatus = explicitLabel || (optionLabel(PROJECT_STATUSES, status) === status ? statusLabel(status) : optionLabel(PROJECT_STATUSES, status));
    return [{
      id,
      title: textOf(row.title) || textOf(row.name) || `Portföy ${id}`,
      price: formatMoney(row.price, row.currency),
      area: area ? `${area} m²` : "",
      date: formatDay(row.created_at ?? row.listed_at ?? row.published_at ?? row.updated_at),
      status: mappedStatus,
      photo: firstPhoto(row),
    }];
  });
}

export function presentationVisible(rows: readonly ShowcaseRow[], query: string): ShowcaseRow[] {
  const q = query.trim().toLocaleLowerCase("tr-TR");
  if (!q) return [...rows];
  return rows.filter((row) => `${row.title} ${row.id} ${row.status}`.toLocaleLowerCase("tr-TR").includes(q));
}

export function readTvShow(payload: unknown): { slides: TvSlide[]; intervalSeconds: number } {
  const meta = readMeta(payload);
  const interval = numberOrNull(meta.interval_seconds);
  const slides = recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!id) return [];
    const area = textOf(row.m2);
    return [{
      id,
      title: textOf(row.title) || "Portföy",
      price: formatMoney(row.price, row.currency),
      area: area ? `${area} m²` : "",
      rooms: textOf(row.room_count),
      place: [textOf(row.district), textOf(row.neighborhood)].filter(Boolean).join(" / "),
      features: stringList(row.features),
      photos: photoList(row.photos),
      consultant: textOf(row.consultant_name),
      office: textOf(row.office_name),
    }];
  });
  return { slides, intervalSeconds: interval != null && interval > 0 ? interval : 10 };
}

export function readShowcaseUrl(payload: unknown): string {
  return findUrl(payload, 0);
}

export function readLinkedPortfolios(payload: unknown): LinkedPortfolio[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.portfolio_id) || textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    return [{
      id,
      title: textOf(row.title) || `Portföy ${id}`,
      price: formatMoney(row.price, row.currency),
      status: textOf(row.status),
      stage: textOf(row.stage_label),
      block: textOf(row.block),
      unit: textOf(row.unit_no),
    }];
  });
}

export function readTemplates(payload: unknown): TaskTemplate[] {
  const rows = recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    return [{
      id,
      title: textOf(row.title),
      days: numberText(row.days),
      quantity: numberText(row.quantity) || "1",
      required: flag(row.is_required),
      active: row.is_active == null ? true : flag(row.is_active),
      sort: numberOrNull(row.sort) ?? 0,
    }];
  });
  return rows.sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "tr"));
}

export function readTemplateTasks(payload: unknown): TemplateTaskRow[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!id) return [];
    const ref = isRecord(row.source_ref) ? row.source_ref : {};
    const quantity = numberOrNull(ref.quantity) ?? numberOrNull(row.quantity) ?? 1;
    const title = textOf(ref.template_title) || textOf(row.title);
    return [{
      id,
      title: templateTaskTitle(title, quantity),
      due: formatStamp(row.due_at),
      days: textOf(ref.days) || textOf(row.offset_days),
      quantity: String(quantity),
      required: flag(row.is_required),
      status: textOf(row.status),
    }];
  });
}

export function readMarketing(payload: unknown): MarketingRow[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    const channel = textOf(row.channel);
    return [{
      id,
      action: textOf(row.action),
      channel,
      channelLabel: optionLabel(MARKETING_CHANNELS, channel),
      planned: dateInput(row.planned_at),
      done: dateInput(row.done_at),
      budget: numberText(row.budget),
      note: textOf(row.note),
      author: textOf(row.created_by_name),
    }];
  });
}

export function readCompetitors(payload: unknown): CompetitorRow[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    if (!/^\d+$/.test(id)) return [];
    const source = textOf(row.source);
    return [{
      id,
      title: textOf(row.title),
      source,
      sourceLabel: optionLabel(COMPETITOR_SOURCES, source),
      url: textOf(row.url),
      price: formatMoney(row.price, row.currency),
      rawPrice: numberText(row.price),
      currency: textOf(row.currency) || "TRY",
      area: numberText(row.m2),
      rooms: numberText(row.room_count),
      distance: numberText(row.distance_m),
      note: textOf(row.note),
    }];
  });
}

export function readBlockedUsers(payload: unknown): { blocked: PersonOption[]; candidates: PersonOption[] } {
  const meta = readMeta(payload);
  return {
    blocked: people(recordList(payload)),
    candidates: people(Array.isArray(meta.candidates) ? meta.candidates : []),
  };
}

export function blockedEditorRows(blocked: readonly PersonOption[], candidates: readonly PersonOption[]): PersonOption[] {
  const seen = new Set<string>();
  const rows: PersonOption[] = [];
  for (const person of [...blocked, ...candidates]) {
    if (seen.has(person.id)) continue;
    seen.add(person.id);
    rows.push(person);
  }
  return rows;
}

export function idNameOptions(payload: unknown): NamedOption[] {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.user_id) || textOf(row.id);
    const label = textOf(row.name) || textOf(row.title) || textOf(row.label) || [textOf(row.first_name), textOf(row.last_name)].filter(Boolean).join(" ");
    if (!/^\d+$/.test(id) || !label) return [];
    return [{ id, label }];
  });
}

export function optionLabel(options: readonly { id: string; label: string }[], id: string): string {
  return options.find((item) => item.id === id)?.label ?? id;
}

export function formatMoney(amount: unknown, currency: unknown): string {
  const value = numberOrNull(amount);
  if (value == null) return "";
  const code = textOf(currency) || "TRY";
  const formatted = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(value);
  return `${formatted} ${code}`;
}

export function formatStamp(value: unknown): string {
  const text = textOf(value);
  if (!text) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

export function dateInput(value: unknown): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(textOf(value));
  return match?.[1] ?? "";
}

export function readRecord(payload: unknown): Record<string, unknown> | null {
  if (!isRecord(payload)) return null;
  if (isRecord(payload.data)) return payload.data;
  return payload;
}

export function readMeta(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload)) return {};
  return isRecord(payload.meta) ? payload.meta : {};
}

export function recordList(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  if (Array.isArray(payload.data)) return payload.data.filter(isRecord);
  if (isRecord(payload.data) && Array.isArray(payload.data.data)) return payload.data.data.filter(isRecord);
  return [];
}

export function textOf(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function payloadData(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload)) return {};
  if (isRecord(payload.data)) return payload.data;
  return payload;
}

function paymentLine(rate: unknown, months: unknown): string {
  const parts: string[] = [];
  const down = numberOrNull(rate);
  const term = numberOrNull(months);
  if (down != null) parts.push(`Peşinat %${down}`);
  if (term != null) parts.push(`${term} ay vade`);
  return parts.join(" · ");
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    active: "Aktif",
    published: "Yayında",
    draft: "Taslak",
    prospect: "Aday",
    incomplete_data: "Eksik Bilgi",
    pending: "Onay bekliyor",
    pending_approval: "Onay bekliyor",
    sold: "Satıldı",
    rented: "Kiralandı",
    closed: "Kapalı",
    passive: "Pasif",
    cancelled: "İptal",
    archived: "Arşiv",
    expired: "Süresi doldu",
  };
  const key = status.trim().toLowerCase();
  return labels[key] ?? status;
}

function firstPhoto(row: Record<string, unknown>): string {
  for (const key of ["cover_url", "photo_url", "thumbnail_url", "image_url", "cover"]) {
    const value = textOf(row[key]);
    if (value.startsWith("/") || /^https?:\/\//i.test(value)) return value;
  }
  const listed = photoList(row.media ?? row.photos ?? row.images ?? row.gallery);
  return listed[0] ?? "";
}

function photoList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" && (item.startsWith("/") || /^https?:\/\//i.test(item))) return [item];
    if (!isRecord(item)) return [];
    const url = textOf(item.url) || textOf(item.thumb) || textOf(item.src);
    if (url.startsWith("/") || /^https?:\/\//i.test(url)) return [url];
    return [];
  });
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" && item.trim()) return [item.trim()];
    if (isRecord(item) && textOf(item.name)) return [textOf(item.name)];
    return [];
  });
}

function people(rows: unknown[]): PersonOption[] {
  return rows.flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = textOf(item.user_id) || textOf(item.id);
    if (!/^\d+$/.test(id)) return [];
    return [{ id, name: textOf(item.name) || `Kullanıcı ${id}` }];
  });
}

function nestedText(row: Record<string, unknown>, key: string): string {
  const direct = textOf(row[`${key}_name`]);
  if (direct) return direct;
  const value = row[key];
  if (typeof value === "string") return value.trim();
  if (!isRecord(value)) return "";
  return textOf(value.name) || textOf(value.title);
}

function personName(row: Record<string, unknown>, key: string): string {
  const direct = textOf(row[`${key}_name`]);
  if (direct) return direct;
  const value = row[key];
  if (typeof value === "string") return value.trim();
  if (!isRecord(value)) return "";
  const joined = [textOf(value.first_name), textOf(value.last_name)].filter(Boolean).join(" ");
  return joined || textOf(value.name);
}

function nestedId(value: unknown): string {
  if (!isRecord(value)) return "";
  const id = textOf(value.id);
  return /^\d+$/.test(id) ? id : "";
}

function numberText(value: unknown): string {
  const parsed = numberOrNull(value);
  return parsed == null ? "" : String(parsed);
}

function formatDay(value: unknown): string {
  const text = textOf(value);
  if (!text) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text.slice(0, 10);
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(date);
}

function findUrl(value: unknown, depth: number): string {
  if (depth > 5) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    // #3178: the portal proxy rewrites share links to relative /portal/share/... paths.
    if (/^\/portal\/share\/[a-z]+\/[A-Za-z0-9_-]+/.test(trimmed)) return trimmed;
    return "";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findUrl(item, depth + 1);
      if (found) return found;
    }
    return "";
  }
  if (!isRecord(value)) return "";
  for (const key of ["url", "link", "showcase_url", "showcase_link", "href"]) {
    const found = findUrl(value[key], depth + 1);
    if (found) return found;
  }
  for (const nested of Object.values(value)) {
    const found = findUrl(nested, depth + 1);
    if (found) return found;
  }
  return "";
}

function withQuery(path: string, query: Record<string, string>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

function known(value: string, options: readonly { id: string }[]): string {
  return options.some((item) => item.id === value) ? value : "";
}

function digits(value: string): string {
  return /^\d+$/.test(value.trim()) ? value.trim() : "";
}

function dateOrEmpty(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : "";
}

function optionalId(value: string, mode: "create" | "update"): number | null | undefined | "bad" {
  const trimmed = value.trim();
  if (!trimmed) return mode === "update" ? null : undefined;
  if (!/^\d+$/.test(trimmed)) return "bad";
  return Number(trimmed);
}

function optionalNumber(value: string): number | null | "bad" {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = numberOrNull(trimmed);
  if (parsed == null || parsed < 0) return "bad";
  return parsed;
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes(",") && !trimmed.includes(".") ? trimmed.replace(",", ".") : trimmed;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function flag(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

function money(value: number | null): string {
  if (value == null) return "yok";
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(value);
}

function signed(value: number): string {
  const formatted = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
}

function stamp(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}
