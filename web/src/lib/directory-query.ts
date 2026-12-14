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
  if (query.ofis) {
    params.set("ofis", query.ofis);
  }
  if (page > 1) {
    params.set("page", String(page));
  }
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}
