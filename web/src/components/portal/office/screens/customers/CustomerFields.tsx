"use client";

import { CONTACT_LANGUAGES, CONTACT_STAGES, GENDERS, INCOME_CURRENCIES } from "@/lib/customers";

import styles from "./customers.module.css";

export function CustomerFormFields() {
  return (
    <>
      <label className={styles.field}>
        Aşaması
        <select name="stage" defaultValue="">
          <option value="">Seçilmedi</option>
          {CONTACT_STAGES.map((stage) => <option key={stage.key} value={stage.key}>{stage.label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        Cinsiyet
        <select name="gender" defaultValue="">
          <option value="">Seçilmedi</option>
          {GENDERS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        Uyruk
        <input name="nationality" maxLength={2} placeholder="TR" autoComplete="off" />
      </label>
      <label className={styles.field}>
        İletişim Dili
        <select name="contact_language" defaultValue="">
          <option value="">Seçilmedi</option>
          {CONTACT_LANGUAGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        Min Gelir
        <input name="income_min" type="number" min={0} />
      </label>
      <label className={styles.field}>
        Maks Gelir
        <input name="income_max" type="number" min={0} />
      </label>
      <label className={styles.field}>
        Gelir Birimi
        <select name="income_currency" defaultValue="">
          <option value="">Seçilmedi</option>
          {INCOME_CURRENCIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        Min Yatırım Bütçesi
        <input name="investment_budget_min" type="number" min={0} />
      </label>
      <label className={styles.field}>
        Maks Yatırım Bütçesi
        <input name="investment_budget_max" type="number" min={0} />
      </label>
      <label className={styles.field}>
        Min Kiralama Bütçesi
        <input name="rent_budget_min" type="number" min={0} />
      </label>
      <label className={styles.field}>
        Maks Kiralama Bütçesi
        <input name="rent_budget_max" type="number" min={0} />
      </label>
    </>
  );
}
