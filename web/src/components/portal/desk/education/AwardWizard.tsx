"use client";

import { useEffect, useMemo, useState } from "react";

import { educationCall, failureText, type EducationRow } from "@/components/portal/desk/education/api";
import { FormSheet, Notice } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { CALC_RULES, currentYearPeriod, localeText } from "@/lib/education";

export function AwardWizard({
  open,
  categories,
  categoriesLoading,
  onClose,
  onSaved,
  onOpenCategories,
  notice,
}: {
  open: boolean;
  categories: EducationRow[];
  categoriesLoading: boolean;
  onClose: () => void;
  onSaved: () => void;
  onOpenCategories: () => void;
  notice: (message: string) => void;
}) {
  const [awardType, setAwardType] = useState("office");
  const [calcType, setCalcType] = useState("top_gci");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [titleEdited, setTitleEdited] = useState(false);
  const [showOnWeb, setShowOnWeb] = useState("0");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [banner, setBanner] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useMemo(() => categories.filter((item) => item.is_active !== false), [categories]);
  const matches = useMemo(
    () => active.filter((item) => item.award_type === awardType && item.calc_type === calcType),
    [active, awardType, calcType],
  );

  useEffect(() => {
    if (!open) return;
    const period = currentYearPeriod();
    setAwardType("office");
    setCalcType("top_gci");
    setCategoryId("");
    setTitle("");
    setTitleEdited(false);
    setShowOnWeb("0");
    setPeriodStart(period.period_start);
    setPeriodEnd(period.period_end);
    setBanner("");
    setBusy(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const pool = categories.filter((item) => item.is_active !== false);
    const sole = pool.length === 1 ? pool[0] : null;
    const matched = pool.filter((item) => item.award_type === awardType && item.calc_type === calcType);
    const chosen = sole ?? (matched.length === 1 ? matched[0] : null);
    if (!chosen) {
      const stillThere = categoryId !== "" && matched.some((item) => String(item.id) === categoryId);
      if (!stillThere && categoryId) setCategoryId("");
      if (!stillThere && !titleEdited && title) setTitle("");
      return;
    }
    const id = String(chosen.id);
    if (sole) {
      if (typeof sole.award_type === "string" && sole.award_type !== awardType) setAwardType(sole.award_type);
      if (typeof sole.calc_type === "string" && sole.calc_type !== calcType) setCalcType(sole.calc_type);
    }
    if (categoryId !== id) setCategoryId(id);
    if (!titleEdited) {
      const name = localeText(chosen.name);
      if (title !== name) setTitle(name);
    }
  }, [open, categories, awardType, calcType, categoryId, title, titleEdited]);

  function fail(message: string) {
    setBanner(message);
    notice(message);
  }

  async function save() {
    if (periodStart && periodEnd && periodEnd < periodStart) {
      fail("Dönem bitişi, başlangıçtan önce olamaz.");
      return;
    }
    if (!periodStart || !periodEnd) {
      fail("Dönem başlangıcı ve bitişi gerekli.");
      return;
    }
    if (!title.trim()) {
      fail("Başlık gerekli.");
      return;
    }
    if (!categoryId) {
      fail(matches.length === 0 ? "Bu kural için önce bir ödül kategorisi açın." : "Kategori seçin.");
      return;
    }
    setBusy(true);
    try {
      await educationCall("awards", {
        method: "POST",
        body: {
          title: title.trim(),
          title_i18n: { tr: title.trim() },
          category_id: categoryId,
          show_on_web: showOnWeb === "1",
          period_start: periodStart,
          period_end: periodEnd,
          position: 0,
        },
      });
      notice("Ödül kaydedildi.");
      onSaved();
      onClose();
    } catch (reason) {
      fail(failureText(reason));
    } finally {
      setBusy(false);
    }
  }

  const noCategory = !categoriesLoading && active.length === 0;

  return (
    <FormSheet open={open} title="Yeni ödül" onClose={onClose}>
      <Notice message={banner} error />
      {categoriesLoading ? <p>Yükleniyor…</p> : null}
      {noCategory ? (
        <div className={styles.stack}>
          <p className={styles.lock}>Ödül kategorisi yok. Önce bir kategori açın.</p>
          <button className="glass-btn-lite" type="button" onClick={() => { onClose(); onOpenCategories(); }}>Ödül Kategorileri</button>
        </div>
      ) : null}
      {!categoriesLoading && !noCategory ? (
        <div className={styles.fields}>
          <label className={styles.stack}>Tür
            <select value={awardType} onChange={(event) => { setAwardType(event.target.value); setCategoryId(""); }}>
              <option value="office">Ofis</option>
              <option value="agent">Danışman</option>
            </select>
          </label>
          <label className={styles.stack}>Kural
            <select value={calcType} onChange={(event) => { setCalcType(event.target.value); setCategoryId(""); }}>
              {CALC_RULES.map((rule) => <option key={rule.id} value={rule.id}>{rule.label}</option>)}
            </select>
          </label>
          {matches.length === 0 ? <p className={styles.lock}>Bu kural için kategori yok.</p> : null}
          <label className={styles.stack}>Kategori
            <select
              value={categoryId}
              onChange={(event) => {
                const id = event.target.value;
                setCategoryId(id);
                if (!titleEdited) {
                  const item = matches.find((row) => String(row.id) === id);
                  setTitle(item ? localeText(item.name) : "");
                }
              }}
            >
              <option value="">Seçin</option>
              {matches.map((item) => <option key={String(item.id)} value={String(item.id)}>{localeText(item.name)}</option>)}
            </select>
          </label>
          <label className={styles.stack}>Başlık
            <input
              value={title}
              onChange={(event) => {
                setTitleEdited(true);
                setTitle(event.target.value);
              }}
            />
          </label>
          <label className={styles.stack}>Dönem başlangıcı
            <input type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} />
          </label>
          <label className={styles.stack}>Dönem bitişi
            <input type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} />
          </label>
          <label className={styles.stack}>{"Web'de göster"}
            <select value={showOnWeb} onChange={(event) => setShowOnWeb(event.target.value)}>
              <option value="0">Hayır</option>
              <option value="1">Evet</option>
            </select>
          </label>
          <button className="glass-btn" type="button" disabled={busy} onClick={() => void save()}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
        </div>
      ) : null}
    </FormSheet>
  );
}
