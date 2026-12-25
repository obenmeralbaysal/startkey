import { withLang } from "./portal-ux.ts";

/** Entegrasyonlar and the pages that only opened from it. */
const HIDDEN_SETTINGS = new Set(["integrations", "sellers", "whatsapp", "email"]);

/** Old office paths that must land on the new screen before the page renders. */
export function officeSectionRedirect(parts: readonly string[], lang?: string | null): string | null {
  const path = officeSectionPath(parts);
  if (!path) return null;
  return withLang(path, lang);
}

function officeSectionPath(parts: readonly string[]): string | null {
  if (parts[0] === "team") {
    return "/portal/office/settings/team";
  }
  if (parts[0] === "sahibinden") {
    return "/portal/office/portfolios/new";
  }
  // Hidden sections. Their records and background work stay as they are.
  if (parts[0] === "branches" || (parts[0] === "settings" && HIDDEN_SETTINGS.has(parts[1] ?? ""))) {
    return "/portal/office/settings/office";
  }
  return null;
}
