"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { officeCall, one, rows, text } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { withLang } from "@/lib/portal-ux";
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
  ENTRY_COPY,
  IMPORT_DRAFT_KEY,
  VOICE_DRAFT_KEY,
  choiceList,
  requiredAtActive,
  type AttributeMap,
  type EntryDraft,
} from "@/lib/portfolio-entry";
import { activationDocsRequired } from "@/lib/listing-publish-gate";
import { mediaThumb, portfolioMedia } from "@/components/portal/office/watermark";
import { useOfficeData } from "./use-office-data";

function readStoredDraft(): EntryDraft | null {
  if (typeof sessionStorage === "undefined") return null;
  for (const key of [IMPORT_DRAFT_KEY, VOICE_DRAFT_KEY]) {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) continue;
      sessionStorage.removeItem(key);
      return JSON.parse(raw) as EntryDraft;
    } catch {
      /* ignore */
    }
  }
  return null;
}

export function ManualWizard({ draft }: { draft?: EntryDraft | null }) {
  const { officeId, office, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const manual = copy.manual;
  const entry = ENTRY_COPY[locale];
  const stored = draft ?? readStoredDraft();
  const contacts = useOfficeData("contacts?limit=100");
  const tree = useOfficeData("categories/tree");
  const treeReady = tree.data !== undefined;
  const useTree = treeReady && preferCategoryTree(tree.data);
  const categories = useOfficeData(treeReady && !useTree ? "categories" : "");
  const cities = useOfficeData("locations/cities");
  const [step, setStep] = useState<1 | 2>(1);
  const [portfolioId, setPortfolioId] = useState("");
  const [pending, setPending] = useState(false);
  const [invalid, setInvalid] = useState<ManualField | null>(null);
  const [title, setTitle] = useState(stored?.title ?? "");
  const [contactId, setContactId] = useState(stored?.contactId ?? "");
  const [contactQuery, setContactQuery] = useState("");
  const [personOpen, setPersonOpen] = useState(false);
  const [person, setPerson] = useState({ firstName: "", lastName: "", phone: "", email: "" });
  const [categoryId, setCategoryId] = useState(stored?.categoryId ?? "");
  const [categoryQuery, setCategoryQuery] = useState("");
  const [type, setType] = useState<"sale" | "rent">(stored?.type === "rent" ? "rent" : "sale");
  const [price, setPrice] = useState(stored?.price ?? "");
  const [city, setCity] = useState(stored?.cityId ?? "");
  const [district, setDistrict] = useState(stored?.districtId ?? "");
  const [neighborhood, setNeighborhood] = useState(stored?.neighborhoodId ?? "");
  const [attributes, setAttributes] = useState<AttributeMap>(stored?.attributes ?? {});
  const [files, setFiles] = useState<File[]>([]);
  const districts = useOfficeData(city ? `locations/districts?city_id=${city}` : "");
  const neighborhoods = useOfficeData(district ? `locations/neighborhoods?district_id=${district}` : "");
  const definitions = useOfficeData(categoryId ? `categories/${categoryId}/attributes?type=${type}` : "");
  const existing = useOfficeData(portfolioId ? `portfolios/${portfolioId}` : "");
  const people = contactOptions(contacts.data);
  const shownPeople = filterContacts(people, contactQuery);
  const categorySource = useTree ? tree.data : categories.data;
  const categoryReady = useTree || categories.data !== undefined;
  const categoryRows = categoryReady && categorySource != null ? flattenCategories(categorySource) : [];
  const shownCategories = searchCategories(categoryRows, categoryQuery);
  const categoryMissing = categoryReady && (categoryRows.length === 0 || (categoryQuery.trim() !== "" && shownCategories.length === 0));
  const draftInput = { contactId, categoryId, type, price, cityId: city, districtId: district, neighborhoodId: neighborhood, title };

  const definitionRows = rows(definitions.data).filter((definition) => {
    const scope = String(definition.scope ?? "property");
    const listingType = definition.listing_type;
    if (scope === "complex") return false;
    if (listingType != null && listingType !== "" && listingType !== type) return false;
    if (!requiredAtActive(definition, type)) return false;
    if (definition.parent_id) {
      const parentValue = attributes[Number(definition.parent_id)] ?? "";
      return parentValue !== "" && parentValue === String(definition.show_when_value ?? "");
    }
    return true;
  });

  useEffect(() => {
    if (contactId && !contactQuery) {
      const row = people.find((item) => item.id === contactId);
      if (row) setContactQuery(row.label);
    }
  }, [contactId, contactQuery, people]);

  useEffect(() => {
    if (categoryId && !categoryQuery) {
      const row = categoryRows.find((item) => item.id === categoryId);
      if (row) setCategoryQuery(row.label);
    }
  }, [categoryId, categoryQuery, categoryRows]);

  function mark(field: ManualField | null) {
    setInvalid(field);
    if (field === "price") notice(manual.priceInvalid);
    else if (field) notice(manual.missing);
  }

  async function persistAttributes(id: string) {
    const payload = definitionRows.flatMap((definition) => {
      const definitionId = Number(definition.id);
      const value = attributes[definitionId] ?? "";
      return value === "" ? [] : [{ definition_id: definitionId, value }];
    });
    if (payload.length === 0) return;
    await officeCall("portfolio-attributes", officeId, { method: "POST", body: { portfolio_id: Number(id), attributes: payload } });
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
    await persistAttributes(id);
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

  async function uploadPhotos(id: string) {
    if (files.length === 0) return;
    const form = new FormData();
    for (const file of files) {
      form.append("files[]", file);
    }
    await officeCall(`portfolios/${id}/media`, officeId, { method: "POST", form });
    notice(entry.uploaded);
    setFiles([]);
    existing.reload();
  }

  async function goActivate() {
    if (!portfolioId || pending) return;
    setPending(true);
    try {
      const trimmed = title.trim();
      if (trimmed) {
        await officeCall(`portfolios/${portfolioId}`, officeId, { method: "PUT", body: { title: trimmed } });
      }
      await persistAttributes(portfolioId);
      await uploadPhotos(portfolioId);
      if (!activationDocsRequired(office)) {
        const payload = await officeCall(`portfolios/${portfolioId}/status`, officeId, { method: "POST", body: { status: "active" } });
        notice(typeof payload.message === "string" && payload.message !== "" ? payload.message : entry.goLiveToast);
        window.location.href = withLang(`/portal/office/portfolios/${portfolioId}`, locale);
        return;
      }
      notice(entry.goActivate);
      window.location.href = withLang(`/portal/office/portfolios/${portfolioId}/activate`, locale);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : manual.missing}`);
    } finally {
      setPending(false);
    }
  }

  const existingPhotos = portfolioMedia(one(existing.data) ?? null);

  return (
    <section className="glass-card" data-screen="portfolio-manual" data-wizard-step={step}>
      <h2>{manual.title}</h2>
      <ol className="manual-steps">
        <li data-step="1" aria-current={step === 1 ? "step" : undefined}>{entry.infoStep}</li>
        <li data-step="2" aria-current={step === 2 ? "step" : undefined}>{entry.mediaStep}</li>
      </ol>
      {step === 1 ? (
        <div data-screen="portfolio-manual-step-1">
          <label className="manual-pick">
            {manual.owner}
            <input name="contact_query" placeholder={manual.ownerSearch} value={contactQuery} aria-invalid={invalid === "contact" || undefined} onChange={(event) => { setContactQuery(event.target.value); if (invalid === "contact") setInvalid(null); }} />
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
            <input name="category_query" placeholder={manual.categorySearch} value={categoryQuery} aria-invalid={invalid === "category" || undefined} onChange={(event) => { setCategoryQuery(event.target.value); if (invalid === "category") setInvalid(null); }} />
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
          <input name="title" placeholder={manual.listingTitle} value={title} onChange={(event) => setTitle(event.target.value)} />
          {definitionRows.map((definition) => {
            const definitionId = Number(definition.id);
            const inputType = String(definition.input_type ?? definition.type ?? "text");
            const choices = choiceList(definition.options);
            const value = attributes[definitionId] ?? "";
            if (inputType === "select" && choices.length > 0) {
              return (
                <select key={definitionId} value={value} onChange={(event) => setAttributes((current) => ({ ...current, [definitionId]: event.target.value }))}>
                  <option value="">{String(definition.label ?? "Alan")}</option>
                  {choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
                </select>
              );
            }
            if (inputType === "boolean" || inputType === "checkbox") {
              return (
                <label key={definitionId}>
                  <input type="checkbox" checked={value === "1"} onChange={(event) => setAttributes((current) => ({ ...current, [definitionId]: event.target.checked ? "1" : "" }))} />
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
                onChange={(event) => setAttributes((current) => ({ ...current, [definitionId]: event.target.value }))}
              />
            );
          })}
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" disabled={pending} onClick={() => { saveDraft().catch(() => notice(manual.missing)); }}>{manual.saveDraft}</button>
            <button className="glass-btn" type="button" disabled={pending} onClick={() => { nextStep().catch(() => notice(manual.missing)); }}>{manual.next}</button>
          </div>
        </div>
      ) : (
        <div data-screen="portfolio-manual-step-2">
          <p className="glass-muted">{entry.photosHint}</p>
          {existingPhotos.length > 0 ? (
            <div>
              <h3>{entry.existingPhotos}</h3>
              <ul className="portfolio-media entry-media-grid">
                {existingPhotos.map((item, index) => {
                  const src = mediaThumb(item);
                  return <li key={String(item.id ?? index)}>{src ? <img alt="" src={src} /> : null}</li>;
                })}
              </ul>
            </div>
          ) : null}
          <label className="entry-drop">
            {entry.addPhotos}
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={(event) => {
                const next = Array.from(event.target.files ?? []);
                if (next.length === 0) return;
                setFiles((current) => [...current, ...next]);
                notice(entry.addPhotos);
              }}
            />
          </label>
          {files.length > 0 ? (
            <ul className="entry-file-list">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`}>
                  {file.name}
                  <button type="button" className="glass-btn-lite" onClick={() => { setFiles((current) => current.filter((_, i) => i !== index)); notice(copy.listings.cancel); }}>×</button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="glass-actions">
            <button className="glass-btn-lite" type="button" onClick={() => { setStep(1); notice(manual.backToast); }}>{manual.back}</button>
            <button className="glass-btn" type="button" disabled={pending} onClick={() => { goActivate().catch(() => notice(manual.missing)); }}>{activationDocsRequired(office) ? entry.goActivate : entry.goLive}</button>
          </div>
        </div>
      )}
      <Link className="glass-link" href={withLang("/portal/office/portfolios", locale)} onClick={() => notice(manual.choices)}>{manual.choices}</Link>
    </section>
  );
}
