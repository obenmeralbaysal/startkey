"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { isRecord, OfficeError, officeCall, one, type OfficeRecord } from "@/components/portal/office/api";
import { ContactPick } from "@/components/portal/office/screens/customers/ContactPick";
import { PageFrame, Skeleton, useOffice } from "@/components/portal/office/ui";
import { VoiceDraft } from "@/components/portal/office/voice-draft";
import { useData } from "@/components/portal/office/work-shared";
import {
  addDemandLocationsWithNotice,
  applyDemandVoiceDraft,
  createIdempotencyKey,
  demandAttributeSchemaPath,
  demandDraftFromRecord,
  demandPayload,
  demandSaveFailureMessage,
  demandSaveHoldMs,
  demandSaveIsUncertain,
  emptyDemandDraft,
  parseDemandAttributes,
  removeDemandLocation,
  shouldRotateIdempotencyKey,
  withIdempotencyKey,
  type DemandAttributeDef,
  type DemandDraft,
  type DemandSaveFailure,
  type DemandType,
} from "@/lib/demand-form";
import {
  applyVoiceChoice,
  categoryTree,
  complexNames,
  complexSelected,
  demandProblems,
  fitDemandAttributes,
  nextDemandStep,
  voiceNotes,
  voiceQuestions,
  type DemandProblem,
  type DemandStep,
  type VoiceChoice,
  type VoiceQuestion,
} from "@/lib/demand-wizard";
import { contactOptions, type ContactOption } from "@/lib/manual-listing";
import { missingFieldsMessage, revealMissingFieldSoon } from "@/lib/missing-fields";
import { withLang } from "@/lib/portal-ux";
import { firstSheet, pickedText, voicePerson, type PersonSheet, type VoicePerson } from "@/lib/voice-contact";

import { CategoryStep, SelectedCategories } from "./CategoryStep";
import { ContactStep } from "./ContactStep";
import { DemandMatches } from "./DemandMatches";
import { DetailsStep, type Attributes } from "./DetailsStep";
import type { PendingPlace } from "./LocationField";
import styles from "./demand-form.module.css";

const STEP_NAMES: Record<DemandStep, string> = {
  contact: "Müşteri seçin",
  category: "Kategori seçin",
  details: "Talep detayları",
  done: "Başarılı",
};

type Schema = { key: string; state: Attributes["state"]; defs: DemandAttributeDef[] };

function schemaKey(categoryIds: readonly number[], type: DemandType): string {
  return `${[...categoryIds].sort((a, b) => a - b).join(",")}:${type}`;
}

/** The fields of every selected category, each field once. */
function useDemandAttributes(categoryIds: readonly number[], type: DemandType): Attributes & { key: string } {
  const { officeId } = useOffice();
  const key = schemaKey(categoryIds, type);
  const [schema, setSchema] = useState<Schema>({ key: "", state: "loading", defs: [] });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const ids = key.split(":")[0].split(",").filter(Boolean).map(Number);
    if (ids.length === 0) {
      setSchema({ key, state: "ready", defs: [] });
      return;
    }
    let cancelled = false;
    setSchema((current) => ({ ...current, key, state: "loading" }));
    Promise.all(ids.map((id) => officeCall(demandAttributeSchemaPath(id, key.split(":")[1] as DemandType), officeId)))
      .then((payloads) => {
        if (cancelled) return;
        const byId = new Map(payloads.flatMap(parseDemandAttributes).map((def) => [def.id, def]));
        setSchema({ key, state: "ready", defs: [...byId.values()].sort((a, b) => a.order - b.order || a.id - b.id) });
      })
      .catch(() => {
        if (!cancelled) setSchema({ key, state: "failed", defs: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [key, officeId, version]);
  const current = schema.key === key;
  return { key, state: current ? schema.state : "loading", defs: schema.defs, retry: () => setVersion((value) => value + 1) };
}

function saveFailureOf(error: unknown): DemandSaveFailure {
  if (error instanceof OfficeError) return { status: error.status, network: false, json: error.json, message: error.message };
  return { status: 0, network: true, json: false };
}

/** «Eksik alanlar: …» and then what is wrong with the filled ones. A single early step says it directly. */
function problemText(list: DemandProblem[]): string {
  if (list.length === 1 && list[0].step !== "details") return list[0].message;
  const missing = list.filter((row) => row.label !== "").map((row) => row.label);
  const wrong = list.filter((row) => row.label === "").map((row) => row.message);
  return [missing.length > 0 ? missingFieldsMessage(missing) : "", ...wrong].filter(Boolean).join(" ");
}

function problemSelector(field: string): string {
  const host = `[data-field="${field}"]`;
  return field === "price" || field === "size" ? `${host} input[inputmode]` : host;
}

/** The same steps as in Reonix: Müşteri, Kategori, Detaylar, Başarılı. */
export function DemandForm({ editId }: { editId?: string } = {}) {
  const editing = Boolean(editId);
  const { officeId, notice, locale } = useOffice();
  const me = useData("me");
  const existing = useData(editId ? `demands/${editId}` : "");
  const categories = useData("categories/tree");
  const [draft, setDraft] = useState<DemandDraft>(() => emptyDemandDraft());
  const latest = useRef(draft);
  const [step, setStep] = useState<DemandStep>(editing ? "details" : "contact");
  const [ready, setReady] = useState(false);
  const [savedKey, setSavedKey] = useState("");
  const [names, setNames] = useState<Record<number, string>>({});
  const [picked, setPicked] = useState<ContactOption | null>(null);
  const [person, setPerson] = useState<VoicePerson>(() => voicePerson("demand", null));
  const [personSheet, setPersonSheet] = useState<PersonSheet>(null);
  const [questions, setQuestions] = useState<VoiceQuestion[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [tried, setTried] = useState<DemandProblem["step"][]>([]);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState("");
  const [savedId, setSavedId] = useState("");
  const host = useRef<HTMLElement>(null);
  const pendingPlace = useRef<PendingPlace | null>(null);
  const submitLock = useRef(false);
  const keyRef = useRef<string | null>(null);
  const holdTimer = useRef<number | null>(null);
  const attributes = useDemandAttributes(draft.category_ids, draft.type);
  const tree = useMemo(() => categoryTree(categories.data), [categories.data]);

  // The contact step only keeps a name; the e-mail and a contact from the address bar are read here.
  const contactFetch = useData(!editing && draft.contact_id != null && (draft.is_pool || !picked) ? `contacts/${draft.contact_id}` : "");
  const fetched = one(contactFetch.data);
  const contactRecord = fetched && Number(fetched.id) === draft.contact_id ? fetched : null;
  const contact = picked ?? (contactRecord ? contactOptions({ data: [contactRecord] })[0] ?? null : null);
  const contactEmail = contactRecord ? String(contactRecord.email ?? "").trim() : undefined;

  const problems = demandProblems(draft, attributes.defs, { editing, contactEmail });
  // Shown after a try, and gone as soon as the field is filled.
  const shown = problems.filter((row) => tried.includes(row.step));
  const invalid = Object.fromEntries(shown.map((row) => [row.field, row.message]));
  const alert = [step === "done" ? "" : problemText(shown), failure].filter(Boolean).join(" ");

  useEffect(() => {
    latest.current = draft;
  }, [draft]);

  useEffect(() => {
    if (editing || ready || !isRecord(me.data)) return;
    const user = isRecord(me.data.user) ? me.data.user : me.data;
    const match = user.demand_match_network_default === true || user.demand_match_network_default === 1;
    setDraft((current) => ({ ...current, match_network: match }));
    setReady(true);
  }, [editing, me.data, ready]);

  useEffect(() => {
    if (editing) return;
    const id = Number(new URLSearchParams(window.location.search).get("contact_id"));
    if (!Number.isInteger(id) || id <= 0) return;
    setDraft((current) => ({ ...current, contact_id: id }));
    setStep("category");
  }, [editing]);

  useEffect(() => {
    if (!editing || ready) return;
    const record = one(existing.data);
    if (!record || record.id == null) return;
    const saved = demandDraftFromRecord(record);
    setDraft(saved);
    setNames(complexNames(record));
    setPicked(isRecord(record.contact) ? contactOptions({ data: [record.contact] })[0] ?? null : null);
    setSavedKey(schemaKey(saved.category_ids, saved.type));
    setStep(nextDemandStep(saved, true));
    setReady(true);
  }, [editing, existing.data, ready]);

  // Answers follow the loaded fields. An untouched saved demand keeps answers the form does not show.
  const inComplex = complexSelected(draft);
  const hasCategory = draft.category_ids.length > 0;
  useEffect(() => {
    if (attributes.state !== "ready" || !hasCategory) return;
    setDraft((current) => {
      const fitted = fitDemandAttributes(attributes.defs, current.attributes, inComplex, attributes.key === savedKey);
      return fitted === current.attributes ? current : { ...current, attributes: fitted };
    });
  }, [attributes.state, attributes.defs, attributes.key, draft.attributes, inComplex, hasCategory, savedKey]);

  useEffect(() => () => {
    if (holdTimer.current != null) window.clearTimeout(holdTimer.current);
  }, []);

  function go(next: DemandStep) {
    setStep(next);
    setFailure("");
    window.setTimeout(() => host.current?.scrollIntoView({ block: "start" }), 0);
  }

  function applyVoice(resolved: OfficeRecord) {
    // A saved demand keeps its customer.
    const heard = editing ? { ...resolved, contact_id: null } : resolved;
    const next = applyDemandVoiceDraft(latest.current, heard);
    setDraft(next);
    setNames((current) => ({ ...current, ...complexNames(resolved) }));
    setQuestions(voiceQuestions(resolved));
    setNotes(voiceNotes(resolved));
    setTried([]);
    setFailure("");
    if (!editing) {
      const spoken = voicePerson("demand", resolved);
      setPerson(spoken);
      if (spoken.match) setPicked(spoken.match);
      setPersonSheet(firstSheet(spoken));
    }
    setStep(nextDemandStep(next, editing));
  }

  function answer(question: VoiceQuestion, choice: VoiceChoice) {
    const next = applyVoiceChoice(latest.current, question.field, choice);
    if (choice.location.complex_id != null) {
      const id = choice.location.complex_id;
      setNames((current) => ({ ...current, [id]: choice.label }));
    }
    setDraft(next);
    setQuestions((current) => current.filter((row) => row !== question));
    if (step === "category") setStep(nextDemandStep(next, editing));
  }

  function pickPerson(row: ContactOption) {
    const next = { ...latest.current, contact_id: Number(row.id) || null };
    setPicked(row);
    setDraft(next);
    if (step === "contact") go(nextDemandStep(next, editing));
  }

  function createPerson(query: string) {
    // What was typed in the search starts the new contact form.
    if (query) {
      const isPhone = /^[+\d\s()-]{4,}$/.test(query);
      const words = isPhone ? [] : query.split(/\s+/);
      setPerson({
        ...voicePerson("demand", null),
        seed: {
          firstName: words.length > 1 ? words.slice(0, -1).join(" ") : words[0] ?? "",
          lastName: words.length > 1 ? words[words.length - 1] : "",
          phone: isPhone ? query : "",
        },
      });
    }
    setPersonSheet("new");
  }

  function addPlace(cityId: number, districtId: number | null, neighborhoodIds: number[], wholeDistrict: boolean) {
    const result = addDemandLocationsWithNotice(latest.current.locations, cityId, districtId, neighborhoodIds, wholeDistrict);
    setDraft((current) => ({ ...current, locations: result.locations }));
    if (result.notice) notice(result.notice);
  }

  function forward(from: "contact" | "category") {
    const problem = problems.find((row) => row.step === from);
    if (!problem) {
      go(from === "contact" ? "category" : "details");
      return;
    }
    setTried((current) => [...current, from]);
    notice(problem.message);
    revealMissingFieldSoon(host.current, problemSelector(problem.field));
  }

  function releaseSave(delay: number) {
    if (holdTimer.current != null) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      submitLock.current = false;
      setPending(false);
    }, delay);
  }

  async function save() {
    if (submitLock.current) return;
    // #3175: include a location that was selected but not added with "Ekle".
    let working = latest.current;
    const place = pendingPlace.current;
    if (place) {
      const added = addDemandLocationsWithNotice(working.locations, place.cityId, place.districtId, place.neighborhoodIds, false);
      working = { ...working, locations: added.locations };
      setDraft(working);
    }
    if (attributes.state === "loading") {
      setFailure("Kategori özellikleri yükleniyor. Birkaç saniye sonra tekrar deneyin.");
      return;
    }
    const found = demandProblems(working, attributes.defs, { editing, contactEmail });
    if (found.length > 0) {
      setTried(["contact", "category", "details"]);
      setStep(found[0].step);
      setFailure("");
      notice(problemText(found));
      revealMissingFieldSoon(host.current, problemSelector(found[0].field));
      return;
    }
    setFailure("");
    submitLock.current = true;
    setPending(true);
    const key = keyRef.current ?? createIdempotencyKey();
    keyRef.current = key;
    try {
      if (editId) {
        await officeCall(`demands/${editId}`, officeId, { method: "PUT", body: demandPayload(working, "update") });
        notice("Talep güncellendi.");
        window.location.href = withLang(`/portal/office/demands/${editId}`, locale);
        return;
      }
      const payload = await officeCall("demands", officeId, { method: "POST", body: withIdempotencyKey(demandPayload(working), key) });
      keyRef.current = null;
      notice("Talep kaydedildi.");
      const id = one(payload)?.id;
      if (id == null) {
        window.location.href = withLang("/portal/office/demands", locale);
        return;
      }
      setSavedId(String(id));
      go("done");
    } catch (error) {
      const failed = saveFailureOf(error);
      if (shouldRotateIdempotencyKey(failed)) keyRef.current = null;
      const message = demandSaveFailureMessage(error instanceof Error ? error.message : "", demandSaveIsUncertain(failed));
      setFailure(message);
      notice(`Hata: ${message}`);
      releaseSave(demandSaveHoldMs(failed));
    }
  }

  const title = editing ? "Talebi düzenle" : "Yeni talep";
  const listHref = withLang("/portal/office/demands", locale);
  if (editing && !ready) {
    const missing = existing.failed || (existing.data !== undefined && one(existing.data)?.id == null);
    return (
      <PageFrame title={title}>
        {missing ? (
          <>
            <p role="alert">Talep yüklenemedi.</p>
            <Link className="glass-btn-lite" href={listHref}>Listeye dön</Link>
          </>
        ) : <Skeleton label="Talep yükleniyor" />}
      </PageFrame>
    );
  }

  const steps: DemandStep[] = editing ? ["category", "details"] : ["contact", "category", "details", "done"];
  const seed = person.seed;
  const heardPerson = [`${seed.firstName} ${seed.lastName}`.trim(), seed.phone].filter(Boolean).join(" · ");
  const hint = person.mode !== "none" && person.mode !== "matched" && heardPerson
    ? `Sesli giriş: ${heardPerson}. Müşteriyi seçin veya oluşturun.`
    : "";
  const treeState = categories.failed ? "failed" : categories.data === undefined ? "loading" : "ready";
  return (
    <PageFrame title={title}>
      {step !== "done" ? <VoiceDraft kind="demand" onResolved={applyVoice} /> : null}
      <section className={`glass-card ${styles.form}`} data-screen="demand-form" data-step={step} ref={host}>
        <ol className={`manual-steps ${styles.steps}`} aria-label="Adımlar">
          {steps.map((name, index) => {
            const at = steps.indexOf(step);
            return (
              <li key={name} aria-current={name === step ? "step" : undefined}>
                {index < at && step !== "done"
                  ? <button type="button" onClick={() => go(name)}>{index + 1}. {STEP_NAMES[name]}</button>
                  : <>{index + 1}. {STEP_NAMES[name]}</>}
              </li>
            );
          })}
        </ol>
        {notes.length > 0 && step !== "done" ? (
          <div className="glass-notice" role="status" data-list="voice-notes">{notes.map((note) => <p key={note}>{note}</p>)}</div>
        ) : null}
        {step !== "done" ? questions.map((question) => (
          <div className={styles.block} key={`${question.field}:${question.question}`} data-voice-question={question.field}>
            <p>{question.question}</p>
            <div className={styles.chips}>
              {question.choices.map((choice) => (
                <button className="glass-chip" type="button" key={`${choice.id}:${choice.label}`} onClick={() => answer(question, choice)}>{choice.label}</button>
              ))}
              <button className="glass-btn-lite" type="button" onClick={() => setQuestions((current) => current.filter((row) => row !== question))}>Hiçbiri</button>
            </div>
          </div>
        )) : null}

        {step === "contact" ? <ContactStep selectedId={draft.contact_id} hint={hint} onPick={pickPerson} onCreate={createPerson} /> : null}
        {step === "category" || step === "details" ? (
          <div className={styles.block} data-field="customer">
            <div className={styles.head}>
              <p>Müşteri: <strong>{contact?.label ?? (draft.contact_id != null ? `Kişi #${draft.contact_id}` : "Seçilmedi")}</strong></p>
              {!editing ? <button className="glass-btn-lite" type="button" onClick={() => go("contact")}>Değiştir</button> : null}
            </div>
            {person.match && draft.contact_id === Number(person.match.id) ? <p className={styles.hint} role="status" data-voice-contact="matched">{pickedText(person.match)}</p> : null}
            {step === "details" ? (
              <div className={styles.head}>
                <SelectedCategories tree={tree} selected={draft.category_ids} />
                <button className="glass-btn-lite" type="button" onClick={() => go("category")}>Kategoriyi değiştir</button>
              </div>
            ) : null}
          </div>
        ) : null}
        {step === "category" ? (
          <CategoryStep tree={tree} state={treeState} selected={draft.category_ids} onRetry={categories.reload} onChange={(ids) => setDraft((current) => ({ ...current, category_ids: ids }))} />
        ) : null}
        {step === "details" ? (
          <DetailsStep
            draft={draft}
            editing={editing}
            attributes={attributes}
            names={names}
            invalid={invalid}
            onDraft={setDraft}
            onAddPlace={addPlace}
            onRemovePlace={(index) => setDraft((current) => ({ ...current, locations: removeDemandLocation(current.locations, index) }))}
            onName={(id, name) => setNames((current) => ({ ...current, [id]: name }))}
            onPending={(place) => { pendingPlace.current = place; }}
          />
        ) : null}
        {step === "done" ? (
          <>
            <div className="glass-notice" role="status">
              <strong>Talep #{savedId} kaydedildi.</strong>
              <p>{draft.is_pool ? "Talep ofis havuzunda danışman bekliyor." : `Müşteri: ${contact?.label ?? ""}`}</p>
            </div>
            <DemandMatches demandId={savedId} />
          </>
        ) : null}

        {alert ? <p role="alert" className="glass-notice" data-tone="error">{alert}</p> : null}
        <div className={`glass-actions ${styles.footer}`}>
          {step === "contact" ? <Link className="glass-btn-lite" href={listHref}>Vazgeç</Link> : null}
          {step === "category" ? (
            <button className="glass-btn-lite" type="button" onClick={() => go(editing ? "details" : "contact")}>Geri</button>
          ) : null}
          {step === "details" ? <button className="glass-btn-lite" type="button" onClick={() => go("category")}>Geri</button> : null}
          {step === "contact" || step === "category" ? <button className="glass-btn" type="button" onClick={() => forward(step)}>Devam</button> : null}
          {step === "details" ? (
            <button className="glass-btn" type="button" disabled={pending} aria-busy={pending} onClick={() => void save()}>{editing ? "Güncelle" : "Talebi kaydet"}</button>
          ) : null}
          {step === "done" ? (
            <>
              <Link className="glass-btn-lite" href={listHref}>Talep listesi</Link>
              <a className="glass-btn-lite" href={withLang("/portal/office/demands/new", locale)}>Yeni talep</a>
              <Link className="glass-btn" href={withLang(`/portal/office/demands/${savedId}`, locale)}>Talebi aç</Link>
            </>
          ) : null}
        </div>
      </section>
      <ContactPick person={person} sheet={personSheet} onSheet={setPersonSheet} onPick={pickPerson} />
    </PageFrame>
  );
}
