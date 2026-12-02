"use client";

import { useEffect, useState } from "react";

import { ErrorNote } from "@/components/portal/common";

import { hqCall, readOffices, type OfficeOption } from "./api";
import styles from "./ekip.module.css";
import { actionErrorMessage, nextTeamPage, teamListParams, transferKey, transferReady } from "./logic";
import { personName, readUsers, type TeamUser } from "./model";

type Preview = { count: number; sample: { id: number; title: string }[] };

export function TransferPanel({ seed }: { seed: { officeId: string; fromUserId: string } | null }) {
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [officeId, setOfficeId] = useState(seed?.officeId ?? "");
  const [fromUserId, setFromUserId] = useState(seed?.fromUserId ?? "");
  const [toUserId, setToUserId] = useState("");
  const [people, setPeople] = useState<TeamUser[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewKey, setPreviewKey] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    hqCall<unknown[]>("/api/v1/portal/desk/offices").then((result) => {
      if (result.ok) setOffices(readOffices(result.data));
    });
  }, []);

  useEffect(() => {
    if (!seed) return;
    setOfficeId(seed.officeId);
    setFromUserId(seed.fromUserId);
    setToUserId("");
    setPreview(null);
    setNotice("");
  }, [seed]);

  useEffect(() => {
    if (!officeId) {
      setPeople([]);
      return;
    }
    let cancelled = false;
    setPeople([]);
    setError("");
    async function loadMembers() {
      const collected: TeamUser[] = [];
      let page = 1;
      while (!cancelled) {
        const params = teamListParams({ office_id: officeId, status: "active", page });
        const result = await hqCall<unknown[]>(`/api/v1/portal/hq/users?${params.toString()}`);
        if (cancelled) return;
        if (!result.ok) {
          setPeople([]);
          setError(actionErrorMessage(result.errors, result.message) || "Kullanıcılar alınamadı. Yeniden deneyin.");
          return;
        }
        const batch = readUsers(result.data);
        collected.push(...batch);
        const next = nextTeamPage(result.meta, batch.length);
        if (next === null || next <= page) {
          setPeople(collected);
          setError("");
          return;
        }
        page = next;
      }
    }
    void loadMembers();
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  useEffect(() => {
    if (!officeId || !fromUserId || !toUserId || fromUserId === toUserId) {
      setPreview(null);
      setPreviewKey("");
      return;
    }
    const key = transferKey(officeId, fromUserId, toUserId);
    let cancelled = false;
    setPreview(null);
    setPreviewKey("");
    const params = new URLSearchParams({ from_user_id: fromUserId, to_user_id: toUserId });
    hqCall<Preview>(`/api/v1/portal/hq/offices/${officeId}/portfolio-transfer/preview?${params.toString()}`).then((result) => {
      if (cancelled) return;
      if (!result.ok || !result.data) {
        setError(actionErrorMessage(result.errors, result.message) || "Aktarım önizlemesi alınamadı. Yeniden deneyin.");
        return;
      }
      setError("");
      setPreview({
        count: Number(result.data.count) || 0,
        sample: Array.isArray(result.data.sample) ? result.data.sample.slice(0, 5) : [],
      });
      setPreviewKey(key);
    });
    return () => {
      cancelled = true;
    };
  }, [officeId, fromUserId, toUserId]);

  const ready = transferReady({
    officeId,
    fromUserId,
    toUserId,
    previewLoaded: preview !== null,
    previewKey,
  });

  async function save() {
    if (!ready || busy) return;
    setBusy(true);
    const result = await hqCall<{ moved?: number }>(`/api/v1/portal/hq/offices/${officeId}/portfolio-transfer`, {
      method: "POST",
      body: { from_user_id: Number(fromUserId), to_user_id: Number(toUserId) },
    });
    setBusy(false);
    if (!result.ok) {
      setError(actionErrorMessage(result.errors, result.message));
      setNotice("");
      return;
    }
    const moved = Number(result.data?.moved ?? preview?.count ?? 0);
    setNotice(`${moved} portföy aktarıldı`);
    setError("");
    setPreview(null);
    setPreviewKey("");
  }

  const targets = people.filter((person) => String(person.user_id) !== fromUserId);

  return (
    <section className="glass-card" aria-label="Toplu Portföy Aktarımı">
      {error ? <ErrorNote message={error} /> : null}
      {notice ? <p className="glass-notice">{notice}</p> : null}
      <div className="glass-fields">
        <label>
          Ofis
          <select value={officeId} onChange={(event) => { setOfficeId(event.target.value); setFromUserId(""); setToUserId(""); setNotice(""); }}>
            <option value="">Seçin</option>
            {offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}
          </select>
        </label>
        <label>
          Eski Portföy Sahibi
          <select value={fromUserId} onChange={(event) => { setFromUserId(event.target.value); setNotice(""); }}>
            <option value="">Seçin</option>
            {people.map((person) => <option key={person.user_id} value={person.user_id}>{personName(person)}</option>)}
          </select>
        </label>
        <label>
          Yeni Portföy Sahibi
          <select value={toUserId} onChange={(event) => { setToUserId(event.target.value); setNotice(""); }}>
            <option value="">Seçin</option>
            {targets.map((person) => <option key={person.user_id} value={person.user_id}>{personName(person)}</option>)}
          </select>
        </label>
      </div>
      {preview ? (
        <div>
          <p>{preview.count} portföy aktarılacak</p>
          {preview.sample.length > 0 ? (
            <ul className="ux-plain">
              {preview.sample.map((item) => <li key={item.id}>{item.title}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
      <button className={`glass-btn ${styles.tap}`} type="button" disabled={!ready || busy} onClick={save}>Kaydet</button>
    </section>
  );
}
