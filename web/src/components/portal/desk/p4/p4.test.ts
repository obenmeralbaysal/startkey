import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { DESK_SECTION_DEFS, deskPathWith, parseDeskPartsWith } from "../../../../lib/desk-registry.ts";
import { EDUCATION_LEVELS, REJECTION_REASONS, canReject } from "./catalog.ts";
import { eventSentence } from "./events.ts";
import { optionPairs, pairsWithCurrent } from "./options.ts";
import { applicantQuery, inboxExportPath, inboxListPath, unreadBadge } from "./query.ts";
import { stepBarState } from "./steps.ts";

test("applicant filters keep name, email and phone as separate parameters", () => {
  const split = applicantQuery({
    name: "Ada",
    email: "ada@example.test",
    phone: "555",
    city: "",
    district: "",
    follow_up_status: "",
    source: "",
    assigned_user_id: "",
    has_interview: "",
    referred_to_sales: "",
    office_formed: "",
    date_from: "",
    date_to: "",
  });
  const splitParams = new URLSearchParams(split.slice(1));
  assert.equal(splitParams.get("name"), "Ada");
  assert.equal(splitParams.get("email"), "ada@example.test");
  assert.equal(splitParams.get("phone"), "555");
  assert.equal(splitParams.get("search"), null);

  const query = applicantQuery({
    name: "",
    email: "",
    phone: "",
    city: "İzmir",
    district: "",
    follow_up_status: "potansiyel",
    source: "fuar",
    assigned_user_id: "4",
    has_interview: "1",
    referred_to_sales: "0",
    office_formed: "1",
    date_from: "2026-12-01",
    date_to: "2026-12-02",
  }, 2);
  const params = new URLSearchParams(query.slice(1));
  assert.equal(params.get("city"), "İzmir");
  assert.equal(params.has("status"), false);
  assert.equal(params.get("follow_up_status"), "potansiyel");
  assert.equal(params.get("source"), "fuar");
  assert.equal(params.get("assigned_user_id"), "4");
  assert.equal(params.get("has_interview"), "1");
  assert.equal(params.get("referred_to_sales"), "0");
  assert.equal(params.get("office_formed"), "1");
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("search"), null);
});

test("inbox paths follow the tab and skip read on listing questions", () => {
  assert.equal(inboxListPath("contact", { read: "unread", date_from: "2026-12-01", date_to: "", search: "ada" }), "hq/inbox?type=contact&read=unread&date_from=2026-12-01&search=ada");
  assert.equal(inboxListPath("listing_inquiry", { read: "unread", date_from: "", date_to: "", search: "" }), "hq/inbox?type=listing_inquiry");
  assert.equal(inboxListPath("career", { read: "read", date_from: "", date_to: "", search: "" }), "hq/career-applications?read=read");
  assert.equal(inboxExportPath("listing_inquiry", { read: "", date_from: "", date_to: "", search: "" }), "hq/inbox/export?type=listing_inquiry");
  assert.equal(inboxExportPath("appraisal", { read: "unread", date_from: "", date_to: "", search: "" }), "hq/appraisal-requests/export?read=unread");
});

test("unread badges ignore empty and zero counts", () => {
  assert.equal(unreadBadge({ contact: 2, newsletter: 0, training: undefined }, "contact"), 2);
  assert.equal(unreadBadge({ contact: 2 }, "newsletter"), 0);
  assert.equal(unreadBadge({ listing_inquiry: 4.8 }, "listing_inquiry"), 4);
});

test("step bar counts completed steps and the next pending key", () => {
  const state = stepBarState([
    { key: "on_gorusme_bilgileri", status: "completed" },
    { key: "satis_uzmanina_yonlendirme", status: "pending" },
    { key: "sozlesme", status: "pending" },
  ]);
  assert.deepEqual(state, { completed: 1, total: 3, nextKey: "satis_uzmanina_yonlendirme" });
  assert.equal(stepBarState([{ key: "ofis_olusumu", status: "completed" }]).nextKey, null);
});

test("option maps keep the Reonix key order", () => {
  assert.deepEqual(optionPairs({
    ilkokul: "İlkokul",
    ortaokul: "Ortaokul",
    lise: "Lise",
    on_lisans: "Ön Lisans",
    lisans: "Lisans",
    yuksek_lisans: "Yüksek Lisans",
    doktora: "Doktora",
  }), [
    ["ilkokul", "İlkokul"],
    ["ortaokul", "Ortaokul"],
    ["lise", "Lise"],
    ["on_lisans", "Ön Lisans"],
    ["lisans", "Lisans"],
    ["yuksek_lisans", "Yüksek Lisans"],
    ["doktora", "Doktora"],
  ]);
  assert.deepEqual(optionPairs({ ofis_ziyareti: "Ofis Ziyareti", diger: "Diğer" }), [
    ["ofis_ziyareti", "Ofis Ziyareti"],
    ["diger", "Diğer"],
  ]);
  assert.deepEqual(optionPairs(null), []);
  assert.deepEqual(optionPairs([]), []);
  assert.deepEqual(optionPairs({ kadin: "Kadın", count: 2 }), [["kadin", "Kadın"]]);
  assert.deepEqual(pairsWithCurrent([["lise", "Lise"]], "serbest metin"), [["lise", "Lise"], ["serbest metin", "Eski değer: serbest metin"]]);
  assert.deepEqual(pairsWithCurrent([["lise", "Lise"]], "lise"), [["lise", "Lise"]]);
});

test("event sentences use the real franchise event row", () => {
  const when = "2026-12-15T09:00:00+03:00";
  const formatted = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(when));
  const day = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "Europe/Istanbul" }).format(new Date("2026-12-15T00:00:00+03:00"));
  const istanbul = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date("2026-12-15T23:30:00Z"));
  const row = {
    id: 8,
    from: "",
    to: "",
    note: "",
    step_id: null,
    user_id: 4,
    actor_name: "Ada",
    created_at: when,
  };
  assert.equal(eventSentence({ ...row, type: "follow_up", from: "basvuru_formu", to: "potansiyel" }), "Takip durumu: Başvuru Formu → Potansiyel");
  assert.equal(eventSentence({ ...row, type: "status", from: "new", to: "contacted" }), "Başvuru durumu: Yeni → İletişime geçildi");
  assert.equal(eventSentence({ ...row, type: "step", to: "completed", step_id: 3, step_name: "Sözleşme" }), "Adım tamamlandı: Sözleşme");
  assert.equal(eventSentence({ ...row, type: "step", to: "pending", step_id: 3, step_name: "Sözleşme" }), "Adım beklemeye alındı: Sözleşme");
  assert.equal(eventSentence({ ...row, type: "assign", from_name: "Ada", to_name: "Ece", to: "5" }), "Atandı: Ada → Ece");
  assert.equal(eventSentence({ ...row, type: "assign", from: "", to: 4 }, [{ id: "4", name: "Ece" }]), "Atandı: Atanmamış → Ece");
  assert.equal(eventSentence({ ...row, type: "assign", from: "9", to: "4" }), "Atandı: #9 → #4");
  assert.equal(eventSentence({ ...row, type: "note", note: "Arandı" }), "Not: Arandı");
  assert.equal(eventSentence({ ...row, type: "interview", to: "2026-12-15", note: "Ofiste" }), `Görüşme: ${day} — Ofiste`);
  assert.equal(eventSentence({ ...row, type: "interview", to: "2026-12-15" }), `Görüşme: ${day}`);
  assert.equal(day.includes("00:00"), false);
  assert.equal(eventSentence({ ...row, type: "reminder", to: when, note: "Ara" }), `Hatırlatma kuruldu: ${formatted} — Ara`);
  assert.equal(eventSentence({ ...row, type: "reminder", to: "2026-12-15T23:30:00Z" }), `Hatırlatma kuruldu: ${istanbul}`);
  assert.match(istanbul, /16/);
  assert.equal(eventSentence({ ...row, type: "reminder", to: "" }), "Hatırlatma kaldırıldı");
  assert.equal(eventSentence({ ...row, type: "custom", note: "ek" }), "Olay: custom. ek");
  assert.equal(eventSentence({ ...row, type: "" }), "Olay: bilinmeyen");
});

test("reject stays disabled until the reason has text", () => {
  assert.equal(canReject(""), false);
  assert.equal(canReject("   "), false);
  assert.equal(canReject("Spam"), true);
  assert.deepEqual([...REJECTION_REASONS], ["Uygun değil", "Hakaret / küfür", "Spam", "Diğer"]);
});

test("education backup uses the Reonix keys", () => {
  assert.deepEqual([...EDUCATION_LEVELS], [
    ["ilkokul", "İlkokul"],
    ["ortaokul", "Ortaokul"],
    ["lise", "Lise"],
    ["on_lisans", "Ön Lisans"],
    ["lisans", "Lisans"],
    ["yuksek_lisans", "Yüksek Lisans"],
    ["doktora", "Doktora"],
  ]);
});

test("inline row controls use the 44px p4 tap class", () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(join(dir, "p4.css"), "utf8");
  assert.match(css, /\.p4-tap\s*\{[^}]*display:\s*inline-flex;/);
  assert.match(css, /\.p4-tap\s*\{[^}]*min-width:\s*var\(--tap\);/);
  assert.match(css, /\.p4-tap\s*\{[^}]*min-height:\s*var\(--tap\);/);
  const applicants = readFileSync(join(dir, "ApplicantsScreen.tsx"), "utf8");
  const inbox = readFileSync(join(dir, "InboxScreen.tsx"), "utf8");
  const reviews = readFileSync(join(dir, "ReviewsScreen.tsx"), "utf8");
  assert.match(applicants, /className="p4-tap"[\s\S]*?>Detay ve Yönetim/);
  assert.match(applicants, /className="glass-btn p4-tap"[\s\S]*?<span>\{busy \? "Kaydediliyor…" : "Tamamla"\}<\/span>/);
  assert.match(applicants, /className="glass-btn-lite p4-tap"[\s\S]*?>Beklemede</);
  assert.match(inbox, /className="glass-btn-lite p4-tap"[\s\S]*?>Okunmadı yap</);
  assert.match(inbox, /className="glass-btn-lite p4-tap"[\s\S]*?>\s*CV indir/);
  assert.match(reviews, /className="glass-btn-lite p4-tap"[\s\S]*?>Onayla</);
  assert.match(reviews, /className="glass-btn-lite p4-tap"[\s\S]*?>Reddet</);
  assert.match(reviews, /<P4Sheet /);
  assert.match(reviews, /colSpan=\{REVIEW_COLUMNS\}/);
  assert.match(inbox, /<P4Sheet /);
  assert.equal(inbox.includes("portal/shell"), false);
  assert.equal(reviews.includes("<Sheet "), false);
  assert.match(css, /\.p4-sheet \.p4-tap/);
  assert.equal(applicants.includes("Başvuru Durumu"), false);
  assert.equal(applicants.includes("Başvuru durumu"), false);
  assert.match(applicants, /Eski değer: \{educationValue\} — listeden seçin/);
  assert.match(applicants, /name="education_level" required/);
  assert.match(applicants, /name="birth_date" type="date"/);
  assert.match(applicants, /name="source_detail" maxLength=\{200\}/);
  const query = readFileSync(join(dir, "query.ts"), "utf8");
  assert.equal(query.includes("\"status\""), false);
  assert.equal([...applicants.matchAll(/p4-tap/g)].length >= 5, true);
  assert.equal([...inbox.matchAll(/p4-tap/g)].length >= 4, true);
});

test("convert-to-office confirm is portaled with one inner heading", () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const applicants = readFileSync(join(dir, "ApplicantsScreen.tsx"), "utf8");
  const sheet = readFileSync(join(dir, "P4Sheet.tsx"), "utf8");
  const convert = applicants.slice(applicants.indexOf("function ConvertToOffice"));
  assert.match(convert, /<P4Sheet\b/);
  assert.equal(convert.includes("<Sheet "), false);
  assert.match(convert, /title=""/);
  assert.match(convert, /className="glass-confirm"/);
  assert.equal(convert.includes("title=\"Emin misiniz?\""), false);
  assert.equal([...applicants.matchAll(/Emin misiniz\?/g)].length, 1);
  assert.match(sheet, /createPortal\(/);
  assert.match(sheet, /document\.body/);
});

test("hq desk shell mounts one notification bell without an all-notifications link", () => {
  const desk = join(dirname(fileURLToPath(import.meta.url)), "..");
  const shell = readFileSync(join(desk, "HqDeskShell.tsx"), "utf8");
  const bell = readFileSync(join(desk, "HqNotificationBell.tsx"), "utf8");
  const css = readFileSync(join(desk, "hq-desk-bell.css"), "utf8");
  assert.match(shell, /toolbar=\{<HqNotificationBell \/>\}/);
  assert.equal(shell.includes("<NotificationBell"), false);
  assert.match(bell, /<NotificationBell allHref=\{null\} \/>/);
  assert.equal([...bell.matchAll(/<NotificationBell\b/g)].length, 1);
  assert.match(bell, /matchMedia\(/);
  assert.match(bell, /\(min-width: 1024px\)/);
  assert.match(bell, /createPortal\(/);
  assert.match(bell, /document\.body/);
  assert.match(css, /\.hq-desk-bell\s*\{[^}]*position:\s*fixed;/);
});

test("p4 desk sections stay at the end and parse an applicant id", () => {
  assert.deepEqual(DESK_SECTION_DEFS.slice(-4).map((item) => item.section), ["aidat", "gelen-kutusu", "yorumlar", "website"]);
  assert.equal(DESK_SECTION_DEFS.some((item) => item.section === "adaylar"), false);
  assert.equal(DESK_SECTION_DEFS.at(-2)?.adminOnly, true);
  assert.equal(parseDeskPartsWith(DESK_SECTION_DEFS, ["gelen-kutusu", "4"]), null);
  assert.deepEqual(parseDeskPartsWith(DESK_SECTION_DEFS, ["basvurular", "15"]), { section: "basvurular", officeId: "15", officeTab: null });
  assert.equal(deskPathWith(DESK_SECTION_DEFS, "basvurular", 15), "/portal/desk/basvurular/15");
  assert.deepEqual(parseDeskPartsWith(DESK_SECTION_DEFS, ["basvurular", "danisman-basvurulari"]), {
    section: "basvurular",
    officeId: null,
    officeTab: null,
    namedTab: "danisman-basvurulari",
  });
  assert.equal(parseDeskPartsWith(DESK_SECTION_DEFS, ["adaylar", "15"]), null);
  assert.equal(deskPathWith(DESK_SECTION_DEFS, "yorumlar"), "/portal/desk/yorumlar");
  const applicants = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "ApplicantsScreen.tsx"), "utf8");
  assert.equal(applicants.includes('deskPath("adaylar"'), false);
  assert.match(applicants, /deskPath\("basvurular"/);
  assert.match(applicants, /\/api\/v1\/portal\/packages/);
  assert.ok(applicants.includes(String.raw`"hq/applications/" + id + "/convert-to-office"`));
  assert.equal(applicants.includes("ConfirmButton"), false);
});
