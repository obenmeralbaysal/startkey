import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  EIDS_STATE_OPTIONS,
  EIDS_SECTION_BANNER,
  eidsStatePill,
  TAPU_TIPI_HINT,
  UAVT_HELPER,
  blockRecord,
  completionEidsBody,
  draftFromBlock,
  draftMissing,
  eidsAccessMessage,
  eidsExportFields,
  eidsHidden,
  eidsPutBody,
  eidsRowView,
  eidsWarningCount,
  emptyEidsDraft,
  formatEidsDate,
  inExpiryWarning,
  missingSummary,
  refusalMessage,
  sectionMissing,
  showRestart,
} from "./eids-fields.ts";

test("tapu tipi hint names the extra information section", () => {
  assert.equal(TAPU_TIPI_HINT.includes("Ek bilgiler"), true);
  assert.equal(TAPU_TIPI_HINT.includes("Yayın için eksikler"), false);
});

test("section payload keeps false answers and drops blanks", () => {
  const draft = emptyEidsDraft();
  draft.eids_tapu_durumu = "var";
  draft.eids_owner_edevlet_access = "yok";
  draft.eids_brand_site_publish = "hayir";
  draft.eids_authority_contract_upload = "";
  draft.eids_code = " TKN-1 ";
  draft.eids_expires_at = "2027-01-02";
  draft.uavt_code = " 55 ";
  const body = eidsPutBody(draft, emptyEidsDraft());
  assert.equal(body.eids_tapu_durumu, "var");
  assert.equal(body.eids_owner_edevlet_access, "yok");
  assert.equal(body.eids_brand_site_publish, false);
  assert.equal(body.eids_authority_contract_upload, null);
  assert.equal(body.eids_code, "TKN-1");
  assert.equal(body.eids_expires_at, "2027-01-02");
  assert.equal(body.uavt_code, "55");
  assert.equal(body.zemin_sistem_no, null);
  assert.equal("eids_expires_at" in eidsPutBody(emptyEidsDraft(), emptyEidsDraft()), false);
  assert.equal("eids_status" in body, false);
});

test("end date is on the dedicated body and missing text follows the API", () => {
  const loaded = draftFromBlock(blockRecord({
    data: {
      eids_tapu_durumu: "var",
      tapu_tipi: "Kat mülkiyeti",
      eids_owner_edevlet_access: null,
      eids_brand_site_publish: false,
      tasinmaz_kimlik_no: "TKN-9",
      eids_expires_at: "2026-12-31",
      missing: [{ field: "eids_owner_edevlet_access", label: "Mülk Sahibinin E-DEVLET Erişimi", message: "Mülk Sahibinin E-DEVLET Erişimi seçilmelidir." }],
    },
  }) ?? {});
  assert.equal(loaded.eids_code, "TKN-9");
  assert.equal(loaded.eids_brand_site_publish, "hayir");
  assert.equal(loaded.eids_expires_at, "2026-12-31");
  assert.equal(loaded.tapu_tipi, "Kat mülkiyeti");
  const apiMissing = [{ message: "Mülk Sahibinin E-DEVLET Erişimi seçilmelidir." }];
  assert.equal(sectionMissing(loaded, loaded, apiMissing), "Mülk Sahibinin E-DEVLET Erişimi seçilmelidir.");
  const edited = { ...loaded, eids_code: "" };
  assert.equal(sectionMissing(edited, loaded, apiMissing).includes("Taşınmaz Kimlik No girilmelidir."), true);
  assert.equal(missingSummary(draftMissing(emptyEidsDraft())).includes("Tapu Durumu (EİDS) seçilmelidir."), true);
  assert.equal("eids_expires_at" in eidsPutBody(loaded, loaded), false);
  assert.equal(eidsPutBody({ ...loaded, eids_expires_at: "" }, loaded).eids_expires_at, null);
  assert.equal(eidsPutBody({ ...loaded, eids_expires_at: " 2027-01-02 " }, loaded).eids_expires_at, "2027-01-02");
});

test("expiry is omitted unless it changed, and a cleared date is null", () => {
  const loaded = emptyEidsDraft();
  loaded.eids_tapu_durumu = "var";
  loaded.eids_code = "TKN-1";
  loaded.eids_expires_at = "2020-01-01";
  const unchanged = eidsPutBody({ ...loaded }, loaded);
  assert.equal("eids_expires_at" in unchanged, false);
  assert.equal(unchanged.eids_tapu_durumu, "var");
  assert.equal(unchanged.eids_code, "TKN-1");
  assert.equal(eidsPutBody({ ...loaded, eids_expires_at: "2027-06-01" }, loaded).eids_expires_at, "2027-06-01");
  assert.equal(eidsPutBody({ ...loaded, eids_expires_at: "" }, loaded).eids_expires_at, null);
  const blank = emptyEidsDraft();
  assert.equal("eids_expires_at" in eidsPutBody(blank, blank), false);
  assert.equal(eidsPutBody(blank, blank).eids_brand_site_publish, null);
});

test("422 shows the first field error; 409 stays the API sentence", () => {
  const field = "EİDS bitiş tarihi bugünden ileri bir tarih olmalıdır.";
  assert.equal(refusalMessage(422, "Gönderilen bilgiler geçersiz.", { eids_expires_at: field }), field);
  assert.equal(refusalMessage(422, "Gönderilen bilgiler geçersiz."), "Gönderilen bilgiler geçersiz.");
  assert.equal(refusalMessage(422, "Gönderilen bilgiler geçersiz.", {}), "Gönderilen bilgiler geçersiz.");
  assert.equal(refusalMessage(409, "EİDS süreci zaten sürüyor.", { eids_expires_at: field }), "EİDS süreci zaten sürüyor.");
});

test("tapu tipi comes from the EİDS block", () => {
  const draft = draftFromBlock({ tapu_tipi: "Kat irtifakı", eids_code: "1" });
  assert.equal(draft.tapu_tipi, "Kat irtifakı");
  assert.equal(draftFromBlock({ eids_code: "1" }).tapu_tipi, "");
});

test("dates, warning window, row badges and restart visibility", () => {
  assert.equal(formatEidsDate("2026-12-03T00:00:00"), "03.12.2026");
  assert.equal(formatEidsDate(""), "—");
  assert.equal(formatEidsDate(null), "—");
  assert.equal(inExpiryWarning(30, false, false), true);
  assert.equal(inExpiryWarning(31, false, false), false);
  assert.equal(inExpiryWarning(0, false, false), true);
  assert.equal(inExpiryWarning(10, true, false), false);
  assert.equal(inExpiryWarning(10, false, true), false);
  const view = eidsRowView({
    eids_authorized: true,
    eids_expiry_warning: true,
    eids_expired: false,
    eids_days_left: 12,
    eids_expires_at: "2026-12-15",
  });
  assert.equal(view.authorized, true);
  assert.equal(view.warningText, "Yetki 12 gün sonra bitiyor");
  assert.equal(view.date, "15.12.2026");
  const expiredRow = { eids_authorized: false, eids_expiry_warning: true, eids_expired: true, eids_days_left: -1 };
  const expired = eidsRowView(expiredRow);
  assert.equal(expired.expired, true);
  assert.equal(expired.warningText, "");
  assert.equal(eidsExportFields(expiredRow).eids_authorized_label, "Hayır");
  assert.equal(eidsExportFields(expiredRow).eids_expiry_state, "Yetki süresi doldu");
  assert.equal(eidsExportFields({}).eids_authorized_label, "—");
  assert.equal(eidsWarningCount({ meta: { eids_warning_count: 4 }, counts: { eids_warning_count: 9 } }), 4);
  assert.equal(eidsWarningCount({ counts: { eids_warning_count: 2 } }), 2);
  assert.equal(eidsWarningCount({ meta: { eids_warning_count: 0 } }), 0);
  assert.equal(showRestart({ eids_code: "1" }), true);
  assert.equal(showRestart({ can_restart: false }), false);
  assert.equal(showRestart(null), false);
  assert.equal(eidsAccessMessage(403, "Bu portföyün EİDS bilgisini görme yetkiniz yok."), "Bu portföyün EİDS bilgisini görme yetkiniz yok.");
  assert.equal(eidsAccessMessage(404, ""), "Portföy bulunamadı.");
  assert.equal(refusalMessage(422, "Muaf portföyün EİDS süreci yeniden başlatılamaz."), "Muaf portföyün EİDS süreci yeniden başlatılamaz.");
  assert.equal(EIDS_SECTION_BANNER.includes("EİDS Yetkilendirmesine"), true);
  assert.equal(UAVT_HELPER, "Elle girilen kod; otomatik sorgulanmaz.");
});

test("legacy completion form hides another consultant's EİDS and skips unchanged values", () => {
  assert.equal(eidsHidden({ eids_hidden: true }), true);
  assert.equal(eidsHidden({ eids_hidden: false }), false);
  assert.equal(eidsHidden(null), false);
  const stored = { eids_code: "TKN-1", eids_expires_at: "2026-12-04T00:00:00.000000Z" };
  assert.deepEqual(completionEidsBody({ code: "TKN-9", expiry: "2027-01-02" }, { eids_hidden: true, ...stored }), {});
  assert.deepEqual(completionEidsBody({ code: "TKN-1", expiry: "2026-12-04" }, stored), {});
  assert.deepEqual(completionEidsBody({ code: "TKN-1", expiry: "2027-06-01" }, stored), { eids_expires_at: "2027-06-01" });
  assert.deepEqual(completionEidsBody({ code: " TKN-9 ", expiry: "2026-12-04" }, stored), { eids_code: "TKN-9" });
  assert.deepEqual(completionEidsBody({ code: "", expiry: "" }, stored), {});
});

test("PortfolioCompletion uses the hidden-aware EİDS body", () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const work = readFileSync(join(dir, "../office/work.tsx"), "utf8");
  assert.equal(work.includes("completionEidsBody("), true);
  assert.equal(work.includes("eidsHidden("), true);
});

test("exempt and legacy exempt rows get pills instead of the authorized check", () => {
  assert.equal(eidsStatePill({ eids_display_state: "exempt", eids_status: "exempt", eids_authorized: true }), "Muaf");
  assert.equal(eidsStatePill({ eids_display_state: "legacy_exempt", eids_status: "exempt", eids_authorized: true }), "Eski muaf kayıt");
  assert.equal(eidsStatePill({ eids_display_state: "authorized", eids_authorized: true }), null);
  assert.equal(eidsStatePill({ eids_display_state: null, publish_badge: "exempt", eids_hidden: true }), null);
  assert.equal(eidsExportFields({ eids_display_state: "exempt", eids_authorized: true }).eids_authorized_label, "Muaf");
  assert.equal(eidsExportFields({ eids_display_state: "legacy_exempt", eids_status: "exempt", eids_authorized: true }).eids_authorized_label, "Eski muaf kayıt");
  assert.equal(eidsExportFields({ eids_status: "exempt", eids_authorized: true }).eids_authorized_label, "Eski muaf kayıt");
  assert.equal(eidsExportFields({ eids_display_state: "authorized", eids_authorized: true }).eids_authorized_label, "Evet");
  assert.deepEqual(EIDS_STATE_OPTIONS.map((item) => item[0]), ["", "authorized", "exempt", "legacy_exempt", "none"]);
});
