import assert from "node:assert/strict";
import test from "node:test";

import {
  applicationOpenLabel,
  canWriteEducation,
  currentYearPeriod,
  errorMessage,
  flattenFields,
  isManualAward,
  isPeriodLocked,
  kindLabel,
  listQuery,
  localeText,
  locationText,
  ownAwards,
  ownClubs,
  ownTrainings,
  pageMeta,
  participantExportPath,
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
