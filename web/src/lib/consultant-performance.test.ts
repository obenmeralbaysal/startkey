import test from "node:test";
import assert from "node:assert/strict";
import { performanceQuery, money, pct, num } from "./consultant-performance.ts";

test("varsayılan dönem bu yıl ve sıralama ad", () => {
  assert.equal(performanceQuery({}), "period=this_year&sort=name&dir=asc");
});

test("yıl seçimi period=year gönderir, filtreler ve sıralama korunur", () => {
  const q = new URLSearchParams(performanceQuery({ year: "2025", period: "last_12", agent_ids: "3,4", consultant_status: "left", deal_type: "rent", sort: "revenue", dir: "desc" }));
  assert.equal(q.get("period"), "year");
  assert.equal(q.get("year"), "2025");
  assert.equal(q.get("agent_ids"), "3,4");
  assert.equal(q.get("consultant_status"), "left");
  assert.equal(q.get("deal_type"), "rent");
  assert.equal(q.get("sort"), "revenue");
});

test("son 12 ay ve tümü durumu parametresi gönderilmez", () => {
  const q = new URLSearchParams(performanceQuery({ period: "last_12", consultant_status: "all" }));
  assert.equal(q.get("period"), "last_12");
  assert.equal(q.has("consultant_status"), false);
});

test("biçimleyiciler boş oranı ve tutarı — gösterir", () => {
  assert.equal(pct(null), "—");
  assert.equal(money(undefined), "—");
  assert.equal(num(null), "—");
  assert.equal(pct(25.8), "%25,8");
});
