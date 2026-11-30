"use client";

import { useEffect, useState, type FormEvent } from "react";

import { roleOf } from "@/components/portal/office/access";
import { OfficeError, officeCall, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { PageFrame, useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { canUploadTurnoverDirect, HQ_REQUESTS_PATH } from "@/lib/hq-approval";
import { APPROVAL_SENT } from "@/lib/office-settings";

type OfficeOption = { id: number; name: string };
type Advisor = { id: number; name: string };

export function TurnoverInvoiceForm({
  offices,
  canDirect: canDirectProp,
}: {
  offices?: OfficeOption[];
  canDirect?: boolean;
}) {
  const { officeId, office, locale, notice, isAdmin } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const canDirect = canDirectProp ?? canUploadTurnoverDirect(roleOf(office), isAdmin);
  const [team, setTeam] = useState<Advisor[]>([]);
  const [officePick, setOfficePick] = useState(offices?.[0] ? String(offices[0].id) : officeId ? String(officeId) : "");
  const [pending, setPending] = useState(false);
  const selectedOffice = Number(officePick) || officeId || 0;

  useEffect(() => {
    if (!selectedOffice) {
      setTeam([]);
      return;
    }
    let cancelled = false;
    const load = canDirect
      ? fetch(`/api/v1/portal/network/consultants?office_id=${selectedOffice}&page=1`, {
          credentials: "include",
          headers: { Accept: "application/json" },
        })
          .then((response) => response.json().catch(() => ({})))
          .then((payload) => consultantsOf(payload))
      : officeCall("team", selectedOffice).then((payload) =>
          rows(payload).flatMap((row) => {
            const id = Number(row.id ?? row.user_id ?? 0);
            if (!id) return [];
            const name = `${text(row, ["first_name"])} ${text(row, ["last_name"])}`.trim() || String(row.email ?? id);
            return [{ id, name }];
          }),
        );
    load
      .then((list) => {
        if (!cancelled) setTeam(list);
      })
      .catch(() => {
        if (!cancelled) setTeam([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedOffice, canDirect]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      notice("PDF seçin.");
      return;
    }
    form.set("type", "turnover_invoice");
    if (selectedOffice) form.set("office_id", String(selectedOffice));
    setPending(true);
    try {
      // Direct HQ uploads skip X-Portal-Office so franchise staff with no office membership are not 403'd.
      await officeCall(HQ_REQUESTS_PATH, canDirect ? null : selectedOffice || null, { method: "POST", form });
      formElement.reset();
      notice(canDirect ? "Ciro faturası kaydedildi." : APPROVAL_SENT);
    } catch (error) {
      notice(error instanceof OfficeError || error instanceof Error ? error.message : "Fatura gönderilemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <PageFrame title={copy.turnoverInvoice}>
      <form className="glass-form" data-screen="turnover-invoice" onSubmit={(event) => { void submit(event); }}>
        <p className="glass-muted">
          {canDirect ? "Merkez kaydı onaysız işlenir." : "Ofis yüklemesi merkez onayına düşer."}
        </p>
        {offices && offices.length > 0 ? (
          <label>
            Ofis
            <select name="office_id" value={officePick} onChange={(event) => setOfficePick(event.target.value)} required>
              {offices.map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label>
          Danışman
          <select name="advisor_id" required>
            <option value="">Danışman seçin</option>
            {team.map((row) => (
              <option key={row.id} value={row.id}>{row.name}</option>
            ))}
          </select>
        </label>
        <label>
          Tutar
          <input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required />
        </label>
        <label>
          Tarih
          <input name="issued_on" type="date" required />
        </label>
        <label>
          PDF
          <input name="file" type="file" accept="application/pdf" required />
        </label>
        <button className="glass-btn" type="submit" disabled={pending}>{pending ? "Gönderiliyor" : "Yükle"}</button>
      </form>
    </PageFrame>
  );
}

function consultantsOf(payload: unknown): Advisor[] {
  const record = payload && typeof payload === "object" ? (payload as OfficeRecord) : {};
  const list = Array.isArray(record.data) ? record.data : Array.isArray(payload) ? payload : [];
  return list.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as OfficeRecord;
    const id = Number(item.id ?? 0);
    if (!id) return [];
    return [{ id, name: String(item.name ?? `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim() ?? id) }];
  });
}
