"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { ErrorNote, FilterBar } from "@/components/portal/common";
import { SiteImageField } from "@/components/portal/desk/SiteImageField";
import { Sheet } from "@/components/portal/shell";
import { EmptyState, Skeleton } from "@/components/portal/office/ui";
import { formatDisplayDate, localToday } from "@/components/portal/desk/office/office-profile-logic";

import { hqCall, readOffices, readRoles, roleLabel, type OfficeOption, type RoleOption } from "./api";
import styles from "./ekip.module.css";
import { actionErrorMessage, confirmDialogErrors, membershipDialogErrors, mykExpired, mykFileError, publishChoiceFromApi, publishChoiceToApi, publishPermissionLabel, type PublishChoice } from "./logic";
import { personName, readInventory, readUser, readUsers, type Inventory, type TeamUser } from "./model";
import { ekipHref } from "./routes";

const FILTERS = { q: "", office_id: "", role: "", status: "active" };

export function UsersPanel({ listVersion = 0 }: { listVersion?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const initialPage = Number(search.get("page"));
  const [page, setPage] = useState(Number.isFinite(initialPage) && initialPage > 1 ? Math.floor(initialPage) : 1);
  const seenFilters = useRef<string | null>(null);
  const [rows, setRows] = useState<TeamUser[] | null>(null);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>(readRoles([]));
  const [filters, setFilters] = useState(FILTERS);
  const applyFilters = useCallback((next: typeof FILTERS) => {
    const key = JSON.stringify(next);
    setFilters(next);
    if (seenFilters.current === null) {
      seenFilters.current = key;
      return;
    }
    if (seenFilters.current !== key) {
      seenFilters.current = key;
      setPage(1);
    }
  }, []);
  const [revision, setRevision] = useState(0);
  const [menu, setMenu] = useState<TeamUser | null>(null);
  const [edit, setEdit] = useState<TeamUser | null>(null);
  const [suspend, setSuspend] = useState<TeamUser | null>(null);
  const [offboard, setOffboard] = useState<TeamUser | null>(null);
  const [myk, setMyk] = useState<TeamUser | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    if (listVersion === 0) return;
    setRevision((current) => current + 1);
  }, [listVersion]);

  useEffect(() => {
    const params = new URLSearchParams(search.toString());
    if (page <= 1) params.delete("page");
    else params.set("page", String(page));
    const query = params.toString();
    if (query === search.toString()) return;
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [page, pathname, router, search]);

  useEffect(() => {
    hqCall<unknown[]>("/api/v1/portal/desk/offices").then((result) => {
      if (result.ok) setOffices(readOffices(result.data));
    });
    hqCall<unknown[]>("/api/v1/portal/desk/roles").then((result) => {
      if (result.ok) setRoles(readRoles(result.data));
    });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.q.trim()) params.set("q", filters.q.trim());
    if (filters.office_id) params.set("office_id", filters.office_id);
    if (filters.role) params.set("role", filters.role);
    params.set("status", filters.status || "active");
    params.set("page", String(page));
    params.set("per_page", "20");
    let cancelled = false;
    setLoading(true);
    hqCall<unknown[]>(`/api/v1/portal/hq/users?${params.toString()}`).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setRows([]);
        setError(actionErrorMessage(result.errors, result.message) || "Kullanıcılar alınamadı. Yeniden deneyin.");
        setLoading(false);
        return;
      }
      setRows(readUsers(result.data));
      setPages(Math.max(result.meta.total_pages, 1));
      setError("");
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [filters, page, revision]);

  function reload() {
    setRevision((current) => current + 1);
  }

  function openTransfer(officeId: string, fromUserId: string) {
    const params = new URLSearchParams(search.toString());
    params.set("office_id", officeId);
    params.set("from_user_id", fromUserId);
    router.push(ekipHref("portfoy-aktarimi", params));
  }

  return (
    <>
      <FilterBar filterKey="hq-ekip" defaults={FILTERS}>
        {({ values, setValues }) => (
          <>
            <FilterSync values={values} onChange={applyFilters} />
            <label>
              Ad/E-posta arama
              <input
                value={values.q}
                onChange={(event) => setValues({ ...values, q: event.target.value })}
              />
            </label>
            <button
              className={`glass-btn-lite ${styles.tap} ${styles.filterToggle}`}
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((current) => !current)}
            >
              {filtersOpen ? "Filtreleri gizle" : "Diğer filtreler"}
            </button>
            <div className={styles.filterExtra} data-open={filtersOpen ? "true" : "false"}>
            <label>
              Ofis
              <select
                value={values.office_id}
                onChange={(event) => setValues({ ...values, office_id: event.target.value })}
              >
                <option value="">Tümü</option>
                {offices.map((office) => (
                  <option key={office.id} value={office.id}>{office.name}</option>
                ))}
              </select>
            </label>
            <label>
              Rolü
              <select
                value={values.role}
                onChange={(event) => setValues({ ...values, role: event.target.value })}
              >
                <option value="">Tümü</option>
                {roles.map((role) => (
                  <option key={role.value} value={role.value}>{role.label}</option>
                ))}
              </select>
            </label>
            <label>
              Durumu
              <select
                value={values.status}
                onChange={(event) => setValues({ ...values, status: event.target.value })}
              >
                <option value="active">Aktif</option>
                <option value="passive">Pasif</option>
                <option value="all">Hepsi</option>
              </select>
            </label>
            </div>
          </>
        )}
      </FilterBar>
      {error ? <ErrorNote message={error} onRetry={reload} /> : null}
      {loading || rows === null ? <Skeleton label="Kullanıcılar yükleniyor" /> : null}
      {!loading && rows && rows.length === 0 && !error ? <EmptyState message="Bu süzgeçte kullanıcı yok." hint="Filtreleri temizleyip yeniden deneyin." /> : null}
      {!loading && rows && rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Ad Soyad</th>
                <th>Ofis</th>
                <th>Rol</th>
                <th>Ünvan</th>
                <th>Şube</th>
                <th>Durum</th>
                <th>Portföy sayısı</th>
                <th>MYK belgesi</th>
                <th>Portföy Yetkisi</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const expired = mykExpired(row.myk_document?.valid_until, localToday());
                return (
                  <tr key={`${row.office_id}-${row.user_id}`}>
                    <td data-label="Ad Soyad">
                      <div className={styles.person}>
                        <UserAvatar user={row} />
                        <div>
                          <strong>{personName(row)}</strong>
                          <p className="glass-muted">{row.email}</p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Ofis">{row.office_name || "—"}</td>
                    <td data-label="Rol">{roleLabel(row.role)}</td>
                    <td data-label="Ünvan">{row.title_name || "—"}</td>
                    <td data-label="Şube">{row.branch_name || "—"}</td>
                    <td data-label="Durum"><span className="glass-pill" data-tone={row.status === "active" ? "active" : "passive"}>{row.status === "active" ? "Aktif" : "Pasif"}</span></td>
                    <td data-label="Portföy sayısı">{row.portfolio_count}</td>
                    <td data-label="MYK belgesi">
                      {row.myk_document?.valid_until ? formatDisplayDate(row.myk_document.valid_until) : "Yok"}
                      {expired ? <p className="glass-notice" data-tone="error">Süresi doldu</p> : null}
                    </td>
                    <td data-label="Portföy Yetkisi">{publishPermissionLabel(row.can_publish_without_approval)}</td>
                    <td data-label="İşlem">
                      <button className={`glass-btn-lite ${styles.tap}`} type="button" aria-haspopup="dialog" onClick={() => setMenu(row)}>İşlemler</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <nav className="glass-pager" aria-label="Sayfalama">
        <button className={`glass-btn-lite ${styles.tap}`} type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Önceki</button>
        <span>Sayfa {page} / {pages}</span>
        <button className={`glass-btn-lite ${styles.tap}`} type="button" disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>Sonraki</button>
      </nav>
      <Sheet open={menu !== null} title={menu ? personName(menu) : ""} onClose={() => setMenu(null)}>
        {menu ? (
          <div className={styles.menu}>
            <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { setEdit(menu); setMenu(null); }}>Düzenle</button>
            <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { setMyk(menu); setMenu(null); }}>Mesleki Yeterlilik Belgesi</button>
            {menu.status === "passive" ? (
              <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { setSuspend(menu); setMenu(null); }}>Aktifleştir</button>
            ) : (
              <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { setSuspend(menu); setMenu(null); }}>Pasife al</button>
            )}
            <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { openTransfer(String(menu.office_id), String(menu.user_id)); setMenu(null); }}>Portföyleri devret</button>
            <button className={`glass-btn-danger ${styles.tap}`} type="button" onClick={() => { setOffboard(menu); setMenu(null); }}>Arşive Gönder</button>
          </div>
        ) : null}
      </Sheet>
      <EditDialog user={edit} peers={rows ?? []} onClose={() => setEdit(null)} onSaved={(next) => { setEdit(null); replaceRow(setRows, next); }} onChanged={reload} />
      <SuspendDialog user={suspend} onClose={() => setSuspend(null)} onDone={(next) => { setSuspend(null); if (next) replaceRow(setRows, next); else reload(); }} />
      <OffboardDialog user={offboard} onClose={() => setOffboard(null)} onDone={() => { setOffboard(null); reload(); }} />
      <MykDialog user={myk} onClose={() => setMyk(null)} onChanged={reload} />
    </>
  );
}

function FilterSync({ values, onChange }: { values: typeof FILTERS; onChange: (values: typeof FILTERS) => void }) {
  const serialized = JSON.stringify(values);
  useEffect(() => {
    onChange(JSON.parse(serialized) as typeof FILTERS);
  }, [serialized, onChange]);
  return null;
}

function replaceRow(setRows: (value: TeamUser[] | null | ((current: TeamUser[] | null) => TeamUser[] | null)) => void, next: TeamUser) {
  setRows((current) => current ? current.map((row) => {
    if (row.user_id !== next.user_id || row.office_id !== next.office_id) return row;
    return { ...next, has_photo: next.has_photo || row.has_photo };
  }) : current);
}

function UserAvatar({ user }: { user: TeamUser }) {
  const name = personName(user);
  if (user.has_photo) {
    return (
      <span className={styles.avatar}>
        <img src={`/api/v1/catalogue/media/consultants/${user.user_id}`} alt="" width={32} height={32} />
      </span>
    );
  }
  return <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>;
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter((part) => part !== "" && part !== "—");
  const letters = parts.slice(0, 2).map((part) => part.charAt(0).toLocaleUpperCase("tr"));
  return letters.join("") || "—";
}

function EditDialog({
  user,
  peers,
  onClose,
  onSaved,
  onChanged,
}: {
  user: TeamUser | null;
  peers: TeamUser[];
  onClose: () => void;
  onSaved: (user: TeamUser) => void;
  onChanged: () => void;
}) {
  const [roleId, setRoleId] = useState("");
  const [titleId, setTitleId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [ttbs, setTtbs] = useState("");
  const [mykNo, setMykNo] = useState("");
  const [publish, setPublish] = useState<PublishChoice>("office");
  const [titles, setTitles] = useState<{ id: number; name: string }[]>([]);
  const [roleOptions, setRoleOptions] = useState<{ id: number; name: string }[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setRoleId(user.role_id ? String(user.role_id) : "");
    setTitleId(user.title_id ? String(user.title_id) : "");
    setBranchId(user.branch_id ? String(user.branch_id) : "");
    setTtbs(user.ttbs_no);
    setMykNo(user.myk_no);
    setPublish(publishChoiceFromApi(user.can_publish_without_approval));
    setErrors({});
    setMessage("");
  }, [user]);

  useEffect(() => {
    if (!user) return;
    hqCall<unknown[]>("/api/v1/portal/hq/titles").then((result) => {
      if (!result.ok || !Array.isArray(result.data)) return;
      setTitles(namedOptions(result.data));
    });
    hqCall<unknown[]>("/api/v1/portal/desk/roles").then((result) => {
      if (!result.ok || !Array.isArray(result.data)) return;
      setRoleOptions(namedOptions(result.data));
    });
  }, [user]);

  const branches = branchOptions(peers, user);

  async function save() {
    if (!user) return;
    setBusy(true);
    const body: Record<string, unknown> = {
      title_id: titleId === "" ? null : Number(titleId),
      branch_id: branchId === "" ? null : Number(branchId),
      ttbs_no: ttbs.trim(),
      myk_no: mykNo.trim(),
      can_publish_without_approval: publishChoiceToApi(publish),
    };
    if (/^\d+$/.test(roleId)) body.role_id = Number(roleId);
    const result = await hqCall<Record<string, unknown>>(`/api/v1/portal/hq/offices/${user.office_id}/users/${user.user_id}/membership`, {
      method: "PUT",
      body,
    });
    setBusy(false);
    if (!result.ok) {
      const mapped = membershipDialogErrors(result.errors, result.message);
      setErrors(mapped.fields);
      setMessage(mapped.banner);
      return;
    }
    const next = readUser(result.data);
    if (next) onSaved(next);
    else onClose();
  }

  const currentRoleId = user?.role_id ?? null;
  const currentRole = user?.role ?? "";

  return (
    <Sheet open={user !== null} title="Düzenle" onClose={onClose}>
      {user ? (
        <SiteImageField
          label="Kullanıcı görseli"
          uploadUrl={`/api/v1/portal/offices/${user.office_id}/users/${user.user_id}/photo`}
          fieldName="photo"
          previewUrl={user.has_photo ? `/api/v1/catalogue/media/consultants/${user.user_id}` : null}
          hasImage={user.has_photo}
          onChanged={onChanged}
        />
      ) : null}
      {message ? <ErrorNote message={message} /> : null}
      <div className="glass-fields">
        <label>
          Yetkisi
          <select name="role_id" value={roleId} aria-invalid={Boolean(errors.role_id)} onChange={(event) => setRoleId(event.target.value)}>
            <option value="">Seçin</option>
            {currentRoleId && !roleOptions.some((role) => role.id === currentRoleId) ? <option value={currentRoleId}>{roleLabel(currentRole)}</option> : null}
            {roleOptions.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </select>
          {errors.role_id ? <p className="glass-notice" data-tone="error" role="alert">{errors.role_id}</p> : null}
        </label>
        <label>
          Ünvan
          <select name="title_id" value={titleId} aria-invalid={Boolean(errors.title_id)} onChange={(event) => setTitleId(event.target.value)}>
            <option value="">Ünvan yok</option>
            {titles.map((title) => <option key={title.id} value={title.id}>{title.name}</option>)}
          </select>
          {errors.title_id ? <p className="glass-notice" data-tone="error" role="alert">{errors.title_id}</p> : null}
        </label>
        <label>
          Şube
          <select name="branch_id" value={branchId} aria-invalid={Boolean(errors.branch_id)} onChange={(event) => setBranchId(event.target.value)}>
            <option value="">Şube yok</option>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
          {errors.branch_id ? <p className="glass-notice" data-tone="error" role="alert">{errors.branch_id}</p> : null}
        </label>
        <label>
          TTBS No
          <input name="ttbs_no" value={ttbs} aria-invalid={Boolean(errors.ttbs_no)} onChange={(event) => setTtbs(event.target.value)} />
          {errors.ttbs_no ? <p className="glass-notice" data-tone="error" role="alert">{errors.ttbs_no}</p> : null}
        </label>
        <label>
          MYK No
          <input name="myk_no" value={mykNo} aria-invalid={Boolean(errors.myk_no)} onChange={(event) => setMykNo(event.target.value)} />
          {errors.myk_no ? <p className="glass-notice" data-tone="error" role="alert">{errors.myk_no}</p> : null}
        </label>
        <label>
          Onaysız Portföy Yayınlayabilsin
          <select name="can_publish_without_approval" value={publish} onChange={(event) => setPublish(event.target.value as PublishChoice)}>
            <option value="office">Ofis kuralı</option>
            <option value="yes">Evet</option>
            <option value="no">Hayır</option>
          </select>
        </label>
      </div>
      <div className="glass-actions">
        <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={onClose}>Vazgeç</button>
        <button className={`glass-btn ${styles.tap}`} type="button" disabled={busy} onClick={save}>Kaydet</button>
      </div>
    </Sheet>
  );
}

function namedOptions(value: unknown[]): { id: number; name: string }[] {
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const id = Number(record.id);
    const name = typeof record.name === "string" ? record.name.trim() : "";
    return Number.isFinite(id) && id > 0 && name ? [{ id, name }] : [];
  });
}

function branchOptions(peers: TeamUser[], user: TeamUser | null): { id: number; name: string }[] {
  const map = new Map<number, string>();
  for (const peer of peers) {
    if (!user || peer.office_id !== user.office_id || peer.branch_id === null) continue;
    map.set(peer.branch_id, peer.branch_name || `Şube ${peer.branch_id}`);
  }
  if (user?.branch_id) map.set(user.branch_id, user.branch_name || `Şube ${user.branch_id}`);
  return [...map.entries()].map(([id, name]) => ({ id, name }));
}

function SuspendDialog({ user, onClose, onDone }: { user: TeamUser | null; onClose: () => void; onDone: (next: TeamUser | null) => void }) {
  const [inventory, setInventory] = useState<Inventory | null>(null);
  const [banner, setBanner] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [action, setAction] = useState<"transfer" | "keep">("keep");
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (user.status === "passive") {
      setInventory(null);
      setBanner("");
      setFieldError("");
      return;
    }
    let cancelled = false;
    setInventory(null);
    setBanner("");
    setFieldError("");
    setReason("");
    hqCall<Record<string, unknown>>(`/api/v1/portal/hq/offices/${user.office_id}/users/${user.user_id}/inventory`).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        const mapped = confirmDialogErrors(result.errors, result.message || "Portföy sayısı alınamadı. Yeniden deneyin.");
        setBanner(mapped.banner);
        setFieldError(mapped.field);
        return;
      }
      const next = readInventory(result.data);
      setInventory(next);
      const first = next.candidates[0];
      setTarget(first ? String(first.user_id) : "");
      setAction(next.portfolio_count > 0 && first ? "transfer" : "keep");
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function confirm() {
    if (!user || busy) return;
    if (user.status === "passive") {
      setBusy(true);
      const result = await hqCall<Record<string, unknown>>(`/api/v1/portal/hq/offices/${user.office_id}/users/${user.user_id}/reactivate`, { method: "POST", body: {} });
      setBusy(false);
      if (!result.ok) {
        const mapped = confirmDialogErrors(result.errors, result.message);
        setBanner(mapped.banner);
        setFieldError(mapped.field);
        return;
      }
      onDone(readUser(result.data));
      return;
    }
    if (!inventory) return;
    if (action === "transfer" && target === "") {
      setBanner("Devredilecek danışmanı seçin.");
      setFieldError("");
      return;
    }
    setBusy(true);
    const result = await hqCall<{ row?: unknown }>(`/api/v1/portal/hq/offices/${user.office_id}/users/${user.user_id}/suspend`, {
      method: "POST",
      body: {
        portfolio_action: action,
        transfer_to_user_id: action === "transfer" ? Number(target) : undefined,
        reason: reason.trim(),
      },
    });
    setBusy(false);
    if (!result.ok) {
      const mapped = confirmDialogErrors(result.errors, result.message);
      setBanner(mapped.banner);
      setFieldError(mapped.field);
      return;
    }
    const row = result.data && typeof result.data === "object" && "row" in result.data ? readUser(result.data.row) : readUser(result.data);
    onDone(row);
  }

  const waiting = user?.status !== "passive" && inventory === null && banner === "" && fieldError === "";
  return (
    <Sheet open={user !== null} title={user?.status === "passive" ? "Aktifleştir" : "Pasife al"} onClose={onClose}>
      {banner ? <ErrorNote message={banner} /> : null}
      {fieldError ? <p className="glass-notice" data-tone="error" role="alert" data-field-error="user_id">{fieldError}</p> : null}
      {user?.status === "passive" ? <p>{personName(user)} yeniden aktif olur.</p> : null}
      {user && user.status !== "passive" ? (
        <>
          <p>{waiting ? "Portföy sayısı alınıyor…" : `${inventory?.portfolio_count ?? 0} portföy var.`}</p>
          <fieldset className="glass-fields">
            <legend>Portföyleri ne yapalım?</legend>
            <label className="glass-check">
              <input type="radio" name="portfolio_action" checked={action === "transfer"} onChange={() => setAction("transfer")} />
              Devret
            </label>
            <label className="glass-check">
              <input type="radio" name="portfolio_action" checked={action === "keep"} onChange={() => setAction("keep")} />
              Danışmanda kalsın
            </label>
            {action === "transfer" ? (
              <label>
                Devredilecek danışman
                <select value={target} onChange={(event) => setTarget(event.target.value)}>
                  <option value="">Seçin</option>
                  {(inventory?.candidates ?? []).map((candidate) => (
                    <option key={candidate.user_id} value={candidate.user_id}>{candidate.name}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label>
              Neden
              <textarea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
            </label>
          </fieldset>
        </>
      ) : null}
      <div className="glass-actions">
        <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={onClose}>Vazgeç</button>
        <button className={`glass-btn ${styles.tap}`} type="button" disabled={busy || waiting} onClick={confirm}>Onayla</button>
      </div>
    </Sheet>
  );
}

function OffboardDialog({ user, onClose, onDone }: { user: TeamUser | null; onClose: () => void; onDone: () => void }) {
  const [candidates, setCandidates] = useState<{ user_id: number; name: string }[]>([]);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [banner, setBanner] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [busy, setBusy] = useState(false);
  const needsTarget = (user?.portfolio_count ?? 0) > 0;

  useEffect(() => {
    if (!user || !needsTarget) return;
    let cancelled = false;
    hqCall<Record<string, unknown>>(`/api/v1/portal/hq/offices/${user.office_id}/users/${user.user_id}/inventory`).then((result) => {
      if (cancelled || !result.ok) {
        if (!cancelled && !result.ok) {
          const mapped = confirmDialogErrors(result.errors, result.message);
          setBanner(mapped.banner);
          setFieldError(mapped.field);
        }
        return;
      }
      const next = readInventory(result.data);
      setCandidates(next.candidates);
      setTarget(next.candidates[0] ? String(next.candidates[0].user_id) : "");
    });
    return () => {
      cancelled = true;
    };
  }, [user, needsTarget]);

  async function confirm() {
    if (!user || busy) return;
    if (needsTarget && target === "") {
      setBanner("Portföyler için bir danışman seçin.");
      setFieldError("");
      return;
    }
    setBusy(true);
    const result = await hqCall<unknown>(`/api/v1/portal/hq/offices/${user.office_id}/users/${user.user_id}/offboard`, {
      method: "POST",
      body: {
        transfer_to_user_id: needsTarget ? Number(target) : undefined,
        reason: reason.trim(),
      },
    });
    setBusy(false);
    if (!result.ok) {
      const mapped = confirmDialogErrors(result.errors, result.message);
      setBanner(mapped.banner);
      setFieldError(mapped.field);
      return;
    }
    onDone();
  }

  return (
    <Sheet open={user !== null} title="Arşive Gönder" onClose={onClose}>
      <p>Kullanıcı hesabı silinmez; yalnız bu ofisteki üyeliği biter.</p>
      {banner ? <ErrorNote message={banner} /> : null}
      {fieldError ? <p className="glass-notice" data-tone="error" role="alert" data-field-error="user_id">{fieldError}</p> : null}
      {needsTarget ? (
        <label>
          Portföyleri devret
          <select value={target} onChange={(event) => setTarget(event.target.value)}>
            <option value="">Seçin</option>
            {candidates.map((candidate) => <option key={candidate.user_id} value={candidate.user_id}>{candidate.name}</option>)}
          </select>
        </label>
      ) : null}
      <label>
        Neden
        <textarea value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
      </label>
      <div className="glass-actions">
        <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={onClose}>Vazgeç</button>
        <button className={`glass-btn-danger ${styles.tap}`} type="button" disabled={busy} onClick={confirm}>Onayla</button>
      </div>
    </Sheet>
  );
}

function MykDialog({ user, onClose, onChanged }: { user: TeamUser | null; onClose: () => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState(false);
  const today = localToday();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setDetail(null);
    setError("");
    setFileError("");
    hqCall<Record<string, unknown> | null>(`/api/v1/portal/hq/users/${user.user_id}/myk-document`).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setError(actionErrorMessage(result.errors, result.message));
        return;
      }
      setDetail(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function upload(file: File, validUntil: string, mykNo: string) {
    const local = mykFileError(file);
    if (local) {
      setFileError(local);
      return;
    }
    if (!user) return;
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    if (validUntil) form.set("valid_until", validUntil);
    if (mykNo.trim()) form.set("myk_no", mykNo.trim());
    const result = await hqCall<Record<string, unknown>>(`/api/v1/portal/hq/users/${user.user_id}/myk-document`, { method: "POST", form });
    setBusy(false);
    if (!result.ok) {
      setFileError(result.errors.file || result.errors.valid_until || actionErrorMessage(result.errors, result.message));
      return;
    }
    setDetail(result.data);
    setFileError("");
    onChanged();
  }

  async function remove() {
    if (!user || busy) return;
    setBusy(true);
    const result = await hqCall<unknown>(`/api/v1/portal/hq/users/${user.user_id}/myk-document`, { method: "DELETE" });
    setBusy(false);
    if (!result.ok) {
      setError(actionErrorMessage(result.errors, result.message));
      return;
    }
    setDetail(null);
    onChanged();
  }

  const validUntil = typeof detail?.valid_until === "string" ? detail.valid_until : "";
  const expired = mykExpired(validUntil, today);
  return (
    <Sheet open={user !== null} title="Mesleki Yeterlilik Belgesi" onClose={onClose}>
      {error ? <ErrorNote message={error} /> : null}
      <p>{typeof detail?.original_name === "string" && detail.original_name ? detail.original_name : "Dosya yok."}</p>
      {validUntil ? <p>Geçerlilik: {formatDisplayDate(validUntil.slice(0, 10))}</p> : null}
      {expired ? <p className="glass-notice" data-tone="error">Belgenin geçerliliği bitmiş.</p> : null}
      {user && detail ? (
        <a className={`glass-btn-lite ${styles.tap}`} href={`/api/v1/portal/hq/users/${user.user_id}/myk-document/download`}>İndir</a>
      ) : null}
      <form
        className="glass-fields"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const file = data.get("file");
          if (!(file instanceof File) || file.size === 0) {
            setFileError("Bir dosya seçin.");
            return;
          }
          void upload(file, String(data.get("valid_until") ?? ""), String(data.get("myk_no") ?? ""));
        }}
      >
        <label>
          Yükle/Değiştir
          <input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" />
        </label>
        <label>
          Geçerlilik tarihi
          <input name="valid_until" type="date" />
        </label>
        <label>
          MYK No
          <input name="myk_no" defaultValue={user?.myk_no ?? ""} />
        </label>
        {fileError ? <p className="glass-notice" data-tone="error" role="alert">{fileError}</p> : null}
        <button className={`glass-btn ${styles.tap}`} type="submit" disabled={busy}>Yükle/Değiştir</button>
      </form>
      {detail ? <button className={`glass-btn-danger ${styles.tap}`} type="button" disabled={busy} onClick={remove}>Kaldır</button> : null}
    </Sheet>
  );
}
