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

const EXEMPTION_OPTIONS_FALLBACK = [
  ["legal_exception", "Mevzuatta tanımlı istisna kapsamında"],
  ["not_subject", "EİDS yetki doğrulamasına tabi değil"],
  ["other", "Diğer (açıklama zorunlu)"],
] as const;

const EXEMPTION_CODES = new Set(["legal_exception", "not_subject", "other"]);

const EXEMPTION_NOTE = "Muafiyet yalnız ofis beyanıyla başlar. Beyan, gereken kontroller tamamlanınca “Muaf” olarak görünür.";

const CHECK_LABELS: Record<string, string> = {
  standard_owner_permission: "Malik izni",
  ownership_representation: "Mülkiyet / temsil",
  foreign_owner_status: "Yabancı malik",
  business_authority: "İşletme yetki belgesi",
  exemption_document: "İstisna belgesi",
};

const RESULT_LABELS: Record<string, string> = {
  not_done: "girilmemiş",
  success: "başarılı",
  negative: "olumsuz",
  review_pending: "incelemede",
  expired: "süresi dolmuş",
  technical_error: "teknik hata",
};

const EXEMPTION_CHECK_TYPES = ["exemption_document", "business_authority", "ownership_representation"];

const COUNTRY_CODES = "TR DE AT NL BE FR GB US CA AU CH IT ES PT GR BG RO RU UA AZ KZ KG UZ TM GE IQ IR SY SA AE QA KW BH OM JO LB EG LY TN DZ MA CY IL IN PK CN JP KR SE NO DK FI PL CZ HU IE LU XK RS BA MK AL HR SI SK ME MD AM BY AF".split(" ");

function countryOptions(current: string): Array<[string, string]> {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["tr"], { type: "region" });
  } catch {
    names = null;
  }
  const codes = current && !COUNTRY_CODES.includes(current) ? [...COUNTRY_CODES, current] : COUNTRY_CODES;
  return codes.map((code) => {
    let label = code;
    try {
      label = names?.of(code) ?? code;
    } catch {
      label = code;
    }
    return [code, code === "TR" ? "Türkiye" : label];
  });
}

function checkStatus(checks: unknown, type: string): string {
  if (!checks || typeof checks !== "object" || Array.isArray(checks)) return "girilmemiş";
  const row = (checks as Record<string, unknown>)[type];
  if (!row || typeof row !== "object") return "girilmemiş";
  const result = (row as Record<string, unknown>).result;
  return typeof result === "string" ? RESULT_LABELS[result] ?? result : "girilmemiş";
}

const PENDING_NOTE = "Özel kategori seçildi. Karar «Bekliyor» kalır; onaylanana kadar yayımlanmaz.";

export function PublishFactsPanel({ id, onSaved, canWrite = true }: { id: string; onSaved: () => void; canWrite?: boolean }) {
  return <PublishFactsFields id={id} onSaved={onSaved} canWrite={canWrite} />;
}

function PublishFactsFields({ id, onSaved, canWrite = true }: { id: string; onSaved: () => void; canWrite?: boolean }) {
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

  const editable = canWrite && publishInfoFormEnabled(loaded?.can_edit_publish_info, roleOf(office));
  const pending = selectionStaysPending(fields);
  const results = checkType === "standard_owner_permission" ? RESULTS.filter(([value]) => value !== "success") : RESULTS;
  const country = fields.owner_country.trim().toUpperCase();
  const foreignOwner = facts?.contact_is_foreign === true || (country !== "" && country !== "TR")
    || (!!loaded?.checks && typeof loaded.checks === "object" && !Array.isArray(loaded.checks) && Object.prototype.hasOwnProperty.call(loaded.checks, "foreign_owner_status"));

  function setFact(key: FactKey, value: string) {
    setFields((current) => (current ? { ...current, [key]: value } : current));
  }

  return (
    <div className="glass-form" data-publish-facts>
      <h3>Yayın bilgileri</h3>
      {editable ? null : <p className="glass-muted">{PUBLISH_INFO_DENIED}</p>}
      <Select label="Tapu durumu" value={fields.deed_status} options={DEED} disabled={!editable} onChange={(value) => setFact("deed_status", value)} />
      <Select label="Malik tipi" value={fields.owner_type} options={OWNERS} disabled={!editable} onChange={(value) => setFact("owner_type", value)} />
      <Select label="Malik ülkesi" value={fields.owner_country.toUpperCase()} options={countryOptions(fields.owner_country.toUpperCase())} disabled={!editable} onChange={(value) => setFact("owner_country", value)} />
      <Select label="Özel işlem" value={fields.special_transaction} options={TRANSACTIONS} disabled={!editable} onChange={(value) => setFact("special_transaction", value)} />
      <Select label="İlan sahibi ilişkisi" value={fields.lister_owner_relation} options={RELATIONS} disabled={!editable} onChange={(value) => setFact("lister_owner_relation", value)} />
      <Select label="Bölge" value={fields.region} options={REGIONS} disabled={!editable} onChange={(value) => setFact("region", value)} />
      <label>
        Taşınmaz numarası
        <input value={fields.parcel_number} disabled={!editable} onChange={(event) => setFact("parcel_number", event.target.value)} />
      </label>
      <h4>Muafiyet beyanı (ofis beyanı)</h4>
      <ExemptionReason
        value={fields.exemption_reason}
        note={fields.exemption_reason_note}
        label={typeof facts?.exemption_reason_label === "string" ? facts.exemption_reason_label : null}
        options={exemptionOptions(loaded?.exemption_reason_options)}
        disabled={!editable}
        onChange={(value) => setFact("exemption_reason", value)}
        onNote={(value) => setFact("exemption_reason_note", value)}
      />
      <p className="glass-muted">{EXEMPTION_NOTE}</p>
      {loaded?.legacy_exempt === true ? <p className="glass-muted">Eski muaf kayıt: ofis beyanı yok. «Muaf» rozeti yalnız ofis beyanıyla çıkar.</p> : null}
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
      <h3>Yayın kontrolleri</h3>
      <ul className="publish-check-status" data-publish-checks>
        <li><strong>e-Devlet malik izni:</strong> {checkStatus(loaded?.checks, "standard_owner_permission")} (EİDS) — EİDS kodu yoluyla kaydedilir, buradan girilmez</li>
        <li>
          <strong>Muafiyet kontrolleri:</strong>{" "}
          {EXEMPTION_CHECK_TYPES.map((type) => CHECK_LABELS[type] + ": " + checkStatus(loaded?.checks, type)).join(" · ")}
        </li>
        {foreignOwner ? (
          <li>
            <strong>Yabancı malik kontrolü:</strong> {checkStatus(loaded?.checks, "foreign_owner_status")}
            {facts?.contact_is_foreign === true ? " (kişi kartında «Yabancı uyruklu» işaretli)" : ""}
          </li>
        ) : null}
      </ul>
      <h4>Kontrol ekle</h4>
      <Select label="Kontrol" value={checkType} options={CHECKS} disabled={!editable} onChange={(value) => {
          setCheckType(value);
          setResult("review_pending");
        }} />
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

function exemptionOptions(raw: unknown): Array<readonly [string, string]> {
  if (!Array.isArray(raw)) return [...EXEMPTION_OPTIONS_FALLBACK];
  const out: Array<readonly [string, string]> = [];
  for (const row of raw) {
    if (row && typeof row === "object") {
      const code = (row as Record<string, unknown>).code;
      const label = (row as Record<string, unknown>).label;
      if (typeof code === "string" && typeof label === "string") out.push([code, label]);
    }
  }
  return out.length ? out : [...EXEMPTION_OPTIONS_FALLBACK];
}

function ExemptionReason({ value, note, label, options, disabled, onChange, onNote }: {
  value: string;
  note: string;
  label: string | null;
  options: Array<readonly [string, string]>;
  disabled?: boolean;
  onChange: (value: string) => void;
  onNote: (value: string) => void;
}) {
  const legacy = value !== "" && !EXEMPTION_CODES.has(value);
  return (
    <>
      <label>
        Muafiyet gerekçesi
        <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
          <option value="">Muaf değil</option>
          {legacy ? <option value={value}>{label ?? "Diğer (eski kayıt): " + value}</option> : null}
          {options.map(([code, text]) => <option key={code} value={code}>{text}</option>)}
        </select>
      </label>
      {legacy ? <p className="glass-muted">Eski serbest metin kayıt korunuyor. Değiştirmek için listeden seçin.</p> : null}
      {value === "other" ? (
        <label>
          Açıklama (zorunlu)
          <textarea value={note} maxLength={500} required disabled={disabled} onChange={(event) => onNote(event.target.value)} />
        </label>
      ) : null}
    </>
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
