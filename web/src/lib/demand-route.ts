export type DemandRoute = "list" | "create" | "pool" | "detail" | "missing";

export type DemandCloseResult = "success" | "failure" | "cancelled";

/** `new` is the create form. `pool` is the office stub. Only a positive integer opens a demand. */
export function demandRoute(id: string | undefined): DemandRoute {
  if (!id) return "list";
  if (id === "new") return "create";
  if (id === "pool") return "pool";
  if (/^[1-9]\d*$/.test(id)) return "detail";
  return "missing";
}

export function demandCloseBody(result: DemandCloseResult, note: string): { result: DemandCloseResult; note?: string } {
  const trimmed = note.trim();
  if (!trimmed) return { result };
  return { result, note: trimmed };
}
