import assert from "node:assert/strict";
import test from "node:test";

import {
  applicationOpenLabel,
  awardGrants,
  collectAwardGrants,
  collectDeskAdvisors,
  canUnlockPeriod,
  canWriteEducation,
  currentYearPeriod,
  errorMessage,
  exportFailureMessage,
  flattenFields,
  isManualAward,
  isManualPeriodLock,
  isPeriodEnded,
  isPeriodLocked,
  kindLabel,
  listQuery,
  localeText,
  locationText,
  memberParty,
  ownAwards,
  ownClubs,
  ownTrainings,
  pageMeta,
  participantExportPath,
  periodClosedMessage,
  rowsOf,
  scheduleText,
  statusLabel,
  toIso,
  trainingErrors,
  videoUrlError,
} from "./education.ts";

test("education writes follow the desk proxy", () => {
  assert.equal(canWriteEducation({ is_admin: true }), true);
  assert.equal(canWriteEducation({ is_admin: true, role: "franchise_staff" }), true);
  assert.equal(canWriteEducation({ role: "franchise_admin" }), true);
  assert.equal(canWriteEducation({ role_slug: "franchise_admin" }), true);
  assert.equal(canWriteEducation({ data: { user: { role: "franchise_admin" } } }), true);
  assert.equal(canWriteEducation({ role: "franchise_staff" }), false);
  assert.equal(canWriteEducation({ role_slug: "franchise_staff" }), false);
  assert.equal(canWriteEducation({ role: "owner" }), false);
  assert.equal(canWriteEducation(null), false);
});

test("locale text prefers Turkish and rows come from the desk envelope", () => {
  assert.equal(localeText({ tr: "Seminer", en: "Seminar" }), "Seminer");
  assert.equal(localeText({ en: "Seminar" }), "Seminar");
  assert.equal(localeText("Düz"), "Düz");
  const payload = { status: "success", data: { rows: [{ id: 4, title: { tr: "Açılış" } }], meta: { page: 2, per_page: 20, total: 21 } } };
  assert.equal(rowsOf(payload)[0]?.id, 4);
  assert.deepEqual(pageMeta(payload), { page: 2, perPage: 20, total: 21 });
  assert.equal(rowsOf({ data: [{ id: 1 }] }).length, 1);
});

test("training labels, filters, and export path stay on the contract fields", () => {
  const row = { country: "Türkiye", city: "İzmir", district: "", starts_at: "2026-12-03T09:00:00", ends_at: "2026-12-03T12:00:00", status: "active" };
  assert.equal(locationText(row), "Türkiye / İzmir");
  assert.equal(scheduleText(row), "2026-12-03 09:00 – 2026-12-03 12:00");
  assert.equal(statusLabel("active", "Aktif"), "Aktif");
  assert.equal(statusLabel("cancelled"), "İptal");
  assert.equal(kindLabel("seminer"), "Seminer");
  assert.equal(applicationOpenLabel(true), "Başvuru açık");
  assert.equal(listQuery({ country: "Türkiye", city: "", q: " aç " }, 3, { kind: "seminer" }), "page=3&per_page=20&kind=seminer&country=T%C3%BCrkiye&q=a%C3%A7");
  assert.equal(participantExportPath(9, { status: "approved", q: "" }), "/api/v1/portal/desk/education/trainings/9/participants/export?status=approved");
  assert.equal(toIso("2026-12-03T09:00"), "2026-12-03T09:00:00");
  assert.deepEqual(trainingErrors({ titleTr: "", startsAt: "2026-12-04", endsAt: "2026-12-03", isOnline: true, onlineUrl: "http://x" }), {
    titleTr: "Başlık (TR) gerekli.",
    endsAt: "Bitiş, başlangıçtan önce olamaz.",
    onlineUrl: "Bağlantı https ile başlamalı.",
  });
});

test("period lock, video url, manual awards, and form parts", () => {
  const today = new Date(2026, 11, 3);
  assert.equal(isPeriodLocked({ period_locked: true }, today), true);
  assert.equal(isPeriodLocked({ period_end: "2026-12-02" }, today), true);
  assert.equal(isPeriodLocked({ period_end: "2026-12-03" }, today), false);
  assert.equal(isManualPeriodLock({ period_locked: 1 }), true);
  assert.equal(isManualPeriodLock({ period_end: "2026-12-02" }), false);
  assert.equal(isPeriodEnded({ period_end: "2026-12-02" }, today), true);
  assert.equal(isPeriodEnded({ period_end: "2026-12-03" }, today), false);
  assert.equal(canUnlockPeriod({ period_locked: true, period_end: "2026-12-31" }, today), true);
  assert.equal(canUnlockPeriod({ period_locked: true, period_end: "2026-12-03" }, today), true);
  assert.equal(canUnlockPeriod({ period_locked: true, period_end: "2026-12-02" }, today), false);
  assert.equal(canUnlockPeriod({ period_end: "2026-12-02" }, today), false);
  assert.equal(canUnlockPeriod({ period_locked: "1" }, today), true);
  assert.equal(periodClosedMessage({ period_end: "2026-12-02", period_locked: true }, today), "Dönem bitti (02.12.2026), değişiklik kapalı.");
  assert.equal(periodClosedMessage({ period_locked: true, period_end: "2026-12-31" }, today), "");
  assert.deepEqual(currentYearPeriod(today), { period_start: "2026-01-01", period_end: "2026-12-31" });
  assert.equal(videoUrlError("http://example.com/v"), "Video adresi https ile başlamalı.");
  assert.equal(videoUrlError("https://example.com/<script>"), "Video adresi geçersiz.");
  assert.equal(videoUrlError("https://youtu.be/abc"), null);
  assert.equal(isManualAward({ category_id: 2 }, [{ id: 2, calc_type: "manual" }]), true);
  assert.equal(isManualAward({ calc_type: "top_gci" }, []), false);
  assert.deepEqual(flattenFields({ name: { tr: "Kulüp" }, show_on_web: false, kind: "unlimited" }), [
    ["name[tr]", "Kulüp"],
    ["show_on_web", "0"],
    ["kind", "unlimited"],
  ]);
  assert.equal(errorMessage({ message: "Geçmiş dönem kilitli." }), "Geçmiş dönem kilitli.");
  assert.equal(errorMessage({ errors: { title: ["Başlık gerekli."] } }), "Başlık gerekli.");
});

test("export errors and named grant or member rows", () => {
  assert.equal(exportFailureMessage(422, "{\"message\":\"Kontenjan doldu.\"}"), "Kontenjan doldu.");
  assert.equal(exportFailureMessage(422, "{\"message\":\"  \"}"), "Bu eğitimde indirilecek katılımcı yok.");
  assert.equal(exportFailureMessage(422, "not-json"), "Bu eğitimde indirilecek katılımcı yok.");
  assert.equal(exportFailureMessage(500, "not-json"), "Excel dosyası hazırlanamadı. Tekrar deneyin.");
  assert.equal(exportFailureMessage(403, "{\"message\":[]}"), "Excel dosyası hazırlanamadı. Tekrar deneyin.");
  assert.deepEqual(memberParty({ office_name: "Kadıköy", user_id: 34 }), { office: "Kadıköy", user: "34" });
  assert.deepEqual(memberParty({ office_id: 12, user_name: "Ayşe Yılmaz" }), { office: "12", user: "Ayşe Yılmaz" });
  assert.deepEqual(awardGrants({
    data: { grants: [{ id: 5, office_name: "Kadıköy", user_id: 9, notes: "Not", period_start: "2026-01-01", period_end: "2026-12-31" }] },
  }), {
    present: true,
    grants: [{ id: "5", office: "Kadıköy", advisor: "9", period: "2026-01-01 – 2026-12-31", note: "Not" }],
  });
  assert.deepEqual(awardGrants({ title: "Yok" }), { present: false, grants: [] });
  assert.equal(awardGrants({ grants: [] }).present, true);
  assert.deepEqual(awardGrants({
    status: "success",
    data: { rows: [{ id: 7, office_name: "Ornek Ofis", user_name: "Danisman", period: "2026", note: "Not" }], meta: {} },
  }), {
    present: true,
    grants: [{ id: "7", office: "Ornek Ofis", advisor: "Danisman", period: "2026", note: "Not" }],
  });
  assert.deepEqual(awardGrants({ rows: [] }), { present: true, grants: [] });
  assert.deepEqual(awardGrants({ data: [] }), { present: true, grants: [] });
  assert.deepEqual(awardGrants({ data: [{ id: 2, office_id: 4, user_id: 8 }] }), {
    present: true,
    grants: [{ id: "2", office: "4", advisor: "8", period: "", note: "" }],
  });
});

function grantPage(ids: number[], total: number, page: number, perPage = 100) {
  return {
    status: "success",
    data: {
      rows: ids.map((id) => ({ id, office_name: `Ofis ${id}`, user_name: `Danisman ${id}`, period: "2026", note: "" })),
      meta: { page, per_page: perPage, total },
    },
  };
}

test("award grants follow meta.total across pages", async () => {
  const calls: Array<[number, number]> = [];
  const wide = await collectAwardGrants(async (page, perPage) => {
    calls.push([page, perPage]);
    if (page === 1) return grantPage(Array.from({ length: 100 }, (_, index) => index + 1), 120, 1);
    return grantPage(Array.from({ length: 20 }, (_, index) => index + 101), 120, 2);
  });
  assert.deepEqual(calls, [[1, 100], [2, 100]]);
  assert.equal(wide.length, 120);
  assert.equal(wide[0]?.id, "1");
  assert.equal(wide[99]?.id, "100");
  assert.equal(wide[100]?.id, "101");
  assert.equal(wide[119]?.id, "120");
  assert.equal(wide[0]?.office, "Ofis 1");

  const shortCalls: Array<[number, number]> = [];
  const short = await collectAwardGrants(async (page, perPage) => {
    shortCalls.push([page, perPage]);
    const start = (page - 1) * 20 + 1;
    const end = Math.min(start + 19, 45);
    return grantPage(Array.from({ length: end - start + 1 }, (_, index) => start + index), 45, page, 20);
  });
  assert.deepEqual(shortCalls, [[1, 100], [2, 100], [3, 100]]);
  assert.deepEqual(short.map((grant) => grant.id), Array.from({ length: 45 }, (_, index) => String(index + 1)));

  let emptyCalls = 0;
  const empty = await collectAwardGrants(async () => {
    emptyCalls += 1;
    return grantPage([], 0, 1);
  });
  assert.equal(emptyCalls, 1);
  assert.deepEqual(empty, []);

  let repeated = 0;
  const stalled = await collectAwardGrants(async () => {
    repeated += 1;
    return grantPage(Array.from({ length: 20 }, (_, index) => index + 1), 45, 1, 20);
  });
  assert.equal(repeated, 2);
  assert.equal(stalled.length, 20);
  assert.equal(stalled[0]?.id, "1");
  assert.equal(stalled[19]?.id, "20");

  await assert.rejects(
    () => collectAwardGrants(async () => ({ title: "Yok" })),
    (error: unknown) => error instanceof Error && error.message === "Hakediş listesi alınamadı.",
  );
});

test("office cards keep only the caller's rows", () => {
  const trainings = ownTrainings({
    data: [{ id: 3, title: { tr: "Atölye" }, kind: "egitim", starts_at: "2026-05-01T10:00:00", status: "active", participation_status: "attended", is_online: true }],
  });
  assert.deepEqual(trainings, [{
    id: "3",
    title: "Atölye",
    kind: "Eğitim",
    startsAt: "2026-05-01 10:00",
    status: "Aktif",
    participation: "Katıldı",
    online: "Çevrimiçi",
  }]);
  assert.equal(ownAwards({ data: [{ id: 1, title: "Yılın Ofisi", period: "2026", granted_at: "2026-12-01", badge_icon: "/badge.svg" }] })[0]?.title, "Yılın Ofisi");
  assert.equal(ownClubs({ data: [{ id: 8, name: { tr: "Liderler" }, kind: "unlimited" }] })[0]?.kind, "Süresiz");
});

function consultantPage(ids: number[], total: number, perPage = 20) {
  return {
    data: ids.map((id) => ({ id, first_name: "Ada", last_name: String(id), email: `ada${id}@example.com` })),
    pagination: { current_page: 1, per_page: perPage, total_items: total, total_pages: Math.ceil(total / perPage) },
  };
}

test("desk advisors follow total_items across short pages", async () => {
  const calls: Array<[number, number]> = [];
  const list = await collectDeskAdvisors(async (page, perPage) => {
    calls.push([page, perPage]);
    if (page === 1) return consultantPage(Array.from({ length: 20 }, (_, index) => index + 1), 55, 20);
    if (page === 2) return consultantPage(Array.from({ length: 20 }, (_, index) => index + 21), 55, 20);
    return consultantPage(Array.from({ length: 15 }, (_, index) => index + 41), 55, 20);
  });
  assert.deepEqual(calls, [[1, 50], [2, 50], [3, 50]]);
  assert.equal(list.length, 55);
  assert.equal(list[0]?.name, "Ada 1");
  assert.equal(list[54]?.id, 55);

  let duplicatePages = 0;
  const deduped = await collectDeskAdvisors(async (page) => {
    duplicatePages += 1;
    if (page === 1) {
      return {
        data: [
          { id: 7, first_name: "  Ece ", last_name: " Demir " },
          { user_id: 8, email: "ece@example.com" },
          { email: "skip@example.com" },
          { id: 7, first_name: "Ece", last_name: "Demir" },
        ],
        pagination: { total_items: 9, per_page: 20, current_page: 1, total_pages: 1 },
      };
    }
    return {
      data: [{ id: 7, first_name: "Ece", last_name: "Demir" }],
      pagination: { total_items: 9 },
    };
  });
  assert.equal(duplicatePages, 2);
  assert.deepEqual(deduped, [
    { id: 7, name: "Ece Demir" },
    { id: 8, name: "ece@example.com" },
  ]);

  const empty = await collectDeskAdvisors(async () => ({ data: [], pagination: { total_items: 0 } }));
  assert.deepEqual(empty, []);

  const named = await collectDeskAdvisors(async () => ({
    data: [{ id: 3, first_name: "Ada", last_name: "" }],
    meta: { total: 1 },
  }));
  assert.deepEqual(named, [{ id: 3, name: "Ada" }]);
});
