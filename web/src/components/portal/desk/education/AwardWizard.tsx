"use client";

import { useEffect, useMemo, useState } from "react";

import { educationCall, failureText, type EducationRow } from "@/components/portal/desk/education/api";
import { FormSheet, Notice } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { CALC_RULES, currentYearPeriod, localeText } from "@/lib/education";

export function AwardWizard({
  open,
  categories,
  onClose,
  onSaved,
  notice,
}: {
  open: boolean;
  categories: EducationRow[];
  onClose: () => void;
  onSaved: () => void;
  notice: (message: string) => void;
}) {
  const [step, setStep] = useState(1);
  const [awardType, setAwardType] = useState("office");
  const [calcType, setCalcType] = useState("top_gci");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [showOnWeb, setShowOnWeb] = useState("0");
  const [banner, setBanner] = useState("");
  const [busy, setBusy] = useState(false);
  const period = useMemo(() => currentYearPeriod(), []);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setBanner("");
    setBusy(false);
  }, [open]);
  const matches = categories.filter((item) => item.award_type === awardType && item.calc_type === calcType && item.is_active !== false);

  function fail(message: string) {
    setBanner(message);
    notice(message);
  }

  async function save() {
    if (!title.trim()) {
      fail("Başlık gerekli.");
      setStep(2);
      return;
    }
    if (!categoryId) {
      fail(matches.length === 0 ? "Bu kural için önce bir ödül kategorisi açın." : "Kategori seçin.");
      setStep(2);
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
          period_start: period.period_start,
          period_end: period.period_end,
          position: 0,
        },
      });
      notice("Ödül kaydedildi.");
      setStep(1);
      onSaved();
      onClose();
    } catch (reason) {
      fail(failureText(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormSheet open={open} title="Yeni ödül" onClose={onClose}>
      <p className={styles.steps}>Adım {step} / 3</p>
      <Notice message={banner} error />
      {step === 1 ? (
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
          <button className="glass-btn" type="button" onClick={() => setStep(2)}>Devam</button>
        </div>
      ) : null}
      {step === 2 ? (
        <div className={styles.fields}>
          {matches.length === 0 ? <p className={styles.lock}>Bu kural için kategori yok.</p> : null}
          <label className={styles.stack}>Kategori
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">Seçin</option>
              {matches.map((item) => <option key={String(item.id)} value={String(item.id)}>{localeText(item.name)}</option>)}
            </select>
          </label>
          <label className={styles.stack}>Başlık<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <label className={styles.stack}>{"Web'de göster"}
            <select value={showOnWeb} onChange={(event) => setShowOnWeb(event.target.value)}>
              <option value="0">Hayır</option>
              <option value="1">Evet</option>
            </select>
          </label>
          <div className={styles.actions}>
            <button className="glass-btn-lite" type="button" onClick={() => setStep(1)}>Geri</button>
            <button className="glass-btn" type="button" onClick={() => setStep(3)}>Devam</button>
          </div>
        </div>
      ) : null}
      {step === 3 ? (
        <div className={styles.stack}>
          <p>{awardType === "agent" ? "Danışman" : "Ofis"} · {CALC_RULES.find((rule) => rule.id === calcType)?.label}</p>
          <p>{title || "Başlık yok"} · {showOnWeb === "1" ? "Web'de göster" : "Web'de gizli"}</p>
          <p className="glass-muted">Dönem {period.period_start} – {period.period_end}</p>
          <div className={styles.actions}>
            <button className="glass-btn-lite" type="button" onClick={() => setStep(2)}>Geri</button>
            <button className="glass-btn" type="button" disabled={busy} onClick={() => void save()}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
          </div>
        </div>
      ) : null}
    </FormSheet>
  );
}
