"use client";

import { useEffect, useState, type ReactNode } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { ConfirmDialog, PageFrame, useOffice } from "@/components/portal/office/ui";
import { roleOf } from "@/components/portal/office/access";
import {
  canWithdrawHqRequest,
  decideBody,
  HQ_DECISION_PATH,
  HQ_REQUESTS_PATH,
  hqPhotoPreviewUrl,
  hqWithdrawPath,
  parseHqRequests,
  pendingCounts,
  photoFilesOf,
  questionsFor,
  rejectReasonMissing,
  requestStatusLabel,
  requestTypeLabel,
  type HqRequest,
  type HqRequestType,
} from "@/lib/hq-approval";

export function OfficeHqRequests() {
  const { officeId, locale, notice, userId, office } = useOffice();
  const [rows, setRows] = useState<HqRequest[] | null>(null);
  const [version, setVersion] = useState(0);
  const [withdrawing, setWithdrawing] = useState<HqRequest | null>(null);
  const role = roleOf(office);
  useEffect(() => {
    let cancelled = false;
    officeCall(HQ_REQUESTS_PATH, officeId)
      .then((payload) => {
        if (!cancelled) setRows(parseHqRequests(payload));
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setRows([]);
          notice(`Hata: ${error.message}`);
        }
      });
    return () => {
      cancelled = true;
    };
    const onChanged = () => setVersion((value) => value + 1);
    window.addEventListener("hq-requests-changed", onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("hq-requests-changed", onChanged);
    };
  }, [officeId, notice, version]);

  async function withdraw() {
    if (!withdrawing) return;
    try {
      await officeCall(hqWithdrawPath(withdrawing.id), officeId, { method: "POST", body: {} });
      notice("Talep geri çekildi.");
      setWithdrawing(null);
      setVersion((value) => value + 1);
    } catch (error) {
      notice(error instanceof OfficeError || error instanceof Error ? error.message : "Talep geri çekilemedi.");
    }
  }

  return (
    <PageFrame title="Merkez talepleri">
      <HqRequestTable
        rows={rows}
        empty="Henüz merkez talebi yok."
        onReload={() => setVersion((value) => value + 1)}
        locale={locale}
        actions={(row) =>
          canWithdrawHqRequest(row, { userId, role }) ? (
            <button className="glass-btn-lite" type="button" onClick={() => setWithdrawing(row)}>Geri çek</button>
          ) : null
        }
      />
      <ConfirmDialog
        open={withdrawing != null}
        title="Talebi geri çek"
        message={withdrawing ? `${requestTypeLabel(withdrawing.type)} talebi geri çekilir.` : ""}
        confirmLabel="Geri çek"
        onConfirm={() => { void withdraw(); }}
        onCancel={() => setWithdrawing(null)}
      />
    </PageFrame>
  );
}

export function HqApprovalInbox({
  title = "Onay kutusu",
  canDecide = true,
  sourcePath = HQ_DECISION_PATH,
}: {
  title?: string;
  canDecide?: boolean;
  sourcePath?: string;
}) {
  const { officeId, notice, locale } = useOffice();
  const [rows, setRows] = useState<HqRequest[] | null>(null);
  const [version, setVersion] = useState(0);
  const [picked, setPicked] = useState<HqRequest | null>(null);
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState<"approved" | "rejected" | null>(null);

  useEffect(() => {
    let cancelled = false;
    officeCall(sourcePath, officeId)
      .then((payload) => {
        if (!cancelled) setRows(parseHqRequests(payload));
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setRows([]);
          notice(`Hata: ${error.message}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sourcePath, officeId, notice, version]);

  const pending = pendingCounts(rows ?? []);

  async function decide() {
    if (!picked || !mode) return;
    const body = decideBody(mode, reason, picked.type);
    if (!body) {
      notice("Red nedeni zorunludur.");
      return;
    }
    try {
      await officeCall(`${HQ_DECISION_PATH}/${picked.id}/decision`, officeId, { method: "POST", body });
      notice(mode === "approved" ? "Talep onaylandı." : "Talep reddedildi.");
      setPicked(null);
      setReason("");
      setMode(null);
      setVersion((value) => value + 1);
    } catch (error) {
      notice(error instanceof OfficeError || error instanceof Error ? error.message : "Karar kaydedilemedi.");
    }
  }

  return (
    <section className="glass-card" data-screen="hq-approval-inbox">
      <h2>{title}</h2>
      <p className="ux-pending-line">Bekleyen: {pending.total}</p>
      <HqRequestTable
        rows={rows}
        empty="Bekleyen talep yok."
        onReload={() => setVersion((value) => value + 1)}
        locale={locale}
        actions={canDecide ? (row) => (
          row.status === "pending" ? (
            <span className="glass-actions">
              <button className="glass-btn" type="button" onClick={() => { setPicked(row); setMode("approved"); setReason(""); }}>Onayla</button>
              <button className="glass-btn-lite" type="button" onClick={() => { setPicked(row); setMode("rejected"); setReason(""); }}>Reddet</button>
            </span>
          ) : null
        ) : undefined}
      />
      <ConfirmDialog
        open={picked != null && mode != null}
        title={mode === "rejected" ? "Talebi reddet" : "Talebi onayla"}
        message={picked ? `${requestTypeLabel(picked.type)} · ${picked.office_name ?? ""}`.trim() : ""}
        confirmLabel={mode === "rejected" ? "Reddet" : "Onayla"}
        onConfirm={() => {
          if (mode === "rejected" && rejectReasonMissing(reason)) {
            notice("Red nedeni zorunludur.");
            return;
          }
          void decide();
        }}
        onCancel={() => { setPicked(null); setMode(null); setReason(""); }}
      >
        {picked ? <p><HqOnBehalfBadge row={picked} /></p> : null}
        {picked ? <HqDecisionFields request={picked} reason={reason} onReason={setReason} reject={mode === "rejected"} /> : null}
      </ConfirmDialog>
    </section>
  );
}

function HqPhotoThumbs({ request }: { request: HqRequest }) {
  const files = photoFilesOf(request.payload);
  if (request.type !== "photo" || files.length === 0) return null;
  return (
    <ul className="ux-photo-previews">
      {files.map((file) => (
        <li key={file.stored}>
          <img src={hqPhotoPreviewUrl(request.id, file.stored, true)} alt={file.name} width={96} height={96} />
        </li>
      ))}
    </ul>
  );
}

function HqDecisionFields({ request, reason, onReason, reject }: { request: HqRequest; reason: string; onReason: (value: string) => void; reject: boolean }) {
  const extras = questionsFor(request.type, "franchise_admin").filter((question) => question.id !== "reason");
  const portfolioId = request.payload?.portfolio_id;
  return (
    <>
      {extras.length > 0 ? (
        <ul className="ux-muted">
          {extras.map((question) => {
            const value = request.payload?.[question.id];
            return <li key={question.id}><strong>{question.label}:</strong> {value == null || value === "" ? "—" : String(value)}</li>;
          })}
        </ul>
      ) : null}
      {request.type === "photo" && portfolioId != null && portfolioId !== "" ? <p>Portföy: {String(portfolioId)}</p> : null}
      <HqPhotoThumbs request={request} />
      {request.note ? <p>Not: {request.note}</p> : null}
      {reject ? (
        <label className="ux-field">
          <span>Red nedeni</span>
          <textarea value={reason} onChange={(event) => onReason(event.target.value)} />
        </label>
      ) : null}
    </>
  );
}

function HqRequestTable({
  rows,
  empty,
  onReload,
  locale,
  actions,
}: {
  rows: HqRequest[] | null;
  empty: string;
  onReload: () => void;
  locale: string;
  actions?: (row: HqRequest) => ReactNode;
}) {
  if (rows == null) return <p className="ux-muted">…</p>;
  if (rows.length === 0) return <p className="ux-muted">{empty}</p>;
  return (
    <div className="ux-table-wrap">
      <table className="ux-table">
        <thead>
          <tr>
            <th>Tür</th>
            <th>Ofis</th>
            <th>Durum</th>
            <th>Tarih</th>
            {actions ? <th /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{requestTypeLabel(row.type)}<HqOnBehalfBadge row={row} />{row.type === "photo" && photoFilesOf(row.payload).length > 0 ? ` · ${photoFilesOf(row.payload).length} görsel` : ""}</td>
              <td>{row.office_name || "—"}</td>
              <td>{requestStatusLabel(row.status)}{row.reject_reason ? ` · ${row.reject_reason}` : ""}</td>
              <td>{row.created_at ? new Date(row.created_at).toLocaleString(locale === "en" ? "en-GB" : "tr-TR") : "—"}</td>
              {actions ? <td>{actions(row)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      <button className="glass-btn-lite" type="button" onClick={onReload}>Yenile</button>
    </div>
  );
}

export function hqInboxTypeFilter(rows: readonly HqRequest[], type: HqRequestType | "all"): HqRequest[] {
  return type === "all" ? [...rows] : rows.filter((row) => row.type === type);
}

/** #3187: marks a turnover invoice that headquarters uploaded on behalf of the office. */
function HqOnBehalfBadge({ row }: { row: HqRequest }) {
  if (row.uploaded_on_behalf_of_office !== true) return null;
  return (
    <span className="ux-muted" data-badge="hq-on-behalf">
      {" · "}Merkez tarafından ofis adına yüklendi{row.uploaded_by_name ? ` · Yükleyen: ${row.uploaded_by_name}` : ""}
    </span>
  );
}
