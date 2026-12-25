"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { Field, type FieldProps } from "./fields";
import { cx, filterOptions, sortOptions, type SelectOption } from "./helpers";
import { useUiCopy } from "./locale";
import styles from "./ui.module.css";

export type SearchableSelectProps = FieldProps & {
  id?: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  clearable?: boolean;
  /** Seçenekleri Türkçe alfabeye göre sıralar. */
  sortLocale?: boolean;
  /** Az seçenekte arama kutusu gizlenir. */
  autoHideSearch?: boolean;
  disabled?: boolean;
  required?: boolean;
  className?: string;
};

const SEARCH_FROM = 8;

export function SearchableSelect({
  id: given, label, hint, error, warning, options, value, onChange, placeholder, clearable = true, sortLocale = false, autoHideSearch = true, disabled, required, className,
}: SearchableSelectProps) {
  const copy = useUiCopy();
  const auto = useId();
  const id = given ?? auto;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchable = !autoHideSearch || options.length > SEARCH_FROM;
  const all = useMemo(() => (sortLocale ? sortOptions(options) : options), [options, sortLocale]);
  const shown = useMemo(() => filterOptions(all, query), [all, query]);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    (searchRef.current ?? listRef.current)?.focus({ preventScroll: true });
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, id, open]);

  function show() {
    setQuery("");
    setActive(Math.max(0, all.findIndex((option) => option.value === value)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }

  function pick(option: SelectOption | undefined) {
    if (!option || option.disabled) return;
    onChange(option.value);
    close();
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (shown.length > 0) setActive((active + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(shown[active]);
    } else if (event.key === "Escape") {
      // Pencere içindeyse yalnız liste kapanır.
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  const activeId = shown[active] ? `${id}-option-${active}` : undefined;
  return (
    <Field id={id} label={label} hint={hint} error={error} warning={warning} required={required} className={className}>
      <div className={styles.box} ref={rootRef}>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className={cx(styles.control, styles.trigger)}
          data-invalid={error ? "" : undefined}
          data-placeholder={selected ? undefined : ""}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={label ? `${id}-label ${id}` : undefined}
          aria-describedby={error || warning || hint ? `${id}-note` : undefined}
          disabled={disabled}
          onClick={() => (open ? close() : show())}
          onKeyDown={(event) => {
            if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              show();
            }
          }}
        >
          <span className={styles.triggerText}>{selected?.label ?? placeholder ?? copy.choose}</span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        {clearable && selected && !disabled ? (
          <button type="button" className={styles.clear} aria-label={copy.clear} title={copy.clear} onClick={() => { onChange(""); close(); }}>
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
        {open ? (
          <div className={styles.pop} onKeyDown={onKey}>
            {searchable ? (
              <input
                ref={searchRef}
                data-ui=""
                className={cx(styles.control, styles.popSearch)}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls={`${id}-list`}
                aria-activedescendant={activeId}
                aria-label={copy.search}
                placeholder={copy.search}
                autoComplete="off"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActive(0); }}
              />
            ) : null}
            <ul ref={listRef} id={`${id}-list`} className={styles.options} role="listbox" tabIndex={-1} aria-labelledby={label ? `${id}-label` : undefined} aria-activedescendant={searchable ? undefined : activeId}>
              {shown.map((option, index) => (
                <li
                  key={option.value}
                  id={`${id}-option-${index}`}
                  role="option"
                  className={styles.option}
                  aria-selected={option.value === value}
                  aria-disabled={option.disabled || undefined}
                  data-active={index === active ? "" : undefined}
                  onPointerMove={() => setActive(index)}
                  onClick={() => pick(option)}
                >
                  <span>{option.label}</span>
                  {option.value === value ? <Check size={16} aria-hidden="true" /> : null}
                </li>
              ))}
            </ul>
            {shown.length === 0 ? <p className={styles.noResult} role="status">{copy.noResult}</p> : null}
          </div>
        ) : null}
      </div>
    </Field>
  );
}
