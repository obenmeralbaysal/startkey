export type FilterValues = Record<string, string>;

export function filterStorageKey(key: string): string {
  return `sk:filters:${key}`;
}

/** Non-empty values that differ from the default are written. Other keys are ignored when defaults are given. */
export function encodeFilters(values: FilterValues, defaults?: FilterValues): URLSearchParams {
  const params = new URLSearchParams();
  const keys = defaults ? Object.keys(defaults) : Object.keys(values);
  for (const key of keys) {
    const value = values[key] ?? "";
    if (value === "") continue;
    if (defaults && value === defaults[key]) continue;
    params.set(key, value);
  }
  return params;
}

/** Keys present in the query. Missing keys are left out so storage can fill them. */
export function decodeFilters(params: URLSearchParams, defaults: FilterValues): FilterValues {
  const next: FilterValues = {};
  for (const key of Object.keys(defaults)) {
    if (params.has(key)) next[key] = params.get(key) ?? "";
  }
  return next;
}

export function readStoredFilters(raw: string | null): FilterValues {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const next: FilterValues = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") next[key] = value;
    }
    return next;
  } catch {
    return {};
  }
}

/** Defaults, then storage, then URL. Only keys in `defaults` are kept. URL wins. */
export function resolveFilters(defaults: FilterValues, stored: FilterValues, url: FilterValues): FilterValues {
  const next = { ...defaults };
  for (const key of Object.keys(defaults)) {
    if (typeof stored[key] === "string") next[key] = stored[key];
    if (typeof url[key] === "string") next[key] = url[key];
  }
  return next;
}
