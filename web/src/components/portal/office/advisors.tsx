"use client";

import { useEffect, useState } from "react";

import { advisorsFromTeam, officeCall, type AdvisorOption } from "@/components/portal/office/api";

export function useOfficeAdvisors(officeId: number): { advisors: AdvisorOption[]; empty: boolean } {
  const [advisors, setAdvisors] = useState<AdvisorOption[]>([]);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    if (!officeId) {
      setAdvisors([]);
      setEmpty(true);
      return;
    }
    let cancelled = false;
    setEmpty(false);
    officeCall("team", officeId)
      .then((payload) => {
        if (cancelled) return;
        const list = advisorsFromTeam(payload);
        setAdvisors(list);
        setEmpty(list.length === 0);
      })
      .catch(() => {
        if (cancelled) return;
        setAdvisors([]);
        setEmpty(true);
      });
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  return { advisors, empty };
}

export function AdvisorSelect({
  className,
  label,
  value,
  placeholder,
  advisors,
  empty,
  onChange,
}: {
  className: string;
  label: string;
  value: string;
  placeholder: string;
  advisors: readonly AdvisorOption[];
  empty: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className={className}>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{empty ? "Seçenek yok" : placeholder}</option>
        {advisors.map((advisor) => (
          <option key={advisor.id} value={advisor.id}>{advisor.name}</option>
        ))}
      </select>
    </label>
  );
}
