"use client";

import { useEffect, useRef, useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { PageFrame, useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import {
  permissionChoice,
  permissionOverrideBody,
  permissionRowWritable,
  readOfficePermissionSettings,
  type OfficePermissionSettings,
  type PermissionChoice,
} from "@/lib/office-permissions";

const PATH = "office/permission-overrides";

export function OfficePermissionSettings() {
  const { officeId, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const [view, setView] = useState<OfficePermissionSettings | null>(null);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    officeCall(PATH, officeId)
      .then((payload) => {
        if (!cancelled) setView(readOfficePermissionSettings(payload));
      })
      .catch((error: Error) => {
        if (!cancelled) notice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [notice, officeId]);

  async function save(key: string, roleId: number, choice: PermissionChoice) {
    if (!view || pending || saving.current || !view.canManage) return;
    saving.current = true;
    const role = view.permissions.flatMap((permission) => permission.roles).find((item) => item.roleId === roleId);
    if (role?.locked) {
      saving.current = false;
      return;
    }
    setPending(true);
    try {
      const payload = await officeCall(PATH, officeId, { method: "PUT", body: permissionOverrideBody(key, roleId, choice) });
      setView(readOfficePermissionSettings(payload));
      notice(copy.saved);
    } catch (error) {
      notice(error instanceof Error ? error.message : copy.savedError);
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <PageFrame title={copy.permissionSettings} crumb={[copy.settings, copy.permissionSettings]}>
      <div data-screen="office-permissions">
        {view == null ? <p className="ux-muted">…</p> : view.permissions.map((permission) => (
          <section key={permission.key}>
            <h3>{permission.label}</h3>
            {permission.description ? <p className="glass-muted">{permission.description}</p> : null}
            <div className="ux-table-wrap">
              <table className="ux-table">
                <tbody>
                  {permission.roles.map((role) => {
                    const writable = permissionRowWritable(view.canManage, role.locked) && !pending;
                    return (
                      <tr key={role.roleId}>
                        <td>{role.roleLabel}</td>
                        <td>
                          <select
                            aria-label={`${permission.label} ${role.roleLabel}`}
                            disabled={!writable}
                            value={permissionChoice(role.override)}
                            onChange={(event) => {
                              const choice = event.target.value;
                              if (choice === "default" || choice === "open" || choice === "closed") {
                                void save(permission.key, role.roleId, choice);
                              }
                            }}
                          >
                            <option value="default">{role.defaultAllowed ? "Varsayılan (açık)" : "Varsayılan (kapalı)"}</option>
                            <option value="open">Bu ofiste açık</option>
                            <option value="closed">Bu ofiste kapalı</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </PageFrame>
  );
}
