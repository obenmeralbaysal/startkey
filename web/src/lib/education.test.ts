import assert from "node:assert/strict";
import test from "node:test";

import {
  applicationOpenLabel,
  awardGrants,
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
