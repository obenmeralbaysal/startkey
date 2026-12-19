export interface DirectoryQueryState {
  q: string;
  il: string;
  ilce: string;
  ofis: string;
}

export function sortTurkish(values: readonly string[]): string[] {
  return [...values].sort((a, b) => a.localeCompare(b, "tr"));
}

/** İ/i/ı, ç/c, ş/s, ğ/g, ö/o, ü/u, case. */
export function foldTurkish(value: string): string {
  return value
    .replaceAll("İ", "i")
    .replaceAll("I", "i")
    .replaceAll("ı", "i")
    .toLocaleLowerCase("tr")
    .replaceAll("ş", "s")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c");
}

/** Office id or name: trim, then the same Turkish fold as city search. */
export function officeTermKey(value: string): string {
  return foldTurkish(value.trim());
}

export function officeNameMatches(name: string, query: string): boolean {
  const needle = officeTermKey(query);
  if (!needle) return true;
  return officeTermKey(name).includes(needle);
}

export function selectedOfficeId(offices: readonly { id: string; name?: string }[], ofis: string): string {
  const key = officeTermKey(ofis);
  if (!key) return "";
  const byId = offices.find((office) => officeTermKey(office.id) === key);
  if (byId) return byId.id;
  return offices.find((office) => office.name != null && office.name !== "" && officeTermKey(office.name) === key)?.id ?? "";
}

/** Keep the selected office in the box when the search field has filtered it out. */
export function officeSelectOptions<T extends { id: string }>(visible: readonly T[], chosen: T | undefined): T[] {
  if (!chosen || visible.some((office) => office.id === chosen.id)) {
    return [...visible];
  }
  return [chosen, ...visible];
}

export function directoryHref(basePath: string, query: DirectoryQueryState, page = 1): string {
  const params = new URLSearchParams();
  if (query.q) {
    params.set("q", query.q);
  }
  if (query.il) {
    params.set("il", query.il);
  }
  if (query.ilce) {
    params.set("ilce", query.ilce);
  }
  const ofis = query.ofis.trim();
  if (ofis) {
    params.set("ofis", ofis);
  }
  if (page > 1) {
    params.set("page", String(page));
  }
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}
