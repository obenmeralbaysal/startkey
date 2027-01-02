"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  isManager,

  canVerify,
  roleOf,
} from "@/components/portal/office/access";
import { OfficeError, officeCall, one, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { OfficeDashboard } from "@/components/portal/office/dashboard";
import { PortfolioList } from "@/components/portal/office/portfolio-list";
import { Matches } from "@/components/portal/office/matches";
import { TurnoverInvoiceForm } from "@/components/portal/office/turnover-invoice";
import { OfficeDuesView } from "@/components/portal/dues";
import { useOffice } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";
import { hasWatermarkedMedia, mediaThumb, portfolioMedia, WatermarkBanner } from "@/components/portal/office/watermark";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { missingFieldsMessage, revealMissingFieldSoon } from "@/lib/missing-fields";
import {
  carryAttributeValues,
  draftAttributeBody,
  draftAttributeDefinitions,
  draftChoices,
  draftInputKind,
  draftOptionalDefinitions,
  draftRequiredAttributeIds,
  missingDraftAttributes,
  missingDraftMessage,
  replacedAttributes,
  type DraftDefinition,
} from "@/lib/draft-attributes";
import {
  portfolioCode,
  portfolioConsultant,
  portfolioPrice,
  portfolioPrimaryKind,
  portfolioRent,
  portfolioSwatch,
  portfolioTitle,
  rowTab,
  type PortfolioPrimaryKind,
} from "@/lib/portfolio-list";
import { moneyText } from "@/lib/portfolio-detail";
import { readShowcaseUrl } from "@/lib/portfolio-extras-p7";
import { canClosePortfolio, canShareShowcase, PORTFOLIO_DENIED, portfolioAccessDenied } from "@/lib/portfolio-permissions";
import {
  isListedFlag,
  listingButton,
  listingErrorMessage,
  listingStatusLabel,
  listingSuccessMessage,
  listingView,
} from "@/lib/listing-publish";
import { readPublishDecision, showcaseDecisionFromPayload, showcaseLinkEnabled, showcaseLinkReason } from "@/lib/publish-decision";
import { officeSectionDenied, withLang } from "@/lib/portal-ux";
import {
  type ContactOption,
  contactOptions,
  filterContacts,
  flattenCategories,
  manualDraftBody,
  manualDraftIssues,
  preferCategoryTree,
  recordId,
  type ManualField,
} from "@/lib/manual-listing";
import {
  classifySahibindenImportFailure,
  importedDraftFields,
  importStillRunning,
  parseSahibindenListing,
  pendingImportToken,
  portfolioDraftFromImport,
  SAHIBINDEN_IMPORT_ERROR_TEXT,
  type PortfolioImportDraft,
  type SahibindenImportError,
} from "@/lib/sahibinden-listing";
import {
  activationDocsExempt,
  activationRules,
  complianceSubmitBody,
  isPackageLimit,
  isUltraQuickDraft,
  missingRequired,
  submitNotice,
  ultraQuickBody,
  type QuickRule,
} from "@/lib/quick-publish";

import { CategoryPick } from "@/components/portal/office/category-pick";
import { AttributeChoices } from "@/components/portal/office/attribute-choices";
import { VoiceDraft } from "@/components/portal/office/voice-draft";
import { contactName, firstSheet, pickedText, seededPerson, voicePerson, withPicked, type PersonSheet, type VoicePerson } from "@/lib/voice-contact";
import { PublishFactsPanel } from "@/components/portal/office/publish-facts";
import { DetailGallery, DetailInfo, DetailNav } from "@/components/portal/office/portfolio-detail";
import { DetailClosings, DetailDocuments, DetailHistory, DetailMatches, DetailSeekers, DetailTasks, DetailVisits } from "@/components/portal/office/portfolio-detail/records";
import { LocationBlock } from "@/components/portal/office/portfolio-detail/info";
import { ExternalListingsBlock } from "@/components/portal/office/portfolio-detail/external-listings";
import { EditSheet } from "@/components/portal/office/portfolio-detail/edit-sheet";
import { AppointmentDialog, DetailBreadcrumb, DetailHeader, DetailMobileBar, DetailSidePanel, type AppointmentContact } from "@/components/portal/office/portfolio-detail/layout";
import detailStyles from "@/components/portal/office/portfolio-detail/portfolio-detail.module.css";
import { MatchesModal } from "@/components/portal/office/portfolio-list-parts/dialogs";
import { detailEditable } from "@/lib/portfolio-detail";
import { isPortfolioCreator } from "@/lib/portfolio-permissions";
import { Form, SimpleList, useData } from "@/components/portal/office/work-shared";
import { Calendar } from "@/components/portal/office/screens/calendar";
import { Collaborations, Lease } from "@/components/portal/office/screens/collaborations";
import { ContactPick } from "@/components/portal/office/screens/customers/ContactPick";
import { ContactDetail, ContactForm, ContactList } from "@/components/portal/office/screens/contacts";
import { DemandScreen } from "@/components/portal/office/screens/demands";
import { OFFICE_SCREENS } from "@/components/portal/office/screens/registry";
import { ReportsHub } from "@/components/portal/office/screens/reports";
import { BranchList, Settings } from "@/components/portal/office/screens/settings";
import { EidsOptions } from "@/components/portal/reos-portfolios/EidsOptions";
import { completionEidsBody, eidsHidden } from "@/components/portal/reos-portfolios/eids-fields";
import { OptionalAttributes } from "@/components/portal/reos-portfolios/OptionalAttributes";
import { canRequestPublication, isoToTurkishDate, missingRuleLabels, portfolioAction, portfolioActionPath, type PortfolioAction } from "@/lib/portfolio-actions";
import { DocumentPicker, Labeled, TurkishDateField } from "@/components/portal/office/portfolio-actions/fields";
import { MediaManager } from "@/components/portal/office/portfolio-actions/media";
import { ClosingReview } from "@/components/portal/office/portfolio-actions/review";
import { actionText } from "@/components/portal/office/portfolio-actions/copy";
import { ButtonLink } from "@/components/portal/ui";
import actionStyles from "@/components/portal/office/portfolio-actions/actions.module.css";

export function OfficeWork({ parts, tab = "" }: { parts: string[]; tab?: string }) {
  const { office, locale } = useOffice();
  const [head, id] = parts;
  if (officeSectionDenied(parts, roleOf(office), office)) {
    return (
      <section className="glass-card">
        <p>{PORTAL_UX_COPY[locale].denied}</p>
      </section>
    );
  }
  if (!head) return <OfficeDashboard />;
  const RegisteredScreen = OFFICE_SCREENS[head];
  if (RegisteredScreen) return <RegisteredScreen parts={parts} tab={tab} />;
  if (head === "contacts") return id === "new" ? <ContactForm /> : id ? <ContactDetail id={id} /> : <ContactList />;
  if (head === "listings") return <PortfolioList />;
  if (head === "portfolios") {
    if (id === "new") return <PortfolioNew step={parts[2]} />;
    if (!id) return <PortfolioList />;
    const action = portfolioAction(parts);
    return <PortfolioDetail key={id + ":" + (action ?? "detail")} id={id} action={action} />;
  }
  if (head === "demands") return <DemandScreen id={id} action={parts[2]} />;
  if (head === "matches") return <Matches />;
  if (head === "calendar") return <Calendar />;
  if (head === "earnings") return <section className="glass-card"><p>{PORTAL_UX_COPY[locale].denied}</p></section>;
  if (head === "reports") return roleOf(office) === "agent" ? <SimpleList title={PORTAL_UX_COPY[locale].performance} path="reports/closings" /> : <ReportsHub parts={parts} tab={tab} />;
  if (head === "collaborations") return <Collaborations />;
  if (head === "turnover") return <TurnoverInvoiceForm />;
  if (head === "aidat") return <OfficeDuesView />;
  if (head === "lease") return <Lease />;
  if (head === "branches") return <BranchList />;
  if (head === "settings") return <Settings parts={parts.slice(1)} />;
  return <p className="glass-muted">Bu bölüm yok.</p>;
}

function PortfolioNew({ step }: { step?: string }) {
  const { locale } = useOffice();
  const [linkOpen, setLinkOpen] = useState(false);
  const [imported, setImported] = useState<PortfolioImportDraft | null>(null);
  const manual = PORTAL_UX_COPY[locale].manual;
  if (step === "manual") return <PortfolioForm />;
  if (step === "voice") return <PortfolioVoice />;
  if (step === "sahibinden") return <SahibindenImport />;
  if (step === "quick") return <PortfolioQuick />;
  if (step) return <p className="glass-muted">Bu bölüm yok.</p>;
  if (imported) return <PortfolioForm draft={imported} onChoices={() => setImported(null)} />;
  return (
    <section className="glass-card" data-screen="portfolio-new">
      <h2>{manual.title}</h2>
      <p className="glass-muted">{manual.prompt}</p>
      <div className="portfolio-choice-grid">
        <Link className="portfolio-choice" href={withLang("/portal/office/portfolios/new/manual", locale)} data-choice="manual">
          <span className="portfolio-choice-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28">
              <path d="M4 20h4l10.5-10.5-4-4L4 16v4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M13 6.5l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            <strong>{manual.detailed}</strong>
            <small>{manual.detailedHint}</small>
          </span>
        </Link>
        <Link className="portfolio-choice" href={withLang("/portal/office/portfolios/new/voice", locale)} data-choice="voice">
          <span className="portfolio-choice-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28">
              <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M6 11a6 6 0 0 0 12 0M12 17v4M8 21h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            <strong>{manual.voice}</strong>
            <small>{manual.voiceHint}</small>
          </span>
        </Link>
        <button className="portfolio-choice" type="button" data-choice="sahibinden" aria-haspopup="dialog" onClick={() => setLinkOpen(true)}>
          <span className="portfolio-choice-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28">
              <path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span>
            <strong>{manual.sahibinden}</strong>
            <small>{manual.sahibindenHint}</small>
          </span>
        </button>
      </div>
      <Sheet open={linkOpen} title={manual.sahibinden} onClose={() => setLinkOpen(false)}>
        <SahibindenLinkForm onDraft={(next) => { setLinkOpen(false); setImported(next); }} />
      </Sheet>
    </section>
  );
}

function PortfolioVoice() {
  const [spoken, setSpoken] = useState<{ draft: PortfolioImportDraft; person: VoicePerson } | null>(null);
  // Ses paneli kalır: bırakınca kesin metin ekranda görünür ve düzeltilebilir.
  return (
    <>
      <VoiceDraft kind="portfolio" onResolved={(resolved) => setSpoken({ draft: portfolioDraftFromImport({ data: resolved }), person: voicePerson("portfolio", resolved) })} />
      {spoken ? <PortfolioForm key={spoken.draft.title + spoken.draft.price + spoken.draft.neighborhoodId + JSON.stringify(spoken.person)} draft={spoken.draft} person={spoken.person} /> : null}
    </>
  );
}

function complianceForm(body: { stage: "activate"; items: Record<string, { value: string }> }, rules: readonly QuickRule[], files: Record<number, File | null>): FormData {
  const form = new FormData();
  form.append("stage", body.stage);
  for (const [ruleId, item] of Object.entries(body.items)) {
    form.append(`items[${ruleId}][value]`, item.value);
  }
  for (const rule of rules) {
    const file = files[rule.id];
    if (rule.inputType === "file" && file instanceof File) {
      form.append(`items[${rule.id}][file]`, file);
    }
  }
  return form;
}

function PortfolioQuick() {
  const { officeId, office, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale].quickPublish;
  const manual = PORTAL_UX_COPY[locale].manual;
  const rulesPayload = useData("office/compliance-rules?stage=activate");
  const loaded = rulesPayload.data !== undefined && rulesPayload.data !== null;
  const rules = activationRules(rulesPayload.data);
  const exempt = activationDocsExempt(office);
  const [values, setValues] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [listingType, setListingType] = useState("");
  const [currency, setCurrency] = useState("");
  const [missingRuleIds, setMissingRuleIds] = useState<number[]>([]);
  const quickForm = useRef<HTMLFormElement>(null);
  const [createdId, setCreatedId] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);

  function fileFlags(): Record<number, boolean> {
    const flags: Record<number, boolean> = {};
    for (const [id, file] of Object.entries(files)) {
      flags[Number(id)] = file instanceof File;
    }
    return flags;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded || pending) {
      return;
    }
    const missingRules = missingRequired(rules, values, fileFlags(), exempt);
    if (missingRules.length > 0) {
      setMissingRuleIds(missingRules.map((rule) => rule.id));
      notice(missingFieldsMessage(missingRules.map((rule) => rule.label), exempt ? "Eksik zorunlu evraklar" : "Eksik zorunlu alanlar"));
      revealMissingFieldSoon(quickForm.current, '[data-rule="' + missingRules[0].id + '"]');
      return;
    }
    setMissingRuleIds([]);
    notice(copy.confirmToast);
    setConfirmOpen(true);
  }

  async function send() {
    setConfirmOpen(false);
    setPending(true);
    try {
      let id = createdId;
      if (!id) {
        const created = await officeCall("portfolios/ultra-quick", officeId, {
          method: "POST",
          body: ultraQuickBody({ type: listingType, currency }),
        });
        id = String(one(created)?.id ?? "");
        if (!id) {
          notice(copy.failed);
          return;
        }
        setCreatedId(id);
      }
      const body = complianceSubmitBody(rules, values);
      const attached = rules.some((rule) => rule.inputType === "file" && files[rule.id] instanceof File);
      const payload = attached
        ? await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", form: complianceForm(body, rules, files) })
        : await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", body });
      notice(submitNotice(payload, { pending: copy.pending, saved: copy.saved }));
      window.location.href = `/portal/office/portfolios/${id}`;
    } catch (error) {
      if (error instanceof OfficeError && isPackageLimit(error)) {
        notice(error.message);
        return;
      }
      notice(`Hata: ${error instanceof Error ? error.message : copy.failed}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="glass-card" data-screen="portfolio-quick" data-exempt={exempt ? "true" : "false"}>
      <h2>{copy.title}</h2>
      <p className="glass-muted">{copy.lead}</p>
      <form ref={quickForm} className="glass-form" aria-busy={!loaded || pending} onSubmit={onSubmit}>
        <select value={listingType} aria-label={copy.type} onChange={(event) => setListingType(event.target.value)}>
          <option value="">{copy.typeEmpty}</option>
          <option value="sale">{manual.sale}</option>
          <option value="rent">{manual.rent}</option>
        </select>
        <input value={currency} maxLength={8} placeholder={copy.currency} aria-label={copy.currency} onChange={(event) => setCurrency(event.target.value)} />
        <h3>{copy.section}</h3>
        {loaded && rules.length === 0 ? <p className="glass-muted" data-rules="empty">{copy.empty}</p> : null}
        {exempt ? <p className="glass-notice" data-tone="info">{copy.exempt}</p> : null}
        {rules.map((rule) => {
          if (rule.inputType === "file") {
            return (
              <label key={rule.id} data-rule={rule.id} data-missing={missingRuleIds.includes(rule.id) || undefined}>
                {rule.label}
                <input type="file" aria-invalid={missingRuleIds.includes(rule.id) || undefined} accept="image/*,application/pdf" onChange={(event) => setFiles((current) => ({ ...current, [rule.id]: event.target.files?.[0] ?? null }))} />
              </label>
            );
          }
          if (rule.inputType === "checkbox") {
            return (
              <label key={rule.id} data-rule={rule.id} data-missing={missingRuleIds.includes(rule.id) || undefined}>
                <input type="checkbox" aria-invalid={missingRuleIds.includes(rule.id) || undefined} checked={values[rule.id] === "1"} onChange={(event) => setValues((current) => ({ ...current, [rule.id]: event.target.checked ? "1" : "" }))} />
                {rule.label}
              </label>
            );
          }
          return (
            <input
              key={rule.id}
              data-rule={rule.id}
              aria-invalid={missingRuleIds.includes(rule.id) || undefined}
              type={rule.inputType === "date" ? "date" : rule.inputType === "number" ? "number" : "text"}
              placeholder={rule.label}
              aria-label={rule.label}
              value={values[rule.id] ?? ""}
              onChange={(event) => setValues((current) => ({ ...current, [rule.id]: event.target.value }))}
            />
          );
        })}
        <div className="glass-actions">
          <button className="glass-btn" type="submit" disabled={!loaded || pending}>{copy.submit}</button>
        </div>
      </form>
      <Sheet open={confirmOpen} onClose={() => { setConfirmOpen(false); notice(copy.cancelToast); }} className="glass-confirm">
        <h2>{copy.confirmTitle}</h2>
        <p>{copy.confirmBody}</p>
        <div className="glass-actions">
          <button className="glass-btn-lite" type="button" onClick={() => { setConfirmOpen(false); notice(copy.cancelToast); }}>{copy.cancel}</button>
          <button className="glass-btn" type="button" disabled={pending} onClick={() => { notice(copy.submit); void send(); }}>{copy.submit}</button>
        </div>
      </Sheet>
      <Link className="glass-link" href={withLang("/portal/office/portfolios/new", locale)} onClick={() => notice(manual.backToast)}>{manual.choices}</Link>
    </section>
  );
}

const IMPORT_POLL_MS = 3_000;
const IMPORT_WAIT_MS = 150_000;

function SahibindenImport() {
  const [draft, setDraft] = useState<PortfolioImportDraft | null>(null);
  if (draft) return <PortfolioForm draft={draft} />;
  return (
    <section className="glass-card" data-screen="sahibinden-import">
      <h2>Sahibinden linkiyle</h2>
      <SahibindenLinkForm onDraft={setDraft} />
      <Link className="glass-link" href="/portal/office/portfolios/new">Seçenekler</Link>
    </section>
  );
}

function SahibindenLinkForm({ onDraft }: { onDraft: (draft: PortfolioImportDraft) => void }) {
  const { officeId, notice } = useOffice();
  const open = useRef(true);
  const [error, setError] = useState<SahibindenImportError | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  async function readListing(raw: string) {
    const parsed = parseSahibindenListing(raw);
    if (!parsed.ok) {
      setError("invalid");
      return;
    }
    setError(null);
    setPending(true);
    try {
      // Reading the page can outlast a proxied request, so the result is collected separately.
      let payload = await officeCall("portfolios/import/sahibinden", officeId, { method: "POST", body: { url: parsed.url, async: true } });
      const token = pendingImportToken(payload);
      const deadline = Date.now() + IMPORT_WAIT_MS;
      while (importStillRunning(payload)) {
        if (!token || Date.now() > deadline) throw new Error("");
        await new Promise((done) => window.setTimeout(done, IMPORT_POLL_MS));
        // The window was closed while the listing was being read.
        if (!open.current) return;
        payload = await officeCall(`portfolios/import/sahibinden/${token}`, officeId);
      }
      if (!open.current) return;
      onDraft(portfolioDraftFromImport(payload));
      notice("İlan okundu. Alanları kontrol edip kaydedin.");
    } catch (caught) {
      const status = caught instanceof OfficeError ? caught.status : 0;
      const message = caught instanceof Error ? caught.message : "";
      setError(classifySahibindenImportFailure(status, message));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="glass-form" aria-busy={pending} data-loading={pending ? "true" : "false"} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      readListing(String(form.get("url") ?? "")).catch(() => setError("upstream"));
    }}>
      <input name="url" placeholder="sahibinden.com ilan adresi veya ilan numarası" aria-label="Sahibinden ilan adresi veya ilan numarası" style={{ gridColumn: "1 / -1" }} required aria-invalid={error ? true : undefined} disabled={pending} />
      {error ? <p className="glass-notice" data-tone="error" role="alert" data-error={error}>{SAHIBINDEN_IMPORT_ERROR_TEXT[error]}</p> : null}
      <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Okunuyor" : "Formu doldur"}</button>
      {pending ? <p className="glass-muted" role="status">İlan sayfası okunuyor. Bu işlem bir iki dakika sürebilir.</p> : null}
    </form>
  );
}

function PortfolioForm({ draft, onChoices, person = seededPerson(draft?.owner ?? { firstName: "", lastName: "", phone: "" }) }: { draft?: PortfolioImportDraft | null; onChoices?: () => void; person?: VoicePerson }) {
  const { officeId, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const manual = copy.manual;
  const contacts = useData("contacts?limit=100");
  const tree = useData("categories/tree");
  const treeReady = tree.data !== undefined;
  const useTree = treeReady && preferCategoryTree(tree.data);
  const categories = useData(treeReady && !useTree ? "categories" : "");
  const cities = useData("locations/cities");
  const [step, setStep] = useState<1 | 2>(1);
  const [portfolioId, setPortfolioId] = useState("");
  const [pending, setPending] = useState(false);
  const [invalidFields, setInvalidFields] = useState<ManualField[]>([]);
  const [missingAttributeIds, setMissingAttributeIds] = useState<number[]>([]);
  const manualForm = useRef<HTMLDivElement>(null);
  const invalid = invalidFields[0] ?? null;
  const setInvalid = (field: ManualField | null) => setInvalidFields(field ? [field] : []);
  const [title, setTitle] = useState(draft?.title ?? "");
  const [contactId, setContactId] = useState(draft?.contactId ?? "");
  const [picked, setPicked] = useState<ContactOption | null>(person.match);
  const [contactQuery, setContactQuery] = useState(person.match ? contactName(person.match) : "");
  // Kişi kartındaki «Portföy» düğmesi kişiyi ?contact_id= ile getirir.
  useEffect(() => {
    if (draft?.contactId) return;
    const fromQuery = new URLSearchParams(window.location.search).get("contact_id") ?? "";
    if (!/^[1-9]\d*$/.test(fromQuery)) return;
    setContactId(fromQuery);
    officeCall("contacts/" + fromQuery, officeId).then((payload) => {
      const option = contactOptions({ contacts: [one(payload)].filter(Boolean) })[0];
      if (!option) return;
      setPicked(option);
      setContactQuery(option.label);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [personSheet, setPersonSheet] = useState<PersonSheet>(() => firstSheet(person));
  const [categoryId, setCategoryId] = useState(draft?.categoryId ?? "");
  // Yeni kategorinin özellikleri gelene kadar eski kategorinin tanımları burada durur.
  const [categoryChange, setCategoryChange] = useState<{ from: OfficeRecord[]; attributes: unknown; requirements: unknown } | null>(null);
  const savedDraft = useRef<{ body: string; attributeIds: string[] } | null>(null);
  const [type, setType] = useState(draft?.type ?? "sale");
  const [price, setPrice] = useState(draft?.price ?? "");
  const [city, setCity] = useState(draft?.cityId ?? "");
  const [district, setDistrict] = useState(draft?.districtId ?? "");
  const [neighborhood, setNeighborhood] = useState(draft?.neighborhoodId ?? "");
  const districts = useData(city ? `locations/districts?city_id=${city}` : "");
  const neighborhoods = useData(district ? `locations/neighborhoods?district_id=${district}` : "");
  const categoryNumber = Number(categoryId) || 0;
  const attributeDefs = useData(categoryNumber > 0 ? `categories/${categoryNumber}/attributes?type=${type}&include_inherited=1` : "");
  const requirementDefs = useData(categoryNumber > 0 ? `portfolio-field-requirements?category_id=${categoryNumber}&type=${type}` : "");
  const [attributeValues, setAttributeValues] = useState<Record<number, string>>(draft?.attributes ?? {});
  // Zorunluluk listesi alınamazsa özellikler yine görünür; zorunlu olanı Reonix denetler.
  const requirementData = categoryChange && requirementDefs.data === categoryChange.requirements ? undefined : requirementDefs.data;
  const definitionsArrived = attributeDefs.data !== undefined && (!categoryChange || attributeDefs.data !== categoryChange.attributes);
  const attributesReady = categoryNumber > 0 && definitionsArrived && (requirementData !== undefined || requirementDefs.failed);
  useEffect(() => {
    if (!categoryChange || !attributesReady) return;
    setAttributeValues((current) => carryAttributeValues(categoryChange.from, rows(attributeDefs.data), current));
    setCategoryChange(null);
  }, [categoryChange, attributesReady, attributeDefs.data]);
  function pickCategory(id: string) {
    setInvalidFields((current) => current.filter((field) => field !== "category"));
    if (id === categoryId) return;
    setCategoryChange((current) => ({ from: current ? current.from : rows(attributeDefs.data), attributes: attributeDefs.data, requirements: requirementDefs.data }));
    setMissingAttributeIds([]);
    setCategoryId(id);
  }
  const draftAttributes = attributesReady
    ? draftAttributeDefinitions(rows(attributeDefs.data), draftRequiredAttributeIds(requirementData), type, officeId)
    : [];
  const optionalAttributes = attributesReady ? draftOptionalDefinitions(rows(attributeDefs.data), draftAttributes, type, officeId, attributeValues) : [];
  const formAttributes = [...draftAttributes, ...optionalAttributes];
  const formAttributeIds = new Set(formAttributes.map((definition) => String(definition.id)));
  const imported = Object.fromEntries(Object.entries(draft && draft.categoryId === categoryId ? draft.attributes : {}).filter(([id]) => !formAttributeIds.has(id)));
  const importedRows = rows(attributeDefs.data)
    .filter((definition) => imported[String(definition.id)])
    .map((definition) => ({ id: String(definition.id), label: text(definition, ["label", "name"]), value: importedValue(imported[String(definition.id)]) }));
  function setAttribute(id: number, value: string) {
    setAttributeValues((current) => ({ ...current, [id]: value }));
    setMissingAttributeIds((current) => current.filter((item) => item !== id));
  }
  const people = withPicked(contactOptions(contacts.data), picked);
  const shownPeople = filterContacts(people, contactQuery);
  const categorySource = useTree ? tree.data : categories.data;
  const categoryReady = useTree || categories.data !== undefined;
  const categoryRows = categoryReady && categorySource != null ? flattenCategories(categorySource) : [];
  const draftInput = { contactId, categoryId, type, price, cityId: city, districtId: district, neighborhoodId: neighborhood, title };

  const fieldLabels: Record<ManualField, string> = {
    contact: manual.owner,
    category: manual.category,
    type: manual.sale + " / " + manual.rent,
    price: manual.price,
    city: manual.city,
    district: manual.district,
    neighborhood: manual.neighborhood,
  };
  const fieldSelectors: Record<ManualField, string> = {
    contact: '[name="contact_query"]',
    category: '[name="category_query"]',
    type: '[name="type"]',
    price: '[name="price"]',
    city: '[name="city_id"]',
    district: '[name="district_id"]',
    neighborhood: '[name="neighborhood_id"]',
  };

  function markIssues(issues: ManualField[]) {
    setInvalidFields(issues);
    setMissingAttributeIds([]);
    if (issues.length === 0) return;
    const onlyPrice = issues.length === 1 && issues[0] === "price" && price.trim() !== "";
    notice(onlyPrice ? manual.priceInvalid : missingFieldsMessage(issues.map((field) => fieldLabels[field])));
    revealMissingFieldSoon(manualForm.current, fieldSelectors[issues[0]]);
  }

  function mark(field: ManualField | null) {
    markIssues(field ? [field] : []);
  }

  async function createDraft(): Promise<string> {
    const body = manualDraftBody(draftInput);
    if (!body) {
      markIssues(manualDraftIssues(draftInput));
      return "";
    }
    const missingAttributes = missingDraftAttributes(draftAttributes, attributeValues);
    if (missingAttributes.length > 0) {
      setMissingAttributeIds(missingAttributes.map((definition) => Number(definition.id)));
      notice(missingFieldsMessage(missingAttributes.map((definition) => String(definition.label ?? definition.name ?? "Alan")), "Eksik zorunlu özellikler"));
      revealMissingFieldSoon(manualForm.current, '[name="attributes[' + Number(missingAttributes[0].id) + ']"]');
      return "";
    }
    setMissingAttributeIds([]);
    if (categoryNumber > 0 && !attributesReady && !attributeDefs.failed) {
      notice("Kategori özellikleri yükleniyor. Birkaç saniye sonra yeniden deneyin.");
      return "";
    }
    const attributes = { ...imported, ...draftAttributeBody(formAttributes, attributeValues) };
    const snapshot = JSON.stringify({ body, attributes });
    // Geri dönülüp düzeltilen taslak ikinci kez açılmaz, var olan kayıt güncellenir.
    if (portfolioId) {
      const saved = savedDraft.current;
      if (saved?.body === snapshot) return portfolioId;
      const changes = Object.fromEntries(Object.entries(body).filter(([, value]) => value !== null));
      await officeCall(`portfolios/${portfolioId}`, officeId, { method: "PUT", body: { ...changes, attributes: replacedAttributes(saved?.attributeIds ?? [], attributes) } });
      savedDraft.current = { body: snapshot, attributeIds: Object.keys(attributes) };
      return portfolioId;
    }
    const payload = await officeCall("portfolios/quick", officeId, {
      method: "POST",
      body: { ...(draft ? importedDraftFields(draft) : {}), ...body, ...(Object.keys(attributes).length > 0 ? { attributes } : {}) },
    });
    const id = recordId(payload);
    if (!id) {
      notice(manual.missing);
      return "";
    }
    setPortfolioId(id);
    savedDraft.current = { body: snapshot, attributeIds: Object.keys(attributes) };
    setInvalid(null);
    if (draft && draft.imageUrls.length > 0) {
      await officeCall(`portfolios/${id}/media/import-urls`, officeId, { method: "POST", body: { urls: draft.imageUrls } })
        .catch(() => notice("Portföy kaydedildi ancak ilan fotoğrafları alınamadı."));
    }
    return id;
  }

  async function saveDraft() {
    if (pending) return;
    if (manualDraftIssues(draftInput).length > 0) {
      markIssues(manualDraftIssues(draftInput));
      return;
    }
    setPending(true);
    try {
      const id = await createDraft();
      if (!id) return;
      notice(manual.draftSaved);
      window.location.href = withLang(`/portal/office/portfolios/${id}`, locale);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : manual.missing}`);
    } finally {
      setPending(false);
    }
  }

  async function nextStep() {
    if (pending) return;
    if (manualDraftIssues(draftInput).length > 0) {
      markIssues(manualDraftIssues(draftInput));
      return;
    }
    setPending(true);
    try {
      const id = await createDraft();
      if (!id) return;
      notice(portfolioId ? manual.next : manual.draftSaved);
      setStep(2);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : manual.missing}`);
    } finally {
      setPending(false);
    }
  }

  function pickPerson(row: ContactOption) {
    setPicked(row);
    setContactId(row.id);
    setContactQuery(contactName(row));
    if (invalidFields.includes("contact")) setInvalid(null);
    contacts.reload();
  }

  async function finish() {
    if (!portfolioId || pending) return;
    setPending(true);
    try {
      const trimmed = title.trim();
      if (trimmed) {
        await officeCall(`portfolios/${portfolioId}`, officeId, { method: "PUT", body: { title: trimmed } });
      }
      notice(manual.saved);
      window.location.href = withLang(`/portal/office/portfolios/${portfolioId}`, locale);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : manual.missing}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="glass-card" data-screen="portfolio-manual" data-wizard-step={step}>
      <h2>{manual.title}</h2>
      <ol className="manual-steps">
        <li data-step="1" aria-current={step === 1 ? "step" : undefined}>{manual.step1}</li>
        <li data-step="2" aria-current={step === 2 ? "step" : undefined}>{manual.step2}</li>
      </ol>
      {step === 1 ? (
        <div ref={manualForm} data-screen="portfolio-manual-step-1">
          <label className="manual-pick">
            {manual.owner}
            <input
              name="contact_query"
              placeholder={manual.ownerSearch}
              value={contactQuery}
              aria-invalid={invalidFields.includes("contact") || undefined}
              onChange={(event) => { setContactQuery(event.target.value); if (invalidFields.includes("contact")) setInvalid(null); }}
            />
          </label>
          {person.match && contactId === person.match.id ? <p className="glass-muted" role="status" data-voice-contact="matched">{pickedText(person.match)}</p> : null}
          <ul className="manual-results" data-list="contacts">
            {shownPeople.map((row) => (
              <li key={row.id}>
                <button type="button" aria-selected={contactId === row.id} onClick={() => { setContactId(row.id); setContactQuery(row.label); setInvalidFields((current) => current.filter((field) => field !== "contact")); notice(manual.owner); }}>
                  {row.label}
                </button>
              </li>
            ))}
          </ul>
          <button className="glass-btn-lite" type="button" onClick={() => setPersonSheet("new")}>+ {manual.newPerson}</button>
          <ContactPick person={person} sheet={personSheet} onSheet={setPersonSheet} onPick={pickPerson} />
          <CategoryPick
            options={categoryRows}
            ready={categoryReady}
            value={categoryId}
            invalid={invalidFields.includes("category")}
            copy={manual}
            onPick={pickCategory}
            onEdit={() => setInvalidFields((current) => current.filter((field) => field !== "category"))}
          />
          <select name="type" required value={type} aria-invalid={invalidFields.includes("type") || undefined} onChange={(event) => setType(event.target.value === "rent" ? "rent" : "sale")}>
            <option value="sale">{manual.sale}</option>
            <option value="rent">{manual.rent}</option>
          </select>
          <input name="price" inputMode="decimal" placeholder={manual.price} required value={price} aria-invalid={invalidFields.includes("price") || undefined} onChange={(event) => { setPrice(event.target.value); setInvalidFields((current) => current.filter((field) => field !== "price")); }} />
          <select name="city_id" required value={city} aria-invalid={invalidFields.includes("city") || undefined} onChange={(event) => { setCity(event.target.value); setDistrict(""); setNeighborhood(""); setInvalidFields((current) => current.filter((field) => field !== "city")); }}>
            <option value="">{manual.city}</option>
            {rows(cities.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
          <select name="district_id" required value={district} aria-invalid={invalidFields.includes("district") || undefined} onChange={(event) => { setDistrict(event.target.value); setNeighborhood(""); setInvalidFields((current) => current.filter((field) => field !== "district")); }}>
            <option value="">{manual.district}</option>
            {rows(districts.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
          <select name="neighborhood_id" required value={neighborhood} aria-invalid={invalidFields.includes("neighborhood") || undefined} onChange={(event) => { setNeighborhood(event.target.value); setInvalidFields((current) => current.filter((field) => field !== "neighborhood")); }}>
            <option value="">{manual.neighborhood}</option>
            {rows(neighborhoods.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
          {draftAttributes.length > 0 ? (
            <fieldset className="manual-draft-attributes" data-screen="portfolio-manual-draft-attributes">
              <legend>Zorunlu özellikler</legend>
              {draftAttributes.map((definition) => (
                <DraftAttributeField
                  key={Number(definition.id)}
                  definition={definition}
                  value={attributeValues[Number(definition.id)] ?? ""}
                  missing={missingAttributeIds.includes(Number(definition.id))}
                  onChange={setAttribute}
                />
              ))}
            </fieldset>
          ) : null}
          {categoryNumber > 0 && attributeDefs.failed ? (
            <div className="glass-notice" data-tone="error" role="alert">
              Kategori özellikleri alınamadı. <button className="glass-btn-lite" type="button" onClick={attributeDefs.reload}>Yeniden dene</button>
            </div>
          ) : categoryNumber > 0 && !attributesReady ? <p className="glass-muted" role="status">Özellikler yükleniyor…</p> : null}
          {attributesReady && formAttributes.length === 0 ? <p className="glass-muted" role="status">Bu kategoride özellik tanımlı değil. Kat, bina yaşı gibi alanlar için Daire, Villa veya Arsa türü gibi bir alt kategori seçin.</p> : null}
          {optionalAttributes.length > 0 ? (
            <fieldset className="manual-draft-attributes" data-screen="portfolio-manual-attributes">
              <legend>Özellikler (isteğe bağlı)</legend>
              <div className="manual-attribute-grid">
                {optionalAttributes.map((definition) => (
                  <DraftAttributeField key={Number(definition.id)} definition={definition} required={false} value={attributeValues[Number(definition.id)] ?? ""} onChange={setAttribute} />
                ))}
              </div>
            </fieldset>
          ) : null}
          {draft ? <ImportedDetails draft={draft} rows={importedRows} /> : null}
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" disabled={pending} onClick={() => { saveDraft().catch(() => notice(manual.missing)); }}>{manual.saveDraft}</button>
            <button className="glass-btn" type="button" disabled={pending} onClick={() => { nextStep().catch(() => notice(manual.missing)); }}>{manual.next}</button>
          </div>
        </div>
      ) : (
        <div data-screen="portfolio-manual-step-2">
          <input name="title" placeholder={manual.listingTitle} value={title} onChange={(event) => setTitle(event.target.value)} />
          {portfolioId ? <div className="glass-section" data-screen="office-photo-open">
            <h3>Portföy görselleri</h3>
            <MediaManager id={portfolioId} portfolio={{}} editable onSaved={() => undefined} />
          </div> : null}
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={() => { setStep(1); notice(manual.backToast); }}>{manual.back}</button>
            <button className="glass-btn" type="button" disabled={pending} onClick={() => { finish().catch(() => notice(manual.missing)); }}>{manual.finish}</button>
          </div>
        </div>
      )}
      <Link className="glass-link" href={withLang("/portal/office/portfolios/new", locale)} onClick={onChoices}>{manual.choices}</Link>
    </section>
  );
}

function importedValue(value: string): string {
  const choices = value.startsWith("[") ? draftChoices(value) : [];
  if (choices.length > 0) return choices.join(", ");
  if (value === "true" || value === "false") return value === "true" ? "Evet" : "Hayır";
  return value;
}

/** What the listing or the speech supplied beyond the form fields. Saved with the draft. */
function ImportedDetails({ draft, rows: details }: { draft: PortfolioImportDraft; rows: { id: string; label: string; value: string }[] }) {
  if (!draft.duplicateOf && !draft.description && !draft.currency && details.length === 0 && draft.imageUrls.length === 0) return null;
  return (
    <section data-screen="portfolio-imported-details">
      <h3>Taslakla kaydedilecek diğer bilgiler</h3>
      {draft.duplicateOf ? <p className="glass-notice" role="status">Bu ilan ofisinizde zaten kayıtlı. <Link className="glass-link" href={`/portal/office/portfolios/${draft.duplicateOf}`}>Mevcut portföyü aç</Link></p> : null}
      <ul>
        {draft.title ? <li>Başlık: {draft.title}</li> : null}
        {draft.currency ? <li>Para birimi: {draft.currency}</li> : null}
        {details.map((row) => <li key={row.id}>{row.label}: {row.value}</li>)}
        {draft.imageUrls.length > 0 ? <li>Fotoğraf: {draft.imageUrls.length} adet</li> : null}
      </ul>
      {draft.description ? <p style={{ whiteSpace: "pre-line" }}>{draft.description}</p> : null}
    </section>
  );
}

function DraftAttributeField({ definition, value, onChange, missing = false, required = true }: { definition: DraftDefinition; value: string; onChange: (id: number, value: string) => void; missing?: boolean; required?: boolean }) {
  const id = Number(definition.id);
  const label = `${String(definition.label ?? definition.name ?? "Alan")}${required ? " *" : ""}`;
  const kind = draftInputKind(definition);
  if (kind === "multiselect") {
    return <AttributeChoices name={`attributes[${id}]`} label={label} options={definition.options} value={value} onChange={(next) => onChange(id, next)} />;
  }
  if (kind === "select" || kind === "boolean") {
    const choices = kind === "boolean" ? [{ value: "1", label: "Evet" }, { value: "0", label: "Hayır" }] : draftChoices(definition.options).map((choice) => ({ value: choice, label: choice }));
    return (
      <label className="manual-pick">
        {label}
        <select name={`attributes[${id}]`} aria-invalid={missing || undefined} value={value} onChange={(event) => onChange(id, event.target.value)}>
          <option value="">Seçin</option>
          {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </select>
      </label>
    );
  }
  return (
    <label className="manual-pick">
      {label}
      <input
        name={`attributes[${id}]`}
        aria-invalid={missing || undefined}
        type={kind === "number" ? "number" : kind === "date" ? "date" : "text"}
        inputMode={kind === "number" ? "decimal" : undefined}
        value={value}
        onChange={(event) => onChange(id, event.target.value)}
      />
    </label>
  );
}

function requiredAtActive(definition: OfficeRecord, type: string): boolean {
  const sale = Array.isArray(definition.required_stages_sale) ? definition.required_stages_sale.map(String) : [];
  const rent = Array.isArray(definition.required_stages_rent) ? definition.required_stages_rent.map(String) : [];
  if (sale.length > 0 || rent.length > 0) {
    return (type === "rent" ? rent : sale).includes("active");
  }
  const stages = Array.isArray(definition.required_stages) ? definition.required_stages.map(String) : [];
  if (stages.length > 0) {
    return stages.includes("active");
  }
  return definition.is_required === true;
}

function choiceList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String).filter((item) => item !== "");
  }
  if (typeof value !== "string" || value === "") {
    return [];
  }
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map(String);
      }
    } catch {
      return [];
    }
  }
  return value.split(";").map((item) => item.trim()).filter((item) => item !== "");
}

function storedAttribute(portfolio: OfficeRecord, definitionId: number): string {
  if (!Array.isArray(portfolio.attributes)) {
    return "";
  }
  for (const attribute of portfolio.attributes) {
    if (isRecord(attribute) && Number(attribute.definition_id) === definitionId && attribute.value != null) {
      return String(attribute.value);
    }
  }
  return "";
}

function isRecord(value: unknown): value is OfficeRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function PortfolioCompletion({ id, portfolio, onSaved, canWrite = true, dedicated = false, onPublished }: { id: string; portfolio: OfficeRecord | null; onSaved: () => void; canWrite?: boolean; dedicated?: boolean; onPublished?: () => void }) {
  const { officeId, notice } = useOffice();
  const status = String(portfolio?.status ?? "");
  const type = String(portfolio?.type ?? "sale");
  const categoryId = Number(portfolio?.category_id ?? 0);
  const definitions = useData(categoryId > 0 ? `categories/${categoryId}/attributes?type=${type}&include_inherited=1` : "");
  const requirements = useData(`portfolios/${id}/compliance-requirements?stage=activate`);
  const [values, setValues] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [listingTitle, setListingTitle] = useState<string | null>(null);
  const [listingPrice, setListingPrice] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const definitionRows = rows(definitions.data).filter((definition) => {
    const scope = String(definition.scope ?? "property");
    const owner = definition.office_id;
    const listingType = definition.listing_type;
    if (scope === "complex") {
      return false;
    }
    if (owner != null && owner !== "" && Number(owner) !== officeId) {
      return false;
    }
    if (listingType != null && listingType !== "" && listingType !== type) {
      return false;
    }
    if (!requiredAtActive(definition, type)) {
      return false;
    }
    if (definition.parent_id) {
      const parentValue = values[Number(definition.parent_id)] ?? "";
      return parentValue !== "" && parentValue === String(definition.show_when_value ?? "");
    }
    return true;
  });

  useEffect(() => {
    if (!portfolio) {
      return;
    }
    const requirementData = one(requirements.data);
    const loadedRules = Array.isArray(requirementData?.rules) ? requirementData.rules.filter(isRecord) : [];
    setValues((current) => {
      const next = { ...current };
      for (const definition of rows(definitions.data)) {
        const definitionId = Number(definition.id);
        if (!next[definitionId]) {
          const stored = storedAttribute(portfolio, definitionId);
          if (stored !== "") {
            next[definitionId] = stored;
          }
        }
      }
      for (const row of loadedRules) {
        const rule = isRecord(row.rule) ? row.rule : null;
        const item = isRecord(row.item) ? row.item : null;
        if (!rule || !item || typeof item.submitted_value !== "string" || item.submitted_value === "") {
          continue;
        }
        const key = -Number(rule.id);
        if (!next[key]) {
          next[key] = item.submitted_value;
        }
      }
      return next;
    });
  }, [portfolio, definitions.data, requirements.data]);

  const requirementData = one(requirements.data);
  const rules = Array.isArray(requirementData?.rules) ? requirementData.rules.filter(isRecord) : [];
  const missing = isRecord(portfolio?.completeness) && Array.isArray(portfolio.completeness.missing_labels)
    ? portfolio.completeness.missing_labels.filter((label): label is string => typeof label === "string")
    : [];
  const decision = readPublishDecision(portfolio);
  const formHidden = !portfolio || status === "closed" || status === "pending_closing_approval" || (status === "active" && isListedFlag(portfolio?.is_listed) && missing.length === 0);
  if (!portfolio) {
    return null;
  }
  // #3169: another consultant's portfolio is read-only; hide save/publish actions.
  if (!canWrite) {
    return (
      <>
        {status === "active" ? (
          <div className="glass-actions" data-listing={listingView(portfolio)}>
            <span className="ux-port-pill" data-listing-status={listingView(portfolio)}>{listingStatusLabel(listingView(portfolio))}</span>
          </div>
        ) : null}
        <p className="glass-muted" data-hint="portfolio-read-only">Bu portföy başka bir danışmana ait; yalnızca görüntüleyebilirsiniz.</p>
      </>
    );
  }
  const listing = status === "active" ? <ListingControl id={id} portfolio={portfolio} onSaved={onSaved} /> : null;
  if (formHidden) {
    return (
      <>
        {listing}
        {status === "active" && decision ? <PublishDecisionNote decision={decision} /> : null}
      </>
    );
  }

  async function saveFields(form: FormData) {
    if (dedicated && portfolio) {
      const changes: Record<string, string | number> = {};
      if (listingTitle !== null && listingTitle.trim() !== String(portfolio.title ?? "").trim()) changes.title = listingTitle.trim();
      if (listingPrice !== null && Number(listingPrice) !== Number(portfolio.price)) changes.price = Number(listingPrice);
      if (Object.keys(changes).length > 0) {
        await officeCall("portfolios/" + id, officeId, { method: "PUT", body: changes });
      }
    }
    const attributes = definitionRows.flatMap((definition) => {
      const definitionId = Number(definition.id);
      const value = values[definitionId] ?? "";
      return value === "" ? [] : [{ definition_id: definitionId, value }];
    });
    if (attributes.length > 0) {
      await officeCall("portfolio-attributes", officeId, {
        method: "POST",
        body: { portfolio_id: Number(id), attributes },
      });
    }
    const eidsBody = completionEidsBody(
      {
        code: String(form.get("eids_code") ?? ""),
        expiry: String(form.get("eids_expires_at") ?? ""),
      },
      portfolio,
    );
    if (Object.keys(eidsBody).length > 0) {
      await officeCall(`portfolios/${id}`, officeId, {
        method: "PUT",
        body: eidsBody,
      });
    }
  }

  async function submitCompliance() {
    const items: Record<string, { value?: string }> = {};
    const documents = new FormData();
    documents.append("stage", "activate");
    let filesAttached = false;
    for (const row of rules) {
      const rule = isRecord(row.rule) ? row.rule : null;
      if (!rule) {
        continue;
      }
      const ruleId = Number(rule.id);
      const value = values[-ruleId] ?? "";
      const file = files[ruleId];
      if (value === "" && !file) {
        continue;
      }
      if (value !== "") {
        items[String(ruleId)] = { value };
        documents.append(`items[${ruleId}][value]`, value);
      }
      if (file) {
        documents.append(`items[${ruleId}][file]`, file);
        filesAttached = true;
      }
    }
    if (Object.keys(items).length === 0 && !filesAttached) {
      return false;
    }
    const payload = filesAttached
      ? await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", form: documents })
      : await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", body: { stage: "activate", items } });
    notice(typeof payload.message === "string" ? payload.message : "Evraklar kaydedildi.");
    return true;
  }

  return (
    <>
    {listing}
    <form className="glass-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const publish = event.nativeEvent.submitter?.getAttribute("name") === "publish";
      if (submitting) return;
      if (dedicated) {
        const absent: string[] = [];
        if ((listingTitle ?? String(portfolio.title ?? "")).trim() === "") absent.push("İlan Başlığı");
        const priceValue = Number(listingPrice ?? String(portfolio.price ?? ""));
        if (!Number.isFinite(priceValue) || priceValue <= 0) absent.push("Sözleşme / İlan Fiyatı");
        if (publish) absent.push(...missingRuleLabels(requirements.data, values, files, "activate"));
        if (absent.length > 0) {
          setFormError(missingFieldsMessage(absent));
          return;
        }
        setFormError("");
        setSubmitting(true);
      }
      saveFields(form).then(async () => {
        if (!publish || status === "active") {
          notice("Alanlar kaydedildi.");
          onSaved();
          return;
        }
        try {
          const payload = await officeCall(`portfolios/${id}/status`, officeId, { method: "POST", body: { status: "active" } });
          notice(typeof payload.message === "string" ? payload.message : "Portföy aktife alındı.");
        } catch (error) {
          const onlyDocuments = error instanceof OfficeError && error.kinds.length > 0 && error.kinds.every((kind) => kind.startsWith("dynamic_rule_"));
          if (!onlyDocuments || !(await submitCompliance())) {
            throw error;
          }
        }
        onSaved();
        onPublished?.();
      }).catch((error: Error) => {
        if (dedicated) setFormError(error.message);
        notice("Hata: " + error.message);
      }).finally(() => setSubmitting(false));
    }}>
      <h3>{dedicated ? "Yayın bilgileri ve evraklar" : "Yayın için eksikler"}</h3>
      {missing.length > 0 ? <p className={dedicated ? "glass-notice" : "glass-muted"}>{dedicated ? "Eksik alanlar: " : ""}{missing.join(", ")}</p> : null}
      {dedicated && status === "revisions_requested" ? <p className="glass-notice" data-tone="error">Düzeltme istendi{portfolio.rejection_reason ? ": " + String(portfolio.rejection_reason) : "."}</p> : null}
      {dedicated && portfolioMedia(portfolio).length === 0 ? <p className="glass-muted">Görsel yoksa sorun değil: evrak onayından sonra Sahibinden ilan kodu ile görseller otomatik çekilir. İsterseniz önce Medya Yönetimi üzerinden de görsel ekleyebilirsiniz. <Link className="glass-link" href={portfolioActionPath(id, "media")}>Medya Yönetimi</Link></p> : null}
      {dedicated ? (
        <div className={actionStyles.grid}>
          <Labeled label="İlan Başlığı *"><input name="listing_title" value={listingTitle ?? String(portfolio.title ?? "")} onChange={(event) => setListingTitle(event.target.value)} disabled={submitting} /></Labeled>
          <Labeled label="Sözleşme / İlan Fiyatı *"><input name="listing_price" type="number" min="0" step="any" value={listingPrice ?? String(portfolio.price ?? "")} onChange={(event) => setListingPrice(event.target.value)} disabled={submitting} /></Labeled>
        </div>
      ) : null}
      {definitionRows.map((definition) => {
        const definitionId = Number(definition.id);
        const inputType = String(definition.input_type ?? definition.type ?? "text");
        const choices = choiceList(definition.options);
        const value = values[definitionId] ?? "";
        if (inputType === "select" && choices.length > 0) {
          return (
            <select key={definitionId} value={value} onChange={(event) => setValues((current) => ({ ...current, [definitionId]: event.target.value }))}>
              <option value="">{String(definition.label ?? "Alan")}</option>
              {choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
            </select>
          );
        }
        if (inputType === "multiselect" && choices.length > 0) {
          return <AttributeChoices key={definitionId} label={String(definition.label ?? "Alan")} options={definition.options} value={value} onChange={(next) => setValues((current) => ({ ...current, [definitionId]: next }))} />;
        }
        if (inputType === "boolean" || inputType === "checkbox") {
          return (
            <label key={definitionId}>
              <input type="checkbox" checked={value === "1"} onChange={(event) => setValues((current) => ({ ...current, [definitionId]: event.target.checked ? "1" : "" }))} />
              {String(definition.label ?? "Alan")}
            </label>
          );
        }
        return (
          <input
            key={definitionId}
            type={inputType === "number" ? "number" : "text"}
            placeholder={String(definition.label ?? "Alan")}
            value={value}
            onChange={(event) => setValues((current) => ({ ...current, [definitionId]: event.target.value }))}
          />
        );
      })}
      {rules.map((row) => {
        const rule = isRecord(row.rule) ? row.rule : null;
        if (!rule || rule.is_required !== true) {
          return null;
        }
        const ruleId = Number(rule.id);
        const inputType = String(rule.input_type ?? "text");
        if (inputType === "file") {
          return (
            <div key={ruleId} className={actionStyles.fieldGroup}>
              <DocumentPicker label={String(rule.label ?? "Evrak")} required={dedicated} file={files[ruleId] ?? null} onChange={(file) => setFiles((current) => ({ ...current, [ruleId]: file }))} />
              {dedicated ? <RuleNote row={row} /> : null}
            </div>
          );
        }
        return (
          <div key={ruleId} className={actionStyles.fieldGroup}>
            {inputType === "date" ? (
              <TurkishDateField label={String(rule.label ?? "Evrak")} value={values[-ruleId] ?? ""} onChange={(iso) => setValues((current) => ({ ...current, [-ruleId]: iso }))} />
            ) : (
              <Labeled label={String(rule.label ?? "Evrak")}>
                <input
                  type={inputType === "number" ? "number" : "text"}
                  value={values[-ruleId] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [-ruleId]: event.target.value }))}
                />
              </Labeled>
            )}
            {dedicated ? <RuleNote row={row} /> : null}
          </div>
        );
      })}
      {eidsHidden(portfolio) ? null : (
        <>
          <Labeled label="EİDS yetki kodu"><input name="eids_code" placeholder="EİDS yetki kodu" defaultValue={typeof portfolio.eids_code === "string" ? portfolio.eids_code : ""} /></Labeled>
          <TurkishDateField label="EİDS bitiş tarihi" name="eids_expires_at" defaultValue={typeof portfolio.eids_expires_at === "string" ? portfolio.eids_expires_at.slice(0, 10) : ""} />
        </>
      )}
      {dedicated && formError ? <p className="glass-notice" data-tone="error" role="alert">{formError}</p> : null}
      <div className={dedicated ? actionStyles.inline : "glass-actions"}>
        <button className="glass-btn-lite" type="submit" disabled={submitting}>Kaydet</button>
        {status === "active" ? null : <button className="glass-btn" id="portfolio-publish" name="publish" type="submit" disabled={submitting}>{dedicated ? (submitting ? "Gönderiliyor" : "Yayın Onayına Gönder") : "Aktife al"}</button>}
      </div>
      {status === "active" && decision ? <PublishDecisionNote decision={decision} /> : null}
    </form>
    </>
  );
}

function RuleNote({ row }: { row: OfficeRecord }) {
  const item = isRecord(row.item) ? row.item : null;
  if (!item) return null;
  const state = String(item.status ?? "");
  const label = state === "approved" ? "Onaylı" : state === "rejected" ? "Reddedildi: " + String(item.rejection_reason || "Neden belirtilmedi") + ". Lütfen düzeltip tekrar gönderin." : state === "pending" ? "Gönderildi, kontrol bekliyor" : "";
  return label ? <small className={actionStyles.note} data-tone={state === "rejected" ? "error" : undefined}>{label}</small> : null;
}

function ListingControl({ id, portfolio, onSaved }: { id: string; portfolio: OfficeRecord; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const [pending, setPending] = useState(false);
  const view = listingView(portfolio);
  const button = listingButton(view);
  return (
    <div className="glass-actions" data-listing={view}>
      <span className="ux-port-pill" data-listing-status={view}>{listingStatusLabel(view)}</span>
      <button
        className="glass-btn"
        id="portfolio-listing"
        type="button"
        disabled={pending}
        onClick={() => {
          setPending(true);
          officeCall(`portfolios/${id}/${button.action}`, officeId, { method: "POST", body: {} })
            .then((payload) => {
              notice(listingSuccessMessage(payload, button.action));
              onSaved();
            })
            .catch((error: unknown) => {
              if (error instanceof OfficeError) {
                notice(`Hata: ${listingErrorMessage({ message: error.message, errors: error.fields })}`);
                return;
              }
              notice(`Hata: ${error instanceof Error ? error.message : "Yayın tamamlanamadı."}`);
            })
            .finally(() => setPending(false));
        }}
      >
        {button.label}
      </button>
    </div>
  );
}

function PortfolioDetail({ id, action = null }: { id: string; action?: PortfolioAction | null }) {
  const router = useRouter();
  const { officeId, office, locale, notice, userId, isSuperAdmin } = useOffice();
  const item = useData(`portfolios/${id}`);
  const [eidsRefresh, setEidsRefresh] = useState(0);
  const [showcaseLink, setShowcaseLink] = useState("");
  const [callerOpen, setCallerOpen] = useState(false);
  const [matchesOpen, setMatchesOpen] = useState(false);
  const [appointmentFor, setAppointmentFor] = useState<{ contact: AppointmentContact } | null>(null);
  const role = roleOf(office);
  async function makeShowcaseLink() {
    try {
      const payload = await officeCall(`portfolios/${id}/generate-showcase-link`, officeId, { method: "POST", body: {} });
      const found = readShowcaseUrl(payload);
      const url = found.startsWith("/") ? window.location.origin + found : found;
      setShowcaseLink(url);
      notice(typeof payload.message === "string" ? payload.message : "Alıcı sunum linki oluşturuldu.");
      if (url) {
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          // Clipboard may be unavailable; the link stays visible for manual copy.
        }
      }
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "İşlem tamamlanamadı."}`);
    }
  }
  async function act(path: string, body?: unknown) {
    try {
      const payload = await officeCall(path, officeId, { method: "POST", body: body ?? {} });
      notice(typeof payload.message === "string" ? payload.message : "Kaydedildi.");
      item.reload();
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "İşlem tamamlanamadı."}`);
    }
  }
  const portfolio = one(item.data);
  const denied = portfolioAccessDenied(item.failed, item.status, portfolio);
  const showcaseAllowed = canShareShowcase(portfolio ?? {}, userId, isSuperAdmin, { role, officeId });
  const decisionRemote = useData(`portfolios/${id}/publish-decision`);
  const showcaseDecision = decisionRemote.data === undefined ? null : showcaseDecisionFromPayload(decisionRemote.data);
  const showcaseOpen = showcaseLinkEnabled(showcaseDecision, showcaseAllowed);
  const showcaseReason = showcaseLinkReason(showcaseDecision, showcaseAllowed);
  const ownPortfolio = isSuperAdmin || isPortfolioCreator(portfolio ?? {}, userId) === true;
  const refreshDetail = () => { item.reload(); setEidsRefresh((value) => value + 1); decisionRemote.reload(); };
  function openCaller() {
    setCallerOpen(true);
    window.setTimeout(() => document.getElementById("detay-arayanlar")?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
  }
  const canWritePortfolio = isManager(role) || canClosePortfolio(portfolio ?? {}, userId, isSuperAdmin, { role, officeId });
  const primaryRaw = portfolio ? portfolioPrimaryKind(portfolio, canVerify(office)) : null;
  const primary = !canWritePortfolio && (primaryRaw === "publish" || primaryRaw === "approve") ? null : primaryRaw;
  function runPrimary(kind: PortfolioPrimaryKind) {
    if (kind === "approve") {
      void act(`portfolios/${id}/approve`);
      return;
    }
    if (kind === "showcase") {
      if (!showcaseAllowed || !showcaseOpen) return;
      void makeShowcaseLink();
      return;
    }
    if (kind === "sahibinden") {
      const input = document.getElementById("sahibinden-url");
      input?.scrollIntoView({ block: "center" });
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    router.push(withLang(portfolioActionPath(id, "activate"), locale));
  }

  useEffect(() => {
    if (action || !portfolio) return;
    const redirectLegacy = () => {
      const hash = window.location.hash;
      if (hash === "#portfolio-publish") {
        router.replace(withLang(portfolioActionPath(id, "activate"), locale));
      } else if (hash === "#detay-yonetim" && String(portfolio.status ?? "") === "pending_closing_approval") {
        router.replace(withLang(portfolioActionPath(id, "closing-review"), locale));
      }
    };
    redirectLegacy();
    window.addEventListener("hashchange", redirectLegacy);
    return () => window.removeEventListener("hashchange", redirectLegacy);
  }, [action, portfolio, id, locale, router]);
  if (denied) {
    return (
      <section className="glass-card" data-state="portfolio-denied">
        <h2>Portföy</h2>
        <p className="glass-notice" data-tone="error" role="status">{PORTFOLIO_DENIED}</p>
        <div className="glass-actions">
          <Link className="glass-btn-lite" href="/portal/office/portfolios">Portföylere dön</Link>
        </div>
      </section>
    );
  }
  if (action) {
    const back = withLang(portfolioActionPath(id), locale);
    const goBack = () => router.push(back);
    if (!portfolio) {
      return <section className="glass-card"><p className={item.failed ? "glass-notice" : "glass-muted"} role="status">{item.failed ? PORTFOLIO_DENIED : "Yükleniyor…"}</p><Link className="glass-link" href={back}>Portföye dön</Link></section>;
    }
    const titles: Record<PortfolioAction, string> = {
      activate: "Yayın Onayı",
      close: "Portföyü Kapat",
      "closing-review": "Kapama Evrak Doğrulama",
      edit: "Portföyü Düzenle",
      media: "Medya Yönetimi",
    };
    const statusNow = String(portfolio.status ?? "");
    const editableNow = detailEditable(portfolio, canWritePortfolio);
    return (
      <section className={"glass-card " + actionStyles.page} data-screen="portfolio-action" data-action={action}>
        <header className={actionStyles.header}>
          <Link className="glass-link" href={back}>← {actionText(locale, "Portföye dön")}</Link>
          <h1>{actionText(locale, titles[action])}</h1>
          <p className="glass-muted">{String(portfolio.title ?? "")}</p>
        </header>
        <WatermarkBanner show={hasWatermarkedMedia(portfolio)} />
        <div className={actionStyles.stack}>
          {action === "activate" ? (
            statusNow === "pending_activation_approval" ? (
              <p className="glass-notice" role="status">Bu portföy yayın onayı bekliyor.</p>
            ) : statusNow === "closed" || statusNow === "pending_closing_approval" ? (
              <p className="glass-muted">Kapalı veya kapanış onayı bekleyen portföy yayın onayına gönderilemez.</p>
            ) : (
              <>
                <PortfolioCompletion id={id} portfolio={portfolio} canWrite={canWritePortfolio} onSaved={refreshDetail} onPublished={goBack} dedicated />
                <OptionalAttributes id={id} portfolio={portfolio} canWrite={canWritePortfolio} onSaved={refreshDetail} />
                <EidsOptions id={id} refreshKey={eidsRefresh} canWrite={canWritePortfolio} onSaved={() => item.reload()} />
              </>
            )
          ) : null}
          {action === "close" ? (
            statusNow === "pending_closing_approval" ? (
              <p className="glass-notice">Bu portföy kapanış onayı bekliyor. <Link className="glass-link" href={withLang(portfolioActionPath(id, "closing-review"), locale)}>Kapanışı incele</Link></p>
            ) : statusNow === "closed" ? (
              <p className="glass-muted">Bu portföy zaten kapalı.</p>
            ) : <ClosingForm id={id} portfolio={portfolio} onDone={goBack} />
          ) : null}
          {action === "closing-review" ? (
            <ClosingReview id={id} portfolio={portfolio} canReview={Boolean(office?.can_verify_closings) || roleOf(office) === "owner"} onDone={goBack} />
          ) : null}
          {action === "edit" ? (
            editableNow ? (
              <>
                <EditSheet id={id} portfolio={portfolio} onClose={goBack} onSaved={goBack} page />
                <OptionalAttributes id={id} portfolio={portfolio} canWrite={canWritePortfolio} onSaved={refreshDetail} />
                <EidsOptions id={id} refreshKey={eidsRefresh} canWrite={canWritePortfolio} onSaved={() => item.reload()} />
              </>
            ) : <p className="glass-muted">Bu portföy düzenlenemez veya düzenleme yetkiniz yok.</p>
          ) : null}
          {action === "media" ? <MediaManager id={id} portfolio={portfolio} editable={editableNow} onSaved={() => item.reload()} /> : null}
        </div>
      </section>
    );
  }


  return (
    <section className="glass-card">
      <h2>Portföy</h2>
      {isUltraQuickDraft(portfolio) ? <p className="glass-muted" data-hint="quick-draft">{PORTAL_UX_COPY[locale].quickPublish.draftHint}</p> : null}
      <WatermarkBanner show={hasWatermarkedMedia(portfolio)} />
      {portfolio ? (
        <div className={detailStyles.page} data-detail="page">
          <DetailBreadcrumb portfolio={portfolio} />
          <DetailHeader portfolio={portfolio} />
          <div className={detailStyles.layout}>
            <div className={detailStyles.main}>
              <div id="detay-galeri" className={detailStyles.galleryAnchor}><DetailGallery portfolio={portfolio} /></div>
              <ExternalListingsBlock id={id} portfolio={portfolio} editable={detailEditable(portfolio, canWritePortfolio)} onSaved={refreshDetail} />
              <DetailNav />
              <DetailInfo portfolio={portfolio} sidePanel />
              <DetailHistory id={id} portfolio={portfolio} />
              <DetailDocuments id={id} portfolio={portfolio} />
            </div>
            <div className={detailStyles.main + " " + detailStyles.mainRest}>
              <PublishFactsPanel id={id} canWrite={canWritePortfolio} onSaved={() => { item.reload(); decisionRemote.reload(); }} />
              <LocationBlock portfolio={portfolio} />
              <DetailVisits id={id} portfolio={portfolio} />
              <DetailSeekers id={id} portfolio={portfolio} own={ownPortfolio} onSaved={() => item.reload()} adding={callerOpen} onAddingChange={setCallerOpen} onAppointment={(contact) => setAppointmentFor({ contact })} />
              {ownPortfolio ? <DetailMatches id={id} /> : null}
              <DetailTasks id={id} />
              {String(portfolio.status ?? "") === "closed" ? <DetailClosings id={id} portfolio={portfolio} /> : null}
            </div>
            <aside className={detailStyles.side}>
            <DetailSidePanel id={id} portfolio={portfolio} canWrite={canWritePortfolio} actions={{
              primary: primary === "showcase" ? null : primary,
              primaryDisabled: false,
              primaryTitle: null,
              onPrimary: () => { if (primary) runPrimary(primary); },
              showcaseOpen,
              showcaseReason,
              onShowcase: () => { if (!showcaseAllowed || !showcaseOpen) return; void makeShowcaseLink(); },
              onAddCaller: openCaller,
              onAppointment: () => setAppointmentFor({ contact: null }),
              onMatches: () => setMatchesOpen(true),
              onEdit: () => router.push(withLang(portfolioActionPath(id, "edit"), locale)),
              onMedia: () => router.push(withLang(portfolioActionPath(id, "media"), locale)),
              publicationLabel: canRequestPublication(portfolio, detailEditable(portfolio, canWritePortfolio)) ? actionText(locale, "Yayın Onayı İste") : null,
              onPublication: () => router.push(withLang(portfolioActionPath(id, "activate"), locale)),
              closingControl: String(portfolio.status ?? "") === "pending_closing_approval" ? (
                <ButtonLink fullWidth variant="secondary" href={withLang(portfolioActionPath(id, "closing-review"), locale)}>{actionText(locale, "Kapanışı incele")}</ButtonLink>
              ) : String(portfolio.status ?? "") === "active" && canClosePortfolio(portfolio, userId, isSuperAdmin, { role, officeId }) ? (
                <ButtonLink fullWidth variant="secondary" href={withLang(portfolioActionPath(id, "close"), locale)}>{actionText(locale, "Portföyü Kapat")}</ButtonLink>
              ) : null,
              onSaved: refreshDetail,
            }} />
            </aside>
          </div>
          <DetailMobileBar portfolio={portfolio} canAddCaller onAddCaller={openCaller} onAppointment={() => setAppointmentFor({ contact: null })} />
          {appointmentFor ? <AppointmentDialog id={id} portfolio={portfolio} contact={appointmentFor.contact} onClose={() => setAppointmentFor(null)} onSaved={() => item.reload()} /> : null}
          {matchesOpen ? <MatchesModal row={portfolio} onClose={() => setMatchesOpen(false)} /> : null}
        </div>
      ) : null}
      <section id="detay-yonetim" className={actionStyles.manage} aria-label={actionText(locale, "Yayın ve kapanış")}>
        {portfolio ? (
          <>
            <h3>{actionText(locale, "Yayın ve kapanış")}</h3>
            <div className={actionStyles.inline}>
              {canWritePortfolio && !["closed", "pending_closing_approval", "pending_activation_approval"].includes(String(portfolio.status ?? "")) ? (
                <Link className="glass-btn-lite" href={withLang(portfolioActionPath(id, "activate"), locale)}>{String(portfolio.status ?? "") === "active" ? "Yayın bilgilerini tamamla" : actionText(locale, "Yayın Onayı İste")}</Link>
              ) : null}
              {String(portfolio.status ?? "") !== "closed" && String(portfolio.status ?? "") !== "pending_closing_approval" && canClosePortfolio(portfolio, userId, isSuperAdmin, { role, officeId }) ? (
                <Link className="glass-btn-lite" href={withLang(portfolioActionPath(id, "close"), locale)}>{actionText(locale, "Portföyü Kapat")}</Link>
              ) : null}
              {String(portfolio.status ?? "") === "pending_closing_approval" ? (
                <Link className="glass-btn-lite" href={withLang(portfolioActionPath(id, "closing-review"), locale)}>{actionText(locale, "Kapanışı incele")}</Link>
              ) : null}
              {detailEditable(portfolio, canWritePortfolio) ? (
                <Link className="glass-btn-lite" data-screen="office-photo-open" href={withLang(portfolioActionPath(id, "media"), locale)}>{actionText(locale, "Medya Yönetimi")}</Link>
              ) : null}
            </div>
            {!canWritePortfolio ? <p className="glass-muted" data-hint="portfolio-read-only">Bu portföy başka bir danışmana ait; yalnızca görüntüleyebilirsiniz.</p> : null}
            {canWritePortfolio && portfolio.status === "active" ? <ListingControl id={id} portfolio={portfolio} onSaved={refreshDetail} /> : null}
          </>
        ) : null}
      </section>
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" disabled={!showcaseOpen} title={showcaseReason ?? undefined} aria-label={showcaseReason ? `Vitrin bağlantısı. ${showcaseReason}` : "Vitrin bağlantısı"} onClick={() => { if (!showcaseAllowed || !showcaseOpen) return; void makeShowcaseLink(); }}>Vitrin bağlantısı</button>
        {showcaseLink ? (
          <span className="showcase-link-result" data-screen="showcase-link" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", maxWidth: "100%" }}>
            <a href={showcaseLink} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: "anywhere" }}>{showcaseLink}</a>
            <button className="glass-btn-lite" type="button" onClick={() => { navigator.clipboard?.writeText(showcaseLink).then(() => notice("Vitrin bağlantısı kopyalandı.")).catch(() => notice("Bağlantıyı seçip kopyalayın.")); }}>Kopyala</button>
            <a className="glass-btn-lite" href={showcaseLink} target="_blank" rel="noopener noreferrer">Aç</a>
          </span>
        ) : null}
      </div>
      <form className="glass-form" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        act(`portfolios/${id}/import/sahibinden/apply`, { url: form.get("url") });
      }}>
        <input id="sahibinden-url" name="url" placeholder="Sahibinden ilan adresi" required />
        <button className="glass-btn-lite" type="submit">Sahibinden üzerinden doldur</button>
      </form>
      {canVerify(office) ? (
        <Form title="Geri çevir" onSubmit={async (form) => { await act(`portfolios/${id}/reject`, { rejection_reason: form.get("rejection_reason") }); }}>
          <textarea name="rejection_reason" minLength={5} placeholder="Gerekçe" required />
        </Form>
      ) : null}
    </section>
  );
}

function ClosingForm({ id, portfolio, onDone }: { id: string; portfolio: OfficeRecord | null; onDone: () => void }) {
  const { officeId, office, notice, userId, isSuperAdmin } = useOffice();
  const status = String(portfolio?.status ?? "");
  const rent = String(portfolio?.type ?? "") === "rent";
  const stage = rent ? "close_rent" : "close_sale";
  const mayClose = portfolio != null && canClosePortfolio(portfolio, userId, isSuperAdmin, { role: roleOf(office), officeId });
  const closeReads = status !== "closed" && mayClose;
  const contacts = useData(closeReads ? "contacts?limit=100" : "");
  const demands = useData(closeReads ? `portfolios/${id}/closable-demands` : "");
  const requirements = useData(closeReads ? `portfolios/${id}/compliance-requirements?stage=${stage}` : "");
  const [values, setValues] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [result, setResult] = useState<"success" | "failure" | null>(null);
  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("outcome");
    if (outcome === "success" || outcome === "failure") setResult(outcome);
  }, []);
  const [step, setStep] = useState(1);
  const closeForm = useRef<HTMLFormElement>(null);
  const [closeError, setCloseError] = useState("");
  const [sending, setSending] = useState(false);
  const [summary, setSummary] = useState<Array<[string, string]>>([]);
  const [coop, setCoop] = useState("none");
  const [demandPick, setDemandPick] = useState("");
  const demandDetail = useData(coop === "internal" && demandPick ? `demands/${demandPick}` : "");
  if (!portfolio || status === "closed") {
    return null;
  }
  if (status === "pending_closing_approval") {
    return <p className="glass-muted">Bu portföy kapanış onayı bekliyor.</p>;
  }
  if (!mayClose) {
    return <p className="glass-muted">Portföyü yalnızca ilanın danışmanı veya ofis sahibi kapatabilir.</p>;
  }

  const requirementData = one(requirements.data);
  const rules = Array.isArray(requirementData?.rules) ? requirementData.rules.filter(isRecord) : [];
  const demandRecord = one(demandDetail.data);
  const agreements = Array.isArray(demandRecord?.showing_agreements) ? demandRecord.showing_agreements.filter(isRecord) : [];


  function closingMissing(form: FormData, which: number): string[] {
    const get = (name: string) => String(form.get(name) ?? "").trim();
    const absent: string[] = [];
    if (requirements.data == null || requirements.failed) absent.push("Kapanış evrak kuralları");
    if (which === 0 || which === 1) {
      if (!get("buyer_id")) absent.push(rent ? "Kiracı" : "Alıcı");
      if (!get("closing_price")) absent.push("Kapanış fiyatı");
      else if (Number(get("closing_price")) < 0) absent.push("Kapanış fiyatı (negatif olamaz)");
      if (!get("closing_commission")) absent.push("Hizmet bedeli");
      else if (Number(get("closing_commission")) < 0) absent.push("Hizmet bedeli (negatif olamaz)");
      if (!get("closed_at")) absent.push("Kapanış tarihi");
    }
    if (which === 0 || which === 2) {
      if (rent && !get("deposit_amount")) absent.push("Depozito");
      if (coop === "internal" && !demandPick) absent.push("Talep");
      if (coop === "external") {
        if (!get("external_agency_broker")) absent.push("Dış ofis yetkilisi");
        if (!get("external_agency_license")) absent.push("Yetki belge no");
        if (!get("external_coop_split_percent")) absent.push("Paylaşım oranı");
      }
      absent.push(...missingRuleLabels(requirements.data, values, files));
    }
    return absent;
  }

  function goNext() {
    const element = closeForm.current;
    if (!element) return;
    const form = new FormData(element);
    const absent = closingMissing(form, step);
    if (absent.length > 0) {
      setCloseError(missingFieldsMessage(absent));
      return;
    }
    setCloseError("");
    if (step === 2) {
      const buyer = rows(contacts.data).find((row) => String(row.id) === String(form.get("buyer_id")));
      const ruleCount = rules.filter((row) => isRecord(row.rule) && row.rule.is_required === true).length;
      setSummary([
        ["Portföy", String(portfolio?.title ?? "")],
        [rent ? "Kiracı" : "Alıcı", buyer ? text(buyer, ["first_name"]) : "—"],
        ["Kapanış fiyatı", moneyText(form.get("closing_price"), portfolio?.currency)],
        ["Hizmet bedeli", moneyText(form.get("closing_commission"), portfolio?.currency)],
        ["Kapanış tarihi", isoToTurkishDate(form.get("closed_at"))],
        ["Fatura", form.get("invoice_issued") === "1" ? "Fatura var" : "Fatura yok"],
        ...(rent ? [["Depozito", moneyText(form.get("deposit_amount"), portfolio?.currency)] as [string, string]] : []),
        ["İşbirliği", coop === "internal" ? "İç ofis" : coop === "external" ? "Dış ofis" : "İşbirliği yok"],
        ["Zorunlu evrak", String(ruleCount) + " / " + String(ruleCount)],
      ]);
    }
    setStep((current) => Math.min(3, current + 1));
  }

  if (result === null) {
    return (
      <div className={actionStyles.stack}>
        <p className="glass-muted">Bu portföy işlemi nasıl sonuçlandı?</p>
        <div className={actionStyles.choices}>
          <button type="button" className={actionStyles.choice} onClick={() => { setResult("success"); setStep(1); setCloseError(""); }}>
            <strong>{rent ? "Başarıyla Kiralandı" : "Başarıyla Satıldı"}</strong>
            <span>Evrak sihirbazına devam et</span>
          </button>
          <button type="button" className={actionStyles.choice} onClick={() => { setResult("failure"); setCloseError(""); }}>
            <strong>İptal / Başarısız</strong>
            <span>Evrak gerekmez — iptal nedeni gir</span>
          </button>
        </div>
      </div>
    );
  }
  return (
    <form ref={closeForm} className="glass-form" noValidate onSubmit={(event) => {
      event.preventDefault();
      if (sending) return;
      const form = new FormData(event.currentTarget);
      if (result === "success" && step < 3) { goNext(); return; }
      const absent = result === "failure"
        ? [
            String(form.get("cancellation_reason") ?? "").trim().length < 20 ? "İptal gerekçesi" : "",
            !String(form.get("closed_at") ?? "") ? "Kapanış tarihi" : "",
          ].filter(Boolean)
        : closingMissing(form, 0);
      if (absent.length > 0) { setCloseError(missingFieldsMessage(absent)); return; }
      setCloseError("");
      setSending(true);
      const send = async () => {
        if (result === "failure") {
          await officeCall(`portfolios/${id}/close`, officeId, {
            method: "POST",
            body: {
              result: "failure",
              cancellation_reason: form.get("cancellation_reason"),
              closed_at: form.get("closed_at") || null,
              note: form.get("note") || null,
            },
          });
          notice("Portföy kapatıldı.");
          onDone();
          return;
        }
        const buyerId = Number(form.get("buyer_id"));
        const price = Number(form.get("closing_price"));
        const commission = Number(form.get("closing_commission"));
        const demandId = Number(form.get("demand_id") || 0);
        const showingId = Number(form.get("showing_agreement_id") || 0);
        const closing = {
          buyer_id: buyerId,
          closing_price: price,
          closing_commission: commission,
          invoice_issued: form.get("invoice_issued") === "1",
          closed_at: form.get("closed_at"),
          deposit_amount: rent ? Number(form.get("deposit_amount") || 0) : null,
          demand_id: demandId || null,
          demand_commission: demandId ? Number(form.get("demand_commission") || commission) : null,
          coop_mode: coop,
          showing_agreement_id: coop === "internal" && showingId ? showingId : null,
          external_agency_broker: coop === "external" ? form.get("external_agency_broker") : null,
          external_agency_license: coop === "external" ? form.get("external_agency_license") : null,
          external_coop_split_percent: coop === "external" ? Number(form.get("external_coop_split_percent") || 0) : null,
        };
        if (rules.length === 0) {
          await officeCall(`portfolios/${id}/close`, officeId, {
            method: "POST",
            body: { result: "success", ...closing, note: form.get("note") || null },
          });
          notice("Portföy kapatıldı.");
          onDone();
          return;
        }
        const items: Record<string, { value?: string }> = {};
        const documents = new FormData();
        documents.append("stage", stage);
        for (const [key, value] of Object.entries(closing)) {
          if (value === null || value === undefined) {
            continue;
          }
          documents.append(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
        }
        let filesAttached = false;
        for (const row of rules) {
          const rule = isRecord(row.rule) ? row.rule : null;
          if (!rule || rule.is_required !== true) {
            continue;
          }
          const ruleId = Number(rule.id);
          const textValue = values[ruleId] ?? "";
          const file = files[ruleId];
          if (textValue !== "") {
            items[String(ruleId)] = { value: textValue };
            documents.append(`items[${ruleId}][value]`, textValue);
          }
          if (file) {
            documents.append(`items[${ruleId}][file]`, file);
            filesAttached = true;
          }
        }
        const payload = filesAttached
          ? await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", form: documents })
          : await officeCall(`portfolios/${id}/compliance-submit`, officeId, { method: "POST", body: { stage, items, ...closing } });
        notice(typeof payload.message === "string" ? payload.message : "Kapanış gönderildi.");
        onDone();
      };
      send().catch((error: Error) => {
        setCloseError(error.message);
        notice("Hata: " + error.message);
      }).finally(() => setSending(false));
    }}>
      {result === "failure" ? (
        <div className={actionStyles.rowHead}>
          <h3>İptal / Başarısız</h3>
          <button type="button" className="glass-btn-lite" onClick={() => { setResult(null); setCloseError(""); }}>Kapanış türünü değiştir</button>
        </div>
      ) : (
        <div className={actionStyles.rowHead}>
          <ol className={actionStyles.steps} aria-label="Kapanış adımları">
            {["Temel Bilgiler", "Dinamik Alanlar & Evrak", "Özet & Kapat"].map((label, index) => (
              <li key={label} aria-current={step === index + 1 ? "step" : undefined}><span>{index + 1}</span>{label}</li>
            ))}
          </ol>
          <button type="button" className="glass-link" onClick={() => { setResult(null); setCloseError(""); }}>Kapanış türünü değiştir</button>
        </div>
      )}
      {status === "revisions_requested" && portfolio.rejection_reason ? <p className="glass-notice" data-tone="error">Düzeltme istendi: {String(portfolio.rejection_reason)}</p> : null}
      {result === "failure" ? (
        <Labeled label="İptal gerekçesi *"><textarea name="cancellation_reason" minLength={20} placeholder="İptal gerekçesi, en az 20 karakter" required /></Labeled>
      ) : (
        <>
          <div className={actionStyles.grid} data-step="1" hidden={step !== 1}>
            <Labeled label={(rent ? "Kiracı" : "Alıcı") + " *"}><select name="buyer_id" required defaultValue=""><option value="">{rent ? "Kiracı seçin" : "Alıcı seçin"}</option>{rows(contacts.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["first_name"])}</option>)}</select></Labeled>
            <Labeled label="Kapanış fiyatı *"><input name="closing_price" type="number" min="0" step="0.01" required /></Labeled>
            <Labeled label="Hizmet bedeli *"><input name="closing_commission" type="number" min="0" step="0.01" required /></Labeled>
            <Labeled label="Fatura"><select name="invoice_issued" defaultValue="0"><option value="0">Fatura yok</option><option value="1">Fatura var</option></select></Labeled>
          </div>
          <div className={actionStyles.grid} data-step="2" hidden={step !== 2}>
            {rent ? <Labeled label="Depozito *"><input name="deposit_amount" type="number" min="0" step="0.01" required /></Labeled> : null}
            <Labeled label={coop === "internal" ? "Talep *" : "Talep"}><select name="demand_id" value={demandPick} required={coop === "internal"} onChange={(event) => setDemandPick(event.target.value)}><option value="">Talep seçin</option>{rows(demands.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["title", "name"])}</option>)}</select></Labeled>
            <Labeled label="Talep hizmet bedeli"><input name="demand_commission" type="number" min="0" step="0.01" /></Labeled>
            <Labeled label="İşbirliği">
              <select value={coop} onChange={(event) => setCoop(event.target.value)}>
                <option value="none">İşbirliği yok</option>
                <option value="internal">İç ofis</option>
                <option value="external">Dış ofis</option>
              </select>
            </Labeled>
            {coop === "internal" ? (
              <Labeled label="Gösterim sözleşmesi">
                <select name="showing_agreement_id" defaultValue="">
                  <option value="">{agreements.length > 0 ? "Gösterim sözleşmesi" : "Bu talepte gösterim sözleşmesi yok"}</option>
                  {agreements.map((row) => {
                    const agreementTitle = isRecord(row.portfolio) ? text(row.portfolio, ["title"]) : "";
                    const when = typeof row.executed_at === "string" ? isoToTurkishDate(row.executed_at.slice(0, 10)) : "";
                    const label = [agreementTitle, when].filter((part) => part !== "").join(" · ");
                    return <option key={String(row.id)} value={String(row.id)}>{label || String(row.id)}</option>;
                  })}
                </select>
              </Labeled>
            ) : null}
            {coop === "external" ? (
              <>
                <Labeled label="Dış ofis yetkilisi *"><input name="external_agency_broker" required /></Labeled>
                <Labeled label="Yetki belge no *"><input name="external_agency_license" required /></Labeled>
                <Labeled label="Paylaşım oranı *"><input name="external_coop_split_percent" type="number" min="0" max="100" step="0.01" required /></Labeled>
              </>
            ) : null}
            <div className={actionStyles.full}>
              <h4 className={actionStyles.subhead}>Kapanış evrakları</h4>
              {requirements.data === undefined ? <p className="glass-muted" role="status">Kapanış evrakları yükleniyor…</p> : null}
              {requirements.failed ? <div className="glass-notice" data-tone="error" role="alert">Kapanış evrak kuralları yüklenemedi. <button type="button" className="glass-btn-lite" onClick={requirements.reload}>Yeniden dene</button></div> : null}
              {missingRuleLabels(requirements.data, values, files).length > 0 ? (
                <p className="glass-notice" data-detail="closing-missing">Kapanış için eksik evraklar: {missingRuleLabels(requirements.data, values, files).join(", ")}</p>
              ) : null}
            </div>
            {rules.map((row) => {
              const rule = isRecord(row.rule) ? row.rule : null;
              if (!rule || rule.is_required !== true) return null;
              const ruleId = Number(rule.id);
              const inputType = String(rule.input_type ?? "text");
              const label = String(rule.label ?? "Evrak");
              return (
                <div key={ruleId} className={actionStyles.fieldGroup}>
                  {inputType === "file" ? (
                    <DocumentPicker label={label} required file={files[ruleId] ?? null} onChange={(file) => setFiles((current) => ({ ...current, [ruleId]: file }))} />
                  ) : inputType === "date" ? (
                    <TurkishDateField label={label + " *"} value={values[ruleId] ?? ""} onChange={(iso) => setValues((current) => ({ ...current, [ruleId]: iso }))} />
                  ) : (
                    <Labeled label={label + " *"}>
                      <input
                        type={inputType === "number" ? "number" : "text"}
                        value={values[ruleId] ?? ""}
                        onChange={(event) => setValues((current) => ({ ...current, [ruleId]: event.target.value }))}
                      />
                    </Labeled>
                  )}
                  <RuleNote row={row} />
                </div>
              );
            })}
          </div>
          <div hidden={step !== 3} data-step="3">
            <h4 className={actionStyles.subhead}>Özet</h4>
            <dl className={actionStyles.summary}>
              {summary.map(([label, value]) => <div key={label} className={actionStyles.summaryRow}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}
            </dl>
          </div>
        </>
      )}
      <div className={actionStyles.grid} hidden={result === "success" && step === 2}>
        <div hidden={result === "success" && step === 3}>
          <TurkishDateField label="Kapanış tarihi" name="closed_at" required />
        </div>
        <div hidden={result === "success" && step !== 3}>
          <Labeled label="Not"><textarea name="note" placeholder="Not" /></Labeled>
        </div>
      </div>
      {closeError ? <p className="glass-notice" data-tone="error" role="alert">{closeError}</p> : null}
      <div className={actionStyles.inline} data-between="true">
        {result === "success" && step > 1 ? (
          <button type="button" className="glass-btn-lite" disabled={sending} onClick={() => { setCloseError(""); setStep(step - 1); }}>Geri Dön ve Düzenle</button>
        ) : <span />}
        {result === "success" && step < 3 ? (
          <button key="next" type="button" className="glass-btn" onClick={goNext}>İleri</button>
        ) : (
          <button key="submit" className="glass-btn" type="submit" disabled={sending}>{sending ? "Gönderiliyor" : result === "failure" ? "İptal Olarak Kapat" : "İşlemi Tamamla ve Portföyü Kapat"}</button>
        )}
      </div>
    </form>
  );
}

// Eski özet kartı; adım 5 (düzenleme ve medya) için yerinde bırakıldı.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function PortfolioSummary({
  portfolio,
  primary,
  primaryDisabled = false,
  primaryTitle = null,
  onPrimary,
}: {
  portfolio: OfficeRecord | null;
  primary: PortfolioPrimaryKind | null;
  primaryDisabled?: boolean;
  primaryTitle?: string | null;
  onPrimary: (kind: PortfolioPrimaryKind) => void;
}) {
  const { locale } = useOffice();
  if (!portfolio) return null;
  const row = portfolio;
  const tab = rowTab(row);
  const status = tab && tab !== "all" ? PORTAL_UX_COPY[locale].listings.tabs[tab] : String(row.status ?? "");
  const cover = portfolioMedia(row)[0];
  const src = cover ? mediaThumb(cover) : "";
  const amount = portfolioPrice(row);
  const price = amount == null ? "" : moneyText(amount, row.currency);
  const shown = price && portfolioRent(row) ? `${price}/ay` : price;
  const consultant = portfolioConsultant(row);
  return (
    <article className="ux-port-summary">
      {src ? <img alt="" src={src} /> : <span className="ux-port-swatch" style={{ background: portfolioSwatch(String(row.id ?? portfolioTitle(row))) }} />}
      <div>
        <h3>{portfolioTitle(row)}</h3>
        <p className="ux-port-meta">{[portfolioCode(row), shown, consultant].filter(Boolean).join(" · ")}</p>
        {status ? <span className="ux-port-pill" data-tab={tab ?? "all"}>{status}</span> : null}
        {primary ? <button className="glass-btn" type="button" disabled={primaryDisabled} title={primaryTitle ?? undefined} aria-label={primaryTitle ? `${primaryLabel(primary)}. ${primaryTitle}` : undefined} onClick={() => onPrimary(primary)}>{primaryLabel(primary)}</button> : null}
      </div>
    </article>
  );
}

function primaryLabel(kind: PortfolioPrimaryKind): string {
  if (kind === "approve") return "Onayla";
  if (kind === "sahibinden") return "Sahibinden kodu";
  if (kind === "showcase") return "Vitrin bağlantısı";
  return "Aktife al";
}

function PublishDecisionNote({ decision }: { decision: NonNullable<ReturnType<typeof readPublishDecision>> }) {
  return (
    <p className="glass-muted" data-publish-decision={decision.decision}>
      {decision.badge === "Muaf" ? <span className="ux-port-pill" data-publish-badge="exempt">Muaf</span> : null}{" "}
      <span className="ux-port-pill">{decision.label}</span>
      {decision.reasons.length > 0 ? ` ${decision.reasons.join(" ")}` : ""}
    </p>
  );
}


