"use client";

import { useEffect, useState } from "react";

import { useData } from "@/components/portal/office/work-shared";
import { contactOptions, type ContactOption } from "@/lib/manual-listing";

import styles from "./demand-form.module.css";

/** Search the office's contacts on the server, or create a new one. */
export function ContactStep({ selectedId, hint, onPick, onCreate }: {
  selectedId: number | null;
  hint: string;
  onPick: (row: ContactOption) => void;
  onCreate: (query: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const list = useData(`contacts?limit=20${search.length >= 2 ? `&search=${encodeURIComponent(search)}` : ""}`);
  const options = contactOptions(list.data);
  const typed = query.trim();
  return (
    <div className={styles.block} data-field="contact">
      <h3>Müşteri seçin</h3>
      {hint ? <p className="glass-notice" role="status">{hint}</p> : null}
      <label className="ux-field">
        <span>Ad, soyad veya telefon</span>
        <input type="search" value={query} placeholder="Müşteri ara" autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
      </label>
      {list.data === undefined ? <p className={styles.hint} role="status">Müşteriler yükleniyor…</p> : null}
      {list.failed ? (
        <p className={styles.error} role="alert">Müşteriler yüklenemedi. <button className="glass-btn-lite" type="button" onClick={list.reload}>Tekrar dene</button></p>
      ) : null}
      {!list.failed && list.data !== undefined && options.length === 0 ? (
        <p className={styles.hint}>{search ? `«${search}» için müşteri bulunamadı.` : "Kayıtlı müşteri yok."}</p>
      ) : null}
      <ul className={styles.list} data-list="contacts">
        {options.map((row) => (
          <li key={row.id}>
            <button className={styles.option} type="button" aria-pressed={selectedId === Number(row.id)} onClick={() => onPick(row)}>{row.label}</button>
          </li>
        ))}
      </ul>
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => onCreate(typed)}>+ Yeni müşteri oluştur</button>
      </div>
    </div>
  );
}
