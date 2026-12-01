"use client";

import { useState, type FormEvent } from "react";

import { OfficeError, officeCall, one } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import {
  activationDocsExempt,
  activationRules,
  complianceSubmitBody,
  isPackageLimit,
  missingRequired,
  submitNotice,
  type QuickRule,
} from "@/lib/quick-publish";
import { useOfficeData } from "./use-office-data";

function complianceForm(body: { stage: "activate"; items: Record<string, { value: string }> }, rules: readonly QuickRule[], files: Record<number, File | null>): FormData {
  const form = new FormData();
  form.append("stage", body.stage);
  for (const [ruleId, item] of Object.entries(body.items)) {
    form.append(`items[${ruleId}][value]`, item.value);
  }
  for (const rule of rules) {
    const file = files[rule.id];
    if (rule.inputType === "file" && file instanceof File) {
      form.append(`items[${rule.id}][file]`, file);
    }
  }
  return form;
}

export function QuickPanel({ onDone }: { onDone?: (id: string) => void }) {
  const { officeId, office, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale].quickPublish;
  const rulesPayload = useOfficeData("office/compliance-rules?stage=activate");
  const loaded = rulesPayload.data !== undefined && rulesPayload.data !== null;
  const rules = activationRules(rulesPayload.data);
  const exempt = activationDocsExempt(office);
  const [values, setValues] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [pending, setPending] = useState(false);

  function fileFlags(): Record<number, boolean> {
    const flags: Record<number, boolean> = {};
    for (const [id, file] of Object.entries(files)) {
      flags[Number(id)] = file instanceof File;
    }
    return flags;
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded || pending) return;
    if (missingRequired(rules, values, fileFlags(), exempt).length > 0) {
      notice(copy.missing);
      return;
    }
    setPending(true);
    try {
      const created = await officeCall("portfolios/ultra-quick", officeId, { method: "POST", body: {} });
      const id = String(one(created)?.id ?? "");
      if (!id) {
        notice(copy.failed);
        return;
      }
      const body = complianceSubmitBody(rules, values);
      const attached = rules.some((rule) => rule.inputType === "file" && files[rule.id] instanceof File);
      const payload = attached
        ? await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", form: complianceForm(body, rules, files) })
        : await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", body });
      notice(submitNotice(payload, { pending: copy.pending, saved: copy.saved }));
      onDone?.(id);
    } catch (error) {
      if (error instanceof OfficeError && isPackageLimit(error)) {
        notice(error.message);
        return;
      }
      notice(`Hata: ${error instanceof Error ? error.message : copy.failed}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="glass-card" data-screen="portfolio-quick" data-exempt={exempt ? "true" : "false"}>
      <h2>{copy.title}</h2>
      <p className="glass-muted">{copy.lead}</p>
      <form className="glass-form" aria-busy={!loaded || pending} onSubmit={(event) => { void send(event); }}>
        <h3>{copy.section}</h3>
        {loaded && rules.length === 0 ? <p className="glass-muted" data-rules="empty">{copy.empty}</p> : null}
        {exempt ? <p className="glass-notice" data-tone="info">{copy.exempt}</p> : null}
        {rules.map((rule) => {
          if (rule.inputType === "file") {
            return (
              <label key={rule.id}>
                {rule.label}
                <input type="file" accept="image/*,application/pdf" onChange={(event) => setFiles((current) => ({ ...current, [rule.id]: event.target.files?.[0] ?? null }))} />
              </label>
            );
          }
          if (rule.inputType === "checkbox") {
            return (
              <label key={rule.id}>
                <input type="checkbox" checked={values[rule.id] === "1" } onChange={(event) => setValues((current) => ({ ...current, [rule.id]: event.target.checked ? "1" : "" }))} />
                {rule.label}
              </label>
            );
          }
          return (
            <input
              key={rule.id}
              type={rule.inputType === "date" ? "date" : rule.inputType === "number" ? "number" : "text"}
              placeholder={rule.label}
              aria-label={rule.label}
              value={values[rule.id] ?? ""}
              onChange={(event) => setValues((current) => ({ ...current, [rule.id]: event.target.value }))}
            />
          );
        })}
        <div className="glass-actions">
          <button className="glass-btn" type="submit" disabled={!loaded || pending}>{copy.submit}</button>
        </div>
      </form>
    </section>
  );
}
