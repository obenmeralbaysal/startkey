import { canVerify, type OfficeMembership } from "../components/portal/office/access.ts";

export type QuickInputType = "file" | "date" | "text" | "number" | "checkbox";

export type QuickRule = {
  id: number;
  label: string;
  inputType: QuickInputType;
  required: boolean;
  active: boolean;
};

export type QuickValues = Readonly<Record<number, string>>;
export type QuickFiles = Readonly<Record<number, boolean>>;

export type ComplianceSubmitBody = {
  stage: "activate";
  items: Record<string, { value: string }>;
};

export type UltraQuickBody = {
  type?: "sale" | "rent";
  currency?: string;
};

const INPUT_TYPES = new Set<QuickInputType>(["file", "date", "text", "number", "checkbox"]);

/** Approver skips required activation documents only when the office flag is present and true. */
export function activationDocsExempt(office: OfficeMembership | undefined): boolean {
  return office?.approvers_exempt_from_activation_docs === true && canVerify(office);
}

export function activationRules(payload: unknown): QuickRule[] {
  return ruleRows(payload).flatMap(normalizeRule).filter((rule) => rule.active);
}

export function missingRequired(rules: readonly QuickRule[], values: QuickValues, files: QuickFiles, docsExempt: boolean): QuickRule[] {
  if (docsExempt) {
    return [];
  }
  return rules.filter((rule) => rule.active && rule.required && !ruleFilled(rule, values, files));
}

export function canSubmit(rules: readonly QuickRule[], values: QuickValues, files: QuickFiles, docsExempt: boolean): boolean {
  return missingRequired(rules, values, files, docsExempt).length === 0;
}

/** JSON body for compliance-submit. Empty optional values and file-only rules stay out; files travel as multipart. */
export function complianceSubmitBody(rules: readonly QuickRule[], values: QuickValues): ComplianceSubmitBody {
  const items: Record<string, { value: string }> = {};
  for (const rule of rules) {
    if (!rule.active || rule.inputType === "file") {
      continue;
    }
    const value = ruleValue(rule, values);
    if (value === "") {
      continue;
    }
    items[String(rule.id)] = { value };
  }
  return { stage: "activate", items };
}

/** Ultra-quick accepts currency and sale/rent only. Title and price are never sent. */
export function ultraQuickBody(input: { type?: unknown; currency?: unknown; title?: unknown; price?: unknown } | null | undefined): UltraQuickBody {
  const body: UltraQuickBody = {};
  if (input?.type === "sale" || input?.type === "rent") {
    body.type = input.type;
  }
  if (typeof input?.currency === "string" && input.currency.trim() !== "") {
    body.currency = input.currency.trim();
  }
  return body;
}

export function isPackageLimit(error: { message?: string; kinds?: readonly string[]; fields?: Readonly<Record<string, string>> }): boolean {
  if (error.kinds?.includes("package_limit")) {
    return true;
  }
  if (error.fields && Object.keys(error.fields).some((key) => key === "package_limit" || key.endsWith(".package_limit"))) {
    return true;
  }
  return typeof error.message === "string" && error.message.toLowerCase().includes("package_limit");
}

export function submitNotice(payload: unknown, copy: { pending: string; saved: string }): string {
  const message = messageOf(payload);
  const line = routedPending(payload) ? copy.pending : copy.saved;
  if (message === "") {
    return line;
  }
  if (routedPending(payload) ? mentionsPending(message) : mentionsSaved(message)) {
    return message;
  }
  return `${message} ${line}`;
}

/** Ultra-quick draft (prospect, no price, no category) or a listing waiting on activation approval. */
export function isUltraQuickDraft(portfolio: unknown): boolean {
  const source = portfolioRecord(portfolio);
  if (!source) {
    return false;
  }
  const status = String(source.status ?? "");
  if (status === "pending_activation_approval" || status === "pending_activation") {
    return true;
  }
  const draft = source.is_draft === true || source.is_draft === 1 || source.is_draft === "1";
  const price = source.price;
  const priceEmpty = price == null || price === "";
  const category = Number(source.category_id ?? 0);
  return draft && status === "prospect" && priceEmpty && category === 0;
}

function portfolioRecord(portfolio: unknown): Record<string, unknown> | null {
  const row = asRecord(portfolio);
  if (!row) {
    return null;
  }
  const nested = asRecord(row.data);
  if (nested && (nested.status != null || nested.is_draft != null)) {
    return nested;
  }
  return row;
}

function routedPending(payload: unknown): boolean {
  const root = asRecord(payload);
  if (!root) {
    return false;
  }
  const data = asRecord(root.data);
  const routed = root.routed ?? data?.routed;
  if (routed === "pending_activation_approval") {
    return true;
  }
  const message = messageOf(payload);
  return message.includes("pending_activation_approval") || mentionsPending(message);
}

function messageOf(payload: unknown): string {
  const root = asRecord(payload);
  return root && typeof root.message === "string" ? root.message.trim() : "";
}

function mentionsPending(message: string): boolean {
  return /onay|approval|freigabe|pending_activation/i.test(message);
}

function mentionsSaved(message: string): boolean {
  return /kayded|saved|gespeichert|sahibinden/i.test(message);
}

function ruleFilled(rule: QuickRule, values: QuickValues, files: QuickFiles): boolean {
  if (rule.inputType === "file") {
    return files[rule.id] === true;
  }
  return ruleValue(rule, values) !== "";
}

function ruleValue(rule: QuickRule, values: QuickValues): string {
  const raw = (values[rule.id] ?? "").trim();
  if (rule.inputType === "checkbox") {
    return raw === "1" || raw === "true" ? "1" : "";
  }
  return raw;
}

function ruleRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  const root = asRecord(payload);
  if (!root) {
    return [];
  }
  if (Array.isArray(root.data)) {
    return root.data;
  }
  const data = asRecord(root.data);
  if (data && Array.isArray(data.rules)) {
    return data.rules;
  }
  if (Array.isArray(root.rules)) {
    return root.rules;
  }
  return [];
}

function normalizeRule(row: unknown): QuickRule[] {
  const record = asRecord(row);
  if (!record) {
    return [];
  }
  const source = asRecord(record.rule) ?? record;
  const id = Number(source.id);
  if (!Number.isInteger(id) || id <= 0) {
    return [];
  }
  const stage = source.stage;
  if (typeof stage === "string" && stage !== "" && stage !== "activate") {
    return [];
  }
  const rawType = String(source.input_type ?? source.type ?? "text");
  const inputType: QuickInputType = rawType === "boolean" ? "checkbox" : INPUT_TYPES.has(rawType as QuickInputType) ? rawType as QuickInputType : "text";
  const active = source.is_active !== false && source.active !== false && source.status !== "inactive";
  const required = source.is_required === true || source.required === true;
  const label = typeof source.label === "string" && source.label.trim() !== "" ? source.label.trim() : "Evrak";
  return [{ id, label, inputType, required, active }];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
