"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { canEditOfficeSettings, roleOf } from "@/components/portal/office/access";
import { OfficeError, officeCall, type FieldErrors } from "@/components/portal/office/api";
import { matchedFieldErrors } from "@/components/portal/office/field-errors";
import { PageFrame, useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import {
  isSafeHex,
  OFFICE_SETTINGS_PATH,
  officeFieldError,
  officeSettingsBody,
  APPROVAL_SENT,
  readOfficeSettings,
  type OfficeProfileInput,
  type OfficeRules,
} from "@/lib/office-settings";
import { HQ_REQUESTS_PATH, hqRequestBody } from "@/lib/hq-approval";

const EMPTY_PROFILE: OfficeProfileInput = {
  name: "",
  phone: "",
  address: "",
  sahibinden_store_url: "",
  ttbs_no: "",
};

const EMPTY_RULES: OfficeRules = {
  require_owner_approval: false,
  requires_closing_verification: false,
  managers_can_view_earnings: false,
  managers_can_view_financial_reports: false,
};

type Tab = "general" | "rules";

export function OfficeSettingsForm() {
  const { officeId, office, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const role = roleOf(office);
  const editable = canEditOfficeSettings(role, office);
  const [tab, setTab] = useState<Tab>("general");
  const [profile, setProfile] = useState<OfficeProfileInput>(EMPTY_PROFILE);
  const [rules, setRules] = useState<OfficeRules>(EMPTY_RULES);
  const [brandColor, setBrandColor] = useState("");
  const [fieldError, setFieldError] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [savedTtbs, setSavedTtbs] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const payload = await officeCall(OFFICE_SETTINGS_PATH, officeId);
        if (cancelled) return;
        const view = readOfficeSettings(payload);
        setProfile(view.profile);
        setSavedTtbs(view.profile.ttbs_no);
        setRules(view.rules);
        setBrandColor(view.brandColor);
      } catch (error) {
        if (cancelled) return;
        notice(error instanceof Error ? error.message : copy.savedError);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [copy.savedError, notice, officeId]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!editable || pending) return;
    const messages = { name: copy.officeNameRequired, address: copy.officeAddressRequired, ttbs: copy.ttbsRequired };
    const invalid = officeFieldError(profile, messages);
    if (invalid) {
      setFieldError({ [invalid.field]: invalid.message });
      return;
    }
    setFieldError({});
    setPending(true);
    try {
      const body = officeSettingsBody(profile, rules, role === "owner");
      body.ttbs_no = savedTtbs;
      if (profile.ttbs_no.trim() !== savedTtbs.trim()) {
        await officeCall(HQ_REQUESTS_PATH, officeId, {
          method: "POST",
          body: hqRequestBody("ttbs_change", { scope: "office", ttbs_no: profile.ttbs_no.trim() }),
        });
        notice(APPROVAL_SENT);
      }
      const payload = await officeCall(OFFICE_SETTINGS_PATH, officeId, {
        method: "PUT",
        body,
      });
      const view = readOfficeSettings(payload);
      if (view.profile.name) setProfile(view.profile);
      setSavedTtbs(view.profile.ttbs_no);
      setRules(view.rules);
      notice(copy.saved);
    } catch (error) {
      if (error instanceof OfficeError && error.status === 422) {
        const fields = matchedFieldErrors(["name", "phone", "address", "sahibinden_store_url", "ttbs_no"], error.fields);
        if (Object.keys(fields).length > 0) setFieldError(fields);
        else notice(error.message);
      } else {
        notice(error instanceof Error ? error.message : copy.savedError);
      }
    } finally {
      setPending(false);
    }
  }

  const color = isSafeHex(brandColor) ? brandColor : "";

  return (
    <PageFrame title={copy.officeSettings} crumb={[copy.office, copy.officeSettings]}>
      <div data-screen="office-settings" data-locked={editable ? undefined : "office"}>
        {!editable ? <p className="ux-banner">{copy.officeSettingsOwnerNote}</p> : null}
        <div className="ux-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "general"} onClick={() => setTab("general")}>{copy.tabGeneral}</button>
          <button type="button" role="tab" aria-selected={tab === "rules"} onClick={() => setTab("rules")}>{copy.tabRules}</button>
        </div>

        {tab === "general" ? (
          <form className="ux-office-form" onSubmit={saveProfile}>
            <div className="ux-brand">
              {color ? (
                <span className="ux-swatch-row">
                  <span className="ux-swatch" style={{ background: color }} aria-hidden="true" />
                  <span className="ux-swatch-text">{brandColor}</span>
                </span>
              ) : brandColor ? <span className="ux-swatch-text">{brandColor}</span> : null}
              <p className="ux-logo-note">{copy.logoNote}</p>
            </div>
            <div className="ux-form-grid">
              <Field label={`${copy.officeName} *`} error={fieldError.name ?? ""}>
                <input name="name" value={profile.name} disabled={!editable} onChange={(event) => setProfile({ ...profile, name: event.target.value })} />
              </Field>
              <Field label={copy.officePhone} error={fieldError.phone ?? ""}>
                <input name="phone" type="tel" inputMode="tel" value={profile.phone} disabled={!editable} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
              </Field>
              <Field label={`${copy.officeAddress} *`} error={fieldError.address ?? ""}>
                <input name="address" value={profile.address} disabled={!editable} onChange={(event) => setProfile({ ...profile, address: event.target.value })} />
              </Field>
              <Field label={copy.officeStore} error={fieldError.sahibinden_store_url ?? ""}>
                <input name="sahibinden_store_url" value={profile.sahibinden_store_url} inputMode="url" disabled={!editable} onChange={(event) => setProfile({ ...profile, sahibinden_store_url: event.target.value })} />
              </Field>
              <Field label={`${copy.officeTtbs} *`} error={fieldError.ttbs_no ?? ""}>
                <input name="ttbs_no" value={profile.ttbs_no} disabled={!editable} aria-invalid={Boolean(fieldError.ttbs_no)} onChange={(event) => setProfile({ ...profile, ttbs_no: event.target.value })} />
              </Field>
            </div>
            {editable ? <button className="ux-create" type="submit" disabled={pending}>{pending ? copy.saved : copy.save}</button> : null}
          </form>
        ) : null}

        {tab === "rules" ? (
          <form className="ux-office-form" onSubmit={saveProfile}>
            <Rule label={copy.ruleOwnerApproval} checked={rules.require_owner_approval} disabled={!editable} onChange={(checked) => setRules({ ...rules, require_owner_approval: checked })} />
            <Rule label={copy.ruleClosing} checked={rules.requires_closing_verification} disabled={!editable} onChange={(checked) => setRules({ ...rules, requires_closing_verification: checked })} />
            {role === "owner" ? (
              <>
                <Rule label="Yöneticiler Finansal Raporları Görebilir" checked={rules.managers_can_view_financial_reports} disabled={!editable} onChange={(checked) => setRules({ ...rules, managers_can_view_financial_reports: checked })} />
                <p className="glass-muted">Açık: Yöneticiler kapanış raporları, Kapanış ve Hakediş ve ofis finansal özetini görür; hakediş ve ofis payını gerekçeyle düzeltebilir. Faturasız hizmet bedeli yalnız ofis sahibine açıktır.</p>
              </>
            ) : null}
            {editable ? <button className="ux-create" type="submit" disabled={pending}>{pending ? copy.saved : copy.save}</button> : null}
          </form>
        ) : null}
      </div>
    </PageFrame>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="ux-field">
      <span>{label}</span>
      {children}
      {error ? <small className="ux-field-error">{error}</small> : null}
    </label>
  );
}

function Rule({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="ux-switch">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}
