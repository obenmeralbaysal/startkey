"use client";

import { useState, type FormEvent } from "react";

import { officeCall, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { externalListings, externalListingsBody, LISTING_PLATFORMS } from "@/lib/portfolio-detail";

import styles from "./portfolio-detail.module.css";
import { Block } from "./shared";

export function ExternalListingsBlock({ id, portfolio, editable, onSaved }: { id: string; portfolio: OfficeRecord; editable: boolean; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const current = externalListings(portfolio);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const numbers = Object.fromEntries(LISTING_PLATFORMS.map(({ platform }) => [platform, String(form.get(platform) ?? "")]));
    setPending(true);
    try {
      await officeCall(`portfolios/${id}/external-listings`, officeId, { method: "PUT", body: externalListingsBody(current, numbers) });
      notice("İlan numaraları kaydedildi.");
      setOpen(false);
      onSaved();
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "İlan numaraları kaydedilemedi."}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <Block id="detay-ilan-no" title="Dış ilan numaraları" action={editable && !open ? <button className="glass-btn-lite" type="button" onClick={() => setOpen(true)}>Düzenle</button> : null}>
      {open ? (
        <form className={styles.formGrid} onSubmit={(event) => { void save(event); }}>
          {LISTING_PLATFORMS.map(({ platform, label }) => (
            <label key={platform}>
              <span>{label}</span>
              <input name={platform} inputMode="numeric" maxLength={64} defaultValue={current.find((item) => item.platform === platform)?.number ?? ""} />
            </label>
          ))}
          <div className={styles.actions}>
            <button className="glass-btn-lite" type="button" disabled={pending} onClick={() => setOpen(false)}>Vazgeç</button>
            <button className="glass-btn-lite" type="submit" disabled={pending}>{pending ? "Kaydediliyor" : "Kaydet"}</button>
          </div>
        </form>
      ) : current.length === 0 ? <p className="glass-muted">Dış ilan numarası girilmemiş.</p> : (
        <dl className={styles.facts}>
          {current.map((item, index) => <div key={`${item.platform}-${index}`}><dt>{item.label}</dt><dd>{item.number}</dd></div>)}
        </dl>
      )}
    </Block>
  );
}
