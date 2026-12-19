"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote, ExportButton, FilterBar } from "@/components/portal/common";
import { portalGet } from "@/components/portal/desk/office/api";
import type { DeskOffice } from "@/components/portal/desk/office/types";
import { OfficeError, officeCall, one, rows, text } from "@/components/portal/office/api";
import { ConfirmDialog, PageFrame, Skeleton, useOffice } from "@/components/portal/office/ui";
import {
  BULK_FILTER_DEFAULTS,
  BULK_ROLE_OPTIONS,
  bulkListPath,
  bulkPublishBody,
  bulkStatusLabel,
  type BulkDraft,
  type BulkFilters,
  type BulkMode,
} from "@/lib/p12-bulk";

const EMPTY_DRAFT: BulkDraft = {
  title: "",
  body: "",
  scope: "network",
  officeIds: [],
  roleNames: [],
  sendAt: "",
  ownOfficeId: null,
};

export function BulkScreen({ mode }: { mode: BulkMode }) {
  const { officeId, notice } = useOffice();
  const [draft, setDraft] = useState<BulkDraft>({ ...EMPTY_DRAFT, scope: mode === "office" ? "offices" : "network", ownOfficeId: officeId || null });
  const [offices, setOffices] = useState<DeskOffice[]>([]);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [formError, setFormError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setDraft((current) => ({ ...current, ownOfficeId: officeId || null }));
  }, [officeId]);

  useEffect(() => {
    if (mode !== "hq") return;
    let cancelled = false;
    portalGet<DeskOffice[]>("/api/v1/portal/desk/offices")
      .then((list) => {
        if (!cancelled) setOffices(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setOffices([]);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const previewKey = JSON.stringify(bulkPublishBody(mode, draft, true));
  useEffect(() => {
    const built = JSON.parse(previewKey) as ReturnType<typeof bulkPublishBody>;
    if (!built.ok) {
      setPreviewCount(null);
      setPreviewError(built.message);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      officeCall("bulk-notifications/preview", officeId || null, { method: "POST", body: built.body })
        .then((payload) => {
          if (cancelled) return;
          const count = Number(one(payload)?.recipient_count);
          setPreviewCount(Number.isFinite(count) ? count : 0);
          setPreviewError("");
        })
        .catch((caught: unknown) => {
          if (cancelled) return;
          setPreviewCount(null);
          setPreviewError(failure(caught));
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [previewKey, officeId]);

  function patch(partial: Partial<BulkDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  function toggleOffice(id: number) {
    patch({
      officeIds: draft.officeIds.includes(id) ? draft.officeIds.filter((item) => item !== id) : [...draft.officeIds, id],
    });
  }

  function toggleRole(id: string) {
    patch({
      roleNames: draft.roleNames.includes(id) ? draft.roleNames.filter((item) => item !== id) : [...draft.roleNames, id],
    });
  }

  async function send() {
    const built = bulkPublishBody(mode, draft, false);
    if (!built.ok) {
      setFormError(built.message);
      setConfirming(false);
      return;
    }
    setSending(true);
    try {
      await officeCall("bulk-notifications", officeId || null, { method: "POST", body: built.body });
      setConfirming(false);
      setDraft({ ...EMPTY_DRAFT, scope: mode === "office" ? "offices" : "network", ownOfficeId: officeId || null });
      notice("Toplu bildirim kaydedildi.");
    } catch (caught) {
      setFormError(failure(caught));
      setConfirming(false);
    } finally {
      setSending(false);
    }
  }

  const ready = previewCount !== null && previewCount > 0 && draft.title.trim() && draft.body.trim();

  return (
    <PageFrame title="Toplu Bildirim" description="Yeni Toplu Bildirim">
      <div className="p12-screen">
        <form className="glass-card p12-form" onSubmit={(event) => event.preventDefault()}>
          <h2>Yeni Toplu Bildirim</h2>
          <label>
            Başlık
            <input value={draft.title} maxLength={160} onChange={(event) => patch({ title: event.target.value })} />
          </label>
          <label>
            İleti
            <textarea value={draft.body} maxLength={5000} rows={4} onChange={(event) => patch({ body: event.target.value })} />
          </label>
          {mode === "hq" ? (
            <fieldset>
              <legend>Hedef</legend>
              <label className="p12-check">
                <input type="radio" name="bulk-scope" checked={draft.scope === "network"} onChange={() => patch({ scope: "network" })} />
                Tüm ağ
              </label>
              <label className="p12-check">
                <input type="radio" name="bulk-scope" checked={draft.scope === "offices"} onChange={() => patch({ scope: "offices" })} />
                Seçili ofisler
              </label>
              {draft.scope === "offices" ? (
                <ul className="p12-checks">
                  {offices.length === 0 ? <li className="glass-muted">Ofis listesi boş.</li> : offices.map((office) => (
                    <li key={office.id}>
                      <label className="p12-check">
                        <input type="checkbox" checked={draft.officeIds.includes(office.id)} onChange={() => toggleOffice(office.id)} />
                        {office.name}
                      </label>
                    </li>
                  ))}
                </ul>
              ) : null}
            </fieldset>
          ) : (
            <p className="glass-muted">Hedef: kendi ofisiniz.</p>
          )}
          <fieldset>
            <legend>Roller (isteğe bağlı)</legend>
            <ul className="p12-checks">
              {BULK_ROLE_OPTIONS.map((role) => (
                <li key={role.id}>
                  <label className="p12-check">
                    <input type="checkbox" checked={draft.roleNames.includes(role.id)} onChange={() => toggleRole(role.id)} />
                    {role.label}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <label>
            Planlı gönderim
            <input type="datetime-local" value={draft.sendAt} onChange={(event) => patch({ sendAt: event.target.value })} />
          </label>
          <article className="glass-card p12-preview">
            <h3>{draft.title.trim() || "Başlık"}</h3>
            <p>{draft.body.trim() || "İleti önizlemesi"}</p>
            <p>{previewCount === null ? "Alıcı sayısı hesaplanıyor…" : `${previewCount} alıcı`}</p>
          </article>
          {previewError ? <ErrorNote message={previewError} /> : null}
          {formError ? <ErrorNote message={formError} /> : null}
          <button className="glass-btn" type="button" disabled={!ready || sending} onClick={() => setConfirming(true)}>
            Gönder
          </button>
        </form>
        <FilterBar filterKey={`p12-bulk-${mode}`} defaults={BULK_FILTER_DEFAULTS}>
          {({ values, setValues }) => (
            <BulkHistory mode={mode} values={values} setValues={setValues} />
          )}
        </FilterBar>
        <ConfirmDialog
          open={confirming}
          title="Toplu bildirim gönderilsin mi?"
          message={previewCount === null ? "Alıcı sayısı henüz yok." : `${previewCount} alıcıya gönderilecek.`}
          confirmLabel={sending ? "Gönderiliyor…" : "Gönder"}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void send()}
        />
      </div>
    </PageFrame>
  );
}

function BulkHistory({
  mode,
  values,
  setValues,
}: {
  mode: BulkMode;
  values: BulkFilters;
  setValues: (next: BulkFilters) => void;
}) {
  const { officeId } = useOffice();
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    officeCall(bulkListPath(mode, values), officeId || null)
      .then((body) => {
        if (cancelled) return;
        setPayload(body);
        setError("");
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setPayload(null);
        setError(failure(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, officeId, values]);

  const list = rows(payload);
  const exportRows = list.map((row) => ({
    title: text(row, ["title"]),
    status: bulkStatusLabel(text(row, ["status"])),
    recipient_count: text(row, ["recipient_count"]),
    send_at: text(row, ["send_at", "sent_at", "created_at"]),
  }));

  return (
    <div className="p12-history">
      {mode === "hq" ? (
        <label className="p12-check">
          <input
            type="checkbox"
            checked={values.only_mine !== "0"}
            onChange={(event) => setValues({ ...values, only_mine: event.target.checked ? "1" : "0" })}
          />
          Sadece Benim Gönderdiklerim
        </label>
      ) : (
        <p className="glass-muted">Sadece Benim Gönderdiklerim</p>
      )}
      <label>
        Başlangıç
        <input type="date" value={values.date_from} onChange={(event) => setValues({ ...values, date_from: event.target.value })} />
      </label>
      <label>
        Bitiş
        <input type="date" value={values.date_to} onChange={(event) => setValues({ ...values, date_to: event.target.value })} />
      </label>
      {list.length > 0 ? (
        <ExportButton
          report="toplu-bildirim"
          columns={[
            { key: "title", label: "Başlık", type: "text" },
            { key: "status", label: "Durum", type: "text" },
            { key: "recipient_count", label: "Alıcı", type: "text" },
            { key: "send_at", label: "Zaman", type: "text" },
          ]}
          rows={exportRows}
        />
      ) : null}
      {loading ? <Skeleton label="Toplu bildirimler yükleniyor" /> : null}
      {error ? <ErrorNote message={error} /> : null}
      {!loading && !error && list.length === 0 ? <EmptyState message="Gönderilmiş toplu bildirim yok." /> : null}
      {list.length > 0 ? (
        <ul className="p12-list">
          {list.map((row) => (
            <li key={text(row, ["id"])} className="glass-card">
              <strong>{text(row, ["title"])}</strong>
              <span>{bulkStatusLabel(text(row, ["status"]))}</span>
              <span>{text(row, ["recipient_count"])} alıcı</span>
              <small className="glass-muted">{text(row, ["send_at", "sent_at", "created_at"])}</small>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function failure(error: unknown): string {
  if (error instanceof OfficeError && error.message.trim()) return error.message;
  return "İşlem tamamlanamadı.";
}
