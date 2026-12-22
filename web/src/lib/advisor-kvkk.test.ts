import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  KVKK_EXPORT_ERROR, KVKK_FIELDS, KVKK_LABELS, KVKK_REVEAL_SECONDS, KVKK_SAVE_ERROR, KVKK_UNSAVED_TEXT, displayBirth, kvkkAccessPath, kvkkAuditQuery, kvkkFileName,
} from "./advisor-kvkk.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const panel = read("../components/portal/office/screens/advisor-kvkk.tsx");
const list = read("../components/portal/office/screens/advisor-list.tsx");

test("KVKK alanları 11 alan, kan grubu yok", () => {
  assert.equal(KVKK_FIELDS.length, 11);
  assert.equal(KVKK_FIELDS.includes("blood_type" as never), false);
  assert.equal(KVKK_LABELS.tckn, "T.C. kimlik no");
  assert.equal(KVKK_REVEAL_SECONDS, 60);
});

test("doğum tarihi ve dosya adı", () => {
  assert.equal(displayBirth("1988-03-14"), "14.03.1988");
  assert.equal(displayBirth(null), "");
  assert.match(kvkkFileName(new Date("2026-12-22T22:30:00Z")), /^danisman-listesi-kvkk-2026-12-23\.xlsx$/);
});

test("geçit yolları ve geçmiş sorgusu", () => {
  assert.equal(kvkkAccessPath(), "reports/advisors/kvkk/access");
  assert.equal(kvkkAuditQuery({ subject: "7", action: "update", from: "2026-12-01" }, 2), "reports/advisors/kvkk/audit?subject_user_id=7&action=update&from=2026-12-01&page=2");
});

test("brief metinleri", () => {
  assert.equal(KVKK_UNSAVED_TEXT, "Değişiklikler kaydedilmedi. Çıkılsın mı?");
  assert.equal(KVKK_SAVE_ERROR, "Kişisel bilgiler kaydedilemedi. Tekrar deneyin.");
  assert.equal(KVKK_EXPORT_ERROR, "KVKK Excel dosyası hazırlanamadı. Tekrar deneyin.");
  for (const s of [
    "Kişisel Bilgiler (KVKK)", "Kişisel bilgi girilmemiş.", "Bilgi ekle", "Göster", "sn sonra gizlenecek", "Kopyala",
    "Bu danışmanın erişim geçmişi", "Bu dosya kişisel veriler içerir ve indirme işleminiz kayıt altına alınır.",
    "Ekrandaki filtreye uyan ", "KVKK Excel İndir", "Erişim Geçmişi", "visibilitychange",
  ]) assert.ok(panel.includes(s), s);
  for (const h of ["Tarih/saat", "İşlemi yapan", "Rol", "Danışman", "İşlem", "Alanlar", "IP"]) assert.ok(panel.includes(">" + h + "<"), h);
});

test("portal + SSR koruması ve yalnız yetkiliye görünürlük", () => {
  const portals = panel.match(/createPortal\(/g) ?? [];
  assert.equal(portals.length, 3);
  assert.equal((panel.match(/typeof document (!==|===) "undefined"/g) ?? []).length, 3);
  assert.equal((panel.match(/document\.body/g) ?? []).length, 3);
  assert.ok(list.includes("{canKvkk ? ("));
  assert.ok(list.includes("{canKvkk ? <KvkkSection"));
  assert.ok(list.includes("useKvkkAccess(officeId)"));
  assert.ok(list.indexOf("<KvkkSection") < list.indexOf("<h4>Üyelik</h4>"));
  assert.ok(list.indexOf("<h4>Belgeler</h4>") < list.indexOf("<KvkkSection"));
});

test("açık değerler URL veya localStorage'a yazılmaz; yazma yöntemleri geçide gider", () => {
  assert.equal(/localStorage|sessionStorage|history\./.test(panel), false);
  assert.ok(panel.includes('{ method: "POST" }'));
  assert.ok(panel.includes('method: "PUT"'));
  assert.ok(panel.includes('cache: "no-store"'));
});
