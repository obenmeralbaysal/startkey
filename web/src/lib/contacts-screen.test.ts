import assert from "node:assert/strict";
import { test } from "node:test";

import {
  billingMissing,
  canDeleteContact,
  contactFormFromRecord,
  contactListQuery,
  contactPayload,
  documentFileError,
  emptyContactForm,
  intakeMessage,
  isoToTurkishDate,
  missingContactLabels,
  turkishDateTime,
  whatsappShareUrl,
} from "./contacts-screen.ts";
import { missingFieldsMessage } from "./missing-fields.ts";

test("liste sorgusu Reonix gibi search ve type kullanır", () => {
  assert.equal(contactListQuery("", "all"), "contacts");
  assert.equal(contactListQuery(" ayşe ", "seller"), "contacts?search=ay%C5%9Fe&type=seller");
  assert.equal(contactListQuery("", "all", { stage: "new", type: "buyer", q: "x" }), "contacts?stage=new");
});

test("eksik alan uyarısı tüm eksik alanları adıyla yazar", () => {
  const v = emptyContactForm();
  assert.deepEqual(missingContactLabels(v, false), ["Ad", "Soyad", "Telefon"]);
  assert.equal(missingFieldsMessage(missingContactLabels(v, false)), "Eksik alanlar: Ad, Soyad, Telefon.");
  assert.deepEqual(missingContactLabels({ ...v, first_name: "Ayşe" }, false), ["Soyad", "Telefon"]);
  assert.deepEqual(missingContactLabels({ ...v, first_name: "Ayşe", last_name: "Yılmaz" }, true), []);
});

test("kayıt gövdesi Reonix ile aynı alanları taşır, tipsiz kişi other olur", () => {
  const v = { ...emptyContactForm("0555 000 00 11"), first_name: "Ayşe", last_name: "Yılmaz", birth_date: "1985-04-12", city_id: "34" };
  const body = contactPayload(v, [{ label: "Doğum Günü", date: "1985-04-12", repeat: true }], [{ key: "evcil", label: "Evcil", field_type: "boolean", value: "true" }]);
  assert.equal(body.phone, "0555 000 00 11");
  assert.deepEqual(body.contact_types, ["other"]);
  assert.equal(body.birth_date, "1985-04-12");
  assert.equal(body.city_id, 34);
  assert.equal(body.district_id, null);
  assert.deepEqual(body.custom_fields, { evcil: true });
  assert.deepEqual(body.custom_field_meta, [{ field_key: "evcil", label: "Evcil", field_type: "boolean" }]);
});

test("kayıttan form: tarihler ISO kalır, gösterim GG.AA.YYYY", () => {
  const { values, dates, custom } = contactFormFromRecord({
    first_name: "Ayşe", last_name: "Yılmaz", birth_date: "1985-04-12T00:00:00Z", contact_types: ["seller"], city_id: 34,
    important_dates: [{ label: "Tapu Devir Günü", date: "2024-06-03", repeat: false }],
    custom_fields: { butce_notu: "Peşin" },
  });
  assert.equal(values.birth_date, "1985-04-12");
  assert.equal(isoToTurkishDate(values.birth_date), "12.04.1985");
  assert.equal(values.city_id, "34");
  assert.deepEqual(dates, [{ label: "Tapu Devir Günü", date: "2024-06-03", repeat: false }]);
  assert.equal(custom[0].label, "butce notu");
});

test("silme yetkisi: yöneticiler veya kaydı oluşturan", () => {
  assert.equal(canDeleteContact("agent", { created_by: 3 }, 3), true);
  assert.equal(canDeleteContact("agent", { created_by: 4 }, 3), false);
  assert.equal(canDeleteContact("manager", { created_by: 4 }, 3), true);
});

test("evrak kasası dosya denetimi", () => {
  assert.equal(documentFileError({ name: "kimlik.pdf", size: 1000 }), null);
  assert.match(documentFileError({ name: "a.exe", size: 10 }) ?? "", /PDF/);
  assert.match(documentFileError({ name: "a.png", size: 11 * 1024 * 1024 }) ?? "", /10 MB/);
});

test("fatura profili eksikleri adıyla", () => {
  assert.deepEqual(billingMissing({ profile_type: "individual", tckn: "123" }), ["Ad", "Soyad", "TCKN (11 haneli)"]);
  assert.deepEqual(billingMissing({ profile_type: "company", title: "X" }), ["VKN", "Vergi dairesi"]);
});

test("tarih saat GG.AA.YYYY SS:DD ve WhatsApp bağlantısı", () => {
  assert.equal(turkishDateTime("2027-01-08T08:00:00Z"), "08.01.2027 11:00");
  const msg = intakeMessage("Ayşe", "https://ornek.test/x");
  assert.ok(msg.startsWith("Merhaba Ayşe,"));
  assert.equal(whatsappShareUrl("0555 000 00 11", "a b"), "https://wa.me/905550000011?text=a%20b");
});
