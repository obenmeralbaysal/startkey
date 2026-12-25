"use client";

import { useRef, useState } from "react";

import { searchCategories, type CategoryOption } from "@/lib/manual-listing";

type Props = {
  options: CategoryOption[];
  ready: boolean;
  value: string;
  invalid: boolean;
  copy: { category: string; categorySearch: string; categoryEmpty: string; categoryChange: string; categoryKeep: string };
  onPick: (id: string) => void;
  onEdit: () => void;
};

/** Kategori arama ve seçimi. Seçimden sonra «Değiştir» aramayı ve bütün listeyi yeniden açar. */
export function CategoryPick({ options, ready, value, invalid, copy, onPick, onEdit }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const changeButton = useRef<HTMLButtonElement>(null);
  const selected = options.find((row) => row.id === value);

  function close() {
    setOpen(false);
    setQuery("");
    window.setTimeout(() => changeButton.current?.focus(), 0);
  }

  if (value !== "" && !open) {
    return (
      <div className="manual-pick" data-category="selected">
        {copy.category}
        <div className="manual-picked">
          <strong>{selected?.label ?? (ready ? value : "…")}</strong>
          <button ref={changeButton} className="glass-btn-lite" type="button" onClick={() => setOpen(true)}>{copy.categoryChange}</button>
        </div>
      </div>
    );
  }

  const shown = searchCategories(options, query);
  return (
    <>
      <label className="manual-pick">
        {copy.category}
        <input name="category_query" autoFocus={value !== ""} placeholder={copy.categorySearch} value={query} aria-invalid={invalid || undefined} onChange={(event) => { setQuery(event.target.value); onEdit(); }} />
      </label>
      {ready && shown.length === 0 ? <p className="glass-notice" data-tone="error" role="status">{copy.categoryEmpty}</p> : null}
      <ul className="manual-results" data-list="categories">
        {shown.map((row) => (
          <li key={row.id}>
            <button type="button" aria-pressed={value === row.id} style={{ paddingLeft: 12 + row.depth * 12 }} onClick={() => { onPick(row.id); close(); }}>
              {row.label}
            </button>
          </li>
        ))}
      </ul>
      {value !== "" ? <button className="glass-btn-lite" type="button" onClick={close}>{copy.categoryKeep}</button> : null}
    </>
  );
}
