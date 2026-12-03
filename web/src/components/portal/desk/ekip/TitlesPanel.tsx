"use client";

import { useEffect, useState, type FormEvent } from "react";

import { ErrorNote } from "@/components/portal/common";
import { EmptyState, Skeleton } from "@/components/portal/office/ui";

import { hqCall } from "./api";
import styles from "./ekip.module.css";
import { actionErrorMessage, moveItem, moveItemBy } from "./logic";
import { readTitles, type TitleRow } from "./model";

const LANGS = ["tr", "en", "de", "ru"] as const;

export function TitlesPanel() {
  const [rows, setRows] = useState<TitleRow[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<TitleRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");

  function load() {
    setLoading(true);
    hqCall<unknown[]>("/api/v1/portal/hq/titles").then((result) => {
      if (!result.ok) {
        setError(actionErrorMessage(result.errors, result.message) || "Ünvanlar alınamadı. Yeniden deneyin.");
        setRows([]);
      } else {
        setError("");
        setRows(readTitles(result.data));
      }
      setLoading(false);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function persist(next: TitleRow[]) {
    const previous = rows;
    setRows(next);
    const result = await hqCall<unknown[]>("/api/v1/portal/hq/titles/order", {
      method: "PUT",
      body: { ids: next.map((row) => row.id) },
    });
    if (!result.ok) {
      setRows(previous);
      setError(actionErrorMessage(result.errors, result.message) || "Sıra kaydedilemedi. Yeniden deneyin.");
      return;
    }
    setRows(readTitles(result.data));
    setError("");
  }

  async function saveEdit() {
    if (!draft || busy) return;
    if (draft.name.trim() === "") {
      setError("Ünvan adı zorunlu.");
      return;
    }
    setBusy(true);
    const result = await hqCall<Record<string, unknown>>(`/api/v1/portal/hq/titles/${draft.id}`, {
      method: "PUT",
      body: {
        name: draft.name.trim(),
        translations: {
          tr: emptyToNull(draft.translations.tr),
          en: emptyToNull(draft.translations.en),
          de: emptyToNull(draft.translations.de),
          ru: emptyToNull(draft.translations.ru),
        },
      },
    });
    setBusy(false);
    if (!result.ok) {
      setError(actionErrorMessage(result.errors, result.message));
      return;
    }
    setEditing(null);
    setDraft(null);
    load();
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") {
      setError("Ünvan adı zorunlu.");
      return;
    }
    setBusy(true);
    const created = await hqCall<unknown>("/api/v1/portal/desk/titles", { method: "POST", body: { name: trimmed } });
    setBusy(false);
    if (!created.ok) {
      setError(actionErrorMessage(created.errors, created.message) || "Ünvan eklenemedi. Yeniden deneyin.");
      return;
    }
    setName("");
    setError("");
    load();
  }

  return (
    <section className="glass-card" aria-label="Ünvan Yönetimi">
      {error ? <ErrorNote message={error} onRetry={load} /> : null}
      <form className="glass-fields" onSubmit={create}>
        <label>
          Yeni Ünvan
          <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
        </label>
        <button className={`glass-btn ${styles.tap}`} type="submit" disabled={busy}>Yeni Ünvan</button>
      </form>
      {loading || rows === null ? <Skeleton label="Ünvanlar yükleniyor" /> : null}
      {!loading && rows && rows.length === 0 ? <EmptyState message="Henüz ünvan yok." hint="Yeni Ünvan ile ilk ünvanı ekleyin." /> : null}
      {!loading && rows && rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Ünvan</th>
                <th>Kullanıcı</th>
                <th>Sıra</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.id}
                  draggable
                  className={styles.drag}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", String(index));
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const from = Number(event.dataTransfer.getData("text/plain"));
                    if (!Number.isFinite(from) || from === index || !rows) return;
                    void persist(moveItem(rows, from, index));
                  }}
                >
                  <td data-label="Ünvan">
                    {editing === row.id && draft ? (
                      <div className="glass-fields">
                        <label>
                          Ad
                          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                        </label>
                        {LANGS.map((lang) => (
                          <label key={lang}>
                            {lang.toUpperCase()}
                            <input
                              value={draft.translations[lang]}
                              maxLength={100}
                              onChange={(event) => setDraft({ ...draft, translations: { ...draft.translations, [lang]: event.target.value } })}
                            />
                          </label>
                        ))}
                        <button className={`glass-btn ${styles.tap}`} type="button" disabled={busy} onClick={saveEdit}>Kaydet</button>
                        <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { setEditing(null); setDraft(null); }}>Vazgeç</button>
                      </div>
                    ) : (
                      <>
                        <strong>{row.name}</strong>
                        <p className="glass-muted">{LANGS.map((lang) => row.translations[lang]).filter(Boolean).join(" · ") || "Çeviri yok"}</p>
                        <button className={`glass-btn-lite ${styles.tap}`} type="button" onClick={() => { setEditing(row.id); setDraft(row); }}>Düzenle</button>
                      </>
                    )}
                  </td>
                  <td data-label="Kullanıcı">{row.user_count}</td>
                  <td data-label="Sıra">
                    <button className={`glass-btn-lite ${styles.tap}`} type="button" aria-label="Yukarı taşı" disabled={index === 0} onClick={() => rows && void persist(moveItemBy(rows, index, "up"))}>↑</button>
                    <button className={`glass-btn-lite ${styles.tap}`} type="button" aria-label="Aşağı taşı" disabled={index === rows.length - 1} onClick={() => rows && void persist(moveItemBy(rows, index, "down"))}>↓</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
