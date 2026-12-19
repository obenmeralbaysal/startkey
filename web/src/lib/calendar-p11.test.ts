import assert from "node:assert/strict";
import test from "node:test";

import { buildXlsx } from "./xlsx.ts";
import {
  CELL_CAP,
  activityListPath,
  calendarEventsPath,
  cappedEvents,
  dateKey,
  DEFAULT_EVENT_TYPES,
  defaultCalendarView,
  eventsOnDay,
  expenseLabel,
  mapMeetingImport,
  meetingImportTemplate,
  meetingListPath,
  monthGrid,
  moreLabel,
  moveErrorText,
  localDateTime,
  localInputToApi,
  lookupLabel,
  parseEvents,
  readShare,
  retarget,
  rowName,
  shiftAnchor,
  spanRange,
  startOfWeek,
  targetOnDay,
  taskCounts,
  taskListPath,
  taskRangeLabel,
  viewBounds,
  type CalendarEvent,
} from "./calendar-p11.ts";

function event(partial: Partial<CalendarEvent> & Pick<CalendarEvent, "id" | "startsAt">): CalendarEvent {
  return {
    type: "task",
    title: partial.title ?? partial.id,
    endsAt: null,
    allDay: false,
    visibility: "private",
    ownerName: "Test Danışman",
    editable: true,
    status: "open",
    contactId: "",
    portfolioId: "",
    sourceId: "1",
    ...partial,
  };
}

test("week starts Monday and the month grid is six weeks", () => {
  const thursday = new Date(2026, 11, 3);
  assert.equal(dateKey(startOfWeek(thursday)), "2026-11-30");
  const week = viewBounds("week", thursday);
  assert.equal(week.from, "2026-11-30");
  assert.equal(week.to, "2026-12-06");
  assert.equal(week.days.length, 7);
  const month = viewBounds("month", thursday);
  assert.equal(month.days.length, 42);
  assert.equal(monthGrid(thursday).length, 42);
  assert.equal(month.from, "2026-11-30");
  assert.equal(month.to, "2027-01-10");
  const day = viewBounds("day", thursday);
  assert.equal(day.from, "2026-12-03");
  assert.equal(day.to, "2026-12-03");
  assert.equal(dateKey(shiftAnchor("week", thursday, 1)), "2026-12-10");
  assert.equal(dateKey(shiftAnchor("day", thursday, -1)), "2026-12-02");
  assert.equal(dateKey(shiftAnchor("month", thursday, 1)), "2027-01-01");
  assert.equal(defaultCalendarView(false), "week");
  assert.equal(defaultCalendarView(true), "day");
});

test("events sit on the local day and extra rows become +N daha", () => {
  const day = new Date(2026, 11, 3);
  const placed = eventsOnDay(
    [
      event({ id: "b", title: "İkinci", startsAt: "2026-12-03T15:00:00" }),
      event({ id: "a", title: "İlk", startsAt: "2026-12-03T09:00:00" }),
      event({ id: "c", title: "Üçüncü", startsAt: "2026-12-03T18:00:00" }),
      event({ id: "other", title: "Yarın", startsAt: "2026-12-04T09:00:00" }),
    ],
    day,
  );
  assert.deepEqual(placed.map((item) => item.id), ["a", "b", "c"]);
  const capped = cappedEvents(placed, CELL_CAP - 2, false);
  assert.equal(capped.shown.length, 1);
  assert.equal(capped.more, 2);
  assert.equal(moreLabel(capped.more), "+2 daha");
  assert.equal(cappedEvents(placed, CELL_CAP, true).more, 0);
});

test("a move keeps the original duration", () => {
  const target = new Date(2026, 11, 7, 15, 0);
  assert.equal(localDateTime(target), "2026-12-07T15:00:00");
  assert.equal(localInputToApi("2026-12-07T15:00"), "2026-12-07T15:00:00");
  const moved = retarget("2026-12-03T07:00:00", "2026-12-03T08:30:00", target);
  assert.equal(moved.starts_at, "2026-12-07T15:00:00");
  assert.equal(moved.ends_at, "2026-12-07T16:30:00");
  const open = retarget("2026-12-03T07:00:00", null, target);
  assert.equal(open.starts_at, "2026-12-07T15:00:00");
  assert.equal(open.ends_at, undefined);
  const landed = targetOnDay("2026-12-03T07:30:00.000Z", new Date(2026, 11, 4), 15);
  assert.equal(landed.getFullYear(), 2026);
  assert.equal(landed.getMonth(), 11);
  assert.equal(landed.getDate(), 4);
  assert.equal(landed.getHours(), 15);
  assert.equal(landed.getMinutes(), 0);
  const kept = targetOnDay("2026-12-03T14:45:00", new Date(2026, 11, 5), null);
  assert.equal(kept.getHours(), 14);
  assert.equal(kept.getMinutes(), 45);
});

test("type and privacy filters become the calendar query", () => {
  assert.equal(DEFAULT_EVENT_TYPES, "task,meeting,appointment,lease_renewal");
  assert.equal(DEFAULT_EVENT_TYPES.includes("birthday"), false);
  assert.equal(DEFAULT_EVENT_TYPES.includes("training"), false);
  const path = calendarEventsPath("2026-12-01", "2026-12-31", {
    types: DEFAULT_EVENT_TYPES,
    visibility: "public",
    include_team: "1",
    user_ids: "10,x",
  });
  assert.equal(
    path,
    "calendar/events?from=2026-12-01&to=2026-12-31&types%5B%5D=task&types%5B%5D=meeting&types%5B%5D=appointment&types%5B%5D=lease_renewal&visibility=public&include_team=1&user_ids%5B%5D=10",
  );
  const parsed = parseEvents({
    data: [{ id: "task:4", type: "task", title: "Ara", starts_at: "2026-12-03T18:00:00+03:00", ends_at: null, all_day: false, visibility: "private", owner: { id: 10, name: "Test Danışman" }, editable: true, status: "open", related: { contact_id: null, portfolio_id: 5 }, source_id: 4 }],
  });
  assert.equal(parsed[0]?.sourceId, "4");
  assert.equal(parsed[0]?.ownerName, "Test Danışman");
  assert.equal(parsed[0]?.portfolioId, "5");
  assert.equal(moveErrorText(422, "Bu portföy için seçilen tarih ve saatte zaten bir randevu mevcut."), "Bu portföy için seçilen tarih ve saatte zaten bir randevu mevcut. Olay eski yerine alındı.");
});

test("task range labels and list paths", () => {
  assert.equal(taskRangeLabel("overdue"), "Geçmiş");
  assert.equal(taskRangeLabel("today"), "Bugün");
  assert.equal(taskRangeLabel("upcoming"), "Aralık");
  assert.equal(taskRangeLabel("between"), "Aralık");
  assert.equal(spanRange("", ""), "upcoming");
  assert.equal(spanRange("2026-12-01", "2026-12-07"), "between");
  assert.equal(taskListPath("between", { from: "", to: "2026-12-07" }), "");
  assert.equal(taskListPath("today"), "tasks?range=today");
  assert.equal(taskListPath("between", { from: "2026-12-01", to: "2026-12-07", assigned_to: "10" }), "tasks?range=between&from=2026-12-01&to=2026-12-07&assigned_to=10");
  assert.deepEqual(taskCounts({ data: { overdue: 1, today: 0, upcoming: 2 } }), { overdue: 1, today: 0, upcoming: 2 });
});

test("meeting import template is a dated header row", () => {
  const template = meetingImportTemplate(new Date(2026, 11, 3));
  assert.deepEqual([...template.headers], [
    "Başlık",
    "İlişkili Kişi",
    "İlişkili Portföy",
    "Görüşme Şekli",
    "Görüşme Detayı",
    "Görüşme Notları",
    "Görüşme Tarihi",
    "Kim Görüştü?",
  ]);
  assert.equal(template.fileName, "gorusmeler-sablon-20261203.xlsx");
  const text = new TextDecoder().decode(buildXlsx(template.headers.map((label) => ({ key: label, label })), []));
  assert.equal(text.includes("Kim Görüştü?"), true);
  assert.equal(text.includes('<row r="2">'), false);
});

test("meeting import keeps every error row", () => {
  const preview = mapMeetingImport({
    status: "success",
    data: {
      imported: 2,
      skipped: 4,
      dry_run: true,
      errors: [
        { row: 3, field: "Başlık", message: "Başlık zorunludur." },
        { row: 4, field: "Görüşme Şekli", message: "Görüşme şekli geçersiz. Telefon veya Yüz yüze olmalıdır." },
        { row: 5, field: "Görüşme Tarihi", message: "Görüşme tarihi geçersiz. gg.aa.yyyy ss:dd biçimini kullanın." },
      ],
    },
  });
  assert.equal(preview.imported, 2);
  assert.equal(preview.skipped, 4);
  assert.equal(preview.dryRun, true);
  assert.equal(preview.errors.length, 3);
  assert.deepEqual(preview.errors[1], { row: 4, field: "Görüşme Şekli", message: "Görüşme şekli geçersiz. Telefon veya Yüz yüze olmalıdır." });
  assert.equal(meetingListPath({ from: "2026-12-01", to: "", channel: "phone", user_id: "10", q: "Ara", contact_id: "", portfolio_id: "" }), "meetings?from=2026-12-01&channel=phone&user_id=10&q=Ara");
  assert.equal(activityListPath({ tab: "customer", from: "", to: "", category: "Bakım", user_id: "", q: "" }), "activities/completed?tab=customer&category=Bak%C4%B1m");
  assert.equal(expenseLabel("12.5", "TRY").includes("12,50"), true);
  assert.equal(expenseLabel("12.5", "TRY").endsWith("TRY"), true);
  assert.deepEqual(readShare({ data: { share_with_office: false, shared_with_user_ids: [11] } }), { shareWithOffice: false, userIds: ["11"] });
  assert.equal(lookupLabel([{ id: "3", label: "Ada" }], "3"), "Ada");
  assert.equal(lookupLabel([], "3", "Test Danışman"), "Test Danışman");
  assert.equal(lookupLabel([], "3", rowName({ user_name: "Test Danışman" })), "Test Danışman");
  assert.equal(lookupLabel([], "3", rowName({ user: { first_name: "Test", last_name: "Danışman" } })), "Test Danışman");
  assert.equal(lookupLabel([], "3"), "—");
  assert.equal(lookupLabel([], ""), "");
});
