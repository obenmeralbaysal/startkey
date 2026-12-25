export type SelectOption = { value: string; label: string; keywords?: string; disabled?: boolean };

export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

/** Türkçe harfleri sadeleştirir: «İstanbul», «istanbul» ve «ISTANBUL» aynı aranır. */
export function searchKey(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .trim();
}

export function filterOptions<T extends SelectOption>(options: readonly T[], query: string): T[] {
  const words = searchKey(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...options];
  return options.filter((option) => {
    const text = searchKey(`${option.label} ${option.keywords ?? ""}`);
    return words.every((word) => text.includes(word));
  });
}

export function sortOptions<T extends SelectOption>(options: readonly T[]): T[] {
  return [...options].sort((a, b) => a.label.localeCompare(b.label, "tr", { numeric: true }));
}

/** İlk, son ve geçerli sayfanın iki yanı; aradaki boşluk "gap". */
export function pageItems(page: number, pages: number): Array<number | "gap"> {
  const last = Math.max(1, Math.floor(pages) || 1);
  const current = Math.min(Math.max(1, Math.floor(page) || 1), last);
  const shown = [1, current - 1, current, current + 1, last].filter((item) => item >= 1 && item <= last);
  const sorted = [...new Set(shown)].sort((a, b) => a - b);
  const items: Array<number | "gap"> = [];
  sorted.forEach((item, index) => {
    const before = sorted[index - 1];
    if (before !== undefined && item - before === 2) items.push(item - 1);
    else if (before !== undefined && item - before > 2) items.push("gap");
    items.push(item);
  });
  return items;
}

/** Yazılan fiyatı tr-TR gösterimine çevirir: "1250000,5" -> "1.250.000,5". */
export function formatPriceText(text: string): string {
  const clean = text.replace(/[^\d,]/g, "");
  const comma = clean.indexOf(",");
  const whole = (comma < 0 ? clean : clean.slice(0, comma)).replace(/^0+(?=\d)/, "");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (comma < 0) return grouped;
  return `${grouped || "0"},${clean.slice(comma + 1).replace(/,/g, "").slice(0, 2)}`;
}

export function parsePriceText(text: string): number | undefined {
  const formatted = formatPriceText(text);
  if (!formatted) return undefined;
  const value = Number(formatted.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(value) ? value : undefined;
}

export function priceToText(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0) return "";
  return formatPriceText(String(Math.round(value * 100) / 100).replace(".", ","));
}

/** Biçimleme sonrası imleç, solunda aynı sayıda rakam (ve virgül) kalacak yere döner. */
export function caretAfter(formatted: string, digitsBefore: number): number {
  if (digitsBefore <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (formatted[index] !== ".") seen += 1;
    if (seen === digitsBefore) return index + 1;
  }
  return formatted.length;
}
