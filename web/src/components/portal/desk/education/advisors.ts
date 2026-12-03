"use client";

import { useEffect, useState } from "react";

import type { AdvisorOption } from "@/components/portal/office/api";
import { collectDeskAdvisors } from "@/lib/education";

export function useDeskAdvisors(officeId: number): { advisors: AdvisorOption[]; empty: boolean; loading: boolean } {
  const [advisors, setAdvisors] = useState<AdvisorOption[]>([]);
  const [empty, setEmpty] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!officeId) {
      setAdvisors([]);
      setEmpty(false);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setAdvisors([]);
    setEmpty(false);
    setLoading(true);
    collectDeskAdvisors((page, perPage) => fetchDeskConsultants(officeId, page, perPage))
      .then((list) => {
        if (cancelled) return;
        setAdvisors(list);
        setEmpty(list.length === 0);
      })
      .catch(() => {
        if (cancelled) return;
        setAdvisors([]);
        setEmpty(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  return { advisors, empty, loading };
}

export function deskAdvisorField(officeId: string, state: { advisors: readonly AdvisorOption[]; empty: boolean }): {
  advisors: readonly AdvisorOption[];
  empty: boolean;
  placeholder: string;
} {
  const selected = Number(officeId) > 0;
  return {
    advisors: state.advisors,
    empty: selected && state.empty,
    placeholder: selected ? "Danışman seçin" : "Önce ofis seçin",
  };
}

async function fetchDeskConsultants(officeId: number, page: number, perPage: number): Promise<unknown> {
  const response = await fetch(
    `/api/v1/portal/desk/consultants?office_id=${officeId}&page=${page}&per_page=${perPage}`,
    { credentials: "include", headers: { Accept: "application/json" } },
  );
  if (!response.ok) throw new Error("consultants");
  return response.json() as Promise<unknown>;
}
