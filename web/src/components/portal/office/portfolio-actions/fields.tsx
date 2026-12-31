"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Upload } from "lucide-react";

import { useOffice } from "@/components/portal/office/ui";
import { Input } from "@/components/portal/ui";
import { isoToTurkishDate, maskTurkishDate, turkishDateToIso } from "@/lib/portfolio-actions";

import { actionText } from "./copy";
import styles from "./actions.module.css";

export function Labeled({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <label className={styles.labeled}><span>{label}</span>{children}</label>;
}

/** Görünen dil tarayıcıdan bağımsızdır; yerel dosya girdisi erişilebilir kalır. */
export function DocumentPicker({ label, file, onChange, required = false, disabled = false }: {
  label: string; file: File | null; onChange: (file: File | null) => void; required?: boolean; disabled?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const { locale } = useOffice();
  return (
    <div className={styles.labeled} data-field="file">
      <span id={id + "-label"}>{label}{required ? " *" : ""}</span>
      <div className={styles.picker}>
        <label className={styles.pickButton} htmlFor={id}>
          <Upload size={16} aria-hidden="true" />{actionText(locale, "Dosya seç")}
        </label>
        <input
          ref={ref}
          id={id}
          className={styles.hiddenInput}
          type="file"
          accept="image/*,application/pdf"
          aria-labelledby={id + "-label"}
          disabled={disabled}
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        />
        <span className={styles.fileName} aria-live="polite">{file ? file.name : actionText(locale, "Dosya seçilmedi")}</span>
        {file && !disabled ? (
          <button type="button" className="glass-link" onClick={() => { if (ref.current) ref.current.value = ""; onChange(null); }} aria-label={label + ": " + actionText(locale, "Kaldır")}>
            {actionText(locale, "Kaldır")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Ekranda GG.AA.YYYY; forma ISO tarih verilir. */
export function TurkishDateField({ label, name, value, defaultValue = "", onChange, required = false }: {
  label: string; name?: string; value?: string; defaultValue?: string; onChange?: (iso: string) => void; required?: boolean;
}) {
  const { locale } = useOffice();
  const [text, setText] = useState(() => isoToTurkishDate(value ?? defaultValue));
  const wrapper = useRef<HTMLDivElement>(null);
  const external = value;
  const emitted = useRef(value);

  // Dışarıdan yüklenen değer (kayıtlı evrak) alana yansır; yazılan kısmi tarihi silmez.
  useEffect(() => {
    if (external === undefined || external === emitted.current) return;
    emitted.current = external;
    setText(isoToTurkishDate(external));
  }, [external]);

  const iso = turkishDateToIso(text);
  const invalid = text !== "" && iso === "";
  const hint = actionText(locale, "Geçerli bir tarih girin: GG.AA.YYYY.");
  useEffect(() => {
    wrapper.current?.querySelector<HTMLInputElement>('input[type="text"]')?.setCustomValidity(invalid ? hint : "");
  }, [invalid, hint]);

  return (
    <div className={styles.dateWrap} ref={wrapper}>
      <Input
        label={label}
        type="text"
        inputMode="numeric"
        placeholder="GG.AA.YYYY"
        autoComplete="off"
        maxLength={10}
        value={text}
        required={required}
        onChange={(event) => {
          const next = maskTurkishDate(event.target.value);
          setText(next);
          const converted = turkishDateToIso(next);
          emitted.current = converted;
          onChange?.(converted);
        }}
        error={invalid && text.length === 10 ? hint : undefined}
      />
      {name ? <input type="hidden" name={name} value={iso} /> : null}
    </div>
  );
}
