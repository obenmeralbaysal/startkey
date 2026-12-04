"use client";

import { useEffect, useState } from "react";

import { ErrorNote } from "@/components/portal/common";
import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { preferencePutBody, preferenceRows, togglePreference, type PreferenceRow } from "@/lib/p12-email";

export function PreferenceMatrix() {
  const { officeId } = useOffice();
  const [rows, setRows] = useState<PreferenceRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    officeCall("notification-preferences", officeId || null)
      .then((payload) => {
        if (!cancelled) {
          setRows(preferenceRows(payload));
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(failure(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  async function toggle(channel: string, type: string) {
    const next = togglePreference(rows, channel, type);
    setRows(next);
    try {
      const payload = await officeCall("notification-preferences", officeId || null, {
        method: "PUT",
        body: preferencePutBody(next),
      });
      setRows(preferenceRows(payload));
      setError("");
    } catch (caught) {
      setRows(rows);
      setError(failure(caught));
    }
  }

  const types = unique(rows.map((row) => row.type));
  const channels = unique(rows.map((row) => row.channel));

  return (
    <section id="tercihler" className="p12-prefs">
      <h2>Bildirimlerim</h2>
      {error ? <ErrorNote message={error} /> : null}
      {rows.length === 0 && !error ? <p className="glass-muted">Tercih listesi boş.</p> : null}
      {rows.length > 0 ? (
        <table className="p12-matrix">
          <thead>
            <tr>
              <th>Tür</th>
              {channels.map((channel) => (
                <th key={channel}>{rows.find((row) => row.channel === channel)?.channel_label ?? channel}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {types.map((type) => (
              <tr key={type}>
                <th scope="row">{rows.find((row) => row.type === type)?.type_label ?? type}</th>
                {channels.map((channel) => {
                  const row = rows.find((item) => item.channel === channel && item.type === type);
                  if (!row) return <td key={channel}>—</td>;
                  return (
                    <td key={channel}>
                      <label className="p12-check">
                        <input type="checkbox" checked={row.enabled} onChange={() => void toggle(channel, type)} />
                        <span className="ux-sr">{row.channel_label} {row.type_label}</span>
                      </label>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}

function unique(values: string[]): string[] {
  const seen: string[] = [];
  for (const value of values) {
    if (!seen.includes(value)) seen.push(value);
  }
  return seen;
}

function failure(error: unknown): string {
  if (error instanceof OfficeError && error.message.trim()) return error.message;
  return "İşlem tamamlanamadı.";
}
