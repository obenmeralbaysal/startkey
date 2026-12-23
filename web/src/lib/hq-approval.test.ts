import assert from "node:assert/strict";
import { test } from "node:test";

import {
  canActOnMemberRow,
  canUploadTurnoverDirect,
  canWithdrawHqRequest,
  decideBody,
  hqPhotoPreviewPath,
  hqPhotoPreviewUrl,
  hqRequestBody,
  hqWithdrawPath,
  memberPendingRequest,
  normalizeHqStatus,
  parseHqRequests,
  pendingCounts,
  photoFilesOf,
  photoUploadError,
  questionsFor,
  rejectReasonMissing,
  requestStatusLabel,
  requestTypeLabel,
} from "./hq-approval.ts";

test("reject reason is required except for legacy limit decisions", () => {
  assert.equal(rejectReasonMissing("  "), true);
  assert.equal(decideBody("rejected", "", "role_change"), null);
  assert.deepEqual(decideBody("rejected", "  Eksik evrak  ", "person_add"), { status: "rejected", reject_reason: "Eksik evrak" });
  assert.deepEqual(decideBody("approved", "", "role_change"), { status: "done" });
  assert.deepEqual(decideBody("rejected", "", "limit"), { status: "rejected" });
});

test("owner cannot act on their own team row", () => {
  assert.equal(canActOnMemberRow(9, "owner", 9, "owner"), false);
  assert.equal(canActOnMemberRow(9, "owner", 4, "agent"), true);
  assert.equal(canActOnMemberRow(4, "office_manager", 4, "office_manager"), false);
  assert.equal(canActOnMemberRow(4, "office_manager", 9, "owner"), true);
});

test("request body and type-specific questions stay complete", () => {
  assert.deepEqual(hqRequestBody("role_change", { user_id: 4, role_id: 2 }, "yükseltme"), {
    type: "role_change",
    payload: { user_id: 4, role_id: 2 },
    note: "yükseltme",
  });
  const roleQs = questionsFor("role_change", "owner").map((q) => q.id);
  assert.deepEqual(roleQs, ["role_id", "reason"]);
  const photoAdmin = questionsFor("photo", "franchise_admin").map((q) => q.id);
  const photoOffice = questionsFor("photo", "owner").map((q) => q.id);
  assert.deepEqual(photoAdmin, ["subject", "quality"]);
  assert.deepEqual(photoOffice, ["subject", "note"]);
  assert.equal(requestTypeLabel("turnover_invoice"), "Ciro faturası");
  assert.equal(requestTypeLabel("branch_change"), "Şube değişikliği");
  assert.equal(requestTypeLabel("ttbs_change"), "TTBS değişikliği");
  assert.equal(requestStatusLabel("pending"), "Onay bekliyor");
});

test("parses mixed limit and franchise rows and counts pending", () => {
  const rows = parseHqRequests({
    data: [
      { id: 1, type: "role_change", status: "pending", payload: { user_id: 4 } },
      { id: 2, resource: "users", quantity: 3, status: "pending" },
      { id: 3, type: "person_add", status: "done" },
      { id: 4, type: "review", status: "rejected", reject_reason: "uygunsuz" },
    ],
  });
  assert.equal(rows.length, 4);
  assert.equal(rows[1]?.type, "limit");
  assert.equal(rows[2]?.status, "approved");
  const counts = pendingCounts(rows);
  assert.equal(counts.total, 2);
  assert.equal(counts.byType.role_change, 1);
  assert.equal(counts.byType.limit, 1);
  assert.equal(memberPendingRequest(rows, 4, "role_change")?.id, 1);
});

test("pending HQ requests can be withdrawn by the requester or office manager", () => {
  assert.equal(hqWithdrawPath(18), "hq-requests/18/withdraw");
  assert.equal(normalizeHqStatus("withdrawn"), "withdrawn");
  assert.equal(normalizeHqStatus("cancelled"), "withdrawn");
  assert.equal(requestStatusLabel("withdrawn"), "Geri çekildi");
  const pending = { status: "pending", requested_by_id: 7, requested_by: "Ada Yılmaz" };
  assert.equal(canWithdrawHqRequest(pending, { userId: 7, role: "agent" }), true);
  assert.equal(canWithdrawHqRequest(pending, { userId: 8, role: "agent" }), false);
  assert.equal(canWithdrawHqRequest(pending, { userId: 8, role: "owner" }), true);
  assert.equal(canWithdrawHqRequest({ status: "withdrawn", requested_by_id: 7 }, { userId: 7, role: "owner" }), false);
  assert.equal(canWithdrawHqRequest({ status: "approved", requested_by_id: 7 }, { userId: 7, role: "agent" }), false);
  assert.equal(canWithdrawHqRequest({ status: "pending", requested_by: "7" }, { userId: 7, role: "agent" }), true);
  const rows = parseHqRequests({ data: [{ id: 9, type: "photo", status: "withdrawn", requested_by: "Ada", requested_by_id: 7 }] });
  assert.equal(rows[0]?.status, "withdrawn");
  assert.equal(rows[0]?.requested_by, "Ada");
  assert.equal(rows[0]?.requested_by_id, 7);
});

test("center roles upload turnover invoices without approval, office cannot", () => {
  assert.equal(canUploadTurnoverDirect("franchise_admin"), true);
  assert.equal(canUploadTurnoverDirect("franchise_staff"), true);
  assert.equal(canUploadTurnoverDirect("admin", true), true);
  assert.equal(canUploadTurnoverDirect("owner"), false);
  assert.equal(canUploadTurnoverDirect("office_manager"), false);
  assert.equal(canUploadTurnoverDirect("agent"), false);
});

test("photo preview paths stay inside the office proxy allowlist", () => {
  assert.equal(hqPhotoPreviewPath(18, "01-ab.jpg"), "hq-requests/18/photos/01-ab.jpg");
  assert.equal(hqPhotoPreviewPath(18, "01-ab.jpg", true), "admin/portal-limit-requests/18/photos/01-ab.jpg");
  assert.equal(hqPhotoPreviewUrl(18, "a b.jpg", true), "/api/v1/portal/office/admin/portal-limit-requests/18/photos/a%20b.jpg");
});

test("photoFilesOf reads stored names and drops traversal", () => {
  assert.deepEqual(photoFilesOf({ files: [{ name: "salon.jpg", stored: "01-ab.jpg", size: 12, mime: "image/jpeg" }] }), [
    { name: "salon.jpg", stored: "01-ab.jpg", size: 12, mime: "image/jpeg" },
  ]);
  assert.deepEqual(photoFilesOf({ files: [{ stored: "../etc/passwd" }, { stored: "ok.png" }] }), [
    { name: "ok.png", stored: "ok.png", size: undefined, mime: undefined },
  ]);
});

test("photoUploadError enforces count, size, and type on the client", () => {
  const file = (name: string, size: number, type: string) => ({ name, size, type }) as File;
  assert.equal(photoUploadError([]), "Gönderilecek dosya seçin.");
  assert.equal(photoUploadError(Array.from({ length: 21 }, () => file("a.jpg", 10, "image/jpeg"))) !== null, true);
  assert.equal(photoUploadError([file("big.jpg", 15 * 1024 * 1024 + 1, "image/jpeg")]), "Her görsel en fazla 15 MB olabilir.");
  assert.equal(photoUploadError([file("clip.mp4", 20, "video/mp4")]), "Yalnız jpeg, png veya webp kabul edilir.");
  assert.equal(photoUploadError([file("salon.jpg", 20, "image/jpeg"), file("cephe.png", 20, "image/png")]), null);
});

test("#3187 hq uploads on behalf of an office keep the audit fields", () => {
  const [row] = parseHqRequests({ data: [{
    id: 9,
    type: "turnover_invoice",
    status: "pending",
    office_id: 4,
    office_name: "Ofis A",
    uploaded_on_behalf_of_office: true,
    uploaded_by_hq: true,
    uploaded_by: 12,
    uploaded_by_name: "Merkez Personeli",
    uploaded_by_role: "franchise_staff",
  }] });
  assert.equal(row.uploaded_on_behalf_of_office, true);
  assert.equal(row.uploaded_by_name, "Merkez Personeli");
  const [fromPayload] = parseHqRequests([{ id: 10, type: "turnover_invoice", status: "done", payload: { uploaded_on_behalf_of_office: true, uploaded_by_name: "Yönetici" } }]);
  assert.equal(fromPayload.uploaded_on_behalf_of_office, true);
  assert.equal(fromPayload.uploaded_by_name, "Yönetici");
  const [plain] = parseHqRequests([{ id: 11, type: "turnover_invoice", status: "pending" }]);
  assert.equal(plain.uploaded_on_behalf_of_office, false);
});
