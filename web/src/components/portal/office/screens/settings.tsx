"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import {
  canWriteBranches,
  integrationLinks,
  roleOf,
  settingsLinks,
  settingsPageAccess,
} from "@/components/portal/office/access";
import { OfficeError, isRecord, officeCall, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { OfficeHqRequests } from "@/components/portal/office/hq-inbox";
import { OfficeSettingsForm } from "@/components/portal/office/office-settings-form";
import { BadgeForm, BillingForm, CommissionForm, MatchmakingForm, SubscriptionForm } from "@/components/portal/office/screens/collaborations";
import { OfficePermissionSettings } from "@/components/portal/office/permission-settings";
import { TeamSettings } from "@/components/portal/office/team-settings";
import { PortalAccounts } from "@/components/portal/p8/PortalAccounts";
import { PageFrame, PasswordInput, RecordTable, RecordView, useOffice } from "@/components/portal/office/ui";
import { Form, SimpleList, useData } from "@/components/portal/office/work-shared";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { HQ_REQUESTS_PATH, hqRequestBody } from "@/lib/hq-approval";
import { APPROVAL_SENT } from "@/lib/office-settings";
import { withLang } from "@/lib/portal-ux";

export function Settings({ parts }: { parts: string[] }) {
  const { office, locale } = useOffice();
  const role = roleOf(office);
  const page = parts[0];
  const child = parts[1];
  if (!page) {
    const copy = PORTAL_UX_COPY[locale];
    return (
      <PageFrame title={copy.settings}>
        <div className="glass-grid" data-screen="office-settings">
          {settingsLinks(role, office).map(({ slug, label }) => (
            <Link key={slug} className="ux-card" href={withLang(`/portal/office/settings/${slug}`, locale)} data-settings={slug}>{label}</Link>
          ))}
        </div>
      </PageFrame>
    );
  }
  if (settingsPageAccess(page, role, office) === "deny") {
    return (
      <PageFrame title={PORTAL_UX_COPY[locale].settings}>
        <p data-screen="office-settings">{PORTAL_UX_COPY[locale].denied}</p>
      </PageFrame>
    );
  }
  if (page === "integrations") return child === "sahibinden" ? <Sellers /> : child ? <SettingsDenied /> : <Integrations />;
  if (page === "profile") return <ProfileForm />;
  if (page === "notifications") return <SimpleList title="Bildirimler" path="notifications" />;
  if (page === "duty") return <DutyForm />;
  if (page === "team") return <TeamSettings />;
  if (page === "permissions") return <OfficePermissionSettings />;
  if (page === "requests") return <OfficeHqRequests />;
  if (page === "office") return <OfficeSettingsForm />;
  if (page === "matchmaking") return <MatchmakingForm />;
  if (page === "badges") return <BadgeForm />;
  if (page === "commission") return <CommissionForm />;
  if (page === "subscription") return <SubscriptionForm />;
  if (page === "whatsapp") return <WhatsappForm />;
  if (page === "email") return <EmailForm />;
  if (page === "billing") return <BillingForm />;
  return <SettingsDenied />;
}

export function SettingsDenied() {
  const { locale } = useOffice();
  return (
    <PageFrame title={PORTAL_UX_COPY[locale].settings}>
      <p data-screen="office-settings">{PORTAL_UX_COPY[locale].denied}</p>
    </PageFrame>
  );
}

export function BranchList() {
  const { officeId, office, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("branches");
  const data = rows(list.data);
  const writable = canWriteBranches(roleOf(office));
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState("");

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!writable) return;
    if (!name.trim()) {
      setFieldError(copy.fieldRequired);
      return;
    }
    setFieldError("");
    try {
      await officeCall(HQ_REQUESTS_PATH, officeId, {
        method: "POST",
        body: hqRequestBody("branch_change", { action: "create", name: name.trim() }),
      });
      setName("");
      notice(APPROVAL_SENT);
    } catch (error) {
      if (error instanceof OfficeError && error.fields.name) setFieldError(error.fields.name);
      else notice(error instanceof Error ? error.message : copy.savedError);
    }
  }

  async function rename(id: string, next: string) {
    if (!writable || !next.trim()) return;
    try {
      await officeCall(HQ_REQUESTS_PATH, officeId, {
        method: "POST",
        body: hqRequestBody("branch_change", { action: "update", branch_id: Number(id), name: next.trim() }),
      });
      notice(APPROVAL_SENT);
    } catch (error) {
      notice(error instanceof Error ? error.message : copy.savedError);
    }
  }

  return (
    <PageFrame title={copy.branches}>
      {writable ? (
        <form className="ux-inline" onSubmit={create}>
          <label className="ux-field">
            <span>{copy.branchName}</span>
            <input name="name" value={name} onChange={(event) => setName(event.target.value)} />
            {fieldError ? <small className="ux-field-error">{fieldError}</small> : null}
          </label>
          <button className="ux-create" type="submit">{copy.add}</button>
        </form>
      ) : null}
      {writable ? (
        list.data === undefined ? <p className="ux-muted">…</p> : data.length === 0 ? <p className="ux-muted">{copy.branchesEmpty}</p> : (
          <ul className="ux-plain">
            {data.map((row) => {
              const id = String(row.id ?? "");
              const label = text(row, ["name", "title"]);
              if (!id || !label) return null;
              return (
                <li key={id}>
                  <input aria-label={copy.branchName} defaultValue={label} onBlur={(event) => { if (event.target.value.trim() !== label) void rename(id, event.target.value); }} />
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <RecordTable rows={data} loading={list.data === undefined} empty={copy.branchesEmpty} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
      )}
    </PageFrame>
  );
}

export function Integrations() {
  const { office, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  return (
    <PageFrame title={copy.tabIntegrations} crumb={[copy.settings, copy.tabIntegrations]}>
      <div className="glass-grid" data-screen="settings-integrations">
        {integrationLinks(roleOf(office), office).map(({ slug, href, label }) => (
          <Link key={slug} className="ux-card" href={withLang(href, locale)} data-settings={slug}>{label}</Link>
        ))}
      </div>
      <PortalAccounts />
    </PageFrame>
  );
}

export function ProfileForm() {
  const { officeId, notice } = useOffice();
  const me = useData("me");
  const [matchNetwork, setMatchNetwork] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready || !isRecord(me.data)) {
      return;
    }
    const user = isRecord(me.data.user) ? me.data.user : me.data;
    setMatchNetwork(user.demand_match_network_default === true || user.demand_match_network_default === 1);
    setReady(true);
  }, [me.data, ready]);

  return (
    <Form title="Profil" onSubmit={async (form) => {
      const body: OfficeRecord = {
        first_name: form.get("first_name"),
        last_name: form.get("last_name"),
        phone: form.get("phone"),
        demand_match_network_default: matchNetwork,
      };
      const password = String(form.get("password") || "");
      if (password) body.password = password;
      await officeCall("profile", officeId, { method: "PUT", body });
      notice("Profil güncellendi.");
    }}>
      <input name="first_name" placeholder="Ad" required />
      <input name="last_name" placeholder="Soyad" required />
      <input name="phone" placeholder="Telefon" />
      <PasswordInput name="password" placeholder="Yeni şifre" autoComplete="new-password" />
      <label>
        <input type="checkbox" checked={matchNetwork} onChange={(event) => setMatchNetwork(event.target.checked)} />
        Yeni taleplerim diğer Startkey portföyleri ile eşleşsin
      </label>
    </Form>
  );
}

export function DutyForm() {
  const { officeId, notice } = useOffice();
  const team = useData("team");
  const roster = useData("duty-roster");
  return (
    <section className="glass-card">
      <h2>Nöbet</h2>
      <RecordView value={roster.data} />
      <Form title="Günü yaz" onSubmit={async (form) => {
        await officeCall("duty-roster", officeId, { method: "PUT", body: { date: form.get("date"), branch_id: null, user_ids: [Number(form.get("user_id"))] } });
        notice("Nöbet yazıldı.");
        roster.reload();
      }}>
        <input name="date" type="date" required />
        <select name="user_id" required defaultValue=""><option value="">Kişi</option>{rows(team.data).map((row) => <option key={String(row.id ?? row.user_id)} value={String(row.user_id ?? row.id)}>{text(row, ["first_name", "name"])}</option>)}</select>
      </Form>
    </section>
  );
}


export function WhatsappForm() {
  const { officeId, notice } = useOffice();
  const accounts = useData("whatsapp/accounts");
  return (
    <section className="glass-card">
      <h2>WhatsApp</h2>
      <RecordView value={accounts.data} />
      <Form title="Hesap" onSubmit={async (form) => {
        await officeCall("whatsapp/accounts", officeId, { method: "POST", body: { meta_phone_number_id: form.get("meta_phone_number_id"), meta_waba_id: form.get("meta_waba_id"), access_token: form.get("access_token") || null, phone_number: form.get("phone_number") || null } });
        notice("Hesap kaydedildi.");
        accounts.reload();
      }}>
        <input name="meta_phone_number_id" placeholder="Telefon numarası kimliği" required />
        <input name="meta_waba_id" placeholder="Hesap kimliği" required />
        <input name="phone_number" placeholder="Telefon" />
        <input name="access_token" placeholder="Erişim anahtarı" />
      </Form>
    </section>
  );
}

export function EmailForm() {
  const { officeId, notice } = useOffice();
  const current = useData("office/imap-settings");
  return (
    <section className="glass-card">
      <h2>E-posta</h2>
      <RecordView value={current.data} />
      <Form title="Gelen kutusu" onSubmit={async (form) => {
        await officeCall("office/imap-settings", officeId, { method: "PUT", body: { host: form.get("host"), port: Number(form.get("port")), encryption: form.get("encryption"), username: form.get("username"), password: form.get("password") || null, is_active: true } });
        notice("Gelen kutusu kaydedildi.");
        current.reload();
      }}>
        <input name="host" placeholder="Sunucu" required />
        <input name="port" type="number" placeholder="Kapı" required />
        <select name="encryption" defaultValue="ssl"><option value="ssl">SSL</option><option value="tls">TLS</option><option value="none">Yok</option></select>
        <input name="username" placeholder="Kullanıcı" required />
        <PasswordInput name="password" placeholder="Şifre" autoComplete="new-password" />
      </Form>
    </section>
  );
}

export function Sellers() {
  const { officeId } = useOffice();
  const list = useData(`offices/${officeId}/sahibinden-sellers`);
  return (
    <section className="glass-card" data-screen="settings-sahibinden">
      <h2>Sahibinden satıcıları</h2>
      <p className="glass-muted">Ofis Ayarları › Entegrasyonlar › Sahibinden</p>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} />
      <form onSubmit={(event) => { event.preventDefault(); officeCall(`offices/${officeId}/sahibinden-sellers/sync`, officeId, { method: "POST", body: {} }).then(() => list.reload()); }}>
        <button className="glass-btn-lite" type="submit">Satıcıları yenile</button>
      </form>
    </section>
  );
}
