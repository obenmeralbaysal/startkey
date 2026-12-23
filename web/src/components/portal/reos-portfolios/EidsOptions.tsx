"use client";

import { useEffect, useRef, useState } from "react";

import { useOffice } from "@/components/portal/office/ui";

import { ReosError, reosCall } from "./client";
import {
  EIDS_SECTION_BANNER,
  RESTART_CONFIRM,
  TAPU_TIPI_HINT,
  UAVT_HELPER,
  blockRecord,
  draftFromBlock,
  eidsAccessMessage,
  eidsPutBody,
  emptyEidsDraft,
  refusalMessage,
  sectionMissing,
  showRestart,
  type EidsDraft,
  type VarYok,
  type YesNo,
} from "./eids-fields";
import styles from "./reos-portfolios.module.css";

const API = "/api/v1/portal/office/portfolios/reos";

const VAR_YOK = [
  { value: "var", label: "Var" },
  { value: "yok", label: "Yok" },
] as const;

const YES_NO = [
  { value: "evet", label: "Evet" },
  { value: "hayir", label: "Hayır" },
] as const;

export function EidsOptions({ id, onSaved, refreshKey = 0, canWrite = true }: { id: string; onSaved: () => void; refreshKey?: number; canWrite?: boolean }) {
  const { officeId, notice } = useOffice();
  const [draft, setDraft] = useState<EidsDraft>(emptyEidsDraft);
  const [loaded, setLoaded] = useState<EidsDraft>(emptyEidsDraft);
  const [apiMissing, setApiMissing] = useState<unknown>([]);
  const [block, setBlock] = useState<Record<string, unknown> | null>(null);
  const [access, setAccess] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState("");
  const [ready, setReady] = useState(false);
  const shownFor = useRef("");

  useEffect(() => {
    let cancelled = false;
    const portfolioKey = `${officeId ?? ""}:${id}`;
    const keepForm = shownFor.current === portfolioKey;
    if (!keepForm) {
      setReady(false);
      setAccess("");
    }
    setError("");
    reosCall({ apiBase: API, officeId, path: `portfolios/${id}/eids` })
      .then((payload) => {
        if (cancelled) return;
        const row = blockRecord(payload);
        if (!row) {
          setAccess("EİDS bilgisi alınamadı.");
          return;
        }
        const next = draftFromBlock(row);
        setAccess("");
        setBlock(row);
        setDraft(next);
        setLoaded(next);
        setApiMissing(row.missing);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        const status = reason instanceof ReosError ? reason.status : 0;
        const message = reason instanceof ReosError ? reason.message : "";
        setAccess(eidsAccessMessage(status, message));
        setBlock(null);
      })
      .finally(() => {
        if (!cancelled) {
          shownFor.current = portfolioKey;
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id, officeId, refreshKey]);

  function patch(partial: Partial<EidsDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  async function save() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const payload = await reosCall({
        apiBase: API,
        officeId,
        method: "PUT",
        path: `portfolios/${id}/eids`,
        body: eidsPutBody(draft, loaded),
      });
      const row = blockRecord(payload) ?? {};
      const next = draftFromBlock(row);
      setBlock(row);
      setDraft(next);
      setLoaded(next);
      setApiMissing(row.missing ?? []);
      notice("EİDS alanları kaydedildi.");
      onSaved();
    } catch (reason) {
      const status = reason instanceof ReosError ? reason.status : reason instanceof Error && "status" in reason ? Number((reason as { status: number }).status) : 0;
      const message = reason instanceof Error ? reason.message : "";
      const fields = reason instanceof ReosError ? reason.fields : undefined;
      setError(refusalMessage(status, message, fields));
    } finally {
      setPending(false);
    }
  }

  async function restart() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const payload = await reosCall({
        apiBase: API,
        officeId,
        method: "POST",
        path: `portfolios/${id}/eids/restart`,
        body: { reason: reason.trim() },
      });
      const row = blockRecord(payload);
      if (row) {
        const next = draftFromBlock(row);
        setBlock(row);
        setDraft(next);
        setLoaded(next);
        setApiMissing(row.missing ?? []);
      }
      setConfirm(false);
      setReason("");
      notice("EİDS süreci yeniden başlatıldı.");
      onSaved();
    } catch (reason) {
      const status = reason instanceof ReosError ? reason.status : 0;
      const message = reason instanceof Error ? reason.message : "";
      const fields = reason instanceof ReosError ? reason.fields : undefined;
      setError(refusalMessage(status, message, fields));
    } finally {
      setPending(false);
    }
  }

  const summary = sectionMissing(draft, loaded, apiMissing);

  return (
    <section className={styles["optional-attributes"]} aria-label="EİDS Seçenekleri">
      <h3 className={styles["optional-attributes-title"]}>EİDS Seçenekleri</h3>
      {!ready ? <p className="glass-muted">Yükleniyor</p> : null}
      {access ? <p className={styles.eidsMissing} role="alert">{access}</p> : null}
      {ready && !access ? (
        <>
          <p className={styles.eidsBanner}>{EIDS_SECTION_BANNER}</p>
          {summary ? <p className={styles.eidsMissing}>{summary}</p> : null}
          {error ? <p className={styles.eidsMissing} role="alert">{error}</p> : null}
          <Segment label="Tapu Durumu (EİDS)" required value={draft.eids_tapu_durumu} options={VAR_YOK} onChange={(eids_tapu_durumu) => patch({ eids_tapu_durumu: eids_tapu_durumu as VarYok })} />
          <p className={styles.eidsHint}>{draft.tapu_tipi ? `Tapu Tipi: ${draft.tapu_tipi}` : TAPU_TIPI_HINT}</p>
          <Segment label="Mülk Sahibinin E-DEVLET Erişimi (Yabancılar için – EİDS)" required value={draft.eids_owner_edevlet_access} options={VAR_YOK} onChange={(eids_owner_edevlet_access) => patch({ eids_owner_edevlet_access: eids_owner_edevlet_access as VarYok })} />
          <Segment label="Marka websitesinde yayınlanacak mı? (EİDS)" required value={draft.eids_brand_site_publish} options={YES_NO} onChange={(eids_brand_site_publish) => patch({ eids_brand_site_publish: eids_brand_site_publish as YesNo })} />
          <Segment label="Yetki Sözleşmesi Yükleyecek misiniz?" value={draft.eids_authority_contract_upload} options={YES_NO} onChange={(eids_authority_contract_upload) => patch({ eids_authority_contract_upload: eids_authority_contract_upload as YesNo })} />
          <label className={styles["optional-attributes-field"]}>
            <span>Taşınmaz Kimlik No *</span>
            <input value={draft.eids_code} onChange={(event) => patch({ eids_code: event.target.value })} />
          </label>
          <label className={styles["optional-attributes-field"]}>
            <span>Yetkinin Biteceği Tarih</span>
            <input type="date" value={draft.eids_expires_at} onChange={(event) => patch({ eids_expires_at: event.target.value })} />
          </label>
          <label className={styles["optional-attributes-field"]}>
            <span>Zemin Sistem No</span>
            <input value={draft.zemin_sistem_no} onChange={(event) => patch({ zemin_sistem_no: event.target.value })} />
          </label>
          <label className={styles["optional-attributes-field"]}>
            <span>Yevmiye No</span>
            <input value={draft.yevmiye_no} onChange={(event) => patch({ yevmiye_no: event.target.value })} />
          </label>
          <label className={styles["optional-attributes-field"]}>
            <span>Yapı Kayıt Belge No</span>
            <input value={draft.yapi_kayit_belge_no} onChange={(event) => patch({ yapi_kayit_belge_no: event.target.value })} />
          </label>
          <label className={styles["optional-attributes-field"]}>
            <span>UAVT Kodu</span>
            <input value={draft.uavt_code} onChange={(event) => patch({ uavt_code: event.target.value })} />
            <span className={styles.eidsHint}>{UAVT_HELPER}</span>
          </label>
          <div className={styles["optional-attributes-actions"]}>
            {canWrite ? <button className={styles["optional-attributes-save"]} type="button" disabled={pending} onClick={() => void save()}>Kaydet</button> : null}
            {showRestart(block) && !confirm ? (
              <button className={styles.eidsRestart} type="button" onClick={() => setConfirm(true)}>EİDS Sürecini Tekrar Başlat</button>
            ) : null}
          </div>
          {confirm ? (
            <div className={styles.eidsConfirm}>
              <p>{RESTART_CONFIRM}</p>
              <input value={reason} maxLength={500} placeholder="Gerekçe (isteğe bağlı)" aria-label="Gerekçe" onChange={(event) => setReason(event.target.value)} />
              <button className={styles["optional-attributes-save"]} type="button" disabled={pending} onClick={() => void restart()}>Onayla</button>
              <button className={styles.action} type="button" onClick={() => setConfirm(false)}>Vazgeç</button>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function Segment({
  label,
  required = false,
  value,
  options,
  onChange,
}: {
  label: string;
  required?: boolean;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className={styles.eidsField}>
      <span>{required ? `${label} *` : label}</span>
      <div className={styles.toolbar} role="group" aria-label={label}>
        {options.map((item) => (
          <button
            key={item.value}
            className={styles.chip}
            type="button"
            data-on={value === item.value ? "true" : "false"}
            onClick={() => onChange(value === item.value ? "" : item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
