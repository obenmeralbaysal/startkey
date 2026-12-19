import assert from "node:assert/strict";
import test from "node:test";

import {
  CONTACT_STAGES,
  CUSTOMER_FILTER_DEFAULTS,
  contactBody,
  customerFilterQuery,
  formatAddedOn,
  formatCustomerListRow,
  importFieldLabel,
  importIssueLine,
  importIssues,
  importPhase,
  scoreDisplay,
  scoreNote,
  stageCounts,
  stageLabel,
} from "./customers.ts";

test("stages stay in the contract order", () => {
  assert.deepEqual(CONTACT_STAGES.map((stage) => stage.key), [
    "genel_veri_havuzu",
    "takip_edilmesi_gerekli",
    "potansiyel",
    "sicak",
    "satis_kapama",
    "pazarlik_fiyatlama",
    "evraklar_toplama",
    "satis_imza",
    "protokol_imzalama",
    "opsiyon_konulma",
    "kapora_alinma",
  ]);
  assert.equal(stageLabel("sicak"), "Sıcak");
  assert.equal(stageLabel("missing"), "");
});

test("added date is gg.aa.yyyy in Istanbul", () => {
  assert.equal(formatAddedOn("2026-12-01T21:00:00Z"), "02.12.2026");
  assert.equal(formatAddedOn("2026-12-01T20:59:59Z"), "01.12.2026");
  assert.equal(formatAddedOn(""), "—");
  assert.equal(formatAddedOn("  "), "—");
  assert.equal(formatAddedOn(null), "—");
  assert.equal(formatAddedOn("not-a-date"), "—");
});

test("customer filters drop empty values", () => {
  const query = customerFilterQuery({
    ...CUSTOMER_FILTER_DEFAULTS,
    q: " örnek ",
    stage: "potansiyel",
    income_min: "1000",
  });
  const params = new URLSearchParams(query);
  assert.equal(params.get("q"), "örnek");
  assert.equal(params.get("stage"), "potansiyel");
  assert.equal(params.get("income_min"), "1000");
  assert.equal(params.has("email"), false);
  assert.equal(customerFilterQuery(CUSTOMER_FILTER_DEFAULTS), "");
});

test("score badge stays empty until a rule exists", () => {
  assert.deepEqual(scoreDisplay(null), { text: "—", title: "Puan kuralı henüz belirlenmedi" });
  assert.deepEqual(scoreDisplay(""), { text: "—", title: "Puan kuralı henüz belirlenmedi" });
  assert.deepEqual(scoreDisplay(80), { text: "80", title: "" });
  assert.equal(scoreDisplay(101).text, "—");
});

test("import preview names the field and keeps every error row", () => {
  const columns = ["Ad", "Telefon", "E-posta"];
  const issues = importIssues([
    { row: 2, field: "Telefon", message: "Telefon geçersiz." },
    { row: 51, field: "phone", message: "Telefon zorunludur." },
    { row: 2, field: "E-posta", message: "E-posta geçersiz." },
    { row: 4, field: "bilinmeyen", message: "Alan hatalı." },
    { row: "x", field: "Ad", message: "yok" },
    { row: 3, field: "  ", message: "  " },
  ], columns);
  assert.deepEqual(issues.map((issue) => importIssueLine(issue)), [
    "Satır 2 — Telefon: Telefon geçersiz.",
    "Satır 2 — E-posta: E-posta geçersiz.",
    "Satır 4 — bilinmeyen: Alan hatalı.",
    "Satır 51 — phone: Telefon zorunludur.",
  ]);
  assert.equal(importFieldLabel("telefon", columns), "Telefon");
  assert.equal(importFieldLabel("soyad", ["Ad"]), "soyad");
  assert.deepEqual(importIssues(null, columns), []);
});

test("import steps are file, preview, then done", () => {
  assert.equal(importPhase({ batchId: "", committed: false }), "choose");
  assert.equal(importPhase({ batchId: "9", committed: false }), "preview");
  assert.equal(importPhase({ batchId: "9", committed: true }), "done");
});

test("report fills every stage and keeps the score note", () => {
  const rows = stageCounts({ data: { stages: [{ key: "sicak", label: "Sıcak", count: 2 }] } });
  assert.equal(rows.length, 11);
  assert.equal(rows[0]?.count, 0);
  assert.equal(rows.find((row) => row.key === "sicak")?.count, 2);
  assert.equal(scoreNote({ data: { score: { note: "Puan kuralı henüz belirlenmedi." } } }), "Puan kuralı henüz belirlenmedi.");
  assert.equal(scoreNote({}), "Puan kuralı henüz belirlenmedi.");
});

test("contact body sends the new optional fields and never a score", () => {
  const form = new FormData();
  form.set("first_name", "Örnek");
  form.set("last_name", "Müşteri");
  form.set("phone", "5550000000");
  form.set("email", "");
  form.set("stage", "potansiyel");
  form.set("gender", "kadin");
  form.set("nationality", "tr");
  form.set("contact_language", "en");
  form.set("income_min", "10");
  form.set("income_max", "");
  form.set("income_currency", "TRY");
  form.set("investment_budget_min", "1");
  form.set("score", "99");
  const body = contactBody(form);
  assert.equal(body.stage, "potansiyel");
  assert.equal(body.gender, "kadin");
  assert.equal(body.nationality, "TR");
  assert.equal(body.contact_language, "en");
  assert.equal(body.income_min, 10);
  assert.equal(body.income_currency, "TRY");
  assert.equal(body.email, null);
  assert.equal("score" in body, false);
});

test("customer list row formatter never leaks record id into empty or nested columns", () => {
  const full = formatCustomerListRow({
    id: 20,
    first_name: "Test",
    last_name: "Arayan",
    stage: "potansiyel",
    created_at: "2026-12-19T09:00:00Z",
    office: { id: 258, name: "StartKey Merkez" },
    creator: { id: 9, first_name: "Ali", last_name: "Kaya" },
    email: "",
    phone: "0555 000 00 01",
  });
  assert.equal(full.name, "Test Arayan");
  assert.equal(full.stage, "Potansiyel");
  assert.equal(full.customerNo, "20");
  assert.equal(full.office, "StartKey Merkez");
  assert.equal(full.consultant, "Ali Kaya");
  assert.equal(full.email, "—");
  assert.equal(full.phone, "0555 000 00 01");

  const sparse = formatCustomerListRow({ id: 4, first_name: "Sade" });
  assert.equal(sparse.stage, "—");
  assert.equal(sparse.office, "—");
  assert.equal(sparse.consultant, "—");
  assert.equal(sparse.email, "—");
  assert.equal(sparse.phone, "—");
});
