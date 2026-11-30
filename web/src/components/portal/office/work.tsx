"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import {
  canDeleteRecords,
  canVerify,
  canWriteBranches,
  integrationLinks,
  roleOf,
  settingsLinks,
  settingsPageAccess,
} from "@/components/portal/office/access";
import { OfficeError, officeCall, one, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { matchedFieldErrors, withFieldErrors } from "@/components/portal/office/field-errors";
import { OfficeDashboard } from "@/components/portal/office/dashboard";
import { OfficeSettingsForm } from "@/components/portal/office/office-settings-form";
import { PortfolioList } from "@/components/portal/office/portfolio-list";
import { TeamSettings } from "@/components/portal/office/team-settings";
import { OfficeHqRequests } from "@/components/portal/office/hq-inbox";
import { ConfirmButton, ConfirmDialog, PageFrame, PasswordInput, RecordTable, RecordView, useOffice } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";
import { hasWatermarkedMedia, isWatermarkedImage, mediaThumb, portfolioMedia, WatermarkBadge, WatermarkBanner } from "@/components/portal/office/watermark";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { demandCloseBody, demandRoute, type DemandCloseResult } from "@/lib/demand-route";
import {
  applyDemandVoiceDraft,
  demandAttributeSchemaPath,
  demandFormBlocks,
  demandPayload,
  emptyDemandDraft,
  emptyLocation,
  parseDemandAttributes,
  toggleCategoryId,
  type DemandAttributeDef,
  type DemandAttributeValue,
  type DemandDraft,
  type DemandLocation,
} from "@/lib/demand-form";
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
import { collaborationPath, officeSectionDenied, withLang } from "@/lib/portal-ux";
import { branchBody } from "@/lib/office-settings";
import {
  contactCreateBody,
  contactOptions,
  filterContacts,
  flattenCategories,
  manualDraftBody,
  manualDraftIssues,
  preferCategoryTree,
  recordId,
  searchCategories,
  type ManualField,
} from "@/lib/manual-listing";
import {
  classifySahibindenImportFailure,
  parseSahibindenListing,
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
  if (head === "contacts") return id === "new" ? <ContactForm /> : id ? <ContactDetail id={id} /> : <ContactList />;
  if (head === "listings") return <PortfolioList />;
  if (head === "portfolios") return id === "new" ? <PortfolioNew step={parts[2]} /> : id ? <PortfolioDetail id={id} /> : <PortfolioList />;
  if (head === "demands") return <DemandScreen id={id} />;
  if (head === "matches") return <SimpleList title={PORTAL_UX_COPY[locale].matches} path="matches" />;
  if (head === "calendar") return <Calendar />;
  if (head === "earnings") return <section className="glass-card"><p>{PORTAL_UX_COPY[locale].denied}</p></section>;
  if (head === "reports") return roleOf(office) === "agent" ? <SimpleList title={PORTAL_UX_COPY[locale].performance} path="reports/closings" /> : <ReportsHub parts={parts} tab={tab} />;
  if (head === "collaborations") return <Collaborations />;
  if (head === "lease") return <Lease />;
  if (head === "branches") return <BranchList />;
  if (head === "settings") return <Settings parts={parts.slice(1)} />;
  return <p className="glass-muted">Bu bölüm yok.</p>;
}

function useData(path: string) {
  const { officeId, notice } = useOffice();
  const [data, setData] = useState<unknown>(undefined);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (path === "" || /(?:^|[?&])(?:city_id|district_id)=0(?:&|$)/.test(path)) {
      return;
    }
    let cancelled = false;
    setFailed(false);
    officeCall(path, officeId)
      .then((payload) => {
        if (!cancelled) {
          setFailed(false);
          setData(payload);
        }
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setFailed(true);
          setData((current: unknown) => (current === undefined ? null : current));
        }
        notice(`Hata: ${error.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, notice, version]);
  return { data, failed, reload: () => setVersion((value) => value + 1) };
}

function ContactList() {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("contacts");
  return (
    <PageFrame title={copy.contacts} action={<Link className="ux-create" href={withLang("/portal/office/contacts/new", locale)}>+ {copy.newContact}</Link>}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} href={(row) => withLang(`/portal/office/contacts/${row.id}`, locale)} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
    </PageFrame>
  );
}

function ContactForm() {
  const { officeId, notice } = useOffice();
  return (
    <Form
      title="Yeni kişi"
      onSubmit={async (form) => {
        const payload = await officeCall("contacts", officeId, {
          method: "POST",
          body: { first_name: form.get("first_name"), last_name: form.get("last_name"), phone: form.get("phone"), email: form.get("email") || null },
        });
        notice("Kişi kaydedildi.");
        const id = one(payload)?.id;
        if (id) window.location.href = `/portal/office/contacts/${id}`;
      }}
    >
      <input name="first_name" placeholder="Ad" required />
      <input name="last_name" placeholder="Soyad" required />
      <input name="phone" placeholder="Telefon" required />
      <input name="email" type="email" placeholder="E-posta" />
    </Form>
  );
}

function ContactDetail({ id }: { id: string }) {
  const { officeId, office, notice } = useOffice();
  const item = useData(`contacts/${id}`);
  const role = roleOf(office);
  return (
    <section className="glass-card">
      <h2>Kişi</h2>
      <RecordView value={item.data} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => officeCall(`contacts/${id}/generate-intake-link`, officeId, { method: "POST", body: {} }).then((payload) => notice(String(one(payload)?.public_url ?? "Toplama bağlantısı hazır."))).catch((error: Error) => notice(`Hata: ${error.message}`))}>
          İlan toplama bağlantısı
        </button>
        {canDeleteRecords(role) ? (
          <ConfirmButton label="Sil" message="Kişi kalıcı olarak silinir." onConfirm={() => officeCall(`contacts/${id}`, officeId, { method: "DELETE" }).then(() => { window.location.href = "/portal/office/contacts"; }).catch((error: Error) => notice(`Hata: ${error.message}`))} />
        ) : null}
      </div>
    </section>
  );
}

function startDictation(onText: (text: string) => void): boolean {
  const host = window as unknown as {
    SpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null };
    webkitSpeechRecognition?: new () => { lang: string; start: () => void; onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null };
  };
  const Recognition = host.SpeechRecognition ?? host.webkitSpeechRecognition;
  if (!Recognition) {
    return false;
  }
  const recognition = new Recognition();
  recognition.lang = "tr-TR";
  recognition.onresult = (event) => {
    const parts: string[] = [];
    for (let index = 0; index < event.results.length; index += 1) {
      parts.push(event.results[index][0].transcript);
    }
    onText(parts.join(" "));
  };
  recognition.start();
  return true;
}

function VoiceDraft({ kind, onDemandResolved }: { kind: "portfolio" | "demand"; onDemandResolved?: (resolved: OfficeRecord) => void }) {
  const { officeId, notice } = useOffice();
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState<OfficeRecord | null>(null);
  const resolved = draft && isRecord(draft.resolved) ? draft.resolved : null;

  async function createFromDraft() {
    if (!resolved) {
      return;
    }
    if (kind === "portfolio") {
      const contactId = Number(resolved.contact_id);
      const categoryId = Number(resolved.category_id);
      const cityId = Number(resolved.city_id);
      const districtId = Number(resolved.district_id);
      const neighborhoodId = Number(resolved.neighborhood_id);
      const price = Number(resolved.price);
      if (!contactId || !categoryId || !cityId || !districtId || !neighborhoodId || !price) {
        notice("Taslak hazır. Eksik alanları formdan tamamlayın.");
        return;
      }
      const payload = await officeCall("portfolios/quick", officeId, {
        method: "POST",
        body: {
          contact_id: contactId,
          category_id: categoryId,
          city_id: cityId,
          district_id: districtId,
          neighborhood_id: neighborhoodId,
          price,
          type: resolved.type === "rent" ? "rent" : "sale",
          title: resolved.title || null,
          attributes: isRecord(resolved.attributes) ? resolved.attributes : {},
        },
      });
      const id = one(payload)?.id;
      window.location.href = id ? `/portal/office/portfolios/${id}` : "/portal/office/portfolios";
      return;
    }
    if (onDemandResolved) {
      onDemandResolved(resolved);
      notice("Taslak forma dolduruldu.");
      return;
    }
    window.location.href = "/portal/office/demands/new";
  }

  return (
    <section className="glass-card" data-screen={kind === "portfolio" ? "portfolio-voice" : undefined}>
      <h3>Sesli taslak</h3>
      <textarea value={transcript} placeholder="Konuşma metni" onChange={(event) => setTranscript(event.target.value)} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => { if (!startDictation(setTranscript)) notice("Bu tarayıcı konuşmayı metne çeviremiyor. Metni yazabilirsiniz."); }}>Konuş</button>
        <button className="glass-btn-lite" type="button" onClick={() => {
          officeCall(kind === "portfolio" ? "portfolios/voice-draft" : "demands/voice-draft", officeId, { method: "POST", body: { transcript } })
            .then((payload) => {
              const row = one(payload);
              setDraft(row);
              const resolvedRow = row && isRecord(row.resolved) ? row.resolved : row;
              if (kind === "demand" && onDemandResolved && resolvedRow) {
                onDemandResolved(resolvedRow);
                notice("Taslak forma dolduruldu.");
              } else {
                notice("Taslak hazır.");
              }
            })
            .catch((error: Error) => notice(`Hata: ${error.message}`));
        }}>Çözümle</button>
        {draft && kind === "portfolio" ? <button className="glass-btn" type="button" onClick={() => createFromDraft().catch((error: Error) => notice(`Hata: ${error.message}`))}>Taslağı kaydet</button> : null}
      </div>
      {kind === "portfolio" ? <RecordView value={draft} /> : null}
    </section>
  );
}

function ChunkedMedia({ id, onDone }: { id: string; onDone: () => void }) {
  const { officeId, notice } = useOffice();
  const [progress, setProgress] = useState("");

  async function send(file: File) {
    const fileType = file.type.startsWith("video/") ? "video" : "image";
    const max = fileType === "video" ? 200 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > max) {
      notice(fileType === "video" ? "Video 200 MB sınırını aşıyor." : "Görsel 10 MB sınırını aşıyor.");
      return;
    }
    const uploadId = crypto.randomUUID();
    const chunkSize = 2 * 1024 * 1024;
    const total = Math.max(1, Math.ceil(file.size / chunkSize));
    for (let index = 0; index < total; index += 1) {
      const form = new FormData();
      form.append("file", file.slice(index * chunkSize, (index + 1) * chunkSize), file.name);
      form.append("upload_id", uploadId);
      form.append("chunk_index", String(index));
      form.append("total_chunks", String(total));
      form.append("file_name", file.name);
      form.append("file_type", fileType);
      setProgress(`${index + 1}/${total}`);
      await officeCall(`portfolios/${id}/media/upload-chunk`, officeId, { method: "POST", form });
    }
    await officeCall(`portfolios/${id}/media/finalize-upload`, officeId, {
      method: "POST",
      body: { upload_id: uploadId, total_chunks: total, file_name: file.name, file_type: fileType, total_size: file.size },
    });
    setProgress("");
    notice("Dosya eklendi.");
    onDone();
  }

  return (
    <form className="glass-form" onSubmit={(event) => {
      event.preventDefault();
      const file = event.currentTarget.elements.namedItem("file");
      if (!(file instanceof HTMLInputElement) || !file.files?.[0]) {
        return;
      }
      send(file.files[0]).catch((error: Error) => { setProgress(""); notice(`Hata: ${error.message}`); });
    }}>
      <h3>Büyük dosya</h3>
      <input name="file" type="file" accept="image/*,video/mp4,video/webm" required />
      <button className="glass-btn-lite" type="submit">{progress ? `Yükleniyor ${progress}` : "Parça parça yükle"}</button>
    </form>
  );
}

function PortfolioNew({ step }: { step?: string }) {
  const { locale, notice } = useOffice();
  const manual = PORTAL_UX_COPY[locale].manual;
  if (step === "manual") return <PortfolioForm />;
  if (step === "voice") return <VoiceDraft kind="portfolio" />;
  if (step === "sahibinden") return <SahibindenImport />;
  if (step === "quick") return <PortfolioQuick />;
  if (step) return <p className="glass-muted">Bu bölüm yok.</p>;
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
        <Link className="portfolio-choice" href={withLang("/portal/office/portfolios/new/quick", locale)} data-choice="quick" onClick={() => notice(manual.quickToast)}>
          <span className="portfolio-choice-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28">
              <path d="M13 2L5 14h6l-1 8 9-14h-6l0-6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </span>
          <span>
            <strong>{manual.quick}</strong>
            <small>{manual.quickHint}</small>
          </span>
        </Link>
      </div>
      <p className="portfolio-secondary">
        <Link className="glass-link" href={withLang("/portal/office/portfolios/new/sahibinden", locale)} data-choice="sahibinden">{manual.sahibinden}</Link>
      </p>
    </section>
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
    if (missingRequired(rules, values, fileFlags(), exempt).length > 0) {
      notice(copy.missing);
      return;
    }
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
      <form className="glass-form" aria-busy={!loaded || pending} onSubmit={onSubmit}>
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
              <label key={rule.id}>
                {rule.label}
                <input type="file" accept="image/*,application/pdf" onChange={(event) => setFiles((current) => ({ ...current, [rule.id]: event.target.files?.[0] ?? null }))} />
              </label>
            );
          }
          if (rule.inputType === "checkbox") {
            return (
              <label key={rule.id}>
                <input type="checkbox" checked={values[rule.id] === "1"} onChange={(event) => setValues((current) => ({ ...current, [rule.id]: event.target.checked ? "1" : "" }))} />
                {rule.label}
              </label>
            );
          }
          return (
            <input
              key={rule.id}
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

function SahibindenImport() {
  const { officeId, notice } = useOffice();
  const [draft, setDraft] = useState<PortfolioImportDraft | null>(null);
  const [error, setError] = useState<SahibindenImportError | null>(null);
  const [pending, setPending] = useState(false);

  async function readListing(raw: string) {
    const parsed = parseSahibindenListing(raw);
    if (!parsed.ok) {
      setError("invalid");
      return;
    }
    setError(null);
    setPending(true);
    try {
      const payload = await officeCall("portfolios/import/sahibinden", officeId, { method: "POST", body: { url: parsed.url } });
      setDraft(portfolioDraftFromImport(payload));
      notice("İlan okundu. Alanları kontrol edip kaydedin.");
    } catch (caught) {
      const status = caught instanceof OfficeError ? caught.status : 0;
      const message = caught instanceof Error ? caught.message : "";
      setError(classifySahibindenImportFailure(status, message));
    } finally {
      setPending(false);
    }
  }

  if (draft) {
    return <PortfolioForm draft={draft} />;
  }

  return (
    <section className="glass-card" data-screen="sahibinden-import" data-loading={pending ? "true" : "false"}>
      <h2>Sahibinden linkiyle</h2>
      <form className="glass-form" aria-busy={pending} onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        readListing(String(form.get("url") ?? "")).catch(() => setError("upstream"));
      }}>
        <input name="url" placeholder="sahibinden.com ilan adresi veya ilan numarası" required aria-invalid={error ? true : undefined} disabled={pending} />
        {error ? <p className="glass-notice" data-tone="error" role="alert" data-error={error}>{SAHIBINDEN_IMPORT_ERROR_TEXT[error]}</p> : null}
        <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Okunuyor" : "Formu doldur"}</button>
      </form>
      <Link className="glass-link" href="/portal/office/portfolios/new">Seçenekler</Link>
    </section>
  );
}

function PortfolioForm({ draft }: { draft?: PortfolioImportDraft | null }) {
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
  const [invalid, setInvalid] = useState<ManualField | null>(null);
  const [title, setTitle] = useState(draft?.title ?? "");
  const [contactId, setContactId] = useState(draft?.contactId ?? "");
  const [contactQuery, setContactQuery] = useState("");
  const [personOpen, setPersonOpen] = useState(false);
  const [person, setPerson] = useState({ firstName: "", lastName: "", phone: "", email: "" });
  const [categoryId, setCategoryId] = useState(draft?.categoryId ?? "");
  const [categoryQuery, setCategoryQuery] = useState("");
  const [type, setType] = useState(draft?.type ?? "sale");
  const [price, setPrice] = useState(draft?.price ?? "");
  const [city, setCity] = useState(draft?.cityId ?? "");
  const [district, setDistrict] = useState(draft?.districtId ?? "");
  const [neighborhood, setNeighborhood] = useState(draft?.neighborhoodId ?? "");
  const districts = useData(city ? `locations/districts?city_id=${city}` : "");
  const neighborhoods = useData(district ? `locations/neighborhoods?district_id=${district}` : "");
  const people = contactOptions(contacts.data);
  const shownPeople = filterContacts(people, contactQuery);
  const categorySource = useTree ? tree.data : categories.data;
  const categoryReady = useTree || categories.data !== undefined;
  const categoryRows = categoryReady && categorySource != null ? flattenCategories(categorySource) : [];
  const shownCategories = searchCategories(categoryRows, categoryQuery);
  const categoryMissing = categoryReady && (categoryRows.length === 0 || (categoryQuery.trim() !== "" && shownCategories.length === 0));
  const draftInput = { contactId, categoryId, type, price, cityId: city, districtId: district, neighborhoodId: neighborhood, title };

  function mark(field: ManualField | null) {
    setInvalid(field);
    if (field === "price") notice(manual.priceInvalid);
    else if (field) notice(manual.missing);
  }

  async function createDraft(): Promise<string> {
    const body = manualDraftBody(draftInput);
    if (!body) {
      mark(manualDraftIssues(draftInput)[0] ?? "contact");
      return "";
    }
    const payload = await officeCall("portfolios/quick", officeId, { method: "POST", body });
    const id = recordId(payload);
    if (!id) {
      notice(manual.missing);
      return "";
    }
    setPortfolioId(id);
    setInvalid(null);
    return id;
  }

  async function saveDraft() {
    if (pending) return;
    if (manualDraftIssues(draftInput).length > 0) {
      mark(manualDraftIssues(draftInput)[0] ?? "contact");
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
      mark(manualDraftIssues(draftInput)[0] ?? "contact");
      return;
    }
    setPending(true);
    try {
      const id = portfolioId || await createDraft();
      if (!id) return;
      notice(portfolioId ? manual.next : manual.draftSaved);
      setStep(2);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : manual.missing}`);
    } finally {
      setPending(false);
    }
  }

  async function createPerson(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const body = contactCreateBody(person);
    if (!body) {
      const named = person.firstName.trim() !== "" && person.lastName.trim() !== "" && person.phone.trim() !== "";
      notice(named ? manual.emailInvalid : manual.missing);
      return;
    }
    setPending(true);
    try {
      const payload = await officeCall("contacts", officeId, { method: "POST", body });
      const id = recordId(payload);
      if (id) {
        setContactId(id);
        setContactQuery(`${body.first_name} ${body.last_name}`);
      }
      setPersonOpen(false);
      setPerson({ firstName: "", lastName: "", phone: "", email: "" });
      contacts.reload();
      notice(manual.personSaved);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : manual.missing}`);
    } finally {
      setPending(false);
    }
  }

  async function uploadMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!portfolioId || pending) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get("files[]");
    if (!(file instanceof File) || file.size === 0) {
      notice(manual.missing);
      return;
    }
    setPending(true);
    try {
      await officeCall(`portfolios/${portfolioId}/media`, officeId, { method: "POST", form });
      formElement.reset();
      notice(manual.uploaded);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : manual.missing}`);
    } finally {
      setPending(false);
    }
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
        <div data-screen="portfolio-manual-step-1">
          <label className="manual-pick">
            {manual.owner}
            <input
              name="contact_query"
              placeholder={manual.ownerSearch}
              value={contactQuery}
              aria-invalid={invalid === "contact" || undefined}
              onChange={(event) => { setContactQuery(event.target.value); if (invalid === "contact") setInvalid(null); }}
            />
          </label>
          <ul className="manual-results" data-list="contacts">
            {shownPeople.map((row) => (
              <li key={row.id}>
                <button type="button" aria-selected={contactId === row.id} onClick={() => { setContactId(row.id); setContactQuery(row.label); setInvalid(invalid === "contact" ? null : invalid); notice(manual.owner); }}>
                  {row.label}
                </button>
              </li>
            ))}
          </ul>
          {personOpen ? (
            <form className="glass-form" onSubmit={(event) => { createPerson(event).catch(() => notice(manual.missing)); }}>
              <input name="first_name" placeholder={copy.firstName} required value={person.firstName} onChange={(event) => setPerson((current) => ({ ...current, firstName: event.target.value }))} />
              <input name="last_name" placeholder={copy.lastName} required value={person.lastName} onChange={(event) => setPerson((current) => ({ ...current, lastName: event.target.value }))} />
              <input name="phone" placeholder={copy.phone} required value={person.phone} onChange={(event) => setPerson((current) => ({ ...current, phone: event.target.value }))} />
              <input name="email" type="email" placeholder={copy.email} value={person.email} onChange={(event) => setPerson((current) => ({ ...current, email: event.target.value }))} />
              <div className="glass-actions">
                <button className="glass-btn" type="submit" disabled={pending}>{copy.add}</button>
                <button className="glass-btn-lite" type="button" onClick={() => { setPersonOpen(false); notice(copy.listings.cancel); }}>{copy.listings.cancel}</button>
              </div>
            </form>
          ) : (
            <button className="glass-btn-lite" type="button" onClick={() => { setPersonOpen(true); notice(manual.newPerson); }}>+ {manual.newPerson}</button>
          )}
          <label className="manual-pick">
            {manual.category}
            <input
              name="category_query"
              placeholder={manual.categorySearch}
              value={categoryQuery}
              aria-invalid={invalid === "category" || undefined}
              onChange={(event) => { setCategoryQuery(event.target.value); if (invalid === "category") setInvalid(null); }}
            />
          </label>
          {categoryMissing ? <p className="glass-notice" data-tone="error" role="status">{manual.categoryEmpty}</p> : null}
          <ul className="manual-results" data-list="categories">
            {shownCategories.map((row) => (
              <li key={row.id}>
                <button type="button" aria-selected={categoryId === row.id} style={{ paddingLeft: 12 + row.depth * 12 }} onClick={() => { setCategoryId(row.id); setCategoryQuery(row.label); setInvalid(invalid === "category" ? null : invalid); notice(manual.category); }}>
                  {row.label}
                </button>
              </li>
            ))}
          </ul>
          <select name="type" required value={type} aria-invalid={invalid === "type" || undefined} onChange={(event) => setType(event.target.value === "rent" ? "rent" : "sale")}>
            <option value="sale">{manual.sale}</option>
            <option value="rent">{manual.rent}</option>
          </select>
          <input name="price" inputMode="decimal" placeholder={manual.price} required value={price} aria-invalid={invalid === "price" || undefined} onChange={(event) => { setPrice(event.target.value); if (invalid === "price") setInvalid(null); }} />
          <select name="city_id" required value={city} aria-invalid={invalid === "city" || undefined} onChange={(event) => { setCity(event.target.value); setDistrict(""); setNeighborhood(""); if (invalid === "city") setInvalid(null); }}>
            <option value="">{manual.city}</option>
            {rows(cities.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
          <select name="district_id" required value={district} aria-invalid={invalid === "district" || undefined} onChange={(event) => { setDistrict(event.target.value); setNeighborhood(""); if (invalid === "district") setInvalid(null); }}>
            <option value="">{manual.district}</option>
            {rows(districts.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
          <select name="neighborhood_id" required value={neighborhood} aria-invalid={invalid === "neighborhood" || undefined} onChange={(event) => { setNeighborhood(event.target.value); if (invalid === "neighborhood") setInvalid(null); }}>
            <option value="">{manual.neighborhood}</option>
            {rows(neighborhoods.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" disabled={pending} onClick={() => { saveDraft().catch(() => notice(manual.missing)); }}>{manual.saveDraft}</button>
            <button className="glass-btn" type="button" disabled={pending} onClick={() => { nextStep().catch(() => notice(manual.missing)); }}>{manual.next}</button>
          </div>
        </div>
      ) : (
        <div data-screen="portfolio-manual-step-2">
          <input name="title" placeholder={manual.listingTitle} value={title} onChange={(event) => setTitle(event.target.value)} />
          <form className="glass-form" onSubmit={(event) => { uploadMedia(event).catch(() => notice(manual.missing)); }}>
            <input name="files[]" type="file" accept="image/*,video/mp4,application/pdf" required />
            <button className="glass-btn-lite" type="submit" disabled={pending}>{manual.upload}</button>
          </form>
          {portfolioId ? <ChunkedMedia id={portfolioId} onDone={() => undefined} /> : null}
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={() => { setStep(1); notice(manual.backToast); }}>{manual.back}</button>
            <button className="glass-btn" type="button" disabled={pending} onClick={() => { finish().catch(() => notice(manual.missing)); }}>{manual.finish}</button>
          </div>
        </div>
      )}
      <Link className="glass-link" href={withLang("/portal/office/portfolios/new", locale)}>{manual.choices}</Link>
    </section>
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

function PortfolioCompletion({ id, portfolio, onSaved }: { id: string; portfolio: OfficeRecord | null; onSaved: () => void }) {
  const { officeId, notice } = useOffice();
  const status = String(portfolio?.status ?? "");
  const type = String(portfolio?.type ?? "sale");
  const categoryId = Number(portfolio?.category_id ?? 0);
  const definitions = useData(categoryId > 0 ? `categories/${categoryId}/attributes?type=${type}` : "");
  const requirements = useData(`portfolios/${id}/compliance-requirements?stage=activate`);
  const [values, setValues] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});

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
  const listed = portfolio?.is_listed === true || portfolio?.is_listed === 1;
  if (!portfolio || status === "closed" || status === "pending_closing_approval" || (status === "active" && listed && missing.length === 0)) {
    return null;
  }

  async function saveFields(form: FormData) {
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
    const eidsCode = String(form.get("eids_code") ?? "");
    const eidsExpiry = String(form.get("eids_expires_at") ?? "");
    if (eidsCode !== "" || eidsExpiry !== "") {
      await officeCall(`portfolios/${id}`, officeId, {
        method: "PUT",
        body: {
          ...(eidsCode !== "" ? { eids_code: eidsCode } : {}),
          ...(eidsExpiry !== "" ? { eids_expires_at: eidsExpiry } : {}),
        },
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
    <form className="glass-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const publish = event.nativeEvent.submitter?.getAttribute("name") === "publish";
      saveFields(form).then(async () => {
        if (!publish) {
          notice("Alanlar kaydedildi.");
          onSaved();
          return;
        }
        if (status === "active") {
          await officeCall(`portfolios/${id}`, officeId, { method: "PUT", body: { is_listed: true } });
          notice("İlan yayına alındı.");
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
      }).catch((error: Error) => notice(`Hata: ${error.message}`));
    }}>
      <h3>Yayın için eksikler</h3>
      {missing.length > 0 ? <p className="glass-muted">{missing.join(", ")}</p> : null}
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
            <label key={ruleId}>
              {String(rule.label ?? "Evrak")}
              <input type="file" accept="image/*,application/pdf" onChange={(event) => setFiles((current) => ({ ...current, [ruleId]: event.target.files?.[0] ?? null }))} />
            </label>
          );
        }
        return (
          <input
            key={ruleId}
            type={inputType === "date" ? "date" : inputType === "number" ? "number" : "text"}
            placeholder={String(rule.label ?? "Evrak")}
            value={values[-ruleId] ?? ""}
            onChange={(event) => setValues((current) => ({ ...current, [-ruleId]: event.target.value }))}
          />
        );
      })}
      <input name="eids_code" placeholder="EİDS yetki kodu" defaultValue={typeof portfolio.eids_code === "string" ? portfolio.eids_code : ""} />
      <input name="eids_expires_at" type="date" defaultValue={typeof portfolio.eids_expires_at === "string" ? portfolio.eids_expires_at.slice(0, 10) : ""} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="submit">Kaydet</button>
        <button className="glass-btn" id="portfolio-publish" name="publish" type="submit">{status === "active" ? "Sitede yayınla" : "Aktife al"}</button>
      </div>
    </form>
  );
}

function PortfolioGallery({ portfolio }: { portfolio: OfficeRecord | null }) {
  const items = portfolioMedia(portfolio);
  if (items.length === 0) {
    return null;
  }
  return (
    <ul className="portfolio-media">
      {items.map((item, index) => {
        const src = mediaThumb(item);
        return (
          <li key={String(item.id ?? index)}>
            {src ? <img alt="" src={src} /> : null}
            <WatermarkBadge flagged={isWatermarkedImage(item)} />
          </li>
        );
      })}
    </ul>
  );
}

function PortfolioDetail({ id }: { id: string }) {
  const { officeId, office, locale, notice } = useOffice();
  const item = useData(`portfolios/${id}`);
  const role = roleOf(office);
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
  const primary = portfolio ? portfolioPrimaryKind(portfolio, canVerify(office)) : null;
  function runPrimary(kind: PortfolioPrimaryKind) {
    if (kind === "approve") {
      void act(`portfolios/${id}/approve`);
      return;
    }
    if (kind === "showcase") {
      void act(`portfolios/${id}/generate-showcase-link`);
      return;
    }
    if (kind === "sahibinden") {
      const input = document.getElementById("sahibinden-url");
      input?.scrollIntoView({ block: "center" });
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    document.getElementById("portfolio-publish")?.scrollIntoView({ block: "center" });
    if (document.getElementById("portfolio-publish") instanceof HTMLButtonElement) {
      (document.getElementById("portfolio-publish") as HTMLButtonElement).click();
    }
  }
  return (
    <section className="glass-card">
      <h2>Portföy</h2>
      {isUltraQuickDraft(portfolio) ? <p className="glass-muted" data-hint="quick-draft">{PORTAL_UX_COPY[locale].quickPublish.draftHint}</p> : null}
      <WatermarkBanner show={hasWatermarkedMedia(portfolio)} />
      <PortfolioSummary portfolio={portfolio} primary={primary} onPrimary={runPrimary} />
      <PortfolioGallery portfolio={portfolio} />
      <PortfolioCompletion id={id} portfolio={one(item.data)} onSaved={() => item.reload()} />
      <div className="glass-actions">
        {canVerify(office) ? <button className="glass-btn-lite" type="button" onClick={() => act(`portfolios/${id}/approve`)}>Onayla</button> : null}
        <button className="glass-btn-lite" type="button" onClick={() => act(`portfolios/${id}/generate-showcase-link`)}>Vitrin bağlantısı</button>
        {canDeleteRecords(role) ? <ConfirmButton label="Sil" message="Portföy kalıcı olarak silinir." onConfirm={() => officeCall(`portfolios/${id}`, officeId, { method: "DELETE" }).then(() => { window.location.href = "/portal/office/portfolios"; }).catch((error: Error) => notice(`Hata: ${error.message}`))} /> : null}
      </div>
      <form className="glass-form" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        act(`portfolios/${id}/import/sahibinden/apply`, { url: form.get("url") });
      }}>
        <input id="sahibinden-url" name="url" placeholder="Sahibinden ilan adresi" required />
        <button className="glass-btn-lite" type="submit">Sahibinden üzerinden doldur</button>
      </form>
      <form onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        officeCall(`portfolios/${id}/media`, officeId, { method: "POST", form }).then(() => { notice("Görsel eklendi."); item.reload(); }).catch((error: Error) => notice(`Hata: ${error.message}`));
      }}>
        <input name="files[]" type="file" accept="image/*,video/mp4,application/pdf" required />
        <button className="glass-btn-lite" type="submit">Dosya yükle</button>
      </form>
      <ChunkedMedia id={id} onDone={() => item.reload()} />
      {canVerify(office) ? (
        <Form title="Geri çevir" onSubmit={async (form) => { await act(`portfolios/${id}/reject`, { rejection_reason: form.get("rejection_reason") }); }}>
          <textarea name="rejection_reason" minLength={5} placeholder="Gerekçe" required />
        </Form>
      ) : null}
      <ClosingForm id={id} portfolio={one(item.data)} onDone={() => item.reload()} />
    </section>
  );
}

function ClosingForm({ id, portfolio, onDone }: { id: string; portfolio: OfficeRecord | null; onDone: () => void }) {
  const { officeId, office, notice } = useOffice();
  const status = String(portfolio?.status ?? "");
  const rent = String(portfolio?.type ?? "") === "rent";
  const stage = rent ? "close_rent" : "close_sale";
  const contacts = useData(status === "closed" || !portfolio ? "" : "contacts?limit=100");
  const demands = useData(status === "closed" || !portfolio ? "" : `portfolios/${id}/closable-demands`);
  const requirements = useData(status === "closed" || !portfolio ? "" : `portfolios/${id}/compliance-requirements?stage=${stage}`);
  const [values, setValues] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [result, setResult] = useState("success");
  const [coop, setCoop] = useState("none");
  const [demandPick, setDemandPick] = useState("");
  const demandDetail = useData(coop === "internal" && demandPick ? `demands/${demandPick}` : "");
  if (!portfolio || status === "closed") {
    return null;
  }
  if (status === "pending_closing_approval") {
    const canFinalize = Boolean(office?.can_verify_closings) || roleOf(office) === "owner";
    return (
      <section className="glass-card">
        <h3>Kapanış onayı</h3>
        <p className="glass-muted">Evraklar kontrol bekliyor.</p>
        {canFinalize ? <button className="glass-btn" type="button" onClick={() => officeCall(`portfolios/${id}/finalize-closing`, officeId, { method: "POST", body: {} }).then((payload) => { notice(typeof payload.message === "string" ? payload.message : "Kapanış onaylandı."); onDone(); }).catch((error: Error) => notice(`Hata: ${error.message}`))}>Kapanışı onayla</button> : null}
      </section>
    );
  }

  const requirementData = one(requirements.data);
  const rules = Array.isArray(requirementData?.rules) ? requirementData.rules.filter(isRecord) : [];
  const demandRecord = one(demandDetail.data);
  const agreements = Array.isArray(demandRecord?.showing_agreements) ? demandRecord.showing_agreements.filter(isRecord) : [];

  return (
    <form className="glass-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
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
      send().catch((error: Error) => notice(`Hata: ${error.message}`));
    }}>
      <h3>Kapanış</h3>
      <select value={result} onChange={(event) => setResult(event.target.value)}>
        <option value="success">{rent ? "Kiralandı" : "Satıldı"}</option>
        <option value="failure">Başarısız</option>
      </select>
      {result === "failure" ? (
        <textarea name="cancellation_reason" minLength={20} placeholder="İptal gerekçesi, en az 20 karakter" required />
      ) : (
        <>
          <select name="buyer_id" required defaultValue=""><option value="">Alıcı</option>{rows(contacts.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["first_name"])}</option>)}</select>
          <input name="closing_price" type="number" min="0" step="0.01" placeholder="Kapanış fiyatı" required />
          <input name="closing_commission" type="number" min="0" step="0.01" placeholder="Hizmet bedeli" required />
          <select name="invoice_issued" defaultValue="0"><option value="0">Fatura yok</option><option value="1">Fatura var</option></select>
          {rent ? <input name="deposit_amount" type="number" min="0" step="0.01" placeholder="Depozito" required /> : null}
          <select name="demand_id" value={demandPick} required={coop === "internal"} onChange={(event) => setDemandPick(event.target.value)}><option value="">Talep</option>{rows(demands.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["title", "name"])}</option>)}</select>
          <input name="demand_commission" type="number" min="0" step="0.01" placeholder="Talep hizmet bedeli" />
          <select value={coop} onChange={(event) => setCoop(event.target.value)}>
            <option value="none">İşbirliği yok</option>
            <option value="internal">İç ofis</option>
            <option value="external">Dış ofis</option>
          </select>
          {coop === "internal" ? (
            <select name="showing_agreement_id" defaultValue="">
              <option value="">{agreements.length > 0 ? "Gösterim sözleşmesi" : "Bu talepte gösterim sözleşmesi yok"}</option>
              {agreements.map((row) => {
                const portfolioTitle = isRecord(row.portfolio) ? text(row.portfolio, ["title"]) : "";
                const when = typeof row.executed_at === "string" ? row.executed_at.slice(0, 10) : "";
                const label = [portfolioTitle, when].filter((part) => part !== "").join(" · ");
                return <option key={String(row.id)} value={String(row.id)}>{label || String(row.id)}</option>;
              })}
            </select>
          ) : null}
          {coop === "external" ? (
            <>
              <input name="external_agency_broker" placeholder="Dış ofis yetkilisi" required />
              <input name="external_agency_license" placeholder="Yetki belge no" required />
              <input name="external_coop_split_percent" type="number" min="0" max="100" step="0.01" placeholder="Paylaşım oranı" required />
            </>
          ) : null}
          {rules.map((row) => {
            const rule = isRecord(row.rule) ? row.rule : null;
            if (!rule || rule.is_required !== true) {
              return null;
            }
            const ruleId = Number(rule.id);
            const inputType = String(rule.input_type ?? "text");
            if (inputType === "file") {
              return (
                <label key={ruleId}>
                  {String(rule.label ?? "Evrak")}
                  <input type="file" accept="image/*,application/pdf" onChange={(event) => setFiles((current) => ({ ...current, [ruleId]: event.target.files?.[0] ?? null }))} />
                </label>
              );
            }
            return (
              <input
                key={ruleId}
                type={inputType === "date" ? "date" : inputType === "number" ? "number" : "text"}
                placeholder={String(rule.label ?? "Evrak")}
                value={values[ruleId] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [ruleId]: event.target.value }))}
              />
            );
          })}
        </>
      )}
      <input name="closed_at" type="date" required />
      <textarea name="note" placeholder="Not" />
      <button className="glass-btn" type="submit">Kapanışı gönder</button>
    </form>
  );
}

function PortfolioSummary({
  portfolio,
  primary,
  onPrimary,
}: {
  portfolio: OfficeRecord | null;
  primary: PortfolioPrimaryKind | null;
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
  const price = amount == null ? "" : new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(amount);
  const shown = price && portfolioRent(row) ? `${price}/ay` : price;
  const consultant = portfolioConsultant(row);
  return (
    <article className="ux-port-summary">
      {src ? <img alt="" src={src} /> : <span className="ux-port-swatch" style={{ background: portfolioSwatch(String(row.id ?? portfolioTitle(row))) }} />}
      <div>
        <h3>{portfolioTitle(row)}</h3>
        <p className="ux-port-meta">{[portfolioCode(row), shown, consultant].filter(Boolean).join(" · ")}</p>
        {status ? <span className="ux-port-pill" data-tab={tab ?? "all"}>{status}</span> : null}
        {primary ? <button className="glass-btn" type="button" onClick={() => onPrimary(primary)}>{primaryLabel(primary, String(row.status ?? ""))}</button> : null}
      </div>
    </article>
  );
}

function primaryLabel(kind: PortfolioPrimaryKind, status: string): string {
  if (kind === "approve") return "Onayla";
  if (kind === "sahibinden") return "Sahibinden kodu";
  if (kind === "showcase") return "Vitrin bağlantısı";
  return status === "active" ? "Sitede yayınla" : "Aktife al";
}

function DemandScreen({ id }: { id?: string }) {
  const route = demandRoute(id);
  if (route === "create") return <DemandForm />;
  if (route === "pool") return <DemandPool />;
  if (route === "detail" && id) return <DemandDetail id={id} />;
  if (route === "missing") return <DemandMissing />;
  return <DemandList />;
}

function DemandPool() {
  const { locale } = useOffice();
  return (
    <PageFrame title={PORTAL_UX_COPY[locale].demands}>
      <p>Ofis içi talep havuzu hazırlanıyor</p>
      <Link className="glass-btn-lite" href={withLang("/portal/office/demands", locale)}>Listeye dön</Link>
    </PageFrame>
  );
}

function DemandMissing() {
  const { locale } = useOffice();
  return (
    <PageFrame title={PORTAL_UX_COPY[locale].demands}>
      <p>Talep bulunamadı.</p>
      <Link className="glass-btn-lite" href={withLang("/portal/office/demands", locale)}>Listeye dön</Link>
    </PageFrame>
  );
}

function DemandList() {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("demands");
  return (
    <PageFrame title={copy.demands} action={<Link className="ux-create" href={withLang("/portal/office/demands/new", locale)}>+ {copy.newDemand}</Link>}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} href={(row) => withLang(`/portal/office/demands/${row.id}`, locale)} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
    </PageFrame>
  );
}

function useMergedDemandAttributes(categoryIds: number[]): DemandAttributeDef[] {
  const { officeId } = useOffice();
  const [defs, setDefs] = useState<DemandAttributeDef[]>([]);
  const key = categoryIds.join(",");
  useEffect(() => {
    if (categoryIds.length === 0) {
      setDefs([]);
      return;
    }
    let cancelled = false;
    Promise.all(categoryIds.map((id) => officeCall(demandAttributeSchemaPath(id), officeId).catch(() => null)))
      .then((payloads) => {
        if (cancelled) return;
        const merged = new Map<number, DemandAttributeDef>();
        for (const payload of payloads) {
          for (const def of parseDemandAttributes(payload)) merged.set(def.id, def);
        }
        setDefs([...merged.values()]);
      });
    return () => {
      cancelled = true;
    };
  }, [key, officeId]);
  return defs;
}

function optionalNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function DemandLocationRow({
  row,
  cities,
  onChange,
  onRemove,
}: {
  row: DemandLocation;
  cities: OfficeRecord[];
  onChange: (row: DemandLocation) => void;
  onRemove: () => void;
}) {
  const districts = useData(row.city_id ? `locations/districts?city_id=${row.city_id}` : "");
  const neighborhoods = useData(row.district_id ? `locations/neighborhoods?district_id=${row.district_id}` : "");
  return (
    <div className="ux-location-row">
      <select value={row.city_id ?? ""} onChange={(event) => onChange({ city_id: optionalNumber(event.target.value), district_id: null, neighborhood_id: null, complex_id: null })}>
        <option value="">İl</option>
        {cities.map((city) => <option key={String(city.id)} value={String(city.id)}>{text(city, ["name"])}</option>)}
      </select>
      <select value={row.district_id ?? ""} onChange={(event) => onChange({ ...row, district_id: optionalNumber(event.target.value), neighborhood_id: null, complex_id: null })}>
        <option value="">İlçe</option>
        {rows(districts.data).map((item) => <option key={String(item.id)} value={String(item.id)}>{text(item, ["name"])}</option>)}
      </select>
      <select value={row.neighborhood_id ?? ""} onChange={(event) => onChange({ ...row, neighborhood_id: optionalNumber(event.target.value), complex_id: null })}>
        <option value="">Mahalle</option>
        {rows(neighborhoods.data).map((item) => <option key={String(item.id)} value={String(item.id)}>{text(item, ["name"])}</option>)}
      </select>
      <button className="glass-btn-lite" type="button" onClick={onRemove}>Konumu kaldır</button>
    </div>
  );
}

function DemandAttributeField({ def, value, onChange }: { def: DemandAttributeDef; value: DemandAttributeValue | undefined; onChange: (row: DemandAttributeValue) => void }) {
  const current: DemandAttributeValue = value ?? { definition_id: def.id, value: def.kind === "multi" ? [] : null, min_value: null, max_value: null, is_deal_breaker: false };
  return (
    <label className="ux-field">
      <span>{def.label}</span>
      {def.kind === "range" ? (
        <span className="ux-range">
          <input type="number" value={current.min_value ?? ""} placeholder="Min" onChange={(event) => onChange({ ...current, min_value: optionalNumber(event.target.value) })} />
          <input type="number" value={current.max_value ?? ""} placeholder="Max" onChange={(event) => onChange({ ...current, max_value: optionalNumber(event.target.value) })} />
        </span>
      ) : def.kind === "multi" ? (
        <select multiple value={Array.isArray(current.value) ? current.value : []} onChange={(event) => onChange({ ...current, value: Array.from(event.target.selectedOptions).map((option) => option.value) })}>
          {def.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : def.kind === "choice" ? (
        <select value={typeof current.value === "string" ? current.value : ""} onChange={(event) => onChange({ ...current, value: event.target.value || null })}>
          <option value="">Fark etmez</option>
          {def.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input type={def.kind === "number" ? "number" : "text"} value={typeof current.value === "string" || typeof current.value === "number" ? current.value : ""} onChange={(event) => onChange({ ...current, value: def.kind === "number" ? event.target.value : (event.target.value || null) })} />
      )}
      <label>
        <input type="checkbox" checked={current.is_deal_breaker} onChange={(event) => onChange({ ...current, is_deal_breaker: event.target.checked })} />
        Olmazsa olmaz
      </label>
    </label>
  );
}

function DemandForm() {
  const { officeId, notice, locale } = useOffice();
  const contacts = useData("contacts?limit=100");
  const categories = useData("categories");
  const cities = useData("locations/cities");
  const me = useData("me");
  const [draft, setDraft] = useState<DemandDraft>(() => emptyDemandDraft());
  const [ready, setReady] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [pending, setPending] = useState(false);
  const attributeDefs = useMergedDemandAttributes(draft.category_ids);
  const contactList = contactOptions(contacts.data);
  const categoryList = searchCategories(flattenCategories(categories.data), categoryQuery);

  useEffect(() => {
    if (ready || !isRecord(me.data)) {
      return;
    }
    const user = isRecord(me.data.user) ? me.data.user : me.data;
    const match = user.demand_match_network_default === true || user.demand_match_network_default === 1;
    setDraft((current) => ({ ...current, match_network: match }));
    setReady(true);
  }, [me.data, ready]);

  function setAttribute(row: DemandAttributeValue) {
    setDraft((current) => {
      const others = current.attributes.filter((item) => item.definition_id !== row.definition_id);
      return { ...current, attributes: [...others, row] };
    });
  }

  async function save() {
    if (pending) return;
    demandFormBlocks(draft);
    setPending(true);
    try {
      await officeCall("demands", officeId, { method: "POST", body: demandPayload(draft) });
      notice("Talep kaydedildi.");
      window.location.href = withLang("/portal/office/demands", locale);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "Talep kaydedilemedi."}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <PageFrame title="Yeni talep">
      <VoiceDraft kind="demand" onDemandResolved={(resolved) => setDraft((current) => applyDemandVoiceDraft(current, resolved))} />
      <section className="glass-card" data-screen="demand-form">
        <h2>Yeni talep</h2>
        <label className="ux-field">
          <span>Kişi</span>
          <select value={draft.contact_id ?? ""} onChange={(event) => setDraft((current) => ({ ...current, contact_id: optionalNumber(event.target.value) }))}>
            <option value="">Kişi seçilmedi</option>
            {contactList.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
        </label>
        <label className="ux-field">
          <span>Satılık / kiralık</span>
          <select value={draft.type} onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value === "sale" || event.target.value === "rent" ? event.target.value : "" }))}>
            <option value="">Fark etmez</option>
            <option value="sale">Satılık</option>
            <option value="rent">Kiralık</option>
          </select>
        </label>
        <fieldset className="ux-field">
          <legend>Kategoriler</legend>
          <input value={categoryQuery} placeholder="Kategori ara" onChange={(event) => setCategoryQuery(event.target.value)} />
          <div className="ux-choices">
            {categoryList.map((row) => {
              const id = Number(row.id);
              const checked = draft.category_ids.includes(id);
              return (
                <label key={row.id} style={{ paddingLeft: row.depth * 12 }}>
                  <input type="checkbox" checked={checked} onChange={() => setDraft((current) => ({ ...current, category_ids: toggleCategoryId(current.category_ids, id) }))} />
                  {row.label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="ux-field">
          <legend>Konumlar</legend>
          {draft.locations.map((row, index) => (
            <DemandLocationRow
              key={index}
              row={row}
              cities={rows(cities.data)}
              onChange={(next) => setDraft((current) => ({ ...current, locations: current.locations.map((item, itemIndex) => itemIndex === index ? next : item) }))}
              onRemove={() => setDraft((current) => ({ ...current, locations: current.locations.filter((_, itemIndex) => itemIndex !== index) }))}
            />
          ))}
          <button className="glass-btn-lite" type="button" onClick={() => setDraft((current) => ({ ...current, locations: [...current.locations, emptyLocation()] }))}>Konum ekle</button>
        </fieldset>
        <label className="ux-field"><span>Alt fiyat</span><input type="number" value={draft.min_price ?? ""} onChange={(event) => setDraft((current) => ({ ...current, min_price: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>Üst fiyat</span><input type="number" value={draft.max_price ?? ""} onChange={(event) => setDraft((current) => ({ ...current, max_price: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>Fiyat toleransı %</span><input type="number" min={0} max={100} value={draft.price_tolerance_percent ?? ""} onChange={(event) => setDraft((current) => ({ ...current, price_tolerance_percent: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field">
          <span>Fiyat olmazsa olmaz</span>
          <input type="checkbox" checked={draft.price_is_deal_breaker} onChange={(event) => setDraft((current) => ({ ...current, price_is_deal_breaker: event.target.checked }))} />
        </label>
        <label className="ux-field"><span>Alt m²</span><input type="number" value={draft.min_size ?? ""} onChange={(event) => setDraft((current) => ({ ...current, min_size: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>Üst m²</span><input type="number" value={draft.max_size ?? ""} onChange={(event) => setDraft((current) => ({ ...current, max_size: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>m² toleransı %</span><input type="number" min={0} max={100} value={draft.m2_tolerance_percent ?? ""} onChange={(event) => setDraft((current) => ({ ...current, m2_tolerance_percent: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field">
          <span>m² olmazsa olmaz</span>
          <input type="checkbox" checked={draft.size_is_deal_breaker} onChange={(event) => setDraft((current) => ({ ...current, size_is_deal_breaker: event.target.checked }))} />
        </label>
        <label className="ux-field"><span>Süre (gün)</span><input type="number" min={1} max={365} value={draft.duration_days ?? ""} onChange={(event) => setDraft((current) => ({ ...current, duration_days: optionalNumber(event.target.value) }))} /></label>
        {attributeDefs.map((def) => (
          <DemandAttributeField key={def.id} def={def} value={draft.attributes.find((row) => row.definition_id === def.id)} onChange={setAttribute} />
        ))}
        <label className="ux-field"><span>Not</span><textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} /></label>
        <label>
          <input type="checkbox" checked={draft.match_network} onChange={(event) => setDraft((current) => ({ ...current, match_network: event.target.checked }))} />
          Diğer StartKey portföyleri ile eşleşsin
        </label>
        <div className="glass-actions">
          <button className="glass-btn" type="button" disabled={pending} onClick={() => { void save(); }}>Kaydet</button>
        </div>
      </section>
    </PageFrame>
  );
}

function DemandDetail({ id }: { id: string }) {
  const { officeId, office, locale, notice } = useOffice();
  const item = useData(`demands/${id}`);
  const record = one(item.data);
  const missing = item.failed || (item.data !== undefined && (record == null || record.id == null));
  const [closeOpen, setCloseOpen] = useState(false);
  const [result, setResult] = useState<DemandCloseResult>("success");
  const [note, setNote] = useState("");
  if (item.data === undefined && !item.failed) {
    return (
      <section className="glass-card">
        <h2>Talep</h2>
        <RecordView value={undefined} />
      </section>
    );
  }
  if (missing) {
    return (
      <PageFrame title="Talep">
        <p>Talep yüklenemedi.</p>
        <Link className="glass-btn-lite" href={withLang("/portal/office/demands", locale)}>Listeye dön</Link>
      </PageFrame>
    );
  }
  function cancelClose() {
    setCloseOpen(false);
    notice("Kapatma iptal edildi.");
  }
  function confirmClose() {
    const body = demandCloseBody(result, note);
    setCloseOpen(false);
    officeCall(`demands/${id}/close-external`, officeId, { method: "POST", body })
      .then(() => item.reload())
      .catch((error: Error) => notice(`Hata: ${error.message}`));
  }
  return (
    <section className="glass-card">
      <h2>Talep</h2>
      <RecordView value={item.data} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => { setResult("success"); setNote(""); setCloseOpen(true); }}>Kapat</button>
        {canDeleteRecords(roleOf(office)) ? <ConfirmButton label="Sil" message="Talep kalıcı olarak silinir." onConfirm={() => officeCall(`demands/${id}`, officeId, { method: "DELETE" }).then(() => { window.location.href = "/portal/office/demands"; }).catch((error: Error) => notice(`Hata: ${error.message}`))} /> : null}
      </div>
      <ConfirmDialog open={closeOpen} title="Talebi kapat" message="Sonucu seçin. Vazgeç istek göndermez." confirmLabel="Kapat" onConfirm={confirmClose} onCancel={cancelClose}>
        <label className="ux-field">
          <span>Sonuç</span>
          <select value={result} onChange={(event) => setResult(event.target.value as DemandCloseResult)}>
            <option value="success">Başarılı</option>
            <option value="failure">Başarısız</option>
            <option value="cancelled">İptal</option>
          </select>
        </label>
        <label className="ux-field">
          <span>Not</span>
          <textarea value={note} rows={3} onChange={(event) => setNote(event.target.value)} />
        </label>
      </ConfirmDialog>
    </section>
  );
}

function Calendar() {
  const { officeId, notice, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("appointments");
  return (
    <PageFrame title={copy.calendar}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} empty={copy.noAppointments} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
      <Form
        title="Randevu"
        onSubmit={async (form) => {
          await officeCall("appointments", officeId, { method: "POST", body: { title: form.get("title"), starts_at: form.get("starts_at") } });
          notice("Randevu kaydedildi.");
          list.reload();
        }}
      >
        <input name="title" placeholder="Başlık" required />
        <input name="starts_at" type="datetime-local" required />
      </Form>
    </PageFrame>
  );
}

function ReportsHub({ parts, tab }: { parts: string[]; tab: string }) {
  void parts;
  void tab;
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  return (
    <PageFrame title={copy.reports} crumb={[copy.office, copy.reports]}>
      <ReportRows />
    </PageFrame>
  );
}

function ReportRows() {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("reports/closings");
  return <RecordTable rows={rows(list.data)} loading={list.data === undefined} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />;
}

function Collaborations() {
  const { officeId, notice, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const [direction, setDirection] = useState<"in" | "out">("in");
  const list = useData(collaborationPath(direction));
  async function send(id: unknown, action: "accept" | "reject") {
    try {
      await officeCall(`collaboration-requests/${id}/${action}`, officeId, { method: "PUT", body: {} });
      list.reload();
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "İşlem tamamlanamadı."}`);
    }
  }
  return (
    <PageFrame title={copy.collaborations}>
      <div className="ux-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={direction === "in"} onClick={() => setDirection("in")}>{copy.collaborationIn}</button>
        <button type="button" role="tab" aria-selected={direction === "out"} onClick={() => setDirection("out")}>{copy.collaborationOut}</button>
      </div>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
      {rows(list.data).map((row) => (
        <div className="glass-actions" key={String(row.id)}>
          <span>{text(row, ["title", "name", "office_name"])}</span>
          <button className="glass-btn-lite" type="button" onClick={() => send(row.id, "accept")}>Kabul</button>
          <button className="glass-btn-lite" type="button" onClick={() => send(row.id, "reject")}>Red</button>
        </div>
      ))}
    </PageFrame>
  );
}

function Lease() {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("crm/lease-radar");
  return (
    <PageFrame title={copy.lease} description={copy.leaseDescription} crumb={[copy.office, copy.lease]}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} empty={copy.leaseEmpty} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
    </PageFrame>
  );
}

function MatchmakingForm() {
  const { officeId, notice } = useOffice();
  const current = useData("office/matchmaking-weights");
  return (
    <section className="glass-card">
      <h2>Eşleşme</h2>
      <RecordView value={current.data} />
      <Form title="Skor" onSubmit={async (form) => {
        await officeCall("office/matchmaking-weights", officeId, {
          method: "POST",
          body: {
            min_match_score: Number(form.get("min_match_score")),
            price_weight: Number(form.get("price_weight")),
            size_weight: Number(form.get("size_weight")),
            weights: [],
          },
        });
        notice("Eşleşme kaydedildi.");
        current.reload();
      }}>
        <input name="min_match_score" type="number" min={0} max={100} placeholder="En düşük skor" required />
        <input name="price_weight" type="number" min={0} max={100} placeholder="Fiyat ağırlığı" required />
        <input name="size_weight" type="number" min={0} max={100} placeholder="Metrekare ağırlığı" required />
      </Form>
      <Form title="Özellik ağırlığı" onSubmit={async (form) => {
        const weight = String(form.get("match_weight") ?? "");
        await officeCall("office/matchmaking-weights", officeId, {
          method: "POST",
          body: {
            weights: [{
              attribute_definition_id: Number(form.get("attribute_definition_id")),
              match_weight: weight === "" ? null : Number(weight),
            }],
          },
        });
        notice("Ağırlık kaydedildi.");
        current.reload();
      }}>
        <input name="attribute_definition_id" type="number" placeholder="Özellik no" required />
        <input name="match_weight" type="number" min={0} max={100} placeholder="Ağırlık, boşsa varsayılan" />
      </Form>
    </section>
  );
}

function BadgeForm() {
  const { officeId, notice } = useOffice();
  const list = useData("badges");
  const activityTypes = useData("activity-types");
  const [metric, setMetric] = useState("closings");
  return (
    <section className="glass-card">
      <h2>Rozetler</h2>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} />
      <Form title="Rozet" onSubmit={async (form) => {
        await officeCall("badges", officeId, {
          method: "POST",
          body: {
            title: form.get("title"),
            description: form.get("description") || null,
            metric,
            activity_type_id: metric === "calendar_activity" ? Number(form.get("activity_type_id")) : null,
            threshold: Number(form.get("threshold")),
            period: form.get("period"),
          },
        });
        notice("Rozet kaydedildi.");
        list.reload();
      }}>
        <input name="title" placeholder="Başlık" required />
        <input name="description" placeholder="Açıklama" />
        <select name="metric" value={metric} onChange={(event) => setMetric(event.target.value)}>
          <option value="active_portfolios">Açık portföy</option>
          <option value="total_portfolios">Tüm portföy</option>
          <option value="contacts">Kişi</option>
          <option value="showings">Gösterim</option>
          <option value="closings">Kapanış</option>
          <option value="calendar_activity">Takvim</option>
        </select>
        {metric === "calendar_activity" ? (
          <select name="activity_type_id" required defaultValue="">
            <option value="">Etkinlik türü</option>
            {rows(activityTypes.data).map((row) => <option key={String(row.id)} value={String(row.id)}>{text(row, ["name"])}</option>)}
          </select>
        ) : null}
        <input name="threshold" type="number" min={1} placeholder="Eşik" required />
        <select name="period" defaultValue="monthly"><option value="monthly">Aylık</option><option value="quarterly">Üç aylık</option><option value="yearly">Yıllık</option></select>
      </Form>
    </section>
  );
}

function CommissionForm() {
  const { officeId, notice } = useOffice();
  const current = useData("commission-policy");
  const [tiers, setTiers] = useState<Array<{ threshold: string; rate: string }>>([]);
  return (
    <section className="glass-card">
      <h2>Hizmet bedeli</h2>
      <RecordView value={current.data} />
      <Form title="Kural" onSubmit={async (form) => {
        await officeCall("commission-policy", officeId, {
          method: "PUT",
          body: {
            period_unit: form.get("period_unit"),
            period_anchor: form.get("period_anchor"),
            starts_on: form.get("starts_on"),
            base_rate_percentage: Number(form.get("base_rate_percentage")),
            listing_scope: form.get("listing_scope"),
            requires_approval: form.get("requires_approval") === "1",
            tiers: tiers.flatMap((tier) => {
              const threshold = Number(tier.threshold);
              const rate = Number(tier.rate);
              return threshold > 0 ? [{ threshold_amount: threshold, rate_percentage: rate }] : [];
            }),
          },
        });
        notice("Hizmet bedeli kaydedildi.");
        current.reload();
      }}>
        {tiers.map((tier, index) => (
          <div key={index} className="glass-actions">
            <input value={tier.threshold} type="number" min="0.01" step="0.01" placeholder="Eşik tutar" onChange={(event) => setTiers((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, threshold: event.target.value } : item))} />
            <input value={tier.rate} type="number" min="0" max="100" step="0.01" placeholder="Dilim oranı" onChange={(event) => setTiers((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, rate: event.target.value } : item))} />
            <button className="glass-btn-lite" type="button" onClick={() => setTiers((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Sil</button>
          </div>
        ))}
        <button className="glass-btn-lite" type="button" onClick={() => setTiers((current) => [...current, { threshold: "", rate: "" }])}>Dilim ekle</button>
        <select name="period_unit" defaultValue="monthly"><option value="monthly">Aylık</option><option value="yearly">Yıllık</option></select>
        <select name="period_anchor" defaultValue="calendar"><option value="calendar">Takvim</option><option value="anniversary">Yıldönümü</option></select>
        <input name="starts_on" type="date" required />
        <input name="base_rate_percentage" type="number" min={0} max={100} step="0.01" placeholder="Oran" required />
        <select name="listing_scope" defaultValue="all"><option value="all">Tümü</option><option value="sale">Satılık</option><option value="rent">Kiralık</option></select>
        <select name="requires_approval" defaultValue="0"><option value="0">Onaysız</option><option value="1">Onaylı</option></select>
      </Form>
    </section>
  );
}

function SubscriptionForm() {
  const { officeId, notice } = useOffice();
  const current = useData("office/subscription");
  return (
    <section className="glass-card">
      <h2>Abonelik</h2>
      <RecordView value={current.data} />
      <Form title="Paket" onSubmit={async (form) => {
        await officeCall("office/subscription/upgrade", officeId, {
          method: "POST",
          body: { package_id: Number(form.get("package_id")), billing_interval: form.get("billing_interval") },
        });
        notice("Abonelik isteği kaydedildi.");
        current.reload();
      }}>
        <input name="package_id" type="number" placeholder="Paket no" required />
        <select name="billing_interval" defaultValue="month"><option value="month">Aylık</option><option value="year">Yıllık</option></select>
      </Form>
    </section>
  );
}

function BillingForm() {
  const current = useData("hq/office/billing");
  return (
    <section className="glass-card">
      <h2>Faturalar</h2>
      <RecordView value={current.data} />
    </section>
  );
}

function SimpleList({ title, path }: { title: string; path: string }) {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData(path);
  return (
    <PageFrame title={title}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
    </PageFrame>
  );
}

function Settings({ parts }: { parts: string[] }) {
  const { office, locale } = useOffice();
  const role = roleOf(office);
  const page = parts[0];
  const child = parts[1];
  if (!page) {
    const copy = PORTAL_UX_COPY[locale];
    return (
      <PageFrame title={copy.settings}>
        <div className="glass-grid" data-screen="office-settings">
          {settingsLinks(role, office).map(({ slug, label }) => (
            <Link key={slug} className="ux-card" href={withLang(`/portal/office/settings/${slug}`, locale)} data-settings={slug}>{label}</Link>
          ))}
        </div>
      </PageFrame>
    );
  }
  if (settingsPageAccess(page, role, office) === "deny") {
    return (
      <PageFrame title={PORTAL_UX_COPY[locale].settings}>
        <p data-screen="office-settings">{PORTAL_UX_COPY[locale].denied}</p>
      </PageFrame>
    );
  }
  if (page === "integrations") return child === "sahibinden" ? <Sellers /> : child ? <SettingsDenied /> : <Integrations />;
  if (page === "profile") return <ProfileForm />;
  if (page === "notifications") return <SimpleList title="Bildirimler" path="notifications" />;
  if (page === "duty") return <DutyForm />;
  if (page === "team") return <TeamSettings />;
  if (page === "requests") return <OfficeHqRequests />;
  if (page === "office") return <OfficeSettingsForm />;
  if (page === "matchmaking") return <MatchmakingForm />;
  if (page === "badges") return <BadgeForm />;
  if (page === "commission") return <CommissionForm />;
  if (page === "subscription") return <SubscriptionForm />;
  if (page === "whatsapp") return <WhatsappForm />;
  if (page === "email") return <EmailForm />;
  if (page === "billing") return <BillingForm />;
  return <SettingsDenied />;
}

function SettingsDenied() {
  const { locale } = useOffice();
  return (
    <PageFrame title={PORTAL_UX_COPY[locale].settings}>
      <p data-screen="office-settings">{PORTAL_UX_COPY[locale].denied}</p>
    </PageFrame>
  );
}

function BranchList() {
  const { officeId, office, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("branches");
  const data = rows(list.data);
  const writable = canWriteBranches(roleOf(office));
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState("");

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!writable) return;
    if (!name.trim()) {
      setFieldError(copy.fieldRequired);
      return;
    }
    setFieldError("");
    try {
      await officeCall("branches", officeId, { method: "POST", body: branchBody(name) });
      setName("");
      notice(copy.saved);
      list.reload();
    } catch (error) {
      if (error instanceof OfficeError && error.fields.name) setFieldError(error.fields.name);
      else notice(error instanceof Error ? error.message : copy.savedError);
    }
  }

  async function rename(id: string, next: string) {
    if (!writable || !next.trim()) return;
    try {
      await officeCall(`branches/${id}`, officeId, { method: "PUT", body: branchBody(next) });
      notice(copy.saved);
      list.reload();
    } catch (error) {
      notice(error instanceof Error ? error.message : copy.savedError);
    }
  }

  return (
    <PageFrame title={copy.branches}>
      {writable ? (
        <form className="ux-inline" onSubmit={create}>
          <label className="ux-field">
            <span>{copy.branchName}</span>
            <input name="name" value={name} onChange={(event) => setName(event.target.value)} />
            {fieldError ? <small className="ux-field-error">{fieldError}</small> : null}
          </label>
          <button className="ux-create" type="submit">{copy.add}</button>
        </form>
      ) : null}
      {writable ? (
        list.data === undefined ? <p className="ux-muted">…</p> : data.length === 0 ? <p className="ux-muted">{copy.branchesEmpty}</p> : (
          <ul className="ux-plain">
            {data.map((row) => {
              const id = String(row.id ?? "");
              const label = text(row, ["name", "title"]);
              if (!id || !label) return null;
              return (
                <li key={id}>
                  <input aria-label={copy.branchName} defaultValue={label} onBlur={(event) => { if (event.target.value.trim() !== label) void rename(id, event.target.value); }} />
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <RecordTable rows={data} loading={list.data === undefined} empty={copy.branchesEmpty} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
      )}
    </PageFrame>
  );
}

function Integrations() {
  const { office, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  return (
    <PageFrame title={copy.tabIntegrations} crumb={[copy.settings, copy.tabIntegrations]}>
      <div className="glass-grid" data-screen="settings-integrations">
        {integrationLinks(roleOf(office), office).map(({ slug, href, label }) => (
          <Link key={slug} className="ux-card" href={withLang(href, locale)} data-settings={slug}>{label}</Link>
        ))}
      </div>
    </PageFrame>
  );
}

function ProfileForm() {
  const { officeId, notice } = useOffice();
  const me = useData("me");
  const [matchNetwork, setMatchNetwork] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready || !isRecord(me.data)) {
      return;
    }
    const user = isRecord(me.data.user) ? me.data.user : me.data;
    setMatchNetwork(user.demand_match_network_default === true || user.demand_match_network_default === 1);
    setReady(true);
  }, [me.data, ready]);

  return (
    <Form title="Profil" onSubmit={async (form) => {
      const body: OfficeRecord = {
        first_name: form.get("first_name"),
        last_name: form.get("last_name"),
        phone: form.get("phone"),
        demand_match_network_default: matchNetwork,
      };
      const password = String(form.get("password") || "");
      if (password) body.password = password;
      await officeCall("profile", officeId, { method: "PUT", body });
      notice("Profil güncellendi.");
    }}>
      <input name="first_name" placeholder="Ad" required />
      <input name="last_name" placeholder="Soyad" required />
      <input name="phone" placeholder="Telefon" />
      <PasswordInput name="password" placeholder="Yeni şifre" autoComplete="new-password" />
      <label>
        <input type="checkbox" checked={matchNetwork} onChange={(event) => setMatchNetwork(event.target.checked)} />
        Yeni taleplerim diğer StartKey portföyleri ile eşleşsin
      </label>
    </Form>
  );
}

function DutyForm() {
  const { officeId, notice } = useOffice();
  const team = useData("team");
  const roster = useData("duty-roster");
  return (
    <section className="glass-card">
      <h2>Nöbet</h2>
      <RecordView value={roster.data} />
      <Form title="Günü yaz" onSubmit={async (form) => {
        await officeCall("duty-roster", officeId, { method: "PUT", body: { date: form.get("date"), branch_id: null, user_ids: [Number(form.get("user_id"))] } });
        notice("Nöbet yazıldı.");
        roster.reload();
      }}>
        <input name="date" type="date" required />
        <select name="user_id" required defaultValue=""><option value="">Kişi</option>{rows(team.data).map((row) => <option key={String(row.id ?? row.user_id)} value={String(row.user_id ?? row.id)}>{text(row, ["first_name", "name"])}</option>)}</select>
      </Form>
    </section>
  );
}


function WhatsappForm() {
  const { officeId, notice } = useOffice();
  const accounts = useData("whatsapp/accounts");
  return (
    <section className="glass-card">
      <h2>WhatsApp</h2>
      <RecordView value={accounts.data} />
      <Form title="Hesap" onSubmit={async (form) => {
        await officeCall("whatsapp/accounts", officeId, { method: "POST", body: { meta_phone_number_id: form.get("meta_phone_number_id"), meta_waba_id: form.get("meta_waba_id"), access_token: form.get("access_token") || null, phone_number: form.get("phone_number") || null } });
        notice("Hesap kaydedildi.");
        accounts.reload();
      }}>
        <input name="meta_phone_number_id" placeholder="Telefon numarası kimliği" required />
        <input name="meta_waba_id" placeholder="Hesap kimliği" required />
        <input name="phone_number" placeholder="Telefon" />
        <input name="access_token" placeholder="Erişim anahtarı" />
      </Form>
    </section>
  );
}

function EmailForm() {
  const { officeId, notice } = useOffice();
  const current = useData("office/imap-settings");
  return (
    <section className="glass-card">
      <h2>E-posta</h2>
      <RecordView value={current.data} />
      <Form title="Gelen kutusu" onSubmit={async (form) => {
        await officeCall("office/imap-settings", officeId, { method: "PUT", body: { host: form.get("host"), port: Number(form.get("port")), encryption: form.get("encryption"), username: form.get("username"), password: form.get("password") || null, is_active: true } });
        notice("Gelen kutusu kaydedildi.");
        current.reload();
      }}>
        <input name="host" placeholder="Sunucu" required />
        <input name="port" type="number" placeholder="Kapı" required />
        <select name="encryption" defaultValue="ssl"><option value="ssl">SSL</option><option value="tls">TLS</option><option value="none">Yok</option></select>
        <input name="username" placeholder="Kullanıcı" required />
        <PasswordInput name="password" placeholder="Şifre" autoComplete="new-password" />
      </Form>
    </section>
  );
}

function Sellers() {
  const { officeId } = useOffice();
  const list = useData(`offices/${officeId}/sahibinden-sellers`);
  return (
    <section className="glass-card" data-screen="settings-sahibinden">
      <h2>Sahibinden satıcıları</h2>
      <p className="glass-muted">Ofis Ayarları › Entegrasyonlar › Sahibinden</p>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} />
      <form onSubmit={(event) => { event.preventDefault(); officeCall(`offices/${officeId}/sahibinden-sellers/sync`, officeId, { method: "POST", body: {} }).then(() => list.reload()); }}>
        <button className="glass-btn-lite" type="submit">Satıcıları yenile</button>
      </form>
    </section>
  );
}

function Form({ title, onSubmit, children }: { title: string; onSubmit: (form: FormData) => Promise<void>; children: ReactNode }) {
  const { notice } = useOffice();
  const [pending, setPending] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  return (
    <form className="glass-form" onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const form = event.currentTarget;
      setPending(true);
      setFields({});
      onSubmit(new FormData(form)).catch((error: Error) => {
        const matched = error instanceof OfficeError ? matchedFieldErrors(controlNames(form), error.fields) : {};
        if (Object.keys(matched).length > 0) {
          setFields(matched);
          return;
        }
        notice(`Hata: ${error.message}`);
      }).finally(() => setPending(false));
    }}>
      <h3>{title}</h3>
      {withFieldErrors(children, fields)}
      <button className="glass-btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Kaydediliyor" : "Kaydet"}</button>
    </form>
  );
}

function controlNames(form: HTMLFormElement): string[] {
  const names: string[] = [];
  for (const element of Array.from(form.elements)) {
    if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
      if (element.name) names.push(element.name);
    }
  }
  return names;
}
