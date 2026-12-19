"use client";

import { useEffect, useState } from "react";

import { ErrorNote } from "@/components/portal/common/ErrorNote";

import { ReosError, reosCall } from "./client";
import { record, settingsSourceLabel } from "./logic";
import styles from "./reos-portfolios.module.css";

type Settings = { enabled: boolean; days: string; warn_days_before: string; source: string };

function readSettings(payload: unknown): Settings {
  const root = record(record(payload)?.data) ?? record(payload);
  const effective = record(root?.effective) ?? {};
  return {
    enabled: effective.enabled === true,
    days: typeof effective.days === "number" ? String(effective.days) : "90",
    warn_days_before: typeof effective.warn_days_before === "number" ? String(effective.warn_days_before) : "7",
    source: typeof effective.source === "string" ? effective.source : "",
  };
}

export function SettingsPanel({
  mount,
  apiBase,
  officeId,
  readOnly = false,
}: {
  mount: "hq" | "office";
  apiBase: string;
  officeId: number | null;
  readOnly?: boolean;
}) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [inherit, setInherit] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    let cancelled = false;
    reosCall({ apiBase, officeId, path: "stale-settings" })
      .then((payload) => {
        if (cancelled) return;
        const next = readSettings(payload);
        setSettings(next);
        setInherit(mount === "office" && next.source !== "office");
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof ReosError ? reason.message : "Ayarlar alınamadı.");
      });
    return () => {
      cancelled = true;
    };
  }, [apiBase, officeId, mount]);

  async function save() {
    if (!settings || readOnly) return;
    setError("");
    setSaved("");
    const body = mount === "office" && inherit
      ? { inherit: true }
      : {
          enabled: settings.enabled,
          days: Number(settings.days),
          warn_days_before: Number(settings.warn_days_before),
        };
    try {
      const payload = await reosCall({ apiBase, officeId, method: "PUT", path: "stale-settings", body });
      setSettings(readSettings(payload));
      setSaved("Ayarlar kaydedildi.");
    } catch (reason) {
      setError(reason instanceof ReosError ? reason.message : "Ayarlar kaydedilemedi.");
    }
  }

  if (!settings) return error ? <ErrorNote message={error} /> : <p className="glass-muted">Yükleniyor</p>;

  return (
    <form className={styles.panel} onSubmit={(event) => { event.preventDefault(); void save(); }}>
      {mount === "office" ? (
        <label className={styles.field}>
          <span>Ağ ayarını kullan</span>
          <input type="checkbox" checked={inherit} disabled={readOnly} onChange={(event) => setInherit(event.target.checked)} />
        </label>
      ) : null}
      <label className={styles.field}>
        <span>Güncellenmeyen portföyleri uyar ve pasife çek</span>
        <input type="checkbox" checked={settings.enabled} disabled={inherit || readOnly} onChange={(event) => setSettings({ ...settings, enabled: event.target.checked })} />
      </label>
      <label className={styles.field}>
        <span>Kaç gün güncellenmezse pasife çekilsin</span>
        <input type="number" min={7} max={365} value={settings.days} disabled={inherit || readOnly} onChange={(event) => setSettings({ ...settings, days: event.target.value })} />
      </label>
      <label className={styles.field}>
        <span>Pasife çekmeden kaç gün önce uyarılsın</span>
        <input type="number" min={0} max={60} value={settings.warn_days_before} disabled={inherit || readOnly} onChange={(event) => setSettings({ ...settings, warn_days_before: event.target.value })} />
      </label>
      <p className="glass-muted">{`${settings.days || "90"} gün güncellenmeyen portföy pasife çekilir; ${settings.warn_days_before || "7"} gün önce uyarılır.`}</p>
      {settingsSourceLabel(settings.source) ? <p className="glass-muted">{`Kaynak: ${settingsSourceLabel(settings.source)}`}</p> : null}
      {error ? <ErrorNote message={error} /> : null}
      {saved ? <p className="glass-notice">{saved}</p> : null}
      {readOnly ? null : <button className="glass-btn" type="submit">Kaydet</button>}
    </form>
  );
}
