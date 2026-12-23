"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { EmptyState } from "@/components/portal/common/EmptyState";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { ExportButton } from "@/components/portal/common/ExportButton";
import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { Skeleton } from "@/components/portal/office/ui";
import { Icon, useToast } from "@/components/portal/shell";
import { deskPath } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";
import type { Locale } from "@/lib/locales";

import { messageOf, p4, recordOf, rowsOf, textOf } from "./api";
import { P4Sheet } from "./P4Sheet";
import { EDUCATION_LEVELS, FOLLOW_UPS, NEGATIVE_FOLLOW_UPS, SOURCES, labelOf } from "./catalog";
import { createSubmitLock } from "@/lib/application-phone";
import { eventSentence, formatTrDateTime } from "./events";
import { optionPairs, pairsWithCurrent } from "./options";
import "./p4.css";
import { applicantQuery, type ApplicantFilters } from "./query";
import { stepBarState } from "./steps";

const DEFAULTS: ApplicantFilters = {
  name: "",
  email: "",
  phone: "",
  city: "",
  district: "",
  follow_up_status: "",
  source: "",
  assigned_user_id: "",
  has_interview: "",
  referred_to_sales: "",
  office_formed: "",
  date_from: "",
  date_to: "",
};

export function ApplicantsScreen({ applicationId, canWrite, lang }: { applicationId: string | null; canWrite: boolean; lang: Locale }) {
  if (applicationId) return <ApplicantDetail id={applicationId} canWrite={canWrite} lang={lang} />;
  return <ApplicantList canWrite={canWrite} lang={lang} />;
}

type Assignee = { id: string; name: string };

function useAssignees(): Assignee[] {
  const [people, setPeople] = useState<Assignee[]>([]);
  useEffect(() => {
    let cancelled = false;
    void p4("hq/applications/assignees").then((response) => {
      if (cancelled || !response.ok) return;
      const next = rowsOf(response.body).flatMap((row) => {
        const id = textOf(row, "id");
        if (!id) return [];
        return [{ id, name: textOf(row, "name") || id }];
      });
      setPeople(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return people;
}

function AssigneeSelect({ people, name, value, onChange }: { people: Assignee[]; name?: string; value?: string; onChange?: (value: string) => void }) {
  const options = (
    <>
      <option value="">Atanmamış</option>
      {people.map((person) => (
        <option key={person.id} value={person.id}>{person.name}</option>
      ))}
    </>
  );
  if (onChange) {
    return <select value={value ?? ""} onChange={(event) => onChange(event.target.value)}>{options}</select>;
  }
  const listKey = people.map((person) => person.id).join(",");
  return <select key={value ? `${value}:${listKey}` : undefined} name={name} defaultValue={value ?? ""}>{options}</select>;
}

function listedPairs(list: readonly (readonly [string, string])[]): [string, string][] {
  return list.map(([key, label]) => [key, label]);
}

function useP4Options(): { education: [string, string][]; sources: [string, string][]; error: string; retry: () => void } {
  const [education, setEducation] = useState<[string, string][]>(() => listedPairs(EDUCATION_LEVELS));
  const [sources, setSources] = useState<[string, string][]>(() => listedPairs(SOURCES));
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void p4("hq/p4/options").then((response) => {
      if (cancelled) return;
      const data = recordOf(response.body);
      const nextEducation = optionPairs(data?.education_levels);
      const nextSources = optionPairs(data?.sources);
      if (!response.ok) {
        setEducation(listedPairs(EDUCATION_LEVELS));
        setSources(listedPairs(SOURCES));
        setError(messageOf(response.body, "Seçenekler alınamadı."));
        return;
      }
      const educationReady = nextEducation.length > 0;
      const sourcesReady = nextSources.length > 0;
      setEducation(educationReady ? nextEducation : listedPairs(EDUCATION_LEVELS));
      setSources(sourcesReady ? nextSources : listedPairs(SOURCES));
      if (!educationReady || !sourcesReady) {
        setError(messageOf(response.body, "Seçenekler alınamadı."));
        return;
      }
      setError("");
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);
  return { education, sources, error, retry: () => setReload((current) => current + 1) };
}

function ApplicantList({ canWrite, lang }: { canWrite: boolean; lang: Locale }) {
  const people = useAssignees();
  const options = useP4Options();
  const filters = usePersistentFilters("p4-adaylar", DEFAULTS);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [report, setReport] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const signature = JSON.stringify(filters.values);

  useEffect(() => {
    setPage(1);
  }, [signature]);

  useEffect(() => {
    let cancelled = false;
    const path = report ? `hq/applications/interview-report${applicantQuery(filters.values, page)}` : `hq/applications${applicantQuery(filters.values, page)}`;
    void p4(path).then((response) => {
      if (cancelled) return;
      if (!response.ok) {
        setRows([]);
        setTotal(0);
        setError(messageOf(response.body, "Adaylar alınamadı."));
        return;
      }
      const list = rowsOf(response.body);
      setRows(list);
      setTotal(response.body.meta?.total ?? list.length);
      setError("");
    });
    return () => {
      cancelled = true;
    };
  }, [signature, page, report, filters.values, reload]);

  const query = applicantQuery(filters.values, 1);
  const exportHref = report
    ? `/api/v1/portal/p4/hq/applications/interview-report/export${query}`
    : `/api/v1/portal/p4/hq/applications/export${query}`;

  return (
    <section className="glass-card p4-screen" data-screen="desk-applicants">
      <h2>Franchise Müşterileri</h2>
      <div className="p4-actions">
        <button className="glass-btn" type="button" onClick={() => { setCreating((value) => !value); setReport(false); }}>Yeni Franchise Müşterisi</button>
        <button className="glass-btn-lite" type="button" onClick={() => setReport((value) => !value)}>{report ? "Aday listesi" : "Müşteri Görüşme Raporu"}</button>
        {canWrite ? <button className="glass-btn-lite" type="button" onClick={() => setStepsOpen((value) => !value)}>Adımları düzenle</button> : null}
      </div>
      {options.error ? (
        <div className="p4-actions">
          <ErrorNote message={options.error} onRetry={options.retry} />
          {creating ? <button className="glass-btn-lite p4-tap" type="button" onClick={() => setCreating(false)}>Kapat</button> : null}
        </div>
      ) : null}
      <FilterFields values={filters.values} setValues={filters.setValues} onClear={filters.clear} people={people} sources={options.sources} />
      {total === 0 && rows !== null ? <p className="glass-muted">Dışa aktarılacak kayıt yok.</p> : <ExportButton report={report ? "gorusme-raporu" : "adaylar"} href={exportHref} />}
      {error ? <ErrorNote message={error} onRetry={() => setReload((current) => current + 1)} /> : null}
      {creating ? <CreateForm lang={lang} onError={setError} people={people} education={options.education} sources={options.sources} /> : null}
      {stepsOpen && canWrite ? <StepEditor onError={setError} /> : null}
      {rows === null ? <Skeleton /> : rows.length === 0 ? <EmptyState message="Bu filtrede aday yok." /> : report ? <ReportTable rows={rows} /> : <ListTable rows={rows} lang={lang} />}
      {Math.ceil(total / 25) > 1 ? (
        <div className="p4-actions">
          <button className="glass-btn-lite p4-tap" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Önceki</button>
          <span className="glass-muted">{page}</span>
          <button className="glass-btn-lite p4-tap" type="button" onClick={() => setPage(page + 1)}>Sonraki</button>
        </div>
      ) : null}
    </section>
  );
}

function FilterFields({ values, setValues, onClear, people, sources }: { values: ApplicantFilters; setValues: (next: ApplicantFilters) => void; onClear: () => void; people: Assignee[]; sources: [string, string][] }) {
  function set(key: keyof ApplicantFilters, value: string) {
    setValues({ ...values, [key]: value });
  }
  return (
    <form
      className="sk-filter"
      aria-label="Filtrele"
      onSubmit={(event) => {
        event.preventDefault();
        setValues({ ...values });
      }}
    >
      <h2 className="sk-filter-title">Filtrele</h2>
      <div className="sk-filter-fields">
        <label>Ad<input value={values.name} onChange={(event) => set("name", event.target.value)} /></label>
        <label>E-posta<input value={values.email} onChange={(event) => set("email", event.target.value)} /></label>
        <label>Telefon<input value={values.phone} onChange={(event) => set("phone", event.target.value)} /></label>
        <label>İl<input value={values.city} onChange={(event) => set("city", event.target.value)} /></label>
        <label>İlçe<input value={values.district} onChange={(event) => set("district", event.target.value)} /></label>
        <label>Takip durumu<select value={values.follow_up_status} onChange={(event) => set("follow_up_status", event.target.value)}><option value="">Tümü</option>{FOLLOW_UPS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Geliş kaynağı<select value={values.source} onChange={(event) => set("source", event.target.value)}><option value="">Tümü</option>{sources.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Yön. Satış Uzmanı<AssigneeSelect people={people} value={values.assigned_user_id} onChange={(value) => set("assigned_user_id", value)} /></label>
        <label>Sadece görüşme olanlar<select value={values.has_interview} onChange={(event) => set("has_interview", event.target.value)}><option value="">Tümü</option><option value="1">Evet</option><option value="0">Hayır</option></select></label>
        <label>Satış uzmanına yönlendirilenler<select value={values.referred_to_sales} onChange={(event) => set("referred_to_sales", event.target.value)}><option value="">Tümü</option><option value="1">Evet</option><option value="0">Hayır</option></select></label>
        <label>Ofis oluşum durumu<select value={values.office_formed} onChange={(event) => set("office_formed", event.target.value)}><option value="">Tümü</option><option value="1">Oluştu</option><option value="0">Oluşmadı</option></select></label>
        <label>Başlangıç<input type="date" value={values.date_from} onChange={(event) => set("date_from", event.target.value)} /></label>
        <label>Bitiş<input type="date" value={values.date_to} onChange={(event) => set("date_to", event.target.value)} /></label>
      </div>
      <div className="p4-actions">
        <button className="glass-btn" type="submit">Filtrele</button>
        <button className="glass-btn-lite" type="button" onClick={onClear}>Temizle</button>
      </div>
    </form>
  );
}

function ListTable({ rows, lang }: { rows: Record<string, unknown>[]; lang: Locale }) {
  return (
    <div className="ux-table-wrap">
      <table className="ux-table">
        <thead>
          <tr>
            <th>Başvuru No</th>
            <th>Ad Soyad</th>
            <th>Takip Durumu</th>
            <th>İl/İlçe</th>
            <th>Telefon</th>
            <th>Durum</th>
            <th>Atanan</th>
            <th>Tarih</th>
            <th>İşlem</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={textOf(row, "id")}>
              <td data-label="Başvuru No">{textOf(row, "id")}</td>
              <td data-label="Ad Soyad">{textOf(row, "applicant_name")}</td>
              <td data-label="Takip Durumu">{textOf(row, "follow_up_label") || labelOf(FOLLOW_UPS, textOf(row, "follow_up_status"))}</td>
              <td data-label="İl/İlçe">{[textOf(row, "city"), textOf(row, "district")].filter(Boolean).join(" / ") || "—"}</td>
              <td data-label="Telefon">{textOf(row, "phone") || "—"}</td>
              <td data-label="Durum">{row.office_formed === true ? "Ofis oluştu" : "Ofis yok"}</td>
              <td data-label="Atanan">{textOf(row, "assigned_user_name") || "—"}</td>
              <td data-label="Tarih">{textOf(row, "applied_at").slice(0, 10)}</td>
              <td data-label="İşlem"><Link className="p4-tap" href={withLang(deskPath("basvurular", textOf(row, "id")), lang)}>Detay ve Yönetim</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReportTable({ rows }: { rows: Record<string, unknown>[] }) {
  return (
    <div className="ux-table-wrap">
      <table className="ux-table">
        <thead>
          <tr>
            <th>Ad Soyad</th>
            <th>Tarih</th>
            <th>Yönlendirilme Tarihi</th>
            <th>Franchise Satış Yöneticisi</th>
            <th>Görüşme</th>
            <th>İlk Görüşme Tarihi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={textOf(row, "applicant_name") + textOf(row, "applied_at")}>
              <td data-label="Ad Soyad">{textOf(row, "applicant_name")}</td>
              <td data-label="Tarih">{textOf(row, "applied_at").slice(0, 10)}</td>
              <td data-label="Yönlendirilme Tarihi">{textOf(row, "referred_at").slice(0, 10) || "—"}</td>
              <td data-label="Franchise Satış Yöneticisi">{textOf(row, "sales_manager") || "—"}</td>
              <td data-label="Görüşme">{textOf(row, "interview_count") || "0"}</td>
              <td data-label="İlk Görüşme Tarihi">{textOf(row, "first_interview_at").slice(0, 10) || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CreateForm({ lang, onError, people, education, sources }: { lang: Locale; onError: (message: string) => void; people: Assignee[]; education: [string, string][]; sources: [string, string][] }) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries()) as Record<string, FormDataEntryValue>;
    if (body.birth_date === "") delete body.birth_date;
    if (typeof body.source_detail !== "string" || body.source_detail.trim() === "") delete body.source_detail;
    const response = await p4("hq/applications", { method: "POST", body });
    if (!response.ok) {
      onError(messageOf(response.body, "Aday kaydedilemedi."));
      return;
    }
    const created = recordOf(response.body);
    if (created) window.location.href = withLang(deskPath("basvurular", textOf(created, "id")), lang);
  }
  return (
    <form className="glass-fields" onSubmit={(event) => void submit(event)}>
      <label>Ad *<input name="first_name" required /></label>
      <label>Soyad *<input name="last_name" required /></label>
      <label>E-posta *<input name="email" type="email" required /></label>
      <label>Telefon *<input name="phone" required /></label>
      <label>Başvuru tarihi *<input name="applied_at" type="date" required /></label>
      <label>Doğum Tarihi<input name="birth_date" type="date" /></label>
      <label>Eğitim durumu *<select name="education_level" required defaultValue=""><option value="">Seçin</option>{education.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>İl *<input name="city" required /></label>
      <label>İlçe *<input name="district" required /></label>
      <label>Geliş kaynağı *<select name="source" required defaultValue=""><option value="">Seçin</option>{sources.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Geliş Kaynağı Detayı<input name="source_detail" maxLength={200} /></label>
      <label>Takip durumu<select name="follow_up_status" defaultValue="basvuru_formu">{FOLLOW_UPS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Satış uzmanı<AssigneeSelect people={people} name="assigned_user_id" /></label>
      <label>Meslek<input name="occupation" /></label>
      <label>Not<textarea name="notes" /></label>
      <button className="glass-btn" type="submit">Kaydet</button>
    </form>
  );
}

function ApplicantDetail({ id, canWrite, lang }: { id: string; canWrite: boolean; lang: Locale }) {
  const people = useAssignees();
  const options = useP4Options();
  const [row, setRow] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");
  const [followNote, setFollowNote] = useState("");
  const [followStatus, setFollowStatus] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [historyVersion, setHistoryVersion] = useState(0);
  const followLock = useRef(createSubmitLock());
  const stepLock = useRef(createSubmitLock());
  const convertLock = useRef(createSubmitLock());
  const [stepBusy, setStepBusy] = useState<string | null>(null);
  const [convertBusy, setConvertBusy] = useState(false);
  const [converted, setConverted] = useState(false);
  const [confirmStep, setConfirmStep] = useState<string | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    const response = await p4(`hq/applications/${id}`);
    if (!response.ok) {
      setError(messageOf(response.body, "Aday bulunamadı."));
      setRow(null);
      return;
    }
    setRow(recordOf(response.body));
    setError("");
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(path: string, method: string, body: unknown): Promise<boolean> {
    let response: Awaited<ReturnType<typeof p4>>;
    try {
      response = await p4(path, { method, body });
    } catch {
      setError("İşlem kaydedilemedi.");
      return false;
    }
    if (!response.ok) {
      setError(messageOf(response.body, "İşlem kaydedilemedi."));
      return false;
    }
    await load();
    setHistoryVersion((value) => value + 1);
    return true;
  }

  /** Step complete/pending: a synchronous lock drops the second click of a double click. */
  async function moveStep(stepId: string, action: "complete" | "pending") {
    if (!stepLock.current.acquire()) return;
    setStepBusy(stepId);
    try {
      await send("hq/applications/" + id + "/steps/" + stepId + "/" + action, "POST", { note: null });
    } finally {
      setStepBusy(null);
      stepLock.current.release();
    }
  }

  async function convert(body: { office_name: string; package?: string }) {
    if (!convertLock.current.acquire()) return;
    setConvertBusy(true);
    try {
      const ok = await send("hq/applications/" + id + "/convert-to-office", "POST", body);
      if (ok) setConverted(true);
    } finally {
      setConvertBusy(false);
      convertLock.current.release();
    }
  }

  function fieldError(body: unknown, field: string): string {
    const errors = body && typeof body === "object" ? (body as { errors?: Record<string, unknown> }).errors : undefined;
    const list = errors?.[field];
    return Array.isArray(list) && typeof list[0] === "string" ? list[0] : "";
  }

  async function saveFollowUp(status: string, note: string, kind: "follow" | "reject"): Promise<boolean> {
    if (!followLock.current.acquire()) return false;
    const setLocalError = kind === "reject" ? setRejectError : setFollowError;
    setLocalError("");
    if (NEGATIVE_FOLLOW_UPS.includes(status) && note.trim() === "") {
      setLocalError("Olumsuz kapanış (Kara Liste, Çöp Kutusu, Reddedildi) için açıklama zorunludur.");
      followLock.current.release();
      return false;
    }
    setFollowBusy(true);
    try {
      const response = await p4("hq/applications/" + id + "/follow-up", { method: "PUT", body: { follow_up_status: status, note: note.trim() || null } });
      if (!response.ok) {
        setLocalError(fieldError(response.body, "note") || messageOf(response.body, "İşlem kaydedilemedi."));
        return false;
      }
      // The save response already carries the refreshed detail and history.
      const fresh = recordOf(response.body);
      if (fresh && Object.keys(fresh).length > 0) setRow(fresh);
      else await load();
      setHistoryVersion((value) => value + 1);
      setError("");
      toast(kind === "reject" ? "Başvuru reddedildi." : "Takip durumu kaydedildi.");
      return true;
    } catch {
      setLocalError("İşlem kaydedilemedi.");
      return false;
    } finally {
      setFollowBusy(false);
      followLock.current.release();
    }
  }

  if (!row && !error) return <Skeleton />;
  if (!row) return <section className="glass-card p4-screen"><ErrorNote message={error} onRetry={() => void load()} /><Link href={withLang(deskPath("basvurular"), lang)}>Listeye dön</Link></section>;

  const steps = Array.isArray(row.steps) ? row.steps.filter((item): item is Record<string, unknown> => !!item && typeof item === "object") : [];
  const events = Array.isArray(row.events) ? row.events.filter((item): item is Record<string, unknown> => !!item && typeof item === "object") : [];
  const bar = stepBarState(steps.map((step) => ({ key: textOf(step, "key"), status: textOf(step, "status") })));

  return (
    <section className="glass-card p4-screen" data-screen="desk-applicant">
      <div className="p4-actions">
        <Link className="glass-btn-lite" href={withLang(deskPath("basvurular"), lang)}>Listeye dön</Link>
        {canWrite ? <button className="glass-btn-lite" type="button" onClick={() => setEditing((value) => !value)}>Bilgileri Düzenle</button> : null}
        {canWrite && textOf(row, "follow_up_status") !== "reddedildi" ? (
          <button
            className="glass-btn"
            type="button"
            data-reject-application=""
            disabled={followBusy}
            onClick={() => {
              setRejectNote("");
              setRejectError("");
              setRejectOpen(true);
            }}
          >
            Reddet
          </button>
        ) : null}
        {textOf(row, "follow_up_status") === "reddedildi" ? <span className="glass-pill">Reddedildi</span> : null}
      </div>
      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : null}
      {options.error ? (
        <div className="p4-actions">
          <ErrorNote message={options.error} onRetry={options.retry} />
          {editing ? <button className="glass-btn-lite p4-tap" type="button" onClick={() => setEditing(false)}>Kapat</button> : null}
        </div>
      ) : null}
      <article className="glass-card">
        <h2>{textOf(row, "applicant_name")}</h2>
        <p>Başvuru No {textOf(row, "id")}</p>
        <p>{textOf(row, "email")} · {textOf(row, "phone")}</p>
        <p>{textOf(row, "city")} / {textOf(row, "district")}</p>
        <p>{textOf(row, "follow_up_label") || labelOf(FOLLOW_UPS, textOf(row, "follow_up_status"))}</p>
        <p>Atanan: {textOf(row, "assigned_user_name") || "—"}</p>
        <p className="glass-muted">Adımlar {bar.completed}/{bar.total}</p>
      </article>
      <P4Sheet
        open={confirmStep !== null}
        title="Adımı tamamla"
        onClose={() => {
          if (stepBusy === null) setConfirmStep(null);
        }}
        className="glass-confirm"
      >
        <p>
          {(() => {
            const step = steps.find((item) => textOf(item, "id") === confirmStep);
            const name = step ? textOf(step, "name") : "";
            return name ? "«" + name + "» adımı tamamlandı olarak işaretlenecek." : "Bu adım tamamlandı olarak işaretlenecek.";
          })()}
        </p>
        <div className="glass-actions">
          <button className="glass-btn-lite" type="button" disabled={stepBusy !== null} onClick={() => setConfirmStep(null)}>Vazgeç</button>
          <button
            className="glass-btn"
            type="button"
            disabled={stepBusy !== null}
            aria-busy={stepBusy !== null}
            onClick={() => {
              const stepId = confirmStep;
              if (!stepId) return;
              void moveStep(stepId, "complete").finally(() => setConfirmStep(null));
            }}
          >
            {stepBusy !== null ? "Kaydediliyor…" : "Tamamla"}
          </button>
        </div>
      </P4Sheet>
      <NextStep canWrite={canWrite} nextKey={bar.nextKey} steps={steps} busy={stepBusy !== null} onComplete={(stepId) => setConfirmStep(stepId)} />
      <StepList canWrite={canWrite} nextKey={bar.nextKey} steps={steps} busy={stepBusy !== null} busyStep={stepBusy} onComplete={(stepId) => setConfirmStep(stepId)} onPending={(stepId) => void moveStep(stepId, "pending")} />
      {canWrite ? (
        <div className="glass-fields">
          <form
            aria-busy={followBusy}
            onSubmit={(event) => {
              event.preventDefault();
              const status = followStatus || textOf(row, "follow_up_status") || "basvuru_formu";
              void saveFollowUp(status, followNote, "follow").then((ok) => {
                if (ok) setFollowNote("");
              });
            }}
          >
            <h3>Takip Durumu</h3>
            <select
              name="follow_up_status"
              value={followStatus || textOf(row, "follow_up_status")}
              onChange={(event) => setFollowStatus(event.target.value)}
            >
              {FOLLOW_UPS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <input
              name="note"
              placeholder={NEGATIVE_FOLLOW_UPS.includes(followStatus || textOf(row, "follow_up_status")) ? "Açıklama (zorunlu)" : "Açıklama"}
              value={followNote}
              onChange={(event) => setFollowNote(event.target.value)}
            />
            <button className="glass-btn-lite" type="submit" disabled={followBusy} aria-busy={followBusy}>{followBusy ? "Kaydediliyor…" : "Kaydet"}</button>
            {followError ? <p className="glass-notice" data-tone="error" role="alert">{followError}</p> : null}
          </form>
          <form onSubmit={(event) => { event.preventDefault(); const note = new FormData(event.currentTarget).get("note"); void send(`hq/applications/${id}/notes`, "POST", { note }); }}>
            <h3>Not</h3>
            <input name="note" required placeholder="Not" />
            <button className="glass-btn-lite" type="submit">Ekle</button>
          </form>
          <form onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void send(`hq/applications/${id}/interviews`, "POST", { interviewed_at: form.get("interviewed_at"), note: form.get("note") || null });
          }}>
            <h3>Görüşmeler</h3>
            <input name="interviewed_at" type="date" required />
            <input name="note" placeholder="Not" />
            <button className="glass-btn-lite" type="submit">Ekle</button>
          </form>
          <form onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const raw = String(form.get("assigned_user_id") ?? "");
            void send(`hq/applications/${id}/assignment`, "PUT", { assigned_user_id: raw === "" ? null : Number(raw), note: form.get("note") || null });
          }}>
            <h3>Satış uzmanı</h3>
            <AssigneeSelect people={people} name="assigned_user_id" value={textOf(row, "assigned_user_id")} />
            <input name="note" placeholder="Not" />
            <button className="glass-btn-lite" type="submit">Ata</button>
          </form>
          <form onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void send(`hq/applications/${id}/reminder`, "PUT", { next_reminder_at: form.get("next_reminder_at") || null, reminder_note: form.get("reminder_note") || null });
          }}>
            <h3>Hatırlatma</h3>
            <p className="glass-muted">Zamanı gelince panel bildirimi gönderilir.</p>
            <input name="next_reminder_at" type="datetime-local" />
            <input name="reminder_note" placeholder="Not" />
            <button className="glass-btn-lite" type="submit">Kaydet</button>
          </form>
          <ConvertToOffice
            busy={convertBusy}
            blockedReason={convertBlockReason(row, converted)}
            onSend={(body) => void convert(body)}
          />
        </div>
      ) : null}
      {editing && canWrite ? (
        <EditForm
          row={row}
          education={options.education}
          sources={options.sources}
          onSave={async (body) => {
            const response = await p4(`hq/applications/${id}`, { method: "PUT", body });
            if (!response.ok) {
              const message = messageOf(response.body, "İşlem kaydedilemedi.");
              if (response.status === 422) {
                setError("");
                return message;
              }
              setError(message);
              return null;
            }
            await load();
            return null;
          }}
        />
      ) : null}
      <P4Sheet
        open={rejectOpen}
        title="Franchise başvurusunu reddet"
        onClose={() => {
          if (!followBusy) setRejectOpen(false);
        }}
      >
        <div className="glass-fields">
          <p>
            <strong>{textOf(row, "applicant_name")}</strong> başvurusu <strong>Reddedildi</strong> durumuna alınacak.
          </p>
          <label>
            Ret gerekçesi (zorunlu)
            <textarea rows={3} maxLength={4000} value={rejectNote} onChange={(event) => setRejectNote(event.target.value)} />
          </label>
          {rejectError ? <p className="glass-notice" data-tone="error" role="alert">{rejectError}</p> : null}
          <div className="p4-actions">
            <button
              className="glass-btn"
              type="button"
              disabled={followBusy}
              aria-busy={followBusy}
              onClick={() => {
                void saveFollowUp("reddedildi", rejectNote, "reject").then((ok) => {
                  if (ok) {
                    setRejectOpen(false);
                    setFollowStatus("");
                  }
                });
              }}
            >
              {followBusy ? "Kaydediliyor…" : "Reddet"}
            </button>
            <button className="glass-btn-lite" type="button" disabled={followBusy} onClick={() => setRejectOpen(false)}>Vazgeç</button>
          </div>
        </div>
      </P4Sheet>
      <h3>Olay geçmişi</h3>
      {events.length === 0 ? <EmptyState message="Olay yok." /> : (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead><tr><th>Durum</th><th>İşlemi yapan</th><th>Açıklama</th><th>Tarih</th></tr></thead>
            <tbody key={historyVersion}>
              {events.map((event) => (
                <tr key={textOf(event, "id")}>
                  <td data-label="Durum">{eventSentence(event, people)}</td>
                  <td data-label="İşlemi yapan">{textOf(event, "actor_name") || textOf(event, "user_name") || "—"}</td>
                  <td data-label="Açıklama">{textOf(event, "note") || "—"}</td>
                  <td data-label="Tarih">{textOf(event, "created_at") ? formatTrDateTime(textOf(event, "created_at")) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const CONVERT_NEGATIVE_FOLLOW_UPS: Record<string, string> = { kara_liste: "Kara Liste", cop_kutusu: "Çöp Kutusu", reddedildi: "Reddedildi" };

/** Why an application cannot be converted to an office, or "" when it can. Mirrors the backend rule. */
export function convertBlockReason(row: Record<string, unknown>, convertedLocally = false): string {
  const office = row.office;
  if (convertedLocally || row.office_formed === true || (row.office_id !== null && row.office_id !== undefined && row.office_id !== "") || (office !== null && typeof office === "object")) {
    return "Bu başvuru zaten bir ofise dönüştürüldü.";
  }
  const followUp = textOf(row, "follow_up_status");
  if (CONVERT_NEGATIVE_FOLLOW_UPS[followUp]) {
    return "«" + CONVERT_NEGATIVE_FOLLOW_UPS[followUp] + "» durumundaki başvuru ofise dönüştürülemez. Önce takip durumunu değiştirin.";
  }
  if (textOf(row, "status") === "rejected") {
    return "«Reddedildi» durumundaki başvuru ofise dönüştürülemez. Önce başvuru durumunu değiştirin.";
  }
  return "";
}

function ConvertToOffice({ onSend, busy, blockedReason }: { onSend: (body: { office_name: string; package?: string }) => void; busy: boolean; blockedReason: string }) {
  const [open, setOpen] = useState(false);
  const [officeName, setOfficeName] = useState("");
  const [packageCode, setPackageCode] = useState("");
  const [packages, setPackages] = useState<Array<{ code: string; name: string }>>([]);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/v1/portal/packages", { credentials: "include", headers: { Accept: "application/json" } })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { data?: Array<{ code?: string; name?: string }> };
        const rows = Array.isArray(body.data) ? body.data : [];
        if (!cancelled) {
          setPackages(rows.flatMap((item) => (item.code ? [{ code: String(item.code), name: String(item.name ?? item.code) }] : [])));
        }
      })
      .catch(() => {
        if (!cancelled) setPackages([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  function confirm() {
    if (!officeName.trim()) {
      setLocalError("Ofis adı zorunludur.");
      return;
    }
    const body: { office_name: string; package?: string } = { office_name: officeName.trim() };
    if (packageCode !== "") body.package = packageCode;
    setOpen(false);
    onSend(body);
  }

  return (
    <>
      {blockedReason ? (
        <>
          <button className="glass-btn-danger" type="button" disabled aria-disabled="true">Ofise Döndür</button>
          <p className="glass-muted" role="note">{blockedReason}</p>
        </>
      ) : (
        <button className="glass-btn-danger" type="button" aria-haspopup="dialog" disabled={busy} aria-busy={busy} onClick={() => { setLocalError(""); setOpen(true); }}>{busy ? "Dönüştürülüyor…" : "Ofise Döndür"}</button>
      )}
      {/* Portaled: .glass-card keeps -webkit-backdrop-filter and .glass-view's glass-rise transform traps position:fixed inside the tall card. */}
      <P4Sheet open={open} onClose={() => setOpen(false)} title="" className="glass-confirm">
        <div className="glass-hero-icon"><Icon name="alert" /></div>
        <h2>Emin misiniz?</h2>
        <p>Aday ofise dönüştürülür. Ofis adı dolu olmalıdır.</p>
        <input aria-label="Ofis adı" value={officeName} onChange={(event) => setOfficeName(event.target.value)} placeholder="Ofis adı" />
        <select aria-label="Paket" value={packageCode} onChange={(event) => setPackageCode(event.target.value)}>
          <option value="">Varsayılan paket</option>
          {packages.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
        {localError ? <p className="glass-muted">{localError}</p> : null}
        <div className="glass-actions">
          <button className="glass-btn-lite" type="button" onClick={() => setOpen(false)}>Vazgeç</button>
          <button className="glass-btn-danger" type="button" disabled={busy} onClick={confirm}>Ofise Döndür</button>
        </div>
      </P4Sheet>
    </>
  );
}

function EditForm({ row, education, sources, onSave }: { row: Record<string, unknown>; education: [string, string][]; sources: [string, string][]; onSave: (body: Record<string, string>) => Promise<string | null> }) {
  const [formError, setFormError] = useState("");
  const educationValue = textOf(row, "education_level");
  const sourceValue = textOf(row, "source");
  const educationStale = educationValue !== "" && !education.some(([key]) => key === educationValue);
  const sourceOptions = pairsWithCurrent(sources, sourceValue);
  const birthDate = textOf(row, "birth_date").slice(0, 10);
  return (
    <form className="glass-fields" onSubmit={(event) => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
      if (!body.birth_date) delete body.birth_date;
      if (!body.source_detail?.trim()) delete body.source_detail;
      void onSave(body).then((message) => setFormError(message ?? ""));
    }}>
      {formError ? <ErrorNote message={formError} /> : null}
      <label>Ad soyad<input name="applicant_name" defaultValue={textOf(row, "applicant_name")} /></label>
      <label>E-posta *<input name="email" type="email" required defaultValue={textOf(row, "email")} /></label>
      <label>Telefon *<input name="phone" required defaultValue={textOf(row, "phone")} /></label>
      <label>İl *<input name="city" required defaultValue={textOf(row, "city")} /></label>
      <label>İlçe *<input name="district" required defaultValue={textOf(row, "district")} /></label>
      <label>Doğum Tarihi<input name="birth_date" type="date" defaultValue={birthDate} /></label>
      <label>
        Eğitim durumu *
        {educationStale ? <span className="glass-muted">Eski değer: {educationValue} — listeden seçin</span> : null}
        <select key={`${educationStale ? "stale" : educationValue}:${education.map(([key]) => key).join(",")}`} name="education_level" required defaultValue={educationStale ? "" : educationValue}>
          <option value="">Seçin</option>
          {education.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label>Geliş kaynağı<select key={sourceOptions.map(([key]) => key).join(",")} name="source" defaultValue={sourceValue}>{sourceValue === "" ? <option value="">Seçin</option> : null}{sourceOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Geliş Kaynağı Detayı<input name="source_detail" maxLength={200} defaultValue={textOf(row, "source_detail")} /></label>
      <button className="glass-btn" type="submit">Kaydet</button>
    </form>
  );
}

function NextStep({ canWrite, nextKey, steps, busy, onComplete }: { canWrite: boolean; nextKey: string | null; steps: Record<string, unknown>[]; busy: boolean; onComplete: (stepId: string) => void }) {
  if (!nextKey) return <p>Tüm adımlar tamamlandı</p>;
  const next = steps.find((step) => textOf(step, "key") === nextKey);
  const name = next ? textOf(next, "name") || nextKey : nextKey;
  const stepId = next ? textOf(next, "id") : "";
  if (canWrite && stepId) {
    return (
      <button className="glass-btn p4-tap" type="button" disabled={busy} aria-busy={busy} onClick={() => onComplete(stepId)}>
        Sıradaki adım: {name} → <span>{busy ? "Kaydediliyor…" : "Tamamla"}</span>
      </button>
    );
  }
  return <p>Sıradaki adım: {name}</p>;
}

function StepList({ canWrite, nextKey, steps, busy, busyStep, onComplete, onPending }: {
  canWrite: boolean;
  nextKey: string | null;
  steps: Record<string, unknown>[];
  busy: boolean;
  busyStep: string | null;
  onComplete: (stepId: string) => void;
  onPending: (stepId: string) => void;
}) {
  const pending = steps.filter((step) => textOf(step, "status") !== "completed" && textOf(step, "key") !== nextKey);
  const completed = steps.filter((step) => textOf(step, "status") === "completed");
  return (
    <>
      {pending.length > 0 ? (
        <ol className="p4-steps">
          {pending.map((step) => {
            const stepId = textOf(step, "id");
            return (
              <li key={stepId || textOf(step, "key")} className="p4-step">
                <strong>{textOf(step, "name")}</strong>
                <span className="glass-pill">Beklemede</span>
                {canWrite && stepId ? <button className="glass-btn-lite p4-tap" type="button" disabled={busy} aria-busy={busyStep === stepId} onClick={() => onComplete(stepId)}>{busyStep === stepId ? "Kaydediliyor…" : "Tamamla"}</button> : null}
              </li>
            );
          })}
        </ol>
      ) : null}
      {completed.length > 0 ? (
        <details className="p4-done">
          <summary>Tamamlanan adımlar ({completed.length})</summary>
          <ol className="p4-steps">
            {completed.map((step) => {
              const stepId = textOf(step, "id");
              return (
                <li key={stepId || textOf(step, "key")} className="p4-step">
                  <strong>{textOf(step, "name")}</strong>
                  <span className="glass-muted">{textOf(step, "completed_by_name")} {textOf(step, "completed_at").slice(0, 16).replace("T", " ")}</span>
                  {canWrite && stepId ? <button className="glass-btn-lite p4-tap" type="button" disabled={busy} aria-busy={busyStep === stepId} onClick={() => onPending(stepId)}>{busyStep === stepId ? "Kaydediliyor…" : "Beklemede"}</button> : null}
                </li>
              );
            })}
          </ol>
        </details>
      ) : null}
    </>
  );
}

function StepEditor({ onError }: { onError: (message: string) => void }) {
  const [steps, setSteps] = useState<Record<string, unknown>[] | null>(null);

  const load = useCallback(async () => {
    const response = await p4("hq/pipeline-steps");
    if (!response.ok) {
      onError(messageOf(response.body, "Adımlar alınamadı."));
      return;
    }
    setSteps(rowsOf(response.body));
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(step: Record<string, unknown>, form: FormData) {
    const response = await p4(`hq/pipeline-steps/${textOf(step, "id")}`, {
      method: "PUT",
      body: { name: form.get("name"), position: Number(form.get("position")), is_active: form.get("is_active") === "1" },
    });
    if (!response.ok) {
      onError(messageOf(response.body, "Adım güncellenemedi."));
      return;
    }
    await load();
  }

  return (
    <div className="glass-card">
      <h3>Adımları düzenle</h3>
      {(steps ?? []).map((step) => (
        <form key={textOf(step, "id")} className="p4-actions" onSubmit={(event) => { event.preventDefault(); void save(step, new FormData(event.currentTarget)); }}>
          <input name="name" defaultValue={textOf(step, "name")} required aria-label="Adım adı" />
          <input name="position" inputMode="numeric" defaultValue={textOf(step, "position")} required aria-label="Sıra" />
          <select name="is_active" defaultValue={step.is_active === false ? "0" : "1"} aria-label="Aktif">
            <option value="1">Aktif</option>
            <option value="0">Pasif</option>
          </select>
          <button className="glass-btn-lite" type="submit">Kaydet</button>
          <button className="glass-btn-lite" type="button" onClick={() => void p4(`hq/pipeline-steps/${textOf(step, "id")}/deactivate`, { method: "POST", body: {} }).then((response) => response.ok ? load() : onError(messageOf(response.body, "Adım kapatılamadı.")))}>Pasifleştir</button>
        </form>
      ))}
      <form className="p4-actions" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void p4("hq/pipeline-steps", {
          method: "POST",
          body: { key: form.get("key"), name: form.get("name"), position: Number(form.get("position")), is_active: true, fields: null },
        }).then((response) => {
          if (!response.ok) onError(messageOf(response.body, "Adım eklenemedi."));
          else void load();
        });
      }}>
        <input name="key" required placeholder="anahtar" aria-label="Adım anahtarı" />
        <input name="name" required placeholder="Ad" aria-label="Yeni adım adı" />
        <input name="position" required inputMode="numeric" placeholder="Sıra" aria-label="Yeni sıra" />
        <button className="glass-btn" type="submit">Ekle</button>
      </form>
    </div>
  );
}
