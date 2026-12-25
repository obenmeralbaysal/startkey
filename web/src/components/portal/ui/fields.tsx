"use client";

import { useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

import { caretAfter, cx, formatPriceText, parsePriceText, priceToText, type SelectOption } from "./helpers";
import { useUiCopy } from "./locale";
import styles from "./ui.module.css";

export type FieldProps = {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Kaydı engellemeyen uyarı; hata varsa gösterilmez. */
  warning?: ReactNode;
};

type Shell = FieldProps & { id: string; required?: boolean; className?: string; children: ReactNode };

/** Etiket, alan ve altındaki açıklama/uyarı satırı. */
export function Field({ id, label, hint, error, warning, required, className, children }: Shell) {
  const note = error || warning || hint;
  return (
    <div className={cx(styles.field, className)}>
      {label ? (
        <label className={styles.label} id={`${id}-label`} htmlFor={id}>
          {label}
          {required ? <span className={styles.required} aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      {children}
      {note ? (
        <p id={`${id}-note`} className={styles.note} data-tone={error ? "error" : warning ? "warning" : undefined} role={error ? "alert" : undefined}>
          {note}
        </p>
      ) : null}
    </div>
  );
}

function useField(props: FieldProps & { id?: string }) {
  const auto = useId();
  const id = props.id ?? auto;
  return {
    id,
    aria: {
      id,
      "data-ui": "",
      "aria-invalid": props.error ? true : undefined,
      "aria-describedby": props.error || props.warning || props.hint ? `${id}-note` : undefined,
    } as const,
  };
}

export type InputProps = InputHTMLAttributes<HTMLInputElement> & FieldProps & { leading?: ReactNode; trailing?: ReactNode };

export function Input({ label, hint, error, warning, leading, trailing, className, id: given, ...rest }: InputProps) {
  const { id, aria } = useField({ id: given, hint, error, warning });
  return (
    <Field id={id} label={label} hint={hint} error={error} warning={warning} required={rest.required} className={className}>
      <span className={styles.box}>
        {leading ? <span className={styles.leading}>{leading}</span> : null}
        <input {...rest} {...aria} className={cx(styles.control, leading ? styles.hasLeading : null, trailing ? styles.hasTrailing : null)} />
        {trailing ? <span className={styles.trailing}>{trailing}</span> : null}
      </span>
    </Field>
  );
}

export function DatePicker(props: Omit<InputProps, "type">) {
  return <Input {...props} type="date" />;
}

export type PriceInputProps = Omit<InputProps, "value" | "onChange" | "type" | "leading" | "defaultValue"> & {
  value: number | null | undefined;
  onChange: (value: number | undefined) => void;
  symbol?: string;
};

export function PriceInput({ value, onChange, symbol = "₺", ...rest }: PriceInputProps) {
  const [text, setText] = useState(() => priceToText(value));
  const caret = useRef<{ node: HTMLInputElement; at: number } | null>(null);
  // Değer dışarıdan değiştiyse yazı ona uyar; yazım sürerken "1.250," gibi ara hâl korunur.
  const shown = parsePriceText(text) === (value ?? undefined) ? text : priceToText(value);

  useLayoutEffect(() => {
    const target = caret.current;
    caret.current = null;
    if (target && document.activeElement === target.node) target.node.setSelectionRange(target.at, target.at);
  }, [shown]);

  return (
    <Input
      {...rest}
      inputMode="decimal"
      autoComplete="off"
      leading={symbol}
      value={shown}
      onChange={(event) => {
        const node = event.target;
        const next = formatPriceText(node.value);
        const before = node.value.slice(0, node.selectionStart ?? node.value.length).replace(/[^\d,]/g, "").length;
        caret.current = { node, at: caretAfter(next, before) };
        setText(next);
        onChange(parsePriceText(next));
      }}
    />
  );
}

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps;

export function Textarea({ label, hint, error, warning, className, id: given, ...rest }: TextareaProps) {
  const { id, aria } = useField({ id: given, hint, error, warning });
  return (
    <Field id={id} label={label} hint={hint} error={error} warning={warning} required={rest.required} className={className}>
      <textarea {...rest} {...aria} className={cx(styles.control, styles.area)} />
    </Field>
  );
}

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & FieldProps & { options?: readonly SelectOption[]; placeholder?: string };

export function Select({ label, hint, error, warning, className, id: given, options, placeholder, children, ...rest }: SelectProps) {
  const { id, aria } = useField({ id: given, hint, error, warning });
  return (
    <Field id={id} label={label} hint={hint} error={error} warning={warning} required={rest.required} className={className}>
      <select {...rest} {...aria} className={cx(styles.control, styles.select)}>
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options?.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
        ))}
        {children}
      </select>
    </Field>
  );
}

export type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role"> & { label: ReactNode; description?: ReactNode };

export function Switch({ label, description, className, id: given, ...rest }: SwitchProps) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <div className={cx(styles.switchRow, className)}>
      <label htmlFor={id} className={styles.switchText}>
        <span className={styles.switchLabel}>{label}</span>
        {description ? <span className={styles.switchNote} id={`${id}-note`}>{description}</span> : null}
      </label>
      <input {...rest} data-ui="" id={id} type="checkbox" role="switch" className={styles.switch} aria-describedby={description ? `${id}-note` : undefined} />
    </div>
  );
}

export type MultiSelectBadgesProps = {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  options: readonly SelectOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** Kapalıyken gösterilen seçenek sayısı. Seçili olanlar her zaman görünür. */
  limit?: number;
  disabled?: boolean;
};

export function MultiSelectBadges({ label, hint, error, options, value, onChange, limit = 12, disabled }: MultiSelectBadgesProps) {
  const copy = useUiCopy();
  const id = useId();
  const [open, setOpen] = useState(false);
  const shown = open ? options : options.filter((option, index) => index < limit || value.includes(option.value));
  const hidden = options.length - shown.length;
  const note = error || hint;
  return (
    <div className={styles.field} role="group" aria-labelledby={label ? `${id}-label` : undefined} aria-describedby={note ? `${id}-note` : undefined}>
      {label ? <span className={styles.label} id={`${id}-label`}>{label}</span> : null}
      <div className={styles.chips}>
        {shown.map((option) => {
          const on = value.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              className={styles.chip}
              aria-pressed={on}
              disabled={disabled || option.disabled}
              onClick={() => onChange(on ? value.filter((item) => item !== option.value) : [...value, option.value])}
            >
              {option.label}
            </button>
          );
        })}
        {hidden > 0 || open ? (
          <button type="button" className={cx(styles.chip, styles.chipMore)} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? copy.showLess : copy.more(hidden)}
          </button>
        ) : null}
      </div>
      {note ? <p id={`${id}-note`} className={styles.note} data-tone={error ? "error" : undefined} role={error ? "alert" : undefined}>{note}</p> : null}
    </div>
  );
}
