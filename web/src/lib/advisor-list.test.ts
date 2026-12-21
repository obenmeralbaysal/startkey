import assert from "node:assert/strict";
import test from "node:test";

import { ADVISOR_DEFAULTS, advisorExportQuery, advisorQuery, closingsLink, documentBadge, fmtDate, performanceLink } from "./advisor-list.ts";

test("varsayılan durum Aktif ve sorgu parametreleri doğru kurulur", () => {
  assert.equal(ADVISOR_DEFAULTS.status, "active");
  const q = new URLSearchParams(advisorQuery({ ...ADVISOR_DEFAULTS, roles: "2,3", q: "ayşe", document_status: "missing" }, 2));
  assert.equal(q.get("status"), "active");
  assert.deepEqual(q.getAll("roles[]"), ["2", "3"]);
  assert.equal(q.get("q"), "ayşe");
  assert.equal(q.get("document_status"), "missing");
  assert.equal(q.get("page"), "2");
  assert.equal(new URLSearchParams(advisorExportQuery(ADVISOR_DEFAULTS)).has("page"), false);
});

test("tarih ve MYK belgesi rozetleri brief metinleriyle gösterilir", () => {
  assert.equal(fmtDate("2027-03-14"), "14.03.2027");
  assert.equal(documentBadge({ document_status: "complete", myk_document: { exists: true, valid_until: "2027-03-14", uploaded_at: null } }).text, "Var · 14.03.2027");
  assert.equal(documentBadge({ document_status: "complete", myk_document: { exists: true, valid_until: null, uploaded_at: null } }).text, "Var · geçerlilik girilmemiş");
  assert.equal(documentBadge({ document_status: "missing", myk_document: null }).text, "Belge yok");
  assert.equal(documentBadge({ document_status: "expiring", myk_document: { exists: true, valid_until: "2026-07-05", uploaded_at: null } }).tone, "warn");
  assert.equal(documentBadge({ document_status: "expired", myk_document: { exists: true, valid_until: "2025-01-01", uploaded_at: null } }).tone, "bad");
});

test("çekmece derin bağlantıları aynı danışmanla ilgili sekmeyi açar", () => {
  assert.equal(performanceLink(12), "?view=performance&agent_ids=12");
  assert.equal(performanceLink(12, "/ofis/raporlar"), "/ofis/raporlar?view=performance&agent_ids=12");
  assert.equal(closingsLink(12, "/ofis/raporlar"), "/ofis/raporlar?agent_id=12&period=all");
});
