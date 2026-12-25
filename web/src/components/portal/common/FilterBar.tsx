"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { decodeFilters, encodeFilters, filterStorageKey, readStoredFilters, resolveFilters } from "@/lib/filter-state";

export function usePersistentFilters<T extends Record<string, string>>(
  key: string,
  defaults: T,
  options?: { aliases?: Partial<Record<keyof T & string, string[]>> },
) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const serialized = JSON.stringify(defaults);
  const aliasKey = JSON.stringify(options?.aliases ?? {});
  const [values, setValuesState] = useState<T>(defaults);
  // Query string this hook last wrote but the router has not applied yet.
  // While it is pending, an older search value must not overwrite the newer values.
  const pending = useRef<string | null>(null);

  useEffect(() => {
    const current = JSON.parse(serialized) as T;
    const aliases = JSON.parse(aliasKey) as Record<string, string[]>;
    const incoming = new URLSearchParams(search.toString());
    if (pending.current !== null) {
      if (normalizeQuery(incoming) !== pending.current) return;
      pending.current = null;
    }
    let stored: Record<string, string> = {};
    try {
      stored = readStoredFilters(window.localStorage.getItem(filterStorageKey(key)));
    } catch {
      stored = {};
    }
    const url = decodeFilters(incoming, current);
    for (const [name, names] of Object.entries(aliases)) {
      if (name in url) continue;
      for (const alias of names) {
        if (incoming.has(alias)) {
          url[name] = incoming.get(alias) ?? "";
          break;
        }
      }
    }
    setValuesState(resolveFilters(current, stored, url) as T);
  }, [serialized, aliasKey, key, search]);

  function commit(next: T) {
    setValuesState(next);
    try {
      window.localStorage.setItem(filterStorageKey(key), JSON.stringify(next));
    } catch {
      /* storage can be unavailable */
    }
    const aliases = JSON.parse(aliasKey) as Record<string, string[]>;
    const live = typeof window !== "undefined" ? window.location.search : search.toString();
    const params = new URLSearchParams(live);
    for (const name of Object.keys(defaults)) params.delete(name);
    for (const names of Object.values(aliases)) for (const alias of names) params.delete(alias);
    encodeFilters(next, defaults).forEach((value, name) => params.set(name, value));
    const query = params.toString();
    pending.current = normalizeQuery(params) === normalizeQuery(new URLSearchParams(live)) ? null : normalizeQuery(params);
    router.replace(query ? pathname + "?" + query : pathname, { scroll: false });
  }

  return { values, setValues: commit, clear: () => commit({ ...defaults }) };
}

function normalizeQuery(params: URLSearchParams): string {
  return [...params.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => k + "=" + v).join("&");
}

export function FilterBar<T extends Record<string, string>>({
  filterKey,
  defaults,
  children,
  after,
  onFilter,
}: {
  filterKey: string;
  defaults: T;
  children: (filters: { values: T; setValues: (next: T) => void }) => ReactNode;
  after?: (filters: { values: T; setValues: (next: T) => void }) => ReactNode;
  /** Runs before a filter change is saved, for lists that go back to the first page. */
  onFilter?: () => void;
}) {
  const filters = usePersistentFilters(filterKey, defaults);
  const api = {
    values: filters.values,
    setValues: (next: T) => {
      onFilter?.();
      filters.setValues(next);
    },
  };
  return (
    <section className="sk-filter" aria-label="Filtrele">
      <h2 className="sk-filter-title">Filtrele</h2>
      <div className="sk-filter-fields">{children(api)}</div>
      <button className="glass-btn-lite" type="button" onClick={() => api.setValues({ ...defaults })}>
        Temizle
      </button>
      {after ? <div className="sk-filter-after">{after(api)}</div> : null}
    </section>
  );
}
