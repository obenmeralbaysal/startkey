/**
 * Eksik alan uyarısı: Oben kuralı — uyarı eksik alanların adını yazar,
 * ör. «Eksik alanlar: Fiyat, İlçe». İlk eksik alan işaretlenir ve görünür alana kaydırılır.
 */

export type MissingField = {
  label: string;
  /** Alanı bulmak için CSS seçici (form içinde). */
  selector?: string;
};

export function missingFieldsMessage(labels: readonly string[], prefix = "Eksik alanlar"): string {
  const names = [...new Set(labels.map((label) => label.trim()).filter((label) => label !== ""))];
  if (names.length === 0) return "Eksik alanları tamamlayın.";
  return prefix + ": " + names.join(", ") + ".";
}

/** İlk eksik alanı görünür alana kaydırır ve odaklar. Bulunan öğeyi döndürür. */
export function revealMissingField(root: ParentNode | null | undefined, selector: string | undefined): HTMLElement | null {
  if (!root || !selector) return null;
  const host = root.querySelector(selector);
  if (!(host instanceof HTMLElement)) return null;
  const focusable = host.matches("input, select, textarea, button")
    ? host
    : host.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea, button");
  const target = focusable ?? host;
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  try {
    target.focus({ preventScroll: true });
  } catch {
    // odaklanamayan öğe sorun değil
  }
  return target;
}

/** React durumu işlendikten sonra ilk eksik alana gider. */
export function revealMissingFieldSoon(root: ParentNode | null | undefined, selector: string | undefined): void {
  if (typeof window === "undefined") return;
  window.setTimeout(() => revealMissingField(root, selector), 0);
}
