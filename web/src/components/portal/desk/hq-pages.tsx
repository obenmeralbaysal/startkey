"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { ConfirmDialog, EmptyState, Skeleton } from "@/components/portal/office/ui";
import { ReosPortfoliosApp } from "@/components/portal/reos-portfolios/ReosPortfoliosApp";
import { isScreenTab, visibleTabs } from "@/components/portal/reos-portfolios/logic";
import { officeRows } from "@/components/portal/desk/ekip/api";
import { Sheet, useToast } from "@/components/portal/shell";
import { SiteImageField } from "@/components/portal/desk/SiteImageField";
import { refreshPortfolioPending } from "@/lib/desk-shell";
import { loadAllNetworkOffices } from "@/lib/network-offices-all";

const PER_PAGE = 20;

type DeskPagination = {
  current_page: number;
  per_page: number;
  total_items: number;
  total_pages: number;
};

type OfficeOption = { id: number; name: string };

type DeskConsultant = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  officeId: number | null;
  officeName: string;
  roleLabel: string | null;
  titleLabel: string | null;
  hasPhoto: boolean;
};

type DeskRole = {
  id: number;
  name: string;
  kind: "system" | "custom";
  scope_type: "network" | "office" | null;
  scope_id: number | null;
};

type DeskTitle = { id: number; name: string };

type DeskPermission = { name: string; group_name: string; description: string };

type PortfolioStatus = "pending" | "listed" | "held";

type DeskPortfolio = {
  id: number;
  title: string;
  status: PortfolioStatus;
  officeName: string;
};

type PortfolioCounts = { pending: number; listed: number; held: number };

type JsonBody = {
  message?: unknown;
  data?: unknown;
  pagination?: unknown;
  counts?: unknown;
};

const STATUS_TABS: Array<{ status: PortfolioStatus; label: string }> = [
  { status: "pending", label: "Onay bekleyen" },
  { status: "listed", label: "Yayında" },
  { status: "held", label: "Kaldırılmış" },
];

const STATUS_LABEL: Record<PortfolioStatus, string> = {
  pending: "Onay bekleyen",
  listed: "Yayında",
  held: "Kaldırılmış",
};

const STATUS_TONE: Record<PortfolioStatus, "hidden" | "active" | "passive"> = {
  pending: "hidden",
  listed: "active",
  held: "passive",
};

const EMPTY_PAGE: DeskPagination = {
  current_page: 1,
  per_page: PER_PAGE,
  total_items: 0,
  total_pages: 0,
};

const ROLE_LABELS: Record<string, string> = {
  agent: "Danışman",
  owner: "Broker",
  office_manager: "Ofis yöneticisi",
  manager: "Yönetici",
};

export function DeskConsultants() {
  const search = usePagedSearch();
  const [officeId, setOfficeId] = useState("");
  const offices = useOfficeOptions();
  const url = `/api/v1/portal/desk/consultants?${listQuery({ page: search.page, q: search.q, officeId })}`;
  const list = useDeskPage(url, mapConsultants);
  useClampPage(search.page, list.pagination, search.setPage);

  return (
    <section className="glass-card" data-screen="desk-danismanlar" aria-busy={list.loading}>
      <div className="glass-card-head">
        <h2>Danışmanlar</h2>
        <CreateConsultantButton offices={offices} defaultOfficeId={officeId} onCreated={list.reload} />
      </div>
      <DeskFilters
        draft={search.draft}
        placeholder="Ad, e-posta veya telefon"
        officeId={officeId}
        offices={offices}
        onDraft={search.setDraft}
        onCommit={search.commit}
        onOffice={(value) => {
          setOfficeId(value);
          search.setPage(1);
        }}
      />
      <DeskRows
        rows={list.rows}
        error={list.error}
        loading={list.loading}
        empty="Kayıt yok."
        render={(row) => (
          <div key={row.id} className="glass-item">
            <p>
              <strong>{row.name}</strong>
              <span className="glass-muted">
                {" · "}{row.email || "—"}
                {" · "}{row.phone || "—"}
                {" · "}{row.officeName}
                {row.roleLabel ? ` · ${row.roleLabel}` : ""}
                {row.titleLabel ? ` · ${row.titleLabel}` : ""}
              </span>
            </p>
            {row.officeId ? (
              <SiteImageField
                label="Danışman görseli"
                uploadUrl={`/api/v1/portal/offices/${row.officeId}/users/${row.id}/photo`}
                fieldName="photo"
                previewUrl={row.hasPhoto ? `/api/v1/catalogue/media/consultants/${row.id}` : null}
                hasImage={row.hasPhoto}
                onChanged={list.reload}
              />
            ) : null}
          </div>
        )}
      />
      {list.rows && list.pagination && !list.error ? (
        <DeskPager pagination={list.pagination} onPage={search.setPage} />
      ) : null}
      <RolesAndTitles offices={offices} />
    </section>
  );
}

function CreateConsultantButton({
  offices,
  defaultOfficeId,
  onCreated,
}: {
  offices: OfficeOption[];
  defaultOfficeId: string;
  onCreated: () => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [roles, setRoles] = useState<DeskRole[]>([]);
  const [titles, setTitles] = useState<DeskTitle[]>([]);
  const [selectedOffice, setSelectedOffice] = useState(defaultOfficeId);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([
      fetch("/api/v1/portal/desk/roles", { credentials: "include", headers: { Accept: "application/json" } }).then((r) => r.json().catch(() => ({}))),
      fetch("/api/v1/portal/desk/titles", { credentials: "include", headers: { Accept: "application/json" } }).then((r) => r.json().catch(() => ({}))),
    ]).then(([roleBody, titleBody]) => {
      if (cancelled) return;
      setRoles(Array.isArray(roleBody.data) ? roleBody.data.filter(isDeskRole) : []);
      setTitles(Array.isArray(titleBody.data) ? titleBody.data.filter(isDeskTitle) : []);
    }).catch(() => {
      if (!cancelled) {
        setRoles([]);
        setTitles([]);
      }
    });
    return () => { cancelled = true; };
  }, [open]);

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
    for (const key of ["office_id", "first_name", "last_name", "email", "phone", "role_choice", "title_id"]) {
      const value = String(data.get(key) ?? "").trim();
      if (value !== "") payload[key] = value;
    }
    if (!payload.office_id || !payload.first_name || !payload.last_name || !payload.email) {
      toast("Ofis, ad, soyad ve e-posta gerekli.", "error");
      return;
    }
    if (!payload.role_choice) payload.role_choice = "agent";
    setDraft(payload);
    setConfirm(true);
  }

  async function confirmCreate() {
    if (!draft || busy) return;
    setBusy(true);
    const bodyPayload: Record<string, unknown> = {
      office_id: Number(draft.office_id),
      first_name: draft.first_name,
      last_name: draft.last_name,
      email: draft.email,
    };
    if (draft.phone) bodyPayload.phone = draft.phone;
    if (draft.role_choice?.startsWith("custom:")) {
      bodyPayload.role_id = Number(draft.role_choice.slice(7));
    } else {
      bodyPayload.role = draft.role_choice || "agent";
    }
    if (draft.title_id) bodyPayload.title_id = Number(draft.title_id);
    const response = await fetch("/api/v1/portal/desk/consultants", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(bodyPayload),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Danışman eklendi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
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

  return (
    <>
      <button className="glass-btn-lite" type="button" onClick={() => setOpen(true)}>Danışman ekle</button>
      <Sheet open={open} title="Danışman ekle" onClose={close}>
        <form className="glass-fields" onSubmit={onSubmit}>
          <label>
            Ofis
            <select
              name="office_id"
              defaultValue={defaultOfficeId}
              required
              onChange={(event) => setSelectedOffice(event.target.value)}
            >
              <option value="">Ofis seçin</option>
              {offices.map((office) => (
                <option key={office.id} value={office.id}>{office.name}</option>
              ))}
            </select>
          </label>
          <label>
            Ad
            <input name="first_name" required maxLength={100} />
          </label>
          <label>
            Soyad
            <input name="last_name" required maxLength={100} />
          </label>
          <label>
            E-posta
            <input name="email" type="email" required maxLength={200} />
          </label>
          <label>
            Telefon
            <input name="phone" maxLength={40} />
          </label>
          <label>
            Rol
            <select name="role_choice" defaultValue="agent">
              {roles.filter((role) => role.kind === "system").map((role) => (
                <option key={role.id} value={role.name}>{ROLE_LABELS[role.name] ?? role.name}</option>
              ))}
              {roles.filter((role) => role.kind === "custom" && roleVisibleForOffice(role, selectedOffice)).length > 0 ? (
                <option disabled value="">— Özel roller —</option>
              ) : null}
              {roles.filter((role) => role.kind === "custom" && roleVisibleForOffice(role, selectedOffice)).map((role) => (
                <option key={role.id} value={`custom:${role.id}`}>{role.name}</option>
              ))}
            </select>
          </label>
          <label>
            Ünvan
            <select name="title_id" defaultValue="">
              <option value="">Yok</option>
              {titles.map((title) => (
                <option key={title.id} value={title.id}>{title.name}</option>
              ))}
            </select>
          </label>
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={close}>Vazgeç</button>
            <button className="glass-btn" type="submit">Ekle</button>
          </div>
        </form>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        title="Danışman eklensin mi?"
        message="Danışman bu ofise eklenecek. Yeni kullanıcıysa giriş bilgisi e-posta ile gidebilir."
        confirmLabel={busy ? "Ekleniyor…" : "Ekle"}
        onCancel={() => { if (!busy) setConfirm(false); }}
        onConfirm={() => { void confirmCreate(); }}
      />
    </>
  );
}

function RolesAndTitles({ offices }: { offices: OfficeOption[] }) {
  const toast = useToast();
  const [roles, setRoles] = useState<DeskRole[] | null>(null);
  const [titles, setTitles] = useState<DeskTitle[] | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [titleOpen, setTitleOpen] = useState(false);
  const [confirmRole, setConfirmRole] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permissions, setPermissions] = useState<DeskPermission[]>([]);
  const [roleDraft, setRoleDraft] = useState<{ name: string; scope_type: string; scope_id: string; permissions: string[] } | null>(null);

  function reloadCatalog() {
    Promise.all([
      fetch("/api/v1/portal/desk/roles", { credentials: "include", headers: { Accept: "application/json" } }).then((r) => r.json().catch(() => ({}))),
      fetch("/api/v1/portal/desk/titles", { credentials: "include", headers: { Accept: "application/json" } }).then((r) => r.json().catch(() => ({}))),
    ]).then(([roleBody, titleBody]) => {
      setRoles(Array.isArray(roleBody.data) ? roleBody.data.filter(isDeskRole) : []);
      setTitles(Array.isArray(titleBody.data) ? titleBody.data.filter(isDeskTitle) : []);
    }).catch(() => {
      setRoles([]);
      setTitles([]);
    });
  }

  useEffect(() => { reloadCatalog(); }, []);

  useEffect(() => {
    if (!roleOpen) return;
    let cancelled = false;
    fetch("/api/v1/portal/desk/role-permissions", { credentials: "include", headers: { Accept: "application/json" } })
      .then((r) => r.json().catch(() => ({})))
      .then((body) => {
        if (!cancelled) setPermissions(Array.isArray(body.data) ? body.data.filter(isDeskPermission) : []);
      })
      .catch(() => { if (!cancelled) setPermissions([]); });
    return () => { cancelled = true; };
  }, [roleOpen]);

  function onRoleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    if (!name) {
      toast("Rol adı gerekli.", "error");
      return;
    }
    const scope = String(data.get("scope") ?? "network");
    const permissionsSelected = data.getAll("permissions").map((value) => String(value));
    setRoleDraft({
      name,
      scope_type: scope === "network" ? "network" : "office",
      scope_id: scope === "network" ? "" : scope,
      permissions: permissionsSelected,
    });
    setConfirmRole(true);
  }

  async function confirmRoleCreate() {
    if (!roleDraft || busy) return;
    setBusy(true);
    const payload: Record<string, unknown> = {
      name: roleDraft.name,
      scope_type: roleDraft.scope_type,
      permissions: roleDraft.permissions,
    };
    if (roleDraft.scope_type === "office") payload.scope_id = Number(roleDraft.scope_id);
    const response = await fetch("/api/v1/portal/desk/roles", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Rol eklendi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    setBusy(false);
    if (!response.ok) {
      setConfirmRole(false);
      return;
    }
    setConfirmRole(false);
    setRoleOpen(false);
    setRoleDraft(null);
    reloadCatalog();
  }

  async function onTitleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name) {
      toast("Ünvan adı gerekli.", "error");
      return;
    }
    setBusy(true);
    const response = await fetch("/api/v1/portal/desk/titles", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ name }),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Ünvan eklendi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    setBusy(false);
    if (response.ok) {
      event.currentTarget.reset();
      setTitleOpen(false);
      reloadCatalog();
    }
  }

  const customRoles = (roles ?? []).filter((role) => role.kind === "custom");
  const permissionGroups = groupPermissions(permissions);

  return (
    <div className="glass-section">
      <div className="glass-card-head">
        <h3>Roller ve ünvanlar</h3>
        <div className="glass-actions">
          <button className="glass-btn-lite" type="button" onClick={() => setRoleOpen(true)}>Rol ekle</button>
          <button className="glass-btn-lite" type="button" onClick={() => setTitleOpen(true)}>Ünvan ekle</button>
        </div>
      </div>
      <p className="glass-muted">
        {customRoles.length > 0 ? customRoles.map((role) => role.name).join(", ") : "Özel rol yok."}
        {" · "}
        {(titles ?? []).length > 0 ? (titles ?? []).map((title) => title.name).join(", ") : "Ünvan yok."}
      </p>
      <Sheet open={roleOpen} title="Rol ekle" onClose={() => { if (!busy) { setRoleOpen(false); setConfirmRole(false); } }}>
        <form className="glass-fields" onSubmit={onRoleSubmit}>
          <label>
            Rol adı
            <input name="name" required maxLength={100} />
          </label>
          <label>
            Kapsam
            <select name="scope" defaultValue="network">
              <option value="network">Tüm ağ</option>
              {offices.map((office) => (
                <option key={office.id} value={String(office.id)}>{office.name}</option>
              ))}
            </select>
          </label>
          {permissionGroups.map((group) => (
            <fieldset key={group.name} className="glass-fields">
              <legend>{group.name}</legend>
              {group.items.map((perm) => (
                <label key={perm.name}>
                  <input type="checkbox" name="permissions" value={perm.name} />
                  {perm.description || perm.name}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={() => { if (!busy) setRoleOpen(false); }}>Vazgeç</button>
            <button className="glass-btn" type="submit">Ekle</button>
          </div>
        </form>
      </Sheet>
      <ConfirmDialog
        open={confirmRole}
        title="Rol eklensin mi?"
        message="Bu rol, seçilen yetkilerle ağa veya ofise eklenecek. Sistem yönetimi yetkisi verilemez."
        confirmLabel={busy ? "Ekleniyor…" : "Ekle"}
        onCancel={() => { if (!busy) setConfirmRole(false); }}
        onConfirm={() => { void confirmRoleCreate(); }}
      />
      <Sheet open={titleOpen} title="Ünvan ekle" onClose={() => { if (!busy) setTitleOpen(false); }}>
        <form className="glass-fields" onSubmit={onTitleSubmit}>
          <label>
            Ünvan adı
            <input name="name" required maxLength={100} />
          </label>
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={() => { if (!busy) setTitleOpen(false); }}>Vazgeç</button>
            <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Ekleniyor…" : "Ekle"}</button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}

function roleVisibleForOffice(role: DeskRole, officeId: string): boolean {
  if (role.kind !== "custom") return false;
  if (role.scope_type === "network") return true;
  if (!officeId) return true;
  return String(role.scope_id) === officeId;
}

function isDeskRole(value: unknown): value is DeskRole {
  const record = asRecord(value);
  const id = Number(record.id);
  const kind = text(record.kind);
  return Number.isFinite(id) && id > 0 && text(record.name) !== "" && (kind === "system" || kind === "custom");
}

function isDeskTitle(value: unknown): value is DeskTitle {
  const record = asRecord(value);
  const id = Number(record.id);
  return Number.isFinite(id) && id > 0 && text(record.name) !== "";
}

function isDeskPermission(value: unknown): value is DeskPermission {
  const record = asRecord(value);
  return text(record.name) !== "";
}

function groupPermissions(items: DeskPermission[]): Array<{ name: string; items: DeskPermission[] }> {
  const groups: Array<{ name: string; items: DeskPermission[] }> = [];
  for (const item of items) {
    const name = item.group_name || "Diğer";
    const group = groups.find((entry) => entry.name === name);
    if (group) group.items.push(item);
    else groups.push({ name, items: [item] });
  }
  return groups;
}

type PendingConfirm =
  | { kind: "approve"; ids: number[] }
  | { kind: "hold"; ids: number[]; titles: string[] };

export function DeskPortfolios({ readOnly = false }: { readOnly?: boolean }) {
  const toast = useToast();
  const search = usePagedSearch();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const toolsOpen = isScreenTab(params.get("tab"));
  const [officeId, setOfficeId] = useState("");
  const [status, setStatus] = useState<PortfolioStatus>("pending");
  const [selected, setSelected] = useState<number[]>([]);
  const [acting, setActing] = useState(false);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const offices = useOfficeOptions();
  const url = `/api/v1/portal/desk/portfolios?${listQuery({ page: search.page, q: search.q, officeId, status })}`;
  const list = useDeskPage(url, mapPortfolios);
  useClampPage(search.page, list.pagination, search.setPage);

  const rows = list.rows ?? [];
  const pageIds = rows.map((row) => row.id);
  const selectedRows = rows.filter((row) => selected.includes(row.id));
  const approvable = selectedRows.filter((row) => row.status !== "listed").map((row) => row.id);
  const removable = selectedRows.filter((row) => row.status === "listed");
  const allChecked = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const someChecked = selected.length > 0 && !allChecked;
  const copy = confirm ? confirmCopy(confirm) : null;

  useEffect(() => {
    setSelected([]);
  }, [url]);

  async function run(kind: "approve" | "hold", ids: number[], single: boolean) {
    if (ids.length === 0) return;
    setActing(true);
    try {
      const response = single && kind === "approve"
        ? await postJson(`/api/v1/portal/desk/portfolios/${ids[0]}/approve`, {})
        : await postJson("/api/v1/portal/desk/portfolios/catalogue-batch", { ids, action: kind });
      if (!response.ok) {
        toast(response.message, "error");
        return;
      }
      toast(response.message || successCopy(kind, ids.length));
      setSelected([]);
      list.reload();
      refreshPortfolioPending();
    } catch {
      toast("İşlem tamamlanamadı.", "error");
    } finally {
      setActing(false);
    }
  }

  return (
    <section className="glass-card" data-screen="desk-portfoyler" aria-busy={list.loading}>
      <h2>Portföyler</h2>
      <nav className="glass-lang-row" aria-label="Durum">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.status}
            className="glass-btn-lite"
            type="button"
            aria-current={!toolsOpen && status === tab.status ? "page" : undefined}
            onClick={() => {
              setStatus(tab.status);
              search.setPage(1);
              if (!params.get("tab")) return;
              const next = new URLSearchParams(params.toString());
              next.delete("tab");
              const query = next.toString();
              router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
            }}
          >
            {tab.label}
            {list.counts ? ` ${list.counts[tab.status]}` : ""}
          </button>
        ))}
        {visibleTabs("hq", "", readOnly ? "read" : "write").map((tab) => (
          <button
            key={tab.id}
            className="glass-btn-lite"
            type="button"
            aria-current={params.get("tab") === tab.id ? "page" : undefined}
            onClick={() => {
              const next = new URLSearchParams(params.toString());
              next.set("tab", tab.id);
              router.replace(`${pathname}?${next.toString()}`, { scroll: false });
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      {toolsOpen ? <ReosPortfoliosApp mount="hq" apiBase="/api/v1/portal/hq/reos" readOnly={readOnly} embedded /> : (
      <>
      <DeskFilters
        draft={search.draft}
        placeholder="Başlık"
        officeId={officeId}
        offices={offices}
        onDraft={search.setDraft}
        onCommit={search.commit}
        onOffice={(value) => {
          setOfficeId(value);
          search.setPage(1);
        }}
      />
      {rows.length > 0 && !list.error && !readOnly ? (
        <div className="glass-bulk">
          <label className="glass-check">
            <input
              type="checkbox"
              checked={allChecked}
              ref={(node) => {
                if (node) node.indeterminate = someChecked;
              }}
              disabled={acting}
              aria-label="Sayfayı seç"
              onChange={(event) => setSelected(event.target.checked ? pageIds : [])}
            />
            <span>Sayfayı seç</span>
          </label>
          <button
            className="glass-btn-lite"
            type="button"
            disabled={acting || approvable.length === 0}
            onClick={() => setConfirm({ kind: "approve", ids: approvable })}
          >
            Onayla ve yayınla
          </button>
          <button
            className="glass-btn-lite"
            type="button"
            disabled={acting || removable.length === 0}
            onClick={() => setConfirm({ kind: "hold", ids: removable.map((row) => row.id), titles: removable.map((row) => row.title) })}
          >
            Siteden kaldır
          </button>
        </div>
      ) : null}
      <DeskRows
        rows={list.rows}
        error={list.error}
        loading={list.loading}
        empty="Kayıt yok."
        render={(row) => {
          const checked = selected.includes(row.id);
          return (
            <div key={row.id} className="glass-item">
              {readOnly ? null : (
              <label className="glass-check">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={acting}
                  aria-label={`${row.title} seç`}
                  onChange={() => {
                    setSelected((current) => (current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id]));
                  }}
                />
              </label>
              )}
              <p>
                <strong>{row.title}</strong>
                <span className="glass-muted"> · {row.officeName}</span>
              </p>
              <span className="glass-pill" data-tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</span>
              {readOnly ? null : <div className="glass-fields">
                <button
                  className="glass-btn-lite"
                  type="button"
                  disabled={acting || row.status === "listed"}
                  onClick={() => { void run("approve", [row.id], true); }}
                >
                  Onayla ve yayınla
                </button>
                <button
                  className="glass-btn-lite"
                  type="button"
                  disabled={acting || row.status !== "listed"}
                  onClick={() => setConfirm({ kind: "hold", ids: [row.id], titles: [row.title] })}
                >
                  Siteden kaldır
                </button>
              </div>}
            </div>
          );
        }}
      />
      {list.rows && list.pagination && !list.error ? (
        <DeskPager pagination={list.pagination} onPage={search.setPage} />
      ) : null}
      <ConfirmDialog
        open={confirm !== null}
        title={copy?.title ?? "Onay"}
        message={copy?.message}
        confirmLabel={copy?.confirmLabel ?? "Onayla"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          const next = confirm;
          setConfirm(null);
          void run(next.kind, next.ids, false);
        }}
      />
      </>
      )}
    </section>
  );
}

function DeskFilters({
  draft,
  placeholder,
  officeId,
  offices,
  onDraft,
  onCommit,
  onOffice,
}: {
  draft: string;
  placeholder: string;
  officeId: string;
  offices: OfficeOption[];
  onDraft: (value: string) => void;
  onCommit: () => void;
  onOffice: (value: string) => void;
}) {
  return (
    <div className="glass-fields">
      <label>
        Ara
        <input
          type="search"
          value={draft}
          placeholder={placeholder}
          enterKeyHint="search"
          onChange={(event) => onDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            onCommit();
          }}
        />
      </label>
      <label>
        Ofis
        <select value={officeId} onChange={(event) => onOffice(event.target.value)}>
          <option value="">Tüm ofisler</option>
          {offices.map((office) => (
            <option key={office.id} value={String(office.id)}>{office.name}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

function DeskRows<T>({
  rows,
  error,
  loading,
  empty,
  render,
}: {
  rows: T[] | null;
  error: string | null;
  loading: boolean;
  empty: string;
  render: (row: T) => ReactNode;
}) {
  if (rows === null || (loading && error === null && rows.length === 0)) return <Skeleton />;
  if (error) return <p className="glass-muted">{error}</p>;
  if (rows.length === 0) return <EmptyState message={empty} />;
  return <>{rows.map((row) => render(row))}</>;
}

function DeskPager({
  pagination,
  onPage,
}: {
  pagination: DeskPagination;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(pagination.total_pages, 1);
  const current = pagination.current_page > 0 ? pagination.current_page : 1;
  return (
    <nav className="glass-pager" aria-label="Sayfalama">
      <button className="glass-btn-lite" type="button" disabled={current <= 1} onClick={() => onPage(current - 1)}>
        Önceki
      </button>
      <span>Sayfa {current} / {pages}</span>
      <button
        className="glass-btn-lite"
        type="button"
        disabled={pagination.total_pages < 1 || current >= pagination.total_pages}
        onClick={() => onPage(current + 1)}
      >
        Sonraki
      </button>
    </nav>
  );
}

function usePagedSearch() {
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (draft === q) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setQ(draft);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, q]);

  const commit = useCallback(() => {
    setPage(1);
    setQ(draft);
  }, [draft]);

  return { draft, setDraft, q, page, setPage, commit };
}

function useClampPage(page: number, pagination: DeskPagination | null, setPage: (page: number) => void) {
  useEffect(() => {
    if (!pagination) return;
    if (pagination.total_pages > 0 && page > pagination.total_pages) {
      setPage(pagination.total_pages);
    }
  }, [page, pagination, setPage]);
}

export function useOfficeOptions(): OfficeOption[] {
  return useDeskOffices().offices;
}

export function useDeskOffices(options: { networkOnly?: boolean } = {}): { offices: OfficeOption[]; ready: boolean } {
  const networkOnly = options.networkOnly === true;
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    // #3171: franchise_staff cannot read desk/offices; read the network office list directly (no 403 request).
    const source = networkOnly ? "/api/v1/portal/network/offices?per_page=100" : "/api/v1/portal/desk/offices";
    (async (): Promise<JsonBody> => {
      // #3187: network office pickers read every page of the network office list.
      const readAll = async (): Promise<JsonBody> => ({ data: await loadAllNetworkOffices(async (url) => {
        const response = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } });
        return (await response.json().catch(() => ({}))) as JsonBody;
      }) });
      if (networkOnly) return readAll();
      const response = await fetch(source, { credentials: "include", headers: { Accept: "application/json" } });
      // #3171: franchise_staff reads office names from the network office list instead.
      if (response.status === 403) return readAll();
      return (await response.json().catch(() => ({}))) as JsonBody;
    })()
      .then((body) => {
        if (cancelled) return;
        setOffices(mapOffices(officeRows(body)));
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setOffices([]);
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [networkOnly]);
  return { offices, ready };
}

function useDeskPage<T>(url: string, mapRows: (rows: unknown[]) => T[]) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [pagination, setPagination] = useState<DeskPagination | null>(null);
  const [counts, setCounts] = useState<PortfolioCounts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRows(null);
    (async () => {
      try {
        const response = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } });
        const body = (await response.json().catch(() => ({}))) as JsonBody;
        if (!response.ok) {
          throw new Error(text(body.message) || (response.status === 403 ? "Bu işlem için yetkiniz yok." : "Liste alınamadı."));
        }
        if (cancelled) return;
        setRows(Array.isArray(body.data) ? mapRows(body.data) : []);
        setPagination(readPagination(body.pagination));
        setCounts(readCounts(body.counts));
        setError(null);
      } catch (reason: unknown) {
        if (cancelled) return;
        setRows([]);
        setPagination(null);
        setCounts(null);
        setError(reason instanceof Error && reason.message ? reason.message : "Liste alınamadı.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, mapRows, revision]);

  const reload = useCallback(() => setRevision((value) => value + 1), []);
  return { rows, pagination, counts, error, loading, reload };
}

function listQuery(input: { page: number; q: string; officeId: string; status?: PortfolioStatus }): string {
  const params = new URLSearchParams();
  params.set("page", String(input.page));
  params.set("per_page", String(PER_PAGE));
  if (input.status) params.set("status", input.status);
  const q = input.q.trim();
  if (q !== "") params.set("q", q);
  if (input.officeId !== "") params.set("office_id", input.officeId);
  return params.toString();
}

function mapConsultants(rows: unknown[]): DeskConsultant[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = Number(record.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    const office = asRecord(record.office);
    const title = asRecord(record.title);
    const role = text(record.role) || text(record.role_name);
    const titleName = text(record.title_name) || text(title.name);
    return [{
      id,
      name: personName(record),
      email: text(record.email) || null,
      phone: text(record.phone) || null,
      officeId: Number(office.id || record.office_id) > 0 ? Number(office.id || record.office_id) : null,
      officeName: text(office.name) || text(record.office_name) || "—",
      roleLabel: role === "" ? null : (ROLE_LABELS[role] ?? role),
      titleLabel: titleName === "" ? null : titleName,
      hasPhoto: record.has_photo === true,
    }];
  });
}

function mapPortfolios(rows: unknown[]): DeskPortfolio[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = Number(record.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    const office = asRecord(record.office);
    return [{
      id,
      title: text(record.title) || "—",
      status: portfolioStatus(record),
      officeName: text(office.name) || text(record.office_name) || "—",
    }];
  });
}

function mapOffices(rows: unknown[]): OfficeOption[] {
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const id = Number(record.id);
    if (!Number.isFinite(id) || id <= 0) return [];
    return [{ id, name: text(record.name) || String(id) }];
  });
}

function portfolioStatus(record: Record<string, unknown>): PortfolioStatus {
  const status = text(record.status);
  if (status === "pending" || status === "listed" || status === "held") return status;
  if (record.held === true) return "held";
  return "listed";
}

function readCounts(value: unknown): PortfolioCounts | null {
  const record = asRecord(value);
  if (!("pending" in record) && !("listed" in record) && !("held" in record)) return null;
  return {
    pending: Math.max(0, numberOr(record.pending, 0)),
    listed: Math.max(0, numberOr(record.listed, 0)),
    held: Math.max(0, numberOr(record.held, 0)),
  };
}

function confirmCopy(pending: PendingConfirm): { title: string; message: string; confirmLabel: string } {
  if (pending.kind === "approve") {
    const count = pending.ids.length;
    return {
      title: "Onayla ve yayınla",
      message: count === 1 ? "Seçilen portföy onaylanıp yayınlanacak." : `${count} portföy onaylanıp yayınlanacak.`,
      confirmLabel: "Onayla ve yayınla",
    };
  }
  if (pending.titles.length === 1) {
    return {
      title: "Siteden kaldır",
      message: `«${pending.titles[0]}» siteden kaldırılacak.`,
      confirmLabel: "Siteden kaldır",
    };
  }
  return {
    title: "Siteden kaldır",
    message: `${pending.ids.length} portföy siteden kaldırılacak.`,
    confirmLabel: "Siteden kaldır",
  };
}

function successCopy(kind: "approve" | "hold", count: number): string {
  if (kind === "approve") {
    return count === 1 ? "Portföy onaylandı ve yayınlandı." : "Seçilen portföyler onaylandı ve yayınlandı.";
  }
  return count === 1 ? "Portföy siteden kaldırıldı." : "Seçilen portföyler siteden kaldırıldı.";
}

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; message: string }> {
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as JsonBody;
  const message = text(payload.message) || text(asRecord(payload.data).message);
  if (!response.ok) {
    return { ok: false, message: message || (response.status === 403 ? "Bu işlem için yetkiniz yok." : "İşlem tamamlanamadı.") };
  }
  return { ok: true, message };
}

function personName(record: Record<string, unknown>): string {
  const direct = text(record.name) || text(record.full_name);
  if (direct) return direct;
  const joined = [text(record.first_name), text(record.last_name)].filter((part) => part !== "").join(" ");
  return joined || "—";
}

function readPagination(value: unknown): DeskPagination {
  const record = asRecord(value);
  if (Object.keys(record).length === 0) return EMPTY_PAGE;
  return {
    current_page: numberOr(record.current_page, 1),
    per_page: numberOr(record.per_page, PER_PAGE),
    total_items: numberOr(record.total_items, 0),
    total_pages: numberOr(record.total_pages, 0),
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOr(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
