export type ListingType = "sale" | "rent";

export type ManualField = "contact" | "category" | "type" | "price" | "city" | "district" | "neighborhood";

export type ManualDraftInput = {
  contactId: string;
  categoryId: string;
  type: string;
  price: string;
  cityId: string;
  districtId: string;
  neighborhoodId: string;
  title?: string;
};

export type ManualDraftBody = {
  contact_id: number;
  category_id: number;
  city_id: number;
  district_id: number;
  neighborhood_id: number;
  price: number;
  type: ListingType;
  title: string | null;
};

export type CategoryOption = {
  id: string;
  label: string;
  depth: number;
};

export type ContactOption = {
  id: string;
  label: string;
  digits: string;
};

export type ContactCreateInput = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
};

export type ContactCreateBody = {
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
};

const CHILD_KEYS = ["children", "subcategories", "sub_categories", "child_categories"] as const;
const LABEL_KEYS = ["name", "title", "label"] as const;

export function listingPrice(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

export function listingType(raw: string): ListingType | null {
  if (raw === "sale" || raw === "rent") {
    return raw;
  }
  return null;
}

export function manualDraftIssues(input: ManualDraftInput): ManualField[] {
  const issues: ManualField[] = [];
  if (!positiveId(input.contactId)) issues.push("contact");
  if (!positiveId(input.categoryId)) issues.push("category");
  if (!listingType(input.type)) issues.push("type");
  if (listingPrice(input.price) == null) issues.push("price");
  if (!positiveId(input.cityId)) issues.push("city");
  if (!positiveId(input.districtId)) issues.push("district");
  if (!positiveId(input.neighborhoodId)) issues.push("neighborhood");
  return issues;
}

export function manualDraftBody(input: ManualDraftInput): ManualDraftBody | null {
  const price = listingPrice(input.price);
  const type = listingType(input.type);
  const contactId = positiveId(input.contactId);
  const categoryId = positiveId(input.categoryId);
  const cityId = positiveId(input.cityId);
  const districtId = positiveId(input.districtId);
  const neighborhoodId = positiveId(input.neighborhoodId);
  if (price == null || !type || !contactId || !categoryId || !cityId || !districtId || !neighborhoodId) {
    return null;
  }
  const title = (input.title ?? "").trim();
  return {
    contact_id: contactId,
    category_id: categoryId,
    city_id: cityId,
    district_id: districtId,
    neighborhood_id: neighborhoodId,
    price,
    type,
    title: title === "" ? null : title,
  };
}

export function preferCategoryTree(payload: unknown): boolean {
  return records(payload).some((node) => childrenOf(node).length > 0);
}

export function flattenCategories(payload: unknown): CategoryOption[] {
  const out: CategoryOption[] = [];
  const walk = (nodes: Record<string, unknown>[], depth: number) => {
    for (const node of nodes) {
      const id = idString(node.id);
      if (id) {
        out.push({ id, label: categoryLabel(node, id), depth });
      }
      walk(childrenOf(node), depth + 1);
    }
  };
  walk(records(payload), 0);
  return out;
}

export function searchCategories(options: CategoryOption[], query: string): CategoryOption[] {
  const needle = query.trim().toLocaleLowerCase("tr");
  if (needle === "") {
    return options;
  }
  return options.filter((option) => option.label.toLocaleLowerCase("tr").includes(needle));
}

export function contactOptions(payload: unknown): ContactOption[] {
  const source = isRecord(payload) && Array.isArray(payload.contacts) ? payload.contacts.filter(isRecord) : records(payload);
  const options: ContactOption[] = [];
  for (const row of source) {
    const id = idString(row.id);
    if (!id) continue;
    const name = personName(row);
    const phone = stringField(row, ["phone", "mobile", "gsm"]);
    const label = [name, phone].filter((part) => part !== "").join(" · ");
    options.push({ id, label: label || id, digits: phone.replace(/\D/g, "") });
  }
  return options;
}

export function filterContacts(options: ContactOption[], query: string): ContactOption[] {
  const needle = query.trim().toLocaleLowerCase("tr");
  if (needle === "") {
    return options;
  }
  const digits = needle.replace(/\D/g, "");
  return options.filter((option) => {
    if (option.label.toLocaleLowerCase("tr").includes(needle)) {
      return true;
    }
    return digits.length >= 3 && option.digits.includes(digits);
  });
}

export function contactCreateBody(input: ContactCreateInput): ContactCreateBody | null {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const phone = input.phone.trim();
  const email = input.email.trim();
  if (firstName === "" || lastName === "" || phone === "") {
    return null;
  }
  if (email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return null;
  }
  return {
    first_name: firstName,
    last_name: lastName,
    phone,
    email: email === "" ? null : email,
  };
}

export function recordId(payload: unknown): string {
  if (!isRecord(payload)) {
    return "";
  }
  const data = isRecord(payload.data) ? payload.data : payload;
  return idString(data.id);
}

function positiveId(raw: string): number | null {
  const id = idString(raw);
  if (!id) return null;
  const value = Number(id);
  return Number.isSafeInteger(value) ? value : null;
}

function idString(value: unknown): string {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return String(value);
  }
  if (typeof value === "string" && /^[1-9]\d*$/.test(value.trim())) {
    return value.trim();
  }
  return "";
}

function categoryLabel(node: Record<string, unknown>, id: string): string {
  return stringField(node, LABEL_KEYS) || id;
}

function personName(row: Record<string, unknown>): string {
  const first = stringField(row, ["first_name"]);
  const last = stringField(row, ["last_name"]);
  const joined = `${first} ${last}`.trim();
  return joined || stringField(row, ["full_name", "name", "title"]);
}

function stringField(row: Record<string, unknown>, keys: readonly string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

function childrenOf(node: Record<string, unknown>): Record<string, unknown>[] {
  for (const key of CHILD_KEYS) {
    const value = node[key];
    if (Array.isArray(value)) {
      return value.filter(isRecord);
    }
  }
  return [];
}

function records(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter(isRecord);
  }
  if (!isRecord(payload)) {
    return [];
  }
  for (const key of ["data", "categories", "tree"] as const) {
    const value = payload[key];
    if (Array.isArray(value)) {
      return value.filter(isRecord);
    }
    if (isRecord(value)) {
      if (Array.isArray(value.data)) return value.data.filter(isRecord);
      if (Array.isArray(value.categories)) return value.categories.filter(isRecord);
      if (idString(value.id) || childrenOf(value).length > 0) return [value];
    }
  }
  if (idString(payload.id) || childrenOf(payload).length > 0) {
    return [payload];
  }
  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
