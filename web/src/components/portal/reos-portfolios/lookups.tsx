"use client";

import { useEffect, useState } from "react";

import { isRecord, officeCall, rows } from "@/components/portal/office/api";
import { roleOf } from "@/components/portal/office/access";
import { useOffice } from "@/components/portal/office/ui";

import {
  CONSULTANT_SEARCH_MIN,
  consultantChoice,
  consultantPageContinues,
  filterConsultantChoices,
  hqConsultantQuery,
  HQ_CONSULTANT_PER_PAGE,
  mergeConsultantChoices,
  readHqConsultantPage,
  type ConsultantChoice,
} from "./logic";
import styles from "./reos-portfolios.module.css";

export type Choice = { id: string; name: string };

export type ConsultantLookup =
  | { state: "loading"; options: ConsultantChoice[] }
  | { state: "ready"; options: ConsultantChoice[] }
  | { state: "unavailable"; options: ConsultantChoice[] };

const LOADING: ConsultantLookup = { state: "loading", options: [] };

export function useHqOffices(enabled: boolean): Choice[] | null {
  const [options, setOptions] = useState<Choice[] | null>(null);
  useEffect(() => {
    if (!enabled) {
      setOptions([]);
      return;
    }
    let cancelled = false;
    fetch("/api/v1/portal/desk/offices", { credentials: "include", headers: { Accept: "application/json" } })
      .then(async (response) => (await response.json().catch(() => ({}))) as { data?: unknown })
      .then((body) => {
        if (cancelled) return;
        const list = Array.isArray(body.data) ? body.data : [];
        setOptions(list.flatMap((item) => {
          if (!isRecord(item) || (typeof item.id !== "number" && typeof item.id !== "string") || typeof item.name !== "string" || item.name === "") return [];
          return [{ id: String(item.id), name: item.name }];
        }));
      })
      .catch(() => {
        if (!cancelled) setOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return options;
}

export function useConsultants(mount: "hq" | "office", officeId: number | null, selectedOffice: string): ConsultantLookup {
  const office = useOffice();
  const [lookup, setLookup] = useState<ConsultantLookup>(LOADING);
  useEffect(() => {
    let cancelled = false;
    const finish = (options: ConsultantChoice[]) => {
      if (cancelled) return;
      setLookup(options.length === 0 ? { state: "unavailable", options: [] } : { state: "ready", options });
    };
    setLookup(LOADING);
    if (mount === "office") {
      // #3184: consultants cannot read the office team list (403); skip the request.
      if (!officeId || roleOf(office.office) === "agent") {
        finish([]);
        return () => {
          cancelled = true;
        };
      }
      officeCall("team", officeId)
        .then((payload) => {
          finish(rows(payload).flatMap((row) => {
            const choice = consultantChoice(row);
            return choice ? [choice] : [];
          }));
        })
        .catch(() => finish([]));
    } else {
      const load = async () => {
        const pages: ConsultantChoice[][] = [];
        let page = 1;
        for (;;) {
          const response = await fetch(`/api/v1/portal/desk/consultants?${hqConsultantQuery(page, selectedOffice)}`, {
            credentials: "include",
            headers: { Accept: "application/json" },
          });
          if (!response.ok) throw new Error("consultants");
          const body: unknown = await response.json();
          const parsed = readHqConsultantPage(body);
          pages.push(parsed.choices);
          if (!consultantPageContinues(page, parsed.last, parsed.count, HQ_CONSULTANT_PER_PAGE)) break;
          page += 1;
        }
        finish(mergeConsultantChoices(pages));
      };
      load().catch(() => finish([]));
    }
    return () => {
      cancelled = true;
    };
  }, [mount, officeId, selectedOffice]);
  return lookup;
}

export function ConsultantField({
  value,
  lookup,
  onChange,
}: {
  value: string;
  lookup: ConsultantLookup;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  useEffect(() => {
    setQuery("");
  }, [lookup]);
  if (lookup.state === "loading") {
    return (
      <label className={styles.field}>
        <span>Danışman</span>
        <select disabled value=""><option value="">Yükleniyor</option></select>
      </label>
    );
  }
  if (lookup.state !== "ready") {
    return <p className={styles.field}>Danışman listesi alınamadı</p>;
  }
  const shown = filterConsultantChoices(lookup.options, query);
  const selected = lookup.options.find((item) => item.id === value);
  const selectedHidden = value !== "" && !shown.some((item) => item.id === value);
  return (
    <label className={styles.field}>
      <span>Danışman</span>
      {lookup.options.length >= CONSULTANT_SEARCH_MIN ? (
        <input
          value={query}
          placeholder="Danışman ara"
          aria-label="Danışman ara"
          onChange={(event) => setQuery(event.target.value)}
        />
      ) : null}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Hepsi</option>
        {selected && selectedHidden ? <option value={value}>{selected.name}</option> : null}
        {shown.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
  );
}
