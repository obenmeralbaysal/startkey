import type { ContactOption } from "./manual-listing";

export type PersonSeed = { firstName: string; lastName: string; phone: string };

/** What the speech says about the listing owner or the demand customer. */
export type VoicePerson = {
  /** matched: one contact found. choose: the user picks. new: nobody found, the form opens prefilled. */
  mode: "matched" | "choose" | "new" | "none";
  match: ContactOption | null;
  question: string;
  candidates: ContactOption[];
  seed: PersonSeed;
};

export type PersonSheet = "choose" | "new" | null;

export function voicePerson(kind: "portfolio" | "demand", resolved: unknown): VoicePerson {
  const source = record(resolved) ?? {};
  const prefix = kind === "portfolio" ? "owner" : "customer";
  const seed = {
    firstName: textOf(source[`${prefix}_first_name`]),
    lastName: textOf(source[`${prefix}_last_name`]),
    phone: textOf(source[`${prefix}_phone`]),
  };
  const match = option(source.contact_id, source.contact_label);
  const asked = (Array.isArray(source.ambiguities) ? source.ambiguities : []).map(record).find((row) => row?.field === "contact");
  const candidates = (Array.isArray(asked?.candidates) ? asked.candidates : [])
    .map(record)
    .flatMap((row) => option(row?.id, row?.label) ?? []);
  return {
    mode: match ? "matched" : candidates.length > 0 ? "choose" : hasSeed(seed) ? "new" : "none",
    match,
    question: textOf(asked?.question) || "Bu bilgilerle birden fazla kişi bulundu. Hangisi?",
    candidates: match ? [] : candidates,
    seed,
  };
}

/** A draft read from a listing page only names the owner. */
export function seededPerson(seed: PersonSeed): VoicePerson {
  return { mode: hasSeed(seed) ? "new" : "none", match: null, question: "", candidates: [], seed };
}

export function firstSheet(person: VoicePerson): PersonSheet {
  return person.mode === "choose" || person.mode === "new" ? person.mode : null;
}

/** The contact list is capped, so a chosen contact may be missing from it. */
export function withPicked(options: ContactOption[], picked: ContactOption | null): ContactOption[] {
  return !picked || options.some((row) => row.id === picked.id) ? options : [picked, ...options];
}

export function contactName(row: ContactOption): string {
  return row.label.split(" · ")[0];
}

export function pickedText(row: ContactOption): string {
  return `Konuşmadaki bilgiyle eşleşen kişi seçildi: ${contactName(row)}. Yanlışsa listeden değiştirin.`;
}

function option(id: unknown, label: unknown): ContactOption | null {
  const key = typeof id === "number" || typeof id === "string" ? String(id) : "";
  if (!/^[1-9]\d*$/.test(key)) return null;
  const name = textOf(label) || `Kişi #${key}`;
  return { id: key, label: name, digits: (name.split(" · ")[1] ?? "").replace(/\D/g, "") };
}

function hasSeed(seed: PersonSeed): boolean {
  return seed.firstName !== "" || seed.lastName !== "" || seed.phone !== "";
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
