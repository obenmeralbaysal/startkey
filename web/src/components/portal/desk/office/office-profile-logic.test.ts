import assert from "node:assert/strict";
import test from "node:test";

import {
  emailError,
  foundedAtError,
  normaliseOfficeCode,
  officeCodeError,
  profileFieldError,
  trPhoneError,
} from "./office-profile-logic.ts";

test("office code is stored upper-case and matches OF plus 3 to 8 digits", () => {
  assert.equal(normaliseOfficeCode(" of123 "), "OF123");
  assert.equal(officeCodeError(""), null);
  assert.equal(officeCodeError("of123"), null);
  assert.equal(officeCodeError("OF12345678"), null);
  assert.equal(officeCodeError("OF12"), "Ofis kodu OF ile başlar ve 3–8 rakam içerir.");
  assert.equal(officeCodeError("OF123456789"), "Ofis kodu OF ile başlar ve 3–8 rakam içerir.");
  assert.equal(officeCodeError("of123a"), "Ofis kodu OF ile başlar ve 3–8 rakam içerir.");
});

test("TR phone accepts trunk and country prefixes and rejects the rest", () => {
  assert.equal(trPhoneError(""), null);
  assert.equal(trPhoneError("0532 123 45 67"), null);
  assert.equal(trPhoneError("+90 532 123 45 67"), null);
  assert.equal(trPhoneError("05321234567"), null);
  assert.equal(trPhoneError("0232 123 45 67"), null);
  assert.equal(trPhoneError("123"), "Geçerli bir Türkiye telefonu girin.");
  assert.equal(trPhoneError("abc"), "Geçerli bir Türkiye telefonu girin.");
  assert.equal(trPhoneError("0".repeat(41)), "Telefon en fazla 40 karakter olabilir.");
});

test("email is optional and must contain a domain", () => {
  assert.equal(emailError(""), null);
  assert.equal(emailError("ada@example.com"), null);
  assert.equal(emailError("not-an-email"), "Geçerli bir e-posta girin.");
});

test("founded date cannot be in the future or an impossible calendar day", () => {
  assert.equal(foundedAtError("", "2026-12-02"), null);
  assert.equal(foundedAtError("2026-12-02", "2026-12-02"), null);
  assert.equal(foundedAtError("2020-01-15", "2026-12-02"), null);
  assert.equal(foundedAtError("2026-12-03", "2026-12-02"), "Kuruluş tarihi gelecekte olamaz.");
  assert.equal(foundedAtError("2026-02-31", "2026-12-02"), "Geçerli bir tarih girin.");
  assert.equal(profileFieldError("name", "  ", "2026-12-02"), "Ofis adı zorunlu.");
  assert.equal(profileFieldError("tax_number", "1234567890", "2026-12-02"), null);
  assert.equal(profileFieldError("tax_number", "123", "2026-12-02"), "Vergi numarası 10 veya 11 rakam olmalı.");
});
