"use client";

import { useEffect, useState, type ReactNode } from "react";

import { OfficeError, officeCall, rows } from "@/components/portal/office/api";
import { matchedFieldErrors, withFieldErrors } from "@/components/portal/office/field-errors";
import { PageFrame, RecordTable, useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";

export function useData(path: string) {
  const { officeId, notice } = useOffice();
  const [data, setData] = useState<unknown>(undefined);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState(0);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (path === "" || /(?:^|[?&])(?:city_id|district_id)=0(?:&|$)/.test(path)) {
      return;
    }
    let cancelled = false;
    setFailed(false);
    setStatus(0);
    officeCall(path, officeId)
      .then((payload) => {
        if (!cancelled) {
          setFailed(false);
          setData(payload);
        }
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setFailed(true);
          setStatus(error instanceof OfficeError ? error.status : 0);
          setData((current: unknown) => (current === undefined ? null : current));
        }
        notice(`Hata: ${error.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, notice, version]);
  return { data, failed, status, reload: () => setVersion((value) => value + 1) };
}

export function SimpleList({ title, path }: { title: string; path: string }) {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData(path);
  return (
    <PageFrame title={title}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
    </PageFrame>
  );
}

export function Form({ title, onSubmit, children }: { title: string; onSubmit: (form: FormData) => Promise<void>; children: ReactNode }) {
  const { notice } = useOffice();
  const [pending, setPending] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  return (
    <form className="glass-form" onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const form = event.currentTarget;
      setPending(true);
      setFields({});
      onSubmit(new FormData(form)).catch((error: Error) => {
        const matched = error instanceof OfficeError ? matchedFieldErrors(controlNames(form), error.fields) : {};
        if (Object.keys(matched).length > 0) {
          setFields(matched);
          return;
        }
        notice(`Hata: ${error.message}`);
      }).finally(() => setPending(false));
    }}>
      <h3>{title}</h3>
      {withFieldErrors(children, fields)}
      <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Kaydediliyor" : "Kaydet"}</button>
    </form>
  );
}

export function controlNames(form: HTMLFormElement): string[] {
  const names: string[] = [];
  for (const element of Array.from(form.elements)) {
    if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
      if (element.name) names.push(element.name);
    }
  }
  return names;
}
