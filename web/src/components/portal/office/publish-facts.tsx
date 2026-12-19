"use client";

import { useEffect, useState } from "react";

import { roleOf } from "@/components/portal/office/access";
import { officeCall, one } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import {
  FACT_KEYS,
  prefillFacts,
  PUBLISH_INFO_DENIED,
  publishCheckBody,
  publishFactsBody,
  publishInfoFormEnabled,
  selectionStaysPending,
  type FactKey,
} from "@/lib/publish-decision";

const DEED = [
  ["kat_mulkiyeti", "Kat mülkiyeti"],
  ["kat_irtifaki", "Kat irtifakı"],
  ["mustakil", "Müstakil tapu"],
  ["arsa", "Arsa tapusu"],
  ["hisseli", "Hisseli tapu"],
  ["kooperatif_hissesi", "Kooperatif hissesi"],
  ["tahsis", "Tahsis"],
  ["yurt_disi", "Yurt dışı tapu"],
  ["tapusuz", "Tapusuz"],
] as const;

const OWNERS = [
  ["person", "Gerçek kişi"],
  ["company", "Şirket"],
  ["association_foundation", "Dernek / vakıf"],
  ["public_union", "Kamu / sendika"],
  ["estate", "Miras"],
] as const;

const TRANSACTIONS = [
  ["daily_rent", "Günlük kiralık"],
  ["transfer_rent", "Devren kiralık"],
  ["usufruct", "İntifa"],
] as const;

const RELATIONS = [
  ["owner_direct", "Malik / yetki sözleşmesi"],
  ["representative", "Vekil / temsilci"],
  ["company_partner_personal", "Şirket ortağının şahsi mülkü"],
  ["company_own", "Şirketin kendi mülkü"],
  ["other", "Diğer"],
] as const;

const REGIONS = [
  ["tr", "Türkiye"],
  ["kktc", "KKTC"],
] as const;

const CHECKS = [
  ["standard_owner_permission", "Malik izni"],
  ["ownership_representation", "Mülkiyet / temsil"],
  ["foreign_owner_status", "Yabancı malik"],
  ["business_authority", "İşletme yetki belgesi"],
  ["exemption_document", "İstisna belgesi"],
] as const;

const RESULTS = [
  ["not_done", "Yapılmadı"],
  ["success", "Başarılı"],
  ["negative", "Olumsuz"],
  ["review_pending", "İncelemede"],
  ["expired", "Süresi doldu"],
  ["technical_error", "Teknik hata"],
] as const;

const SOURCES = [
  ["office_document", "Ofis belgesi"],
  ["local_review", "Yerel inceleme"],
] as const;

const PENDING_NOTE = "Özel kategori seçildi. Karar «Bekliyor» kalır; onaylanana kadar yayımlanmaz.";

export function PublishFactsPanel({ id, onSaved }: { id: string; onSaved: () => void }) {
  return <PublishFactsFields id={id} onSaved={onSaved} />;
}

function PublishFactsFields({ id, onSaved }: { id: string; onSaved: () => void }) {
  const { officeId, office, notice } = useOffice();
  const remote = useData(`portfolios/${id}/publish-decision`);
  const loaded = one(remote.data);
  const facts = loaded && typeof loaded.facts === "object" && loaded.facts && !Array.isArray(loaded.facts)
    ? loaded.facts as Record<string, unknown>
    : null;
  const [fields, setFields] = useState<Record<FactKey, string> | null>(null);
  const [checkType, setCheckType] = useState("exemption_document");
  const [result, setResult] = useState("review_pending");
  const [source, setSource] = useState<"office_document" | "local_review">("office_document");
  const [validUntil, setValidUntil] = useState("");

  useEffect(() => {
    if (fields || remote.data === undefined) return;
    setFields(prefillFacts(facts));
  }, [facts, fields, remote.data]);

  if (!fields) return null;

  const editable = publishInfoFormEnabled(loaded?.can_edit_publish_info, roleOf(office));
  const pending = selectionStaysPending(fields);
  const results = checkType === "standard_owner_permission" ? RESULTS.filter(([value]) => value !== "success") : RESULTS;

  function setFact(key: FactKey, value: string) {
    setFields((current) => (current ? { ...current, [key]: value } : current));
  }

  return (
    <div className="glass-form" data-publish-facts>
      <h3>Yayın bilgileri</h3>
      {editable ? null : <p className="glass-muted">{PUBLISH_INFO_DENIED}</p>}
      <Select label="Tapu durumu" value={fields.deed_status} options={DEED} disabled={!editable} onChange={(value) => setFact("deed_status", value)} />
      <Select label="Malik tipi" value={fields.owner_type} options={OWNERS} disabled={!editable} onChange={(value) => setFact("owner_type", value)} />
      <label>
        Malik ülkesi
        <input value={fields.owner_country} maxLength={2} placeholder="TR" disabled={!editable} onChange={(event) => setFact("owner_country", event.target.value)} />
      </label>
      <Select label="Özel işlem" value={fields.special_transaction} options={TRANSACTIONS} disabled={!editable} onChange={(value) => setFact("special_transaction", value)} />
      <Select label="İlan sahibi ilişkisi" value={fields.lister_owner_relation} options={RELATIONS} disabled={!editable} onChange={(value) => setFact("lister_owner_relation", value)} />
      <Select label="Bölge" value={fields.region} options={REGIONS} disabled={!editable} onChange={(value) => setFact("region", value)} />
      <label>
        Taşınmaz numarası
        <input value={fields.parcel_number} disabled={!editable} onChange={(event) => setFact("parcel_number", event.target.value)} />
      </label>
      <label>
        Muafiyet gerekçesi
        <input value={fields.exemption_reason} disabled={!editable} onChange={(event) => setFact("exemption_reason", event.target.value)} />
      </label>
      {pending ? <p className="glass-muted">{PENDING_NOTE}</p> : null}
      {editable ? <div className="glass-actions">
        <button className="glass-btn" type="button" onClick={() => {
          const body = publishFactsBody(fields);
          officeCall(`portfolios/${id}/publish-facts`, officeId, { method: "PUT", body })
            .then(() => {
              notice("Yayın bilgileri kaydedildi.");
              onSaved();
            })
            .catch((error: Error) => notice(`Hata: ${error.message}`));
        }}>Kaydet</button>
      </div> : null}
      <h3>Yayın kontrolü</h3>
      <Select label="Kontrol" value={checkType} options={CHECKS} disabled={!editable} onChange={setCheckType} />
      <Select label="Sonuç" value={results.some(([value]) => value === result) ? result : "review_pending"} options={results} disabled={!editable} onChange={setResult} />
      <Select label="Kaynak" value={source} options={SOURCES} disabled={!editable} onChange={(value) => setSource(value === "local_review" ? "local_review" : "office_document")} />
      <label>
        Geçerlilik
        <input type="date" value={validUntil} disabled={!editable} onChange={(event) => setValidUntil(event.target.value)} />
      </label>
      {editable ? <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => {
          const body = publishCheckBody({
            check_type: checkType,
            result,
            evidence_source: source,
            valid_until: validUntil,
          });
          if (!body) {
            notice("Bu kontrol bu ekrandan kaydedilemez.");
            return;
          }
          officeCall(`portfolios/${id}/publish-checks`, officeId, { method: "POST", body })
            .then(() => {
              notice("Kontrol kaydedildi.");
              onSaved();
            })
            .catch((error: Error) => notice(`Hata: ${error.message}`));
        }}>Kontrolü kaydet</button>
      </div> : null}
    </div>
  );
}

function Select({ label, value, options, disabled, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; disabled?: boolean; onChange: (value: string) => void }) {
  return (
    <label>
      {label}
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <option value="">Seçilmedi</option>
        {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
      </select>
    </label>
  );
}

void FACT_KEYS;
