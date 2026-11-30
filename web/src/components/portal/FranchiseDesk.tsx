"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

import { ConfirmDialog, EmptyState, PasswordInput, Skeleton } from "@/components/portal/office/ui";
import { OfficePinEditor } from "@/components/portal/OfficePinEditor";
import { Sheet, useToast } from "@/components/portal/shell";
import { SiteImageField } from "@/components/portal/desk/SiteImageField";
import { deskPath, type OfficeTab } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";

type LimitCell = { used: number; limit: number };

type DeskPortfolio = { id: number; title: string; held: boolean };

type DeskInvoice = {
  id: number;
  invoice_no: string;
  status: string;
  total: number;
  outstanding: number;
  due_at: string | null;
  description: string | null;
};

type DeskLimit = { id: number; resource: string; quantity: number; note: string; status: string };

type DeskUser = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role: string | null;
  title?: string | null;
  has_photo?: boolean;
};

type DeskOwner = {
  id: number;
  first_name?: string;
  last_name?: string;
  name?: string;
  title?: string | null;
};

type Presence = "active" | "hidden" | "passive" | "archived";

type DeskOffice = {
  id: number;
  name: string;
  presence: Presence;
  currency: string;
  phone?: string | null;
  email?: string | null;
  has_logo?: boolean;
  package_code?: string | null;
  package_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  location_needs_review?: boolean | null;
  location_note?: string | null;
  consultant_count: number;
  owners?: DeskOwner[];
  owner?: DeskOwner | null;
  balance: number;
  limits: Record<"portfolios" | "users" | "contacts" | "branches", LimitCell>;
  portfolios: DeskPortfolio[];
  invoices: DeskInvoice[];
  limit_requests: DeskLimit[];
};

const RESOURCES = [
  ["portfolios", "Portföy"],
  ["users", "Danışman"],
  ["contacts", "Kişi"],
  ["branches", "Şube"],
] as const;

const PRESENCES: Array<[Presence, string]> = [
  ["active", "Aktif"],
  ["hidden", "Gizli"],
  ["passive", "Pasif"],
  ["archived", "Arşiv"],
];

const CURRENCIES = ["TRY", "USD", "EUR", "GBP", "AZN"];

const OFFICE_TABS: Array<[OfficeTab, string]> = [
  ["genel", "Genel bilgi"],
  ["danismanlar", "Danışmanlar"],
  ["gorseller", "Görseller"],
  ["paket", "Paket-limit"],
  ["aidat", "Aidat"],
];

export function FranchiseDesk({
  officeId = null,
  officeTab = null,
  searchable = false,
  readOnly = false,
}: {
  officeId?: string | null;
  officeTab?: OfficeTab | null;
  searchable?: boolean;
  readOnly?: boolean;
} = {}) {
  const [offices, setOffices] = useState<DeskOffice[] | null>(null);
  const [query, setQuery] = useState("");
  const toast = useToast();

  function reload() {
    portalGet<DeskOffice[]>("/api/v1/portal/desk/offices").then(setOffices);
  }

  useEffect(() => {
    reload();
  }, []);

  async function send(url: string, payload: unknown, method = "POST") {
    if (readOnly) {
      toast("Bu işlem için yetkiniz yok.", "error");
      return;
    }
    const response = await fetch(url, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Kaydedildi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    if (response.ok) reload();
  }

  const current = (offices ?? []).filter((office) => office.presence !== "archived");
  const archived = (offices ?? []).filter((office) => office.presence === "archived");
  const needle = query.trim().toLowerCase();
  const match = (office: DeskOffice) => {
    if (!needle) return true;
    const hay = `${office.name} ${ownerText(office.owner ?? { id: 0 })} ${(office.owners ?? []).map(ownerText).join(" ")}`.toLowerCase();
    return hay.includes(needle);
  };
  const currentVisible = current.filter(match);
  const archivedVisible = archived.filter(match);

  if (officeId) {
    const office = (offices ?? []).find((row) => String(row.id) === String(officeId));
    return (
      <section className="glass-card" data-screen="desk-office-detail">
        <p><Link className="glass-link" href={withLang(deskPath("ofisler"))}>← Ofisler</Link></p>
        {offices === null ? <Skeleton /> : office ? <OfficeCard office={office} send={send} readOnly={readOnly} tab={officeTab ?? "genel"} onReload={reload} /> : <EmptyState message="Ofis bulunamadı." />}
      </section>
    );
  }

  return (
    <section className="glass-card" id="ofisler" data-screen="desk-offices">
      <div className="glass-card-head">
        <h2>Ofisler</h2>
        {readOnly ? null : <CreateOfficeButton onCreated={reload} />}
      </div>
      {searchable ? (
        <label className="glass-fields">
          Ofis ara
          <input
            type="search"
            name="q"
            value={query}
            placeholder="Ad, yetkili, şehir"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      ) : null}
      {offices === null ? <Skeleton /> : currentVisible.length === 0 ? <EmptyState message="Kayıtlı ofis yok." /> : null}
      {searchable
        ? currentVisible.map((office) => <OfficeListRow key={office.id} office={office} />)
        : currentVisible.map((office) => <OfficeCard key={office.id} office={office} send={send} readOnly={readOnly} />)}
      {archivedVisible.length > 0 ? <h2>Arşiv</h2> : null}
      {searchable
        ? archivedVisible.map((office) => <OfficeListRow key={office.id} office={office} />)
        : archivedVisible.map((office) => <OfficeCard key={office.id} office={office} send={send} readOnly={readOnly} />)}
    </section>
  );
}

function OfficeListRow({ office }: { office: DeskOffice }) {
  return (
    <Link className="glass-item" href={withLang(deskPath("ofisler", office.id))} data-office-id={office.id}>
      <p>
        <strong>{office.name}</strong>
        <span className="glass-muted"> · {presenceLabel(office.presence)} · {office.consultant_count} danışman</span>
      </p>
    </Link>
  );
}

function OfficeCard({
  office,
  send,
  readOnly = false,
  tab,
  onReload,
}: {
  office: DeskOffice;
  send: (url: string, payload: unknown, method?: string) => void;
  readOnly?: boolean;
  tab?: OfficeTab;
  onReload?: () => void;
}) {
  const current: OfficeTab = tab ?? "genel";
  const tabbed = tab != null;

  const genel = (
    <>
      <p className="glass-muted">{presenceText(office.presence)}</p>
      {office.phone || office.email ? (
        <p className="glass-muted">{[office.phone, office.email].filter(Boolean).join(" · ")}</p>
      ) : null}
      {readOnly ? <p className="glass-muted">Yalnız görüntüleme.</p> : null}
      {readOnly ? null : (
        <div className="glass-fields">
          <label>
            Durum
            <select
              value={office.presence}
              onChange={(event) =>
                send(`/api/v1/portal/offices/${office.id}/presence`, { presence: event.target.value }, "PUT")
              }
            >
              {PRESENCES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Portföy para birimi
            <select
              value={office.currency || "TRY"}
              onChange={(event) =>
                send(`/api/v1/portal/offices/${office.id}/currency`, { currency: event.target.value }, "PUT")
              }
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {readOnly ? null : <p className="glass-muted">Yeni portföyler bu para birimiyle açılır. Mevcut portföyler ve StartKey faturaları aynı kalır.</p>}
      {readOnly ? null : (
        <OfficePinEditor
          officeId={office.id}
          latitude={office.latitude ?? null}
          longitude={office.longitude ?? null}
          send={send}
        />
      )}
      <div className="glass-section">
        <h4>StartKey sitesindeki portföyler</h4>
        {office.portfolios.length === 0 ? <p className="glass-muted">Sitede portföy yok.</p> : null}
        {office.portfolios.map((portfolio) => (
          <div key={portfolio.id} className="glass-item">
            <p>
              {portfolio.title}
              {portfolio.held ? <span className="glass-muted"> — siteden kaldırıldı</span> : null}
            </p>
            {readOnly ? null : (
              <button
                className="glass-btn-lite"
                type="button"
                onClick={() => send(`/api/v1/portal/portfolios/${portfolio.id}/catalogue`, { held: !portfolio.held })}
              >
                {portfolio.held ? "Kaldırmayı geri al" : "Siteden kaldır"}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );

  const paket = (
    <>
      <div className="glass-stats">
        <div className="glass-stat">
          <small>Paket</small>
          <strong>{office.package_name || office.package_code || "—"}</strong>
        </div>
        <div className="glass-stat">
          <small>Bakiye</small>
          <strong>{money(office.balance)}</strong>
        </div>
        <div className="glass-stat">
          <small>Portföy</small>
          <strong>{limitText(office.limits.portfolios)}</strong>
          <Meter cell={office.limits.portfolios} />
        </div>
        <div className="glass-stat">
          <small>Danışman limiti</small>
          <strong>{limitText(office.limits.users)}</strong>
          <Meter cell={office.limits.users} />
        </div>
      </div>
      {readOnly ? null : (
        <>
          <div className="glass-section">
            <h4>StartKey ödemeleri</h4>
            <p className="glass-muted">Bu kayıtlar StartKey ürün faturalarıdır. Franchise aidatı ayrı bir sekmede, yakında.</p>
            {office.invoices.map((invoice) => (
              <form
                key={invoice.id}
                className="glass-item"
                onSubmit={(event) => {
                  event.preventDefault();
                  const amount = new FormData(event.currentTarget).get("amount");
                  send(`/api/v1/portal/invoices/${invoice.id}/payments`, { amount });
                }}
              >
                <p>
                  <strong>{invoice.invoice_no}</strong> — {invoice.description}
                  <br />
                  <span className="glass-muted">
                    {money(invoice.outstanding)} / {money(invoice.total)}
                    {invoice.due_at ? ` — vade ${invoice.due_at}` : ""}
                  </span>
                </p>
                <span className="glass-pill" data-tone={invoiceTone(invoice.status)}>{statusLabel(invoice.status)}</span>
                {invoice.outstanding > 0 ? (
                  <div className="glass-fields">
                    <input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Tahsil edilen" required />
                    <button className="glass-btn-lite" type="submit">
                      Ödemeyi kaydet
                    </button>
                  </div>
                ) : null}
              </form>
            ))}
            <form className="glass-fields" onSubmit={(event) => submitInvoice(event, office.id, send)}>
              <input name="description" placeholder="Fatura açıklaması" required />
              <input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="Tutar, KDV hariç" required />
              <button className="glass-btn-lite" type="submit">
                Fatura kes
              </button>
            </form>
          </div>
          <div className="glass-section">
            <h4>Limit artışı</h4>
            {(office.limit_requests ?? []).map((row) => (
              <div key={row.id} className="glass-item">
                <p>
                  {resourceLabel(row.resource)} +{row.quantity} — {row.note}
                </p>
                <span className="glass-pill" data-tone={row.status === "done" ? "active" : row.status === "rejected" ? "passive" : "hidden"}>{requestLabel(row.status)}</span>
              </div>
            ))}
            <form className="glass-fields" onSubmit={(event) => submitLimit(event, office.id, send)}>
              <select name="resource" defaultValue="portfolios">
                {RESOURCES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <input name="quantity" type="number" inputMode="numeric" min="1" step="1" placeholder="Ek adet" required />
              <input name="note" placeholder="Gerekçe" required />
              <button className="glass-btn-lite" type="submit">
                Limit artışı talep et
              </button>
            </form>
          </div>
        </>
      )}
    </>
  );

  return (
    <article className="glass-card">
      <div className="glass-card-head">
        <h3>{office.name}</h3>
        <OwnerLine office={office} />
        <span className="glass-pill" data-tone={office.presence}>{presenceLabel(office.presence)}</span>
        {office.location_needs_review ? (
          <span className="glass-pill" data-tone="hidden" title={office.location_note ?? undefined}>Konum kontrol edilmeli</span>
        ) : null}
      </div>
      {tabbed ? (
        <nav className="glass-tabbar" aria-label="Ofis bölümleri" data-count={OFFICE_TABS.length}>
          {OFFICE_TABS.map(([id, label]) => (
            <Link
              key={id}
              className="glass-tab"
              href={withLang(deskPath("ofisler", office.id, id))}
              aria-current={current === id ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      ) : null}
      {!tabbed ? (
        <>
          <div className="glass-stats">
            <div className="glass-stat">
              <small>Danışman</small>
              <strong>{office.consultant_count}</strong>
            </div>
            <div className="glass-stat">
              <small>Bakiye</small>
              <strong>{money(office.balance)}</strong>
            </div>
            <div className="glass-stat">
              <small>Portföy</small>
              <strong>{limitText(office.limits.portfolios)}</strong>
              <Meter cell={office.limits.portfolios} />
            </div>
          </div>
          {genel}
          <OfficeUsers officeId={office.id} readOnly={readOnly} />
          {paket}
        </>
      ) : current === "genel" ? genel : current === "danismanlar" ? (
        <>
          <OfficeUsers officeId={office.id} readOnly={readOnly} />
          <p className="glass-muted">
            Yeni danışman eklemek için{" "}
            <Link className="glass-link" href={withLang(deskPath("danismanlar"))}>Danışmanlar</Link>
            {" "}ekranını kullanın.
          </p>
        </>
      ) : current === "gorseller" ? (
        <SiteImageField
          label="Ofis görseli"
          uploadUrl={`/api/v1/portal/offices/${office.id}/logo`}
          fieldName="logo"
          previewUrl={office.has_logo ? `/api/v1/catalogue/media/offices/${office.id}` : null}
          hasImage={Boolean(office.has_logo)}
          readOnly={readOnly}
          onChanged={onReload}
        />
      ) : current === "paket" ? paket : (
        <div className="glass-section" data-screen="office-aidat-placeholder">
          <h4>Aidat</h4>
          <p className="glass-muted">Franchise aidatı borçlandırma ve tahsilatı yakında bu sekmede olacak.</p>
        </div>
      )}
    </article>
  );
}

function OfficeUsers({ officeId, readOnly = false }: { officeId: number; readOnly?: boolean }) {
  const [users, setUsers] = useState<DeskUser[] | null>(null);
  const toast = useToast();

  useEffect(() => {
    void load();
  }, [officeId]);

  async function load() {
    const response = await fetch(`/api/v1/portal/offices/${officeId}/users`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast(body.message || "Kullanıcılar yüklenemedi.", "error");
      setUsers([]);
      return;
    }
    setUsers(Array.isArray(body.data) ? body.data : []);
  }

  async function save(url: string, payload: unknown, form: HTMLFormElement, clear: boolean) {
    const response = await fetch(url, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Kaydedildi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    if (response.ok) {
      if (clear) form.reset();
      await load();
    }
  }

  return (
    <div className="glass-section">
      <h4>Danışmanlar</h4>
      {users === null ? <Skeleton /> : null}
      {users !== null && users.length === 0 ? <p className="glass-muted">Bu ofiste danışman yok.</p> : null}
      {users
        ? users.map((user) => (
            <div key={`${user.id}-${user.email}-${user.first_name}-${user.phone ?? ""}`} className="glass-item">
              <p>
                <strong>
                  {user.first_name} {user.last_name}
                </strong>
                <span className="glass-muted"> — {roleLabel(user)}</span>
                <br />
                <span className="glass-muted">{user.email}</span>
              </p>
              <SiteImageField
                label="Danışman görseli"
                uploadUrl={`/api/v1/portal/offices/${officeId}/users/${user.id}/photo`}
                fieldName="photo"
                previewUrl={user.has_photo ? `/api/v1/catalogue/media/consultants/${user.id}` : null}
                hasImage={Boolean(user.has_photo)}
                readOnly={readOnly}
                onChanged={() => { void load(); }}
              />
              {readOnly ? null : <form
                className="glass-fields"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const data = new FormData(form);
                  void save(
                    `/api/v1/portal/offices/${officeId}/users/${user.id}`,
                    {
                      first_name: data.get("first_name"),
                      last_name: data.get("last_name"),
                      email: data.get("email"),
                      phone: data.get("phone") || null,
                    },
                    form,
                    false,
                  );
                }}
              >
                <input name="first_name" defaultValue={user.first_name} placeholder="Ad" required />
                <input name="last_name" defaultValue={user.last_name} placeholder="Soyad" required />
                <input name="email" type="email" defaultValue={user.email} placeholder="E-posta" required />
                <input name="phone" defaultValue={user.phone ?? ""} placeholder="Telefon" />
                <button className="glass-btn-lite" type="submit">
                  Bilgileri kaydet
                </button>
              </form>
              <form
                className="glass-fields"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const password = String(new FormData(form).get("password") || "");
                  void save(`/api/v1/portal/offices/${officeId}/users/${user.id}/password`, { password }, form, true);
                }}
              >
                <PasswordInput name="password" placeholder="Yeni şifre" autoComplete="new-password" minLength={8} required />
                <button className="glass-btn-lite" type="submit">
                  Şifreyi kaydet
                </button>
              </form>}
            </div>
          ))
        : null}
    </div>
  );
}

function OwnerLine({ office }: { office: DeskOffice }) {
  const owners = office.owners && office.owners.length > 0 ? office.owners : office.owner ? [office.owner] : [];
  if (owners.length === 0) return null;
  return <p className="glass-muted">{owners.map(ownerText).filter(Boolean).join(", ")}</p>;
}

function ownerText(owner: DeskOwner): string {
  const name = (owner.name || `${owner.first_name ?? ""} ${owner.last_name ?? ""}`).trim();
  const title = owner.title?.trim();
  if (!name) return title ?? "";
  return title ? `${name} (${title})` : name;
}

function roleLabel(user: { role: string | null; title?: string | null }): string {
  const title = user.title?.trim();
  if (title) return title;
  const role = user.role;
  if (role === "owner") return "Broker";
  if (role === "agent") return "Danışman";
  if (role === "office_manager" || role === "manager") return "Ofis yöneticisi";
  return role || "Üye";
}

function Meter({ cell }: { cell: LimitCell }) {
  if (cell.limit < 0) {
    return null;
  }
  const ratio = cell.limit === 0 ? 1 : Math.min(1, cell.used / cell.limit);
  return (
    <span className="glass-meter" data-full={ratio >= 1} role="meter" aria-valuemin={0} aria-valuemax={cell.limit} aria-valuenow={cell.used}>
      <span style={{ width: `${Math.round(ratio * 100)}%` }} />
    </span>
  );
}

function invoiceTone(status: string): string {
  if (status === "paid") return "active";
  if (status === "overdue") return "passive";
  if (status === "cancelled") return "";
  return "hidden";
}

function submitInvoice(event: FormEvent<HTMLFormElement>, officeId: number, send: (url: string, payload: unknown) => void) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  send(`/api/v1/portal/offices/${officeId}/invoices`, {
    description: form.get("description"),
    amount: form.get("amount"),
  });
  event.currentTarget.reset();
}

function submitLimit(event: FormEvent<HTMLFormElement>, officeId: number, send: (url: string, payload: unknown) => void) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  send(`/api/v1/portal/offices/${officeId}/limit-requests`, {
    resource: form.get("resource"),
    quantity: form.get("quantity"),
    note: form.get("note"),
  });
  event.currentTarget.reset();
}

function money(value: number): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(value);
}

function limitText(cell: LimitCell): string {
  return cell.limit < 0 ? `${cell.used} / sınırsız` : `${cell.used} / ${cell.limit}`;
}

function resourceLabel(resource: string): string {
  return RESOURCES.find(([value]) => value === resource)?.[1] ?? resource;
}

function presenceLabel(presence: Presence): string {
  return PRESENCES.find(([value]) => value === presence)?.[1] ?? presence;
}

function presenceText(presence: Presence): string {
  if (presence === "hidden") return "Portal açık. StartKey sitesinde görünmez.";
  if (presence === "passive") return "Portal kapalı. StartKey sitesinde görünmez. Askı kalkınca geri döner.";
  if (presence === "archived") return "Ofis kapanmıştır. Geçmiş ve borç durur. Yeniden açmak aktife alır.";
  return "Portal açık. StartKey sitesinde görünür.";
}

function statusLabel(status: string): string {
  if (status === "paid") return "Ödendi";
  if (status === "partially_paid") return "Kısmi ödeme";
  if (status === "overdue") return "Gecikti";
  if (status === "cancelled") return "İptal";
  return "Ödenmedi";
}

function requestLabel(status: string): string {
  if (status === "done") return "Karşılandı";
  if (status === "rejected") return "Reddedildi";
  return "Bekliyor";
}

async function portalGet<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } });
  const body = await response.json().catch(() => ({}));
  return (body.data ?? []) as T;
}


function CreateOfficeButton({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);

  function close() {
    if (busy) return;
    setOpen(false);
    setConfirm(false);
    setDraft(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload: Record<string, string> = {};
    for (const key of ["office_name", "phone", "email", "address", "owner_first_name", "owner_last_name", "owner_email", "owner_phone"]) {
      const value = String(data.get(key) ?? "").trim();
      if (value !== "") payload[key] = value;
    }
    if (!payload.office_name) {
      toast("Ofis adı gerekli.", "error");
      return;
    }
    setDraft(payload);
    setConfirm(true);
  }

  async function confirmCreate() {
    if (!draft || busy) return;
    setBusy(true);
    const response = await fetch("/api/v1/portal/desk/offices", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(draft),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Ofis eklendi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    setBusy(false);
    if (!response.ok) {
      setConfirm(false);
      return;
    }
    setConfirm(false);
    setOpen(false);
    setDraft(null);
    onCreated();
  }

  const ownerFilled = Boolean(draft?.owner_email || draft?.owner_first_name || draft?.owner_last_name);

  return (
    <>
      <button className="glass-btn-lite" type="button" onClick={() => setOpen(true)}>Ofis ekle</button>
      <Sheet open={open} title="Ofis ekle" onClose={close}>
        <form className="glass-fields" onSubmit={onSubmit}>
          <label>
            Ofis adı
            <input name="office_name" required maxLength={200} />
          </label>
          <label>
            Telefon
            <input name="phone" maxLength={40} />
          </label>
          <label>
            E-posta
            <input name="email" type="email" maxLength={200} />
          </label>
          <label>
            Adres
            <input name="address" maxLength={500} />
          </label>
          <p className="glass-muted">İsterseniz hemen bir yetkili ekleyin. Boş bırakabilirsiniz.</p>
          <label>
            Yetkili adı
            <input name="owner_first_name" maxLength={100} />
          </label>
          <label>
            Yetkili soyadı
            <input name="owner_last_name" maxLength={100} />
          </label>
          <label>
            Yetkili e-posta
            <input name="owner_email" type="email" maxLength={200} />
          </label>
          <label>
            Yetkili telefon
            <input name="owner_phone" maxLength={40} />
          </label>
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={close}>Vazgeç</button>
            <button className="glass-btn" type="submit">Ekle</button>
          </div>
        </form>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        title="Ofis eklensin mi?"
        message={ownerFilled
          ? "Ofis ve yetkili kaydı oluşacak. Yeni yetkiliye giriş bilgisi e-posta ile gidebilir."
          : "Bu ofis ağa eklenecek. Yetkiliyi sonra danışman olarak ekleyebilirsiniz."}
        confirmLabel={busy ? "Ekleniyor…" : "Ekle"}
        onCancel={() => { if (!busy) setConfirm(false); }}
        onConfirm={() => { void confirmCreate(); }}
      />
    </>
  );
}
