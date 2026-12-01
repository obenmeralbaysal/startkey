"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { OfficeError, officeCall, one, rows, text } from "@/components/portal/office/api";
import { ConfirmDialog, useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { activationDocsExempt, isPackageLimit } from "@/lib/quick-publish";
import { activationDocsRequired, listingGateAction, requiresPublishConfirm } from "@/lib/listing-publish-gate";
import { ENTRY_COPY } from "@/lib/portfolio-entry";
import { withLang } from "@/lib/portal-ux";
import { useOfficeData } from "./use-office-data";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function ActivatePage({ id }: { id: string }) {
  const { officeId, office, locale, notice } = useOffice();
  const entry = ENTRY_COPY[locale];
  const copy = PORTAL_UX_COPY[locale];
  const item = useOfficeData(`portfolios/${id}`);
  const requirements = useOfficeData(`portfolios/${id}/compliance-requirements?stage=activate`);
  const portfolio = one(item.data);
  const [values, setValues] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [eidsCode, setEidsCode] = useState("");
  const [eidsExpiry, setEidsExpiry] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const exempt = activationDocsExempt(office);
  const docsRequired = activationDocsRequired(office);
  const confirmPublish = requiresPublishConfirm(office);

  const requirementData = one(requirements.data);
  const rules = Array.isArray(requirementData?.rules) ? requirementData.rules.filter(isRecord) : [];
  const missing = isRecord(portfolio?.completeness) && Array.isArray(portfolio.completeness.missing_labels)
    ? portfolio.completeness.missing_labels.filter((label): label is string => typeof label === "string")
    : [];
  const action = listingGateAction(portfolio);

  useEffect(() => {
    if (!portfolio) return;
    setEidsCode((current) => current || (typeof portfolio.eids_code === "string" ? portfolio.eids_code : ""));
    const expiry = typeof portfolio.eids_expires_at === "string" ? portfolio.eids_expires_at.slice(0, 10) : "";
    setEidsExpiry((current) => current || expiry);
    setValues((current) => {
      const next = { ...current };
      for (const row of rules) {
        const rule = isRecord(row.rule) ? row.rule : null;
        const itemRow = isRecord(row.item) ? row.item : null;
        if (!rule || !itemRow || typeof itemRow.submitted_value !== "string" || itemRow.submitted_value === "") continue;
        const key = -Number(rule.id);
        if (!next[key]) next[key] = itemRow.submitted_value;
      }
      return next;
    });
  }, [portfolio, requirements.data]);

  async function submitCompliance(): Promise<boolean> {
    const items: Record<string, { value: string }> = {};
    const form = new FormData();
    form.append("stage", "activate");
    let attached = false;
    for (const row of rules) {
      const rule = isRecord(row.rule) ? row.rule : null;
      if (!rule) continue;
      const ruleId = Number(rule.id);
      const inputType = String(rule.input_type ?? "text");
      if (inputType === "file") {
        const file = files[ruleId];
        if (file instanceof File) {
          form.append(`items[${ruleId}][file]`, file);
          form.append(`items[${ruleId}][value]`, "");
          attached = true;
        }
        continue;
      }
      const value = values[-ruleId] ?? "";
      if (value !== "") {
        items[String(ruleId)] = { value };
        form.append(`items[${ruleId}][value]`, value);
      }
    }
    if (Object.keys(items).length === 0 && !attached) {
      return true;
    }
    const payload = attached
      ? await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", form })
      : await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", body: { stage: "activate", items } });
    notice(typeof payload.message === "string" ? payload.message : "Evraklar kaydedildi.");
    return true;
  }

  function fail(error: unknown) {
    if (error instanceof OfficeError && isPackageLimit(error)) {
      notice(error.message);
      return;
    }
    notice(error instanceof Error ? error.message : "İşlem tamamlanamadı.");
  }

  async function activate() {
    if (pending || action !== "activate") return;
    setPending(true);
    try {
      if (eidsCode !== "" || eidsExpiry !== "") {
        await officeCall(`portfolios/${id}`, officeId, {
          method: "PUT",
          body: {
            ...(eidsCode !== "" ? { eids_code: eidsCode } : {}),
            ...(eidsExpiry !== "" ? { eids_expires_at: eidsExpiry } : {}),
          },
        });
      }
      await submitCompliance();
      try {
        await officeCall(`portfolios/${id}/status`, officeId, { method: "POST", body: { status: "active" } });
        notice(entry.goLiveToast);
      } catch (error) {
        const onlyDocuments = error instanceof OfficeError && error.kinds.length > 0 && error.kinds.every((kind) => kind.startsWith("dynamic_rule_"));
        if (!onlyDocuments) throw error;
        await submitCompliance();
      }
      item.reload();
    } catch (error) {
      fail(error);
    } finally {
      setPending(false);
      setConfirmOpen(false);
    }
  }

  async function requestPublish() {
    if (pending || action !== "publish") return;
    setPending(true);
    try {
      await officeCall(`portfolios/${id}/publish`, officeId, { method: "POST", body: {} });
      notice(entry.publishToast);
      item.reload();
    } catch (error) {
      fail(error);
    } finally {
      setPending(false);
      setConfirmOpen(false);
    }
  }

  const title = action === "publish" ? entry.publishTitle : action === "awaiting" ? entry.awaitingPublish : action === "published" ? entry.publishedLabel : entry.activateTitle;
  const lead = action === "publish" ? entry.publishLead : action === "activate" ? entry.activateLead : "";

  return (
    <section className="glass-card" data-screen="portfolio-activate" data-listing-action={action}>
      <h2>{title}</h2>
      {lead ? <p className="glass-muted">{lead}</p> : null}
      {portfolio ? <p><strong>{text(portfolio, ["title"]) || `Portföy ${id}`}</strong></p> : null}
      {missing.length > 0 ? <p className="glass-notice" data-tone="error" role="status">{missing.join(" · ")}</p> : null}
      {exempt && action === "activate" ? <p className="glass-notice" data-tone="info">{copy.quickPublish.exempt}</p> : null}
      {action === "activate" ? (
      <form className="glass-form" onSubmit={(event) => { event.preventDefault(); if (!confirmPublish) { notice(entry.goActivate); void activate(); return; } notice(entry.activateConfirmTitle); setConfirmOpen(true); }}>
        {rules.map((row) => {
          const rule = isRecord(row.rule) ? row.rule : null;
          if (!rule) return null;
          const required = rule.is_required === true && !exempt && docsRequired;
          const ruleId = Number(rule.id);
          const inputType = String(rule.input_type ?? "text");
          if (inputType === "file") {
            return (
              <label key={ruleId}>
                {String(rule.label ?? "Evrak")}{required ? " *" : ""}
                <input type="file" accept="image/*,application/pdf" onChange={(event) => setFiles((current) => ({ ...current, [ruleId]: event.target.files?.[0] ?? null }))} />
              </label>
            );
          }
          if (inputType === "checkbox") {
            return (
              <label key={ruleId}>
                <input type="checkbox" checked={values[-ruleId] === "1"} onChange={(event) => setValues((current) => ({ ...current, [-ruleId]: event.target.checked ? "1" : "" }))} />
                {String(rule.label ?? "Evrak")}
              </label>
            );
          }
          return (
            <input
              key={ruleId}
              type={inputType === "date" ? "date" : inputType === "number" ? "number" : "text"}
              placeholder={String(rule.label ?? "Evrak")}
              aria-label={String(rule.label ?? "Evrak")}
              required={required}
              value={values[-ruleId] ?? ""}
              onChange={(event) => setValues((current) => ({ ...current, [-ruleId]: event.target.value }))}
            />
          );
        })}
        <input name="eids_code" placeholder="EİDS yetki kodu" value={eidsCode} onChange={(event) => setEidsCode(event.target.value)} />
        <input name="eids_expires_at" type="date" aria-label="EİDS bitiş tarihi" value={eidsExpiry} onChange={(event) => setEidsExpiry(event.target.value)} />
        <p className="glass-muted">EİDS bitiş tarihi yalnızca buraya yazdığınız gündür. 90 gün eklenmez.</p>
        <div className="glass-actions">
          <Link className="glass-btn-lite" href={withLang(`/portal/office/portfolios/${id}`, locale)} onClick={() => notice(copy.listings.cancel)}>{copy.listings.cancel}</Link>
          <button className="glass-btn" type="submit" disabled={pending || !portfolio}>{entry.goActivate}</button>
        </div>
      </form>
      ) : null}
      {action === "publish" ? (
        <form className="glass-form" onSubmit={(event) => { event.preventDefault(); notice(entry.publishConfirmTitle); setConfirmOpen(true); }}>
          <div className="glass-actions">
            <Link className="glass-btn-lite" href={withLang(`/portal/office/portfolios/${id}`, locale)} onClick={() => notice(copy.listings.cancel)}>{copy.listings.cancel}</Link>
            <button className="glass-btn" type="submit" disabled={pending || !portfolio}>{entry.publishSubmit}</button>
          </div>
        </form>
      ) : null}
      {action === "awaiting" ? <p className="glass-notice" data-tone="info" role="status">{entry.awaitingPublish}</p> : null}
      {action === "published" ? <p className="glass-muted" role="status">{entry.publishedLabel}</p> : null}
      <ConfirmDialog
        open={action === "activate" && confirmPublish && confirmOpen}
        title={entry.activateConfirmTitle}
        message={entry.activateConfirmBody}
        confirmLabel={entry.goActivate}
        cancelLabel={copy.listings.cancel}
        onCancel={() => { setConfirmOpen(false); notice(copy.listings.cancel); }}
        onConfirm={() => { notice(entry.goActivate); void activate(); }}
      />
      <ConfirmDialog
        open={action === "publish" && confirmOpen}
        title={entry.publishConfirmTitle}
        message={entry.publishConfirmBody}
        confirmLabel={entry.publishSubmit}
        cancelLabel={copy.listings.cancel}
        onCancel={() => { setConfirmOpen(false); notice(copy.listings.cancel); }}
        onConfirm={() => { notice(entry.publishSubmit); void requestPublish(); }}
      />
    </section>
  );
}
