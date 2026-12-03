"use client";

import { useEffect, useState, type FormEvent } from "react";

import { ErrorNote } from "@/components/portal/common";
import { Sheet, useToast } from "@/components/portal/shell";
import { EmptyState, Skeleton } from "@/components/portal/office/ui";

import { hqCall, readOffices, type OfficeOption } from "./api";
import styles from "./ekip.module.css";
import { actionErrorMessage } from "./logic";
import { groupPermissions, isDeskPermission, isDeskRole, type DeskPermission, type DeskRole } from "./roles";

export function RolesPanel() {
  const toast = useToast();
  const [roles, setRoles] = useState<DeskRole[] | null>(null);
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      hqCall<unknown[]>("/api/v1/portal/desk/roles"),
      hqCall<unknown[]>("/api/v1/portal/desk/offices"),
    ]).then(([roleResult, officeResult]) => {
      if (cancelled) return;
      setOffices(officeResult.ok ? readOffices(officeResult.data) : []);
      if (!roleResult.ok) {
        setRoles([]);
        setError(actionErrorMessage(roleResult.errors, roleResult.message) || "Roller alınamadı. Yeniden deneyin.");
        return;
      }
      setRoles(Array.isArray(roleResult.data) ? roleResult.data.filter(isDeskRole) : []);
      setError("");
    });
    return () => {
      cancelled = true;
    };
  }, [revision]);

  const custom = (roles ?? []).filter((role) => role.kind === "custom");

  return (
    <section className="glass-card" aria-label="Roller" aria-busy={roles === null}>
      <div className="glass-card-head">
        <h2>Roller</h2>
        <button className={`glass-btn ${styles.tap}`} type="button" onClick={() => setOpen(true)}>Rol ekle</button>
      </div>
      {error ? <ErrorNote message={error} onRetry={() => setRevision((current) => current + 1)} /> : null}
      {roles === null ? <Skeleton label="Roller yükleniyor" /> : null}
      {roles !== null && custom.length === 0 && !error ? <EmptyState message="Özel rol yok." /> : null}
      {roles !== null && custom.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Ad</th>
                <th>Kapsam</th>
              </tr>
            </thead>
            <tbody>
              {custom.map((role) => (
                <tr key={role.id}>
                  <td data-label="Ad">{role.name}</td>
                  <td data-label="Kapsam">{scopeLabel(role, offices)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <RoleSheet
        open={open}
        offices={offices}
        onClose={() => setOpen(false)}
        onCreated={() => {
          setOpen(false);
          toast("Rol eklendi.", "info");
          setRevision((current) => current + 1);
        }}
      />
    </section>
  );
}

function RoleSheet({
  open,
  offices,
  onClose,
  onCreated,
}: {
  open: boolean;
  offices: OfficeOption[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [scope, setScope] = useState("network");
  const [permissions, setPermissions] = useState<DeskPermission[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setScope("network");
    setSelected([]);
    setFields({});
    setBanner("");
    let cancelled = false;
    hqCall<unknown[]>("/api/v1/portal/desk/role-permissions").then((result) => {
      if (cancelled) return;
      setPermissions(result.ok && Array.isArray(result.data) ? result.data.filter(isDeskPermission) : []);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  function close() {
    if (busy) return;
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setFields({ name: "Rol adı gerekli." });
      setBanner("");
      return;
    }
    const payload: Record<string, unknown> = {
      name: trimmed,
      scope_type: scope === "network" ? "network" : "office",
      permissions: selected,
    };
    if (scope !== "network") payload.scope_id = Number(scope);
    setBusy(true);
    const result = await hqCall<unknown>("/api/v1/portal/desk/roles", { method: "POST", body: payload });
    setBusy(false);
    if (!result.ok) {
      setFields(result.errors);
      const text = actionErrorMessage(result.errors, result.message);
      const shown = new Set(Object.values(result.errors).map((value) => value.trim()).filter((value) => value !== ""));
      setBanner(text !== "" && shown.has(text) ? "" : text);
      return;
    }
    onCreated();
  }

  const groups = groupPermissions(permissions);

  return (
    <Sheet open={open} title="Rol ekle" onClose={close}>
      <form className="glass-fields" onSubmit={(event) => { void onSubmit(event); }}>
        {banner ? <ErrorNote message={banner} /> : null}
        <label>
          Rol adı
          <input name="name" value={name} required maxLength={100} aria-invalid={Boolean(fields.name)} onChange={(event) => setName(event.target.value)} />
          {fields.name ? <p className="glass-notice" data-tone="error" role="alert">{fields.name}</p> : null}
        </label>
        <label>
          Kapsam
          <select name="scope" value={scope} aria-invalid={Boolean(fields.scope_type || fields.scope_id)} onChange={(event) => setScope(event.target.value)}>
            <option value="network">Ağ</option>
            {offices.map((office) => (
              <option key={office.id} value={String(office.id)}>{office.name}</option>
            ))}
          </select>
          {fields.scope_type || fields.scope_id ? <p className="glass-notice" data-tone="error" role="alert">{fields.scope_type || fields.scope_id}</p> : null}
        </label>
        {groups.map((group) => (
          <fieldset key={group.name} className="glass-fields">
            <legend>{group.name}</legend>
            {group.items.map((perm) => (
              <label key={perm.name} className={styles.perm}>
                <input
                  type="checkbox"
                  name="permissions"
                  value={perm.name}
                  checked={selected.includes(perm.name)}
                  onChange={() => {
                    setSelected((current) => current.includes(perm.name) ? current.filter((item) => item !== perm.name) : [...current, perm.name]);
                  }}
                />
                {perm.description || perm.name}
              </label>
            ))}
          </fieldset>
        ))}
        {fields.permissions ? <p className="glass-notice" data-tone="error" role="alert">{fields.permissions}</p> : null}
        <div className="glass-actions">
          <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={close}>Vazgeç</button>
          <button className={`glass-btn ${styles.tap}`} type="submit" disabled={busy}>{busy ? "Ekleniyor…" : "Ekle"}</button>
        </div>
      </form>
    </Sheet>
  );
}

function scopeLabel(role: DeskRole, offices: OfficeOption[]): string {
  if (role.scope_type === "office") {
    return offices.find((office) => office.id === role.scope_id)?.name ?? "Ofis";
  }
  return "Ağ";
}
