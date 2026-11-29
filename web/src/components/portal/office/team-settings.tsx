"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { canDeleteTeam, roleOf } from "@/components/portal/office/access";
import { OfficeError, officeCall, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { matchedFieldErrors } from "@/components/portal/office/field-errors";
import { ConfirmButton, ConfirmDialog, PageFrame, useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import {
  APPROVAL_SENT,
  assignableRoles,
  BULK_RATE_PATH,
  bulkRateBody,
  bulkRateSent,
  bulkRateValue,
  bulkRateVisible,
  branchOptionId,
  branchOptionLabel,
  branchRecords,
  duplicateTeamEmail,
  memberBranchId,
  memberBranchLabel,
  memberRoleId,
  memberRoleLabel,
  roleOptions,
  teamFieldError,
  teamLicenceBody,
  teamMemberBody,
  teamWriteVisible,
  type TeamMemberInput,
} from "@/lib/office-settings";
import {
  canChangeRole,
  canRemoveMember,
  fillSlots,
  memberDisplayName,
  memberUserId,
  openRoleConfirm,
} from "@/lib/team-guards";

const EMPTY: TeamMemberInput = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  role_id: "",
  branch_id: "",
  ttbs_no: "",
  myk_no: "",
};

export function TeamSettings() {
  const { officeId, office, locale, notice, userId } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const labels = copy.roles;
  const [members, setMembers] = useState<OfficeRecord[] | null>(null);
  const [roles, setRoles] = useState<ReturnType<typeof roleOptions>>([]);
  const [branches, setBranches] = useState<OfficeRecord[]>([]);
  const [form, setForm] = useState<TeamMemberInput>(EMPTY);
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const [banner, setBanner] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [rate, setRate] = useState("");
  const [pending, setPending] = useState(false);
  const [version, setVersion] = useState(0);
  const canWrite = teamWriteVisible(roleOf(office));
  const canRemove = canWrite && canDeleteTeam(roleOf(office), office);
  const canRate = bulkRateVisible(roleOf(office));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [teamPayload, rolePayload, branchPayload] = await Promise.all([
          officeCall("team", officeId),
          officeCall("roles", officeId).catch(() => ({ data: [] })),
          officeCall("branches", officeId).catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        setMembers(rows(teamPayload));
        setRoles(roleOptions(rolePayload, labels));
        setBranches(branchRecords(branchPayload));
      } catch {
        if (!cancelled) notice(copy.savedError);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [copy.savedError, labels, notice, officeId, version]);

  function reload() {
    setVersion((value) => value + 1);
  }

  function memberId(row: OfficeRecord): number {
    return memberUserId(row);
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    if (!canWrite || pending) return;
    const invalid = teamFieldError(form, copy.fieldRequired);
    if (invalid) {
      setFieldError(invalid);
      return;
    }
    if (duplicateTeamEmail(members ?? [], form.email)) {
      setFieldError({ field: "email", message: copy.duplicateEmail });
      return;
    }
    setFieldError(null);
    setPending(true);
    try {
      await officeCall("team", officeId, { method: "POST", body: teamMemberBody(form) });
      setBanner("");
      setForm(EMPTY);
      notice(copy.saved);
      reload();
    } catch (error) {
      const fields = error instanceof OfficeError
        ? matchedFieldErrors(["first_name", "last_name", "email", "phone", "role_id", "branch_id", "ttbs_no", "myk_no"], error.fields)
        : {};
      const first = Object.entries(fields)[0];
      if (first) setFieldError({ field: first[0], message: first[1] });
      else if (error instanceof OfficeError && /email/i.test(error.message)) setFieldError({ field: "email", message: error.message });
      else notice(error instanceof Error ? error.message : copy.savedError);
    } finally {
      setPending(false);
    }
  }

  async function changeRole(row: OfficeRecord, roleId: string): Promise<boolean> {
    if (!canWrite || !canChangeRole(row, userId, roles)) return false;
    const id = row.id ?? row.user_id;
    try {
      await officeCall(`team/${id}`, officeId, { method: "PUT", body: { role_id: Number(roleId) } });
      notice(copy.saved);
      reload();
      return true;
    } catch {
      notice(copy.savedError);
      return false;
    }
  }

  async function remove(row: OfficeRecord) {
    if (!canRemove || !canRemoveMember(row, members ?? [], userId, roles)) return;
    const id = row.id ?? row.user_id;
    try {
      await officeCall(`team/${id}`, officeId, { method: "DELETE" });
      notice(copy.saved);
      reload();
    } catch {
      notice(copy.savedError);
    }
  }

  async function submitRate(event: FormEvent) {
    event.preventDefault();
    if (!bulkRateVisible(roleOf(office)) || pending) return;
    const ids = picked.filter((id) => id > 0);
    const value = bulkRateValue(rate);
    if (value === null || ids.length === 0) {
      setFieldError({ field: "rate", message: rate.trim() ? copy.fieldRequired : copy.rateRequired });
      return;
    }
    setFieldError(null);
    setPending(true);
    try {
      const payload = await officeCall(BULK_RATE_PATH, officeId, { method: "POST", body: bulkRateBody(ids, value) });
      if (bulkRateSent(payload)) {
        setBanner(APPROVAL_SENT);
        notice(copy.approvalSent);
      } else {
        setBanner("");
        notice(copy.saved);
      }
    } catch (error) {
      notice(error instanceof Error ? error.message : copy.savedError);
    } finally {
      setPending(false);
    }
  }

  function branchLabel(row: OfficeRecord): string {
    return memberBranchLabel(row, branches);
  }

  return (
    <PageFrame title={copy.team} crumb={[copy.settings, copy.team]}>
      <div data-screen="office-team">
        {banner ? <p className="ux-banner" data-status={banner === APPROVAL_SENT ? "sent" : "stub"}>{banner === APPROVAL_SENT ? copy.approvalSent : banner}</p> : null}
        {canWrite ? <form className="ux-form-grid" onSubmit={addMember}>
          <Field label={copy.firstName} error={fieldError?.field === "first_name" ? fieldError.message : ""}>
            <input name="first_name" value={form.first_name} autoComplete="given-name" onChange={(event) => setForm({ ...form, first_name: event.target.value })} />
          </Field>
          <Field label={copy.lastName} error={fieldError?.field === "last_name" ? fieldError.message : ""}>
            <input name="last_name" value={form.last_name} autoComplete="family-name" onChange={(event) => setForm({ ...form, last_name: event.target.value })} />
          </Field>
          <Field label={copy.email} error={fieldError?.field === "email" ? fieldError.message : ""}>
            <input name="email" type="email" inputMode="email" value={form.email} autoComplete="email" onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </Field>
          <Field label={copy.phone}>
            <input name="phone" type="tel" inputMode="tel" value={form.phone} autoComplete="tel" onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </Field>
          <Field label={copy.teamRole} error={fieldError?.field === "role_id" ? fieldError.message : ""}>
            <select name="role_id" value={form.role_id} onChange={(event) => setForm({ ...form, role_id: event.target.value })}>
              <option value="">{copy.teamRole}</option>
              {assignableRoles(roles).map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
            </select>
          </Field>
          <Field label={copy.teamBranch} error={fieldError?.field === "branch_id" ? fieldError.message : ""}>
            <select name="branch_id" value={form.branch_id} onChange={(event) => setForm({ ...form, branch_id: event.target.value })}>
              <option value="">{copy.teamBranch}</option>
              {branches.map((branch) => {
                const id = branchOptionId(branch);
                if (!id) return null;
                return <option key={id} value={id}>{branchOptionLabel(branch)}</option>;
              })}
            </select>
          </Field>
          <Field label={copy.teamLicence} error={fieldError?.field === "ttbs_no" ? fieldError.message : ""}>
            <input name="ttbs_no" value={form.ttbs_no} onChange={(event) => setForm({ ...form, ttbs_no: event.target.value })} />
          </Field>
          <Field label={copy.teamMyk} error={fieldError?.field === "myk_no" ? fieldError.message : ""}>
            <input name="myk_no" value={form.myk_no} onChange={(event) => setForm({ ...form, myk_no: event.target.value })} />
          </Field>
          <button className="ux-create" type="submit" disabled={pending}>{copy.add}</button>
        </form> : null}

        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                {canRate ? <th /> : null}
                <th>{copy.firstName}</th>
                <th>{copy.teamRole}</th>
                <th>{copy.teamBranch}</th>
                <th>{copy.email}</th>
                {canRemove ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {(members ?? []).map((row) => {
                const id = memberId(row);
                const name = memberDisplayName(row) || text(row, ["first_name", "name"]);
                const allowRole = canWrite && canChangeRole(row, userId, roles);
                const allowRemove = canRemove && canRemoveMember(row, members ?? [], userId, roles);
                return (
                  <tr key={String(row.id ?? row.email)}>
                    {canRate ? (
                      <td data-label={copy.bulkRate}>
                        <input
                          type="checkbox"
                          aria-label={`${copy.bulkRate} ${name}`.trim()}
                          checked={picked.includes(id)}
                          onChange={(event) => setPicked((current) => event.target.checked ? [...current, id] : current.filter((item) => item !== id))}
                        />
                      </td>
                    ) : null}
                    <td data-label={copy.firstName}>{text(row, ["first_name", "name"])}</td>
                    <td data-label={copy.teamRole}>
                      {allowRole ? (
                        <RoleSelect
                          row={row}
                          roles={roles}
                          labels={labels}
                          placeholder={copy.teamRole}
                          confirmTemplate={copy.roleConfirm}
                          confirmLabel={copy.confirm}
                          cancelLabel={copy.dismiss}
                          cancelledMessage={copy.actionCancelled}
                          notice={notice}
                          onCommit={(roleId) => changeRole(row, roleId)}
                        />
                      ) : memberRoleLabel(row, labels, roles)}
                    </td>
                    <td data-label={copy.teamBranch}>
                      {canWrite ? (
                        <select
                          aria-label={copy.teamBranch}
                          defaultValue={branches.some((branch) => branchOptionId(branch) === memberBranchId(row)) ? memberBranchId(row) : ""}
                          onChange={(event) => {
                            const id = row.id ?? row.user_id;
                            void officeCall(`team/${id}`, officeId, {
                              method: "PUT",
                              body: teamLicenceBody({
                                branch_id: event.target.value,
                                ttbs_no: String(row.ttbs_no ?? ""),
                                myk_no: String(row.myk_no ?? ""),
                              }),
                            }).then(() => {
                              notice(copy.saved);
                              reload();
                            }).catch((error: unknown) => {
                              const message = error instanceof OfficeError && error.fields.branch_id
                                ? error.fields.branch_id
                                : error instanceof Error ? error.message : copy.savedError;
                              setFieldError({ field: "branch_id", message });
                            });
                          }}
                        >
                          <option value="">{branches.some((branch) => branchOptionId(branch) === memberBranchId(row)) ? copy.teamBranch : branchLabel(row)}</option>
                          {branches.map((branch) => {
                            const id = branchOptionId(branch);
                            if (!id) return null;
                            return <option key={id} value={id}>{branchOptionLabel(branch)}</option>;
                          })}
                        </select>
                      ) : branchLabel(row)}
                    </td>
                    <td data-label={copy.email}>{text(row, ["email"])}</td>
                    {canRemove ? (
                      <td data-label={copy.removeMember}>
                        {allowRemove ? (
                          <ConfirmButton
                            label={copy.removeMember}
                            message={fillSlots(copy.removeConfirm, { name: name || copy.team })}
                            onCancel={() => notice(copy.actionCancelled)}
                            onConfirm={() => { void remove(row); }}
                          />
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {canRate ? (
          <form className="ux-inline" onSubmit={submitRate}>
            <label className="ux-field">
              <span>{copy.bulkRateLabel}</span>
              <input type="number" min={0} max={100} step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} />
              {fieldError?.field === "rate" ? <small className="ux-field-error">{fieldError.message}</small> : null}
            </label>
            <button className="ux-create" type="submit" disabled={pending || rate.trim() === "" || picked.every((id) => id <= 0)}>{copy.bulkRate}</button>
          </form>
        ) : null}
      </div>
    </PageFrame>
  );
}

function RoleSelect({
  row,
  roles,
  labels,
  placeholder,
  confirmTemplate,
  confirmLabel,
  cancelLabel,
  cancelledMessage,
  notice,
  onCommit,
}: {
  row: OfficeRecord;
  roles: ReturnType<typeof roleOptions>;
  labels: Record<string, string>;
  placeholder: string;
  confirmTemplate: string;
  confirmLabel: string;
  cancelLabel: string;
  cancelledMessage: string;
  notice: (message: string) => void;
  onCommit: (roleId: string) => Promise<boolean>;
}) {
  const roleId = memberRoleId(row);
  const choices = assignableRoles(roles);
  const current = roles.find((role) => role.id === roleId);
  const options = current && !choices.some((role) => role.id === current.id) ? [current, ...choices] : choices;
  const matched = options.some((role) => role.id === roleId);
  const committed = matched ? roleId : "";
  const [value, setValue] = useState(committed);
  const [ask, setAsk] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setValue(committed);
    setAsk(null);
    setOpen(false);
  }, [committed]);
  const shown = ask ?? value;
  const next = roles.find((role) => role.id === ask);
  const previousLabel = memberRoleLabel({ ...row, role_id: value || row.role_id }, labels, roles);
  return (
    <>
      <select
        aria-label={placeholder}
        value={shown}
        disabled={ask !== null && !open}
        onChange={(event) => {
          const picked = event.target.value;
          if (openRoleConfirm(value, picked)) {
            setAsk(picked);
            setOpen(true);
          }
        }}
      >
        <option value="">{matched ? placeholder : memberRoleLabel(row, labels, roles)}</option>
        {options.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
      </select>
      <ConfirmDialog
        open={open}
        message={fillSlots(confirmTemplate, { old: previousLabel, new: next?.label || "" })}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        onCancel={() => {
          setOpen(false);
          setAsk(null);
          notice(cancelledMessage);
        }}
        onConfirm={() => {
          const nextId = ask;
          setOpen(false);
          if (!nextId) return;
          void onCommit(nextId).then((ok) => {
            if (ok) setValue(nextId);
            setAsk(null);
          });
        }}
      />
    </>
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
