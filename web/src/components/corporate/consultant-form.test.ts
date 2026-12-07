import assert from "node:assert/strict";
import test from "node:test";

import {
  CONSULTANT_REQUIRED,
  applicationErrorMessage,
  clearConsultantError,
  consultantFieldErrors,
  consultantRequestBody,
  emptyConsultantValues,
  patchConsultantValue,
} from "./consultant-form.ts";

const required = {
  FirstName: "İsim zorunludur.",
  LastName: "Soyisim zorunludur.",
  Email: "E-posta zorunludur.",
  Phone: "Telefon zorunludur.",
  OfficeCityId: "Çalışmak istediğiniz il zorunludur.",
  AppealTypeId: "Çalışmak istediğiniz pozisyon zorunludur.",
};

test("office is optional and an empty office is sent as null", () => {
  assert.equal(CONSULTANT_REQUIRED.includes("OfficeId"), false);
  const errors = consultantFieldErrors(
    {
      ...emptyConsultantValues(),
      FirstName: "Ada",
      LastName: "Yilmaz",
      Email: "ada@example.com",
      Phone: "+905550000000",
      OfficeCityId: "35",
      AppealTypeId: "2",
    },
    required,
  );
  assert.deepEqual(errors, {});
  const body = consultantRequestBody(
    {
      ...emptyConsultantValues(),
      FirstName: "Ada",
      LastName: "Yilmaz",
      Email: "ada@example.com",
      Phone: "+905550000000",
      OfficeCityId: "35",
      OfficeCountyId: "7",
      OfficeId: "",
      AppealTypeId: "4",
      Notes: "  ",
    },
    "tr",
    null,
  );
  assert.equal(body.office_id, null);
  assert.equal(body.nationwide, false);
  assert.equal(body.county_id, 7);
  assert.equal(body.position, 4);
  assert.equal(body.city_id, 35);
  assert.equal(body.notes, null);
});

test("a nationwide choice sends a null office and the flag", () => {
  const body = consultantRequestBody(
    {
      ...emptyConsultantValues(),
      FirstName: "Ada",
      LastName: "Yilmaz",
      Email: "ada@example.com",
      Phone: "+905550000000",
      OfficeCityId: "35",
      OfficeId: "nationwide",
      AppealTypeId: "2",
    },
    "tr",
    null,
  );
  assert.equal(body.office_id, null);
  assert.equal(body.nationwide, true);
});

test("a chosen office sends the id and nationwide false", () => {
  const body = consultantRequestBody(
    {
      ...emptyConsultantValues(),
      OfficeCityId: "35",
      OfficeId: "9",
      AppealTypeId: "2",
    },
    "en",
    null,
  );
  assert.equal(body.office_id, 9);
  assert.equal(body.nationwide, false);
});

test("changing city clears only the district and drops that field error", () => {
  const filled = {
    ...emptyConsultantValues(),
    FirstName: "Ada",
    OfficeCityId: "35",
    OfficeCountyId: "7",
    OfficeId: "9",
    AppealTypeId: "5",
    Phone: "555",
  };
  const next = patchConsultantValue(filled, "OfficeCityId", "34");
  assert.equal(next.OfficeCityId, "34");
  assert.equal(next.OfficeCountyId, "");
  assert.equal(next.OfficeId, "9");
  assert.equal(next.AppealTypeId, "5");
  assert.equal(next.FirstName, "Ada");
  assert.equal(next.Phone, "555");
  assert.deepEqual(clearConsultantError({ OfficeCityId: "x", Email: "y" }, "OfficeCityId"), { Email: "y" });
});

test("a failed submit keeps the typed values and a duplicate email uses the server message", () => {
  const values = patchConsultantValue(emptyConsultantValues(), "Email", "ada@example.com");
  assert.equal(values.Email, "ada@example.com");
  const result = applicationErrorMessage(
    422,
    {
      message: "Bu e-posta adresiyle daha önce başvuru yapılmış.",
      code: "duplicate_email",
      errors: { email: ["Bu e-posta adresiyle daha önce başvuru yapılmış."] },
    },
    {
      invalid: "Lütfen form alanlarını kontrol edin.",
      throttled: "Çok fazla deneme yapıldı.",
      failed: "Başvuru tamamlanamadı.",
      duplicate: "Bu e-posta adresiyle daha önce başvuru yapılmış.",
    },
  );
  assert.equal(result.message, "Bu e-posta adresiyle daha önce başvuru yapılmış.");
  assert.equal(result.email, "Bu e-posta adresiyle daha önce başvuru yapılmış.");
});

test("an unknown 422 without a message falls back to the generic invalid text", () => {
  const result = applicationErrorMessage(422, { code: "not_a_known_code" }, {
    invalid: "Lütfen form alanlarını kontrol edin.",
    throttled: "slow",
    failed: "fail",
    duplicate: "dup",
  });
  assert.equal(result.message, "Lütfen form alanlarını kontrol edin.");
  assert.equal(result.email, "");
  assert.equal(result.office, "");
});

test("an inactive office uses the server message above the form and on the office field", () => {
  const result = applicationErrorMessage(
    422,
    {
      message: "Seçilen ofis başvuruya açık değil.",
      code: "office_outside_network",
      errors: { office_id: ["Seçilen ofis başvuruya açık değil."] },
    },
    {
      invalid: "Lütfen form alanlarını kontrol edin.",
      throttled: "slow",
      failed: "fail",
      duplicate: "dup",
    },
  );
  assert.equal(result.message, "Seçilen ofis başvuruya açık değil.");
  assert.equal(result.office, "Seçilen ofis başvuruya açık değil.");
  assert.equal(result.email, "");
});
