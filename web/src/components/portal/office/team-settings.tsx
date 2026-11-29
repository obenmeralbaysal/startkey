"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { canDeleteTeam, roleOf } from "@/components/portal/office/access";
import { OfficeError, officeCall, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { matchedFieldErrors } from "@/components/portal/office/field-errors";
import { ConfirmDialog, PageFrame, useOffice } from "@/components/portal/office/ui";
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
  canActOnMemberRow,
  hqRequestBody,
  HQ_REQUESTS_PATH,
  memberPendingRequest,
  parseHqRequests,
  requestStatusLabel,
  type HqRequest,
} from "@/lib/hq-approval";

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
  const [requests, setRequests] = useState<HqRequest[]>([]);
  const [note, setNote] = useState("");
  const [removeRow, setRemoveRow] = useState<OfficeRecord | null>(null);
  const canWrite = teamWriteVisible(roleOf(office));
  const canRemove = canWrite && canDeleteTeam(roleOf(office), office);
  const canRate = bulkRateVisible(roleOf(office));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [teamPayload, rolePayload, branchPayload, requestPayload] = await Promise.all([
          officeCall("team", officeId),
          officeCall("roles", officeId).catch(() => ({ data: [] })),
          officeCall("branches", officeId).catch(() => ({ data: [] })),
          officeCall(HQ_REQUESTS_PATH, officeId).catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        setMembers(rows(teamPayload));
        setRoles(roleOptions(rolePayload, labels));
        setBranches(branchRecords(branchPayload));
        setRequests(parseHqRequests(requestPayload));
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
    const value = Number(row.user_id ?? row.id);
    return Number.isFinite(value) ? value : 0;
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
      await officeCall(HQ_REQUESTS_PATH, officeId, { method: "POST", body: hqRequestBody("person_add", teamMemberBody(form), note) });
      setBanner(APPROVAL_SENT);
      setForm(EMPTY);
      setNote("");
      notice(copy.approvalSent);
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

  function canEditRow(row: OfficeRecord): boolean {
    const memberRole = memberRoleId(row);
    const slug = roles.find((role) => role.id === memberRole)?.slug ?? String(row.role ?? row.role_slug ?? "");
    return canActOnMemberRow(userId, roleOf(office), memberId(row), slug);
  }

  async function changeRole(row: OfficeRecord, roleId: string) {
    if (!canWrite || !canEditRow(row)) return;
    const id = memberId(row);
    if (memberPendingRequest(requests, id, "role_change")) {
      notice(copy.approvalSent);
      return;
    }
    try {
      await officeCall(HQ_REQUESTS_PATH, officeId, {
        method: "POST",
        body: hqRequestBody("role_change", { user_id: id, role_id: Number(roleId) }, note),
      });
      setBanner(APPROVAL_SENT);
      setNote("");
      notice(copy.approvalSent);
      reload();
    } catch (error) {
      notice(error instanceof Error ? error.message : copy.savedError);
    }
  }

  async function confirmRemove() {
    const row = removeRow;
    if (!row || !canRemove || !canEditRow(row)) {
      setRemoveRow(null);
      return;
    }
    const id = memberId(row);
    try {
      await officeCall(HQ_REQUESTS_PATH, officeId, {
        method: "POST",
        body: hqRequestBody("person_remove", { user_id: id }, note),
      });
      setBanner(APPROVAL_SENT);
      setNote("");
      setRemoveRow(null);
      notice(copy.approvalSent);
      reload();
    } catch (error) {
      notice(error instanceof Error ? error.message : copy.savedError);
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
          <Field label="Gerekçe">
            <textarea name="hq_note" value={note} onChange={(event) => setNote(event.target.value)} />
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
                <th>Talep</th>
                {canRemove ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {(members ?? []).map((row) => {
                const id = memberId(row);
                return (
                  <tr key={String(row.id ?? row.email)}>
                    {canRate ? (
                      <td data-label={copy.bulkRate}>
                        <input
                          type="checkbox"
                          checked={picked.includes(id)}
                          onChange={(event) => setPicked((current) => event.target.checked ? [...current, id] : current.filter((item) => item !== id))}
                        />
                      </td>
                    ) : null}
                    <td data-label={copy.firstName}>{text(row, ["first_name", "name"])}</td>
                    <td data-label={copy.teamRole}>
                      {canWrite && canEditRow(row) ? (
                        <RoleSelect
                          row={row}
                          roles={roles}
                          labels={labels}
                          placeholder={copy.teamRole}
                          onChange={(roleId) => changeRole(row, roleId)}
                        />
                      ) : memberRoleLabel(row, labels, roles)}
                    </td>
                    <td data-label={copy.teamBranch}>
                      {canWrite ? (
                        <select
                          aria-label={copy.teamBranch}
                          defaultValue={branches.some((branch) => branchOptionId(branch) === memberBranchId(row)) ? memberBranchId(row) : ""}
                          onChange={(event) => {
                            const member = Number(row.id ?? row.user_id);
                            const branchId = event.target.value;
                            void officeCall(HQ_REQUESTS_PATH, officeId, {
                              method: "POST",
                              body: hqRequestBody("branch_change", {
                                action: "assign",
                                user_id: member,
                                branch_id: branchId ? Number(branchId) : null,
                              }),
                            }).then(() => {
                              notice(copy.approvalSent ?? APPROVAL_SENT);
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
                    <td data-label="Talep">
                      {(() => {
                        const pendingRole = memberPendingRequest(requests, id, "role_change") ?? memberPendingRequest(requests, id, "person_remove");
                        return pendingRole ? requestStatusLabel(pendingRole.status) : "—";
                      })()}
                    </td>
                    {canRemove ? (
                      <td data-label={copy.removeMember}>
                        {canEditRow(row) ? (
                          <button className="glass-btn-lite" type="button" onClick={() => setRemoveRow(row)}>{copy.removeMember}</button>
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
        <ConfirmDialog
          open={removeRow != null}
          title={copy.removeMember}
          message="Kişi çıkarma talebi merkeze gider. Vazgeç istek göndermez."
          confirmLabel="Talep gönder"
          onConfirm={() => { void confirmRemove(); }}
          onCancel={() => setRemoveRow(null)}
        />
      </div>
    </PageFrame>
  );
}

function RoleSelect({
  row,
  roles,
  labels,
  placeholder,
  onChange,
}: {
  row: OfficeRecord;
  roles: ReturnType<typeof roleOptions>;
  labels: Record<string, string>;
  placeholder: string;
  onChange: (roleId: string) => void;
}) {
  const roleId = memberRoleId(row);
  const choices = assignableRoles(roles);
  const current = roles.find((role) => role.id === roleId);
  const options = current && !choices.some((role) => role.id === current.id) ? [current, ...choices] : choices;
  const matched = options.some((role) => role.id === roleId);
  return (
    <select
      aria-label={placeholder}
      defaultValue={matched ? roleId : ""}
      onChange={(event) => { if (event.target.value) onChange(event.target.value); }}
    >
      <option value="">{matched ? placeholder : memberRoleLabel(row, labels, roles)}</option>
      {options.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
    </select>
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
