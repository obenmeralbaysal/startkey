"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { ConfirmButton, PageFrame, useOffice } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { CalendarGrid } from "@/components/portal/office/screens/calendar/grid";
import { EmptyState, ErrorNote, FilterBar, usePersistentFilters } from "@/components/portal/common";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import {
  CALENDAR_FILTER_DEFAULTS,
  EVENT_TYPES,
  calendarEventsPath,
  canDrag,
  defaultCalendarView,
  formatStamp,
  isCalendarView,
  localInputToApi,
  moveErrorText,
  movePath,
  namedOptions,
  nowLocalInput,
  parseEvents,
  readShare,
  recordPath,
  retarget,
  shiftAnchor,
  targetOnDay,
  toggleEventType,
  typeLabel,
  viewBounds,
  visibilityLabel,
  type CalendarEvent,
  type CalendarView,
} from "@/lib/calendar-p11";
import { withLang } from "@/lib/portal-ux";

const tap = { minHeight: "var(--tap)", minWidth: "var(--tap)" } as const;
const rowStyle = { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" } as const;
const TYPE_LABELS: Record<(typeof EVENT_TYPES)[number], string> = {
  task: "Görev",
  meeting: "Görüşme",
  appointment: "Randevu",
  lease_renewal: "Kira Radarı",
  birthday: "Ekip Doğum Günleri",
  training: "Eğitim Aktiviteleri",
};

export function Calendar() {
  const { officeId, notice, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const search = useSearchParams();
  const requested = search.get("view");
  const filters = usePersistentFilters("office-calendar", CALENDAR_FILTER_DEFAULTS);
  const [anchor, setAnchor] = useState(() => new Date());
  const [narrow, setNarrow] = useState(false);
  const [pinned, setPinned] = useState(isCalendarView(requested));
  const [view, setView] = useState<CalendarView>(isCalendarView(requested) ? requested : "week");
  const [draft, setDraft] = useState<CalendarEvent[] | null>(null);
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [composer, setComposer] = useState<"task" | "appointment" | null>(null);
  const [quickDue, setQuickDue] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [moveError, setMoveError] = useState("");
  const bounds = viewBounds(view, anchor);
  const list = useOfficeList(calendarEventsPath(bounds.from, bounds.to, filters.values));
  const team = useOfficeList("team");
  const parsed = parseEvents(list.data);
  const events = draft ?? parsed;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 390px)");
    const apply = () => setNarrow(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (pinned) return;
    setView(defaultCalendarView(narrow));
  }, [narrow, pinned]);

  useEffect(() => {
    setDraft(null);
  }, [list.data]);

  function choose(next: CalendarView) {
    setPinned(true);
    setView(next);
  }

  async function move(id: string, day: Date, hour: number | null) {
    const current = events.find((item) => item.id === id);
    if (!current || !canDrag(current, narrow)) return;
    const path = movePath(current.type, current.sourceId);
    if (!path) return;
    const previous = events;
    const span = retarget(current.startsAt, current.endsAt, targetOnDay(current.startsAt, day, hour));
    setMoveError("");
    setDraft(previous.map((item) => (item.id === id ? { ...item, startsAt: span.starts_at, endsAt: span.ends_at ?? item.endsAt } : item)));
    try {
      await officeCall(path, officeId, { method: "PATCH", body: span });
      notice("Etkinlik taşındı.");
      list.reload();
    } catch (caught) {
      setDraft(previous);
      const status = caught instanceof OfficeError ? caught.status : 0;
      const message = caught instanceof OfficeError ? caught.message : "";
      setMoveError(moveErrorText(status, message));
    }
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    if (!title) return;
    try {
      await officeCall("tasks", officeId, { method: "POST", body: { title, ...(quickDue ? { due_at: localInputToApi(quickDue) } : {}) } });
      notice("Görev kaydedildi.");
      setComposer(null);
      list.reload();
    } catch (caught) {
      notice(`Hata: ${caught instanceof OfficeError ? caught.message : "Görev kaydedilemedi. Başlığı kontrol edip tekrar deneyin."}`);
    }
  }

  async function saveAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const visibility = form.get("visibility") === "public" ? "public" : "private";
      await officeCall("appointments", officeId, { method: "POST", body: { title: form.get("title"), starts_at: form.get("starts_at"), visibility } });
      notice("Randevu kaydedildi.");
      setComposer(null);
      list.reload();
    } catch (caught) {
      notice(`Hata: ${caught instanceof OfficeError ? caught.message : "Randevu kaydedilemedi. Tarih ve başlığı kontrol edip tekrar deneyin."}`);
    }
  }

  return (
    <PageFrame title={copy.calendar} action={<button className="glass-btn" type="button" style={tap} onClick={() => setShareOpen(true)}>Takvimi Paylaş</button>}>
      <div style={rowStyle}>
        {(["month", "week", "day"] as const).map((item) => (
          <button key={item} className={view === item ? "glass-btn" : "glass-btn-lite"} type="button" style={tap} aria-pressed={view === item} onClick={() => choose(item)}>
            {item === "month" ? "Ay" : item === "week" ? "Hafta" : "Gün"}
          </button>
        ))}
        <button className="glass-btn-lite" type="button" style={tap} onClick={() => setAnchor((day) => shiftAnchor(view, day, -1))}>Önceki</button>
        <button className="glass-btn-lite" type="button" style={tap} onClick={() => setAnchor(new Date())}>Bugün</button>
        <button className="glass-btn-lite" type="button" style={tap} onClick={() => setAnchor((day) => shiftAnchor(view, day, 1))}>Sonraki</button>
      </div>

      <div style={{ ...rowStyle, marginTop: 8 }}>
        <button className="glass-btn" type="button" style={tap} onClick={() => { setComposer("task"); setQuickDue(""); }}>Yeni Görev</button>
        <Link className="glass-btn" style={{ ...tap, display: "inline-flex", alignItems: "center" }} href={withLang("/portal/office/meetings?new=1", locale)}>Yeni Görüşme</Link>
        <button className="glass-btn" type="button" style={tap} onClick={() => setComposer("appointment")}>Yeni Randevu</button>
        <Link className="glass-btn-lite" style={{ ...tap, display: "inline-flex", alignItems: "center" }} href={withLang("/portal/office/tasks", locale)}>Görevler</Link>
      </div>

      <FilterBar filterKey="office-calendar" defaults={CALENDAR_FILTER_DEFAULTS}>
        {() => (
          <div className="glass-fields" style={rowStyle}>
            {EVENT_TYPES.map((type) => (
              <label key={type} style={{ ...tap, display: "inline-flex", alignItems: "center", gap: 6 }}>
                <input
                  type="checkbox"
                  checked={filters.values.types.split(",").includes(type)}
                  onChange={(event) => filters.setValues({ ...filters.values, types: toggleEventType(filters.values.types, type, event.target.checked) })}
                />
                {TYPE_LABELS[type]}
              </label>
            ))}
            <label style={tap}>
              Gizlilik
              <select value={filters.values.visibility} onChange={(event) => filters.setValues({ ...filters.values, visibility: event.target.value })}>
                <option value="">Tümü</option>
                <option value="private">Bana özel</option>
                <option value="public">Herkese açık</option>
              </select>
            </label>
            <label style={{ ...tap, display: "inline-flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={filters.values.include_team === "1"} onChange={(event) => filters.setValues({ ...filters.values, include_team: event.target.checked ? "1" : "0" })} />
              Ekip takvimi
            </label>
            <label style={tap}>
              Danışman
              <select value={filters.values.user_ids} onChange={(event) => filters.setValues({ ...filters.values, user_ids: event.target.value })}>
                <option value="">Tümü</option>
                {namedOptions(team.data, ["user_id", "id"]).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          </div>
        )}
      </FilterBar>

      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {moveError ? <ErrorNote message={moveError} /> : null}
      {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!list.loading && !list.error && parsed.length === 0 ? <EmptyState message="Bu aralıkta etkinlik yok." hint="Bir güne dokunun veya Yeni Görev, Yeni Görüşme, Yeni Randevu ile ekleyin." /> : null}

      {composer === "task" ? (
        <form className="glass-form" onSubmit={(event) => void saveTask(event)}>
          <h3>Yeni Görev</h3>
          <input name="title" placeholder="Başlık" required style={tap} autoFocus />
          {quickDue ? <p className="glass-muted">Tarih: {quickDue.replace("T", " ")}</p> : null}
          <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
        </form>
      ) : null}
      {composer === "appointment" ? (
        <form className="glass-form" onSubmit={(event) => void saveAppointment(event)}>
          <h3>Yeni Randevu</h3>
          <input name="title" placeholder="Başlık" required style={tap} />
          <input name="starts_at" type="datetime-local" required style={tap} defaultValue={quickDue || nowLocalInput()} />
          <select name="visibility" defaultValue="private" style={tap} aria-label="Gizlilik">
            <option value="private">Bana özel</option>
            <option value="public">Herkese açık</option>
          </select>
          <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
        </form>
      ) : null}

      <CalendarGrid
        view={view}
        anchor={anchor}
        days={bounds.days}
        events={events}
        narrow={narrow}
        onCreate={(day, hour) => {
          const due = targetOnDay(new Date().toISOString(), day, hour);
          setQuickDue(toLocalInput(due));
          setComposer("task");
        }}
        onSelect={setSelected}
        onMove={(id, day, hour) => void move(id, day, hour)}
      />

      {selected ? (
        <EventDetail
          event={selected}
          narrow={narrow}
          onClose={() => setSelected(null)}
          onChanged={() => {
            setSelected(null);
            list.reload();
          }}
        />
      ) : null}
      {shareOpen ? <SharePanel people={namedOptions(team.data, ["user_id", "id"])} onClose={() => setShareOpen(false)} /> : null}
    </PageFrame>
  );
}

function sourceText(payload: unknown, key: string): string {
  if (!payload || typeof payload !== "object") return "";
  const root = payload as Record<string, unknown>;
  const data = root.data;
  const row = data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : root;
  const value = row[key];
  return typeof value === "string" ? value : "";
}

function toLocalInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function EventDetail({ event, narrow, onClose, onChanged }: { event: CalendarEvent; narrow: boolean; onClose: () => void; onChanged: () => void }) {
  const { officeId, notice, locale } = useOffice();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [when, setWhen] = useState(toLocalInput(new Date(event.startsAt)));
  const path = recordPath(event.type, event.sourceId) ?? "";
  const editable = event.editable && path !== "";
  const needsBody = event.type === "task" || event.type === "meeting";
  const source = useOfficeList(editing && needsBody ? path : "");
  const description = sourceText(source.data, "description");
  const detail = sourceText(source.data, "detail");
  const notes = sourceText(source.data, "notes");
  const bodyReady = !needsBody || (source.data != null && source.error === "");

  useEffect(() => {
    const node = titleRef.current;
    if (!node) return;
    const frame = window.requestAnimationFrame(() => node.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [event.id]);

  async function save(body: Record<string, unknown>, method: "PATCH" | "PUT" = "PATCH") {
    if (!path) return;
    setError("");
    try {
      await officeCall(path, officeId, { method, body });
      notice("Kayıt güncellendi.");
      onChanged();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Kayıt güncellenemedi. Alanları kontrol edip tekrar deneyin.");
    }
  }

  async function moveFromDetail(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    const move = movePath(event.type, event.sourceId);
    if (!move) return;
    setError("");
    try {
      const span = retarget(event.startsAt, event.endsAt, new Date(when));
      await officeCall(move, officeId, { method: "PATCH", body: span });
      notice("Etkinlik taşındı.");
      onChanged();
    } catch (caught) {
      const status = caught instanceof OfficeError ? caught.status : 0;
      const message = caught instanceof OfficeError ? caught.message : "";
      setError(moveErrorText(status, message));
    }
  }

  return (
    <Sheet open onClose={onClose}>
      <h3 ref={titleRef} tabIndex={-1}>{event.title}</h3>
      <p>Tür: {typeLabel(event.type)}</p>
      <p>Tarih: {formatStamp(event.startsAt)}</p>
      <p>Sahip: {event.ownerName || "—"}</p>
      <p>Gizlilik: {visibilityLabel(event.visibility)}</p>
      {event.contactId ? <p><Link href={withLang(`/portal/office/contacts/${event.contactId}`, locale)}>İlişkili kişi</Link></p> : null}
      {event.portfolioId ? <p><Link href={withLang(`/portal/office/portfolios/${event.portfolioId}`, locale)}>İlişkili portföy</Link></p> : null}
      {error ? <ErrorNote message={error} /> : null}
      {editable ? (
        <div style={rowStyle}>
          <button className="glass-btn-lite" type="button" style={tap} onClick={() => setEditing((value) => !value)}>Düzenle</button>
          {event.type === "task" && event.status !== "done" ? (
            <button className="glass-btn" type="button" style={tap} onClick={() => void officeCall(`tasks/${event.sourceId}/complete`, officeId, { method: "POST", body: {} }).then(() => { notice("Görev tamamlandı."); onChanged(); }).catch((caught: unknown) => setError(caught instanceof OfficeError ? caught.message : "Görev tamamlanamadı. Tekrar deneyin."))}>Tamamla</button>
          ) : null}
          {event.type === "appointment" && event.status !== "completed" ? (
            <button className="glass-btn" type="button" style={tap} onClick={() => void save({ status: "completed" })}>Tamamla</button>
          ) : null}
          <ConfirmButton label="Sil" message="Kayıt kalıcı olarak silinir." onConfirm={() => void officeCall(path, officeId, { method: "DELETE" }).then(() => { notice("Kayıt silindi."); onChanged(); }).catch((caught: unknown) => setError(caught instanceof OfficeError ? caught.message : "Kayıt silinemedi. Tekrar deneyin."))} />
          <button className="glass-btn-lite" type="button" style={{ minHeight: 44, minWidth: 44 }} onClick={onClose}>Kapat</button>
        </div>
      ) : <button className="glass-btn-lite" type="button" style={{ minHeight: 44, minWidth: 44 }} onClick={onClose}>Kapat</button>}
      {editing && editable && needsBody && !bodyReady && !source.error ? <p className="glass-muted">Yükleniyor</p> : null}
      {editing && needsBody && source.error ? <ErrorNote message={source.error} onRetry={source.reload} /> : null}
      {editing && editable && bodyReady ? (
        <form key={`${event.id}:${description}:${detail}:${notes}`} className="glass-form" onSubmit={(native) => {
          native.preventDefault();
          const form = new FormData(native.currentTarget);
          const title = String(form.get("title") ?? "").trim();
          if (event.type === "task") void save({ title, description: form.get("description"), due_at: localInputToApi(String(form.get("due_at") ?? "")), visibility: form.get("visibility") });
          else if (event.type === "meeting") void save({ title, detail: form.get("detail"), notes: form.get("notes"), met_at: localInputToApi(String(form.get("due_at") ?? "")), visibility: form.get("visibility") });
          else void save({ title, starts_at: form.get("due_at"), visibility: form.get("visibility") === "public" ? "public" : "private" }, "PUT");
        }}>
          <input name="title" defaultValue={event.title} required style={tap} />
          <input name="due_at" type="datetime-local" required style={tap} defaultValue={toLocalInput(new Date(event.startsAt))} />
          {event.type === "task" ? <textarea name="description" defaultValue={description} placeholder="Açıklama" /> : null}
          {event.type === "meeting" ? <textarea name="detail" defaultValue={detail} placeholder="Görüşme Detayı" /> : null}
          {event.type === "meeting" ? <textarea name="notes" defaultValue={notes} placeholder="Görüşme Notları" /> : null}
          <select name="visibility" defaultValue={event.visibility} aria-label="Gizlilik">
            <option value="private">Bana özel</option>
            <option value="public">Herkese açık</option>
          </select>
          <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
        </form>
      ) : null}
      {narrow && editable ? (
        <form className="glass-form" onSubmit={(native) => void moveFromDetail(native)}>
          <h3>Taşı</h3>
          <input type="datetime-local" required style={tap} value={when} onChange={(native) => setWhen(native.target.value)} />
          <button className="glass-btn" type="submit" style={tap}>Taşı</button>
        </form>
      ) : null}
    </Sheet>
  );
}

function SharePanel({ people, onClose }: { people: { id: string; label: string }[]; onClose: () => void }) {
  const { officeId, notice } = useOffice();
  const list = useOfficeList("calendar/share");
  const [office, setOffice] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (list.data === undefined) return;
    const share = readShare(list.data);
    setOffice(share.shareWithOffice);
    setIds(share.userIds);
    setReady(true);
  }, [list.data]);

  async function save() {
    setError("");
    try {
      await officeCall("calendar/share", officeId, { method: "PUT", body: { share_with_office: office, shared_with_user_ids: ids.map((id) => Number(id)) } });
      notice("Takvim paylaşımı kaydedildi.");
      onClose();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Paylaşım kaydedilemedi. Seçimi kontrol edip tekrar deneyin.");
    }
  }

  return (
    <section className="glass-card">
      <h3>Takvimi Paylaş</h3>
      <p className="glass-muted">Herkese açık kayıtlar seçilen ofis kullanıcılarına açılır. Bana özel kayıtlar görünmez.</p>
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {error ? <ErrorNote message={error} /> : null}
      <label style={{ ...tap, display: "flex", alignItems: "center", gap: 8 }}>
        <input type="checkbox" checked={office} onChange={(event) => setOffice(event.target.checked)} />
        Tüm ofis
      </label>
      {people.map((person) => (
        <label key={person.id} style={{ ...tap, display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={ids.includes(person.id)}
            onChange={(event) => setIds((current) => event.target.checked ? [...current, person.id] : current.filter((id) => id !== person.id))}
          />
          {person.label}
        </label>
      ))}
      <div style={rowStyle}>
        <button className="glass-btn" type="button" style={tap} disabled={!ready} onClick={() => void save()}>Kaydet</button>
        <button className="glass-btn-lite" type="button" style={tap} onClick={onClose}>Kapat</button>
      </div>
    </section>
  );
}
