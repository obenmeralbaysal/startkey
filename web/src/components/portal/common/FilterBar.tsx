"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { decodeFilters, encodeFilters, filterStorageKey, readStoredFilters, resolveFilters } from "@/lib/filter-state";

export function usePersistentFilters<T extends Record<string, string>>(key: string, defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const serialized = JSON.stringify(defaults);
  const [values, setValuesState] = useState<T>(defaults);

  useEffect(() => {
    const current = JSON.parse(serialized) as T;
    let stored: Record<string, string> = {};
    try {
      stored = readStoredFilters(window.localStorage.getItem(filterStorageKey(key)));
    } catch {
      stored = {};
    }
    const url = decodeFilters(new URLSearchParams(search.toString()), current);
    setValuesState(resolveFilters(current, stored, url) as T);
  }, [serialized, key, search]);

  function commit(next: T) {
    setValuesState(next);
    try {
      window.localStorage.setItem(filterStorageKey(key), JSON.stringify(next));
    } catch {
      /* storage can be unavailable */
    }
    const params = new URLSearchParams(search.toString());
    for (const name of Object.keys(defaults)) params.delete(name);
    encodeFilters(next, defaults).forEach((value, name) => params.set(name, value));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return { values, setValues: commit, clear: () => commit({ ...defaults }) };
}

export function FilterBar<T extends Record<string, string>>({
  filterKey,
  defaults,
  children,
  after,
}: {
  filterKey: string;
  defaults: T;
  children: (filters: { values: T; setValues: (next: T) => void }) => ReactNode;
  after?: (filters: { values: T; setValues: (next: T) => void }) => ReactNode;
}) {
  const filters = usePersistentFilters(filterKey, defaults);
  const api = { values: filters.values, setValues: filters.setValues };
  return (
    <section className="sk-filter" aria-label="Filtrele">
      <h2 className="sk-filter-title">Filtrele</h2>
      <div className="sk-filter-fields">{children(api)}</div>
      <button className="glass-btn-lite" type="button" onClick={filters.clear}>
        Temizle
      </button>
      {after ? <div className="sk-filter-after">{after(api)}</div> : null}
    </section>
  );
}
