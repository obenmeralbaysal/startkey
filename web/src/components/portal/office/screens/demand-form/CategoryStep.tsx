"use client";

import { useState } from "react";

import { toggleCategoryId } from "@/lib/demand-form";
import { findCategory, searchLeafCategories, type CategoryNode } from "@/lib/demand-wizard";

import styles from "./demand-form.module.css";

const SEARCH_LIMIT = 40;

/** Walks down the category tree; only the last level can be selected, more than one is fine. */
export function CategoryStep({ tree, state, selected, onChange, onRetry }: {
  tree: CategoryNode[];
  state: "loading" | "failed" | "ready";
  selected: number[];
  onChange: (ids: number[]) => void;
  onRetry: () => void;
}) {
  const [trail, setTrail] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const current = trail.length > 0 ? findCategory(tree, trail[trail.length - 1]) : null;
  const found = searchLeafCategories(tree, query);
  const searching = query.trim() !== "";
  const shown = searching ? found.slice(0, SEARCH_LIMIT) : current?.children ?? tree;
  return (
    <div className={styles.block} data-field="category">
      <h3>Kategori seçin</h3>
      <p className={styles.hint}>Birden fazla kategori seçebilirsiniz.</p>
      <SelectedCategories tree={tree} selected={selected} onRemove={(id) => onChange(toggleCategoryId(selected, id))} />
      <label className="ux-field">
        <span>Kategori ara</span>
        <input type="search" value={query} placeholder="Örn. daire" autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
      </label>
      {state === "loading" ? <p className={styles.hint} role="status">Kategoriler yükleniyor…</p> : null}
      {state === "failed" ? (
        <p className={styles.error} role="alert">Kategoriler yüklenemedi. <button className="glass-btn-lite" type="button" onClick={onRetry}>Tekrar dene</button></p>
      ) : null}
      {!searching && trail.length > 0 ? (
        <nav className={styles.crumbs} aria-label="Kategori yolu">
          <button className="glass-btn-lite" type="button" onClick={() => setTrail(trail.slice(0, -1))}>‹ Üst kategori</button>
          <span>{current?.path}</span>
        </nav>
      ) : null}
      <ul className={styles.list} data-list="categories">
        {shown.map((node) => (
          <li key={node.id}>
            {node.children.length > 0 ? (
              <button className={styles.option} type="button" onClick={() => setTrail([...trail, node.id])}>
                <span>{node.name}</span><span aria-hidden="true">›</span>
              </button>
            ) : (
              <button className={styles.option} type="button" aria-pressed={selected.includes(node.id)} onClick={() => onChange(toggleCategoryId(selected, node.id))}>
                <span>{searching ? node.path : node.name}</span>
                {selected.includes(node.id) ? <span aria-hidden="true">✓</span> : null}
              </button>
            )}
          </li>
        ))}
      </ul>
      {searching && state === "ready" && found.length === 0 ? <p className={styles.hint}>Kategori bulunamadı.</p> : null}
      {searching && found.length > SEARCH_LIMIT ? <p className={styles.hint}>İlk {SEARCH_LIMIT} sonuç gösteriliyor. Aramayı daraltın.</p> : null}
    </div>
  );
}

export function SelectedCategories({ tree, selected, onRemove }: { tree: CategoryNode[]; selected: number[]; onRemove?: (id: number) => void }) {
  if (selected.length === 0) return null;
  return (
    <div className={styles.chips} data-list="selected-categories">
      {selected.map((id) => {
        const label = findCategory(tree, id)?.path ?? `Kategori #${id}`;
        return onRemove
          ? <button key={id} className="glass-chip" type="button" aria-label={`${label} seçimini kaldır`} onClick={() => onRemove(id)}>{label} ✕</button>
          : <span key={id} className="glass-chip">{label}</span>;
      })}
    </div>
  );
}
