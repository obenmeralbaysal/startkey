import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  canClosePortfolio,
  canShareShowcase,
  isPortfolioCreator,
  portfolioCreatorId,
  SHOWCASE_DENIED,
} from "./portfolio-permissions.ts";

test("portfolio creator id reads created_by, then creator.id, as a positive integer", () => {
  assert.equal(portfolioCreatorId({ created_by: 12 }), "12");
  assert.equal(portfolioCreatorId({ created_by: "12" }), "12");
  assert.equal(portfolioCreatorId({ created_by: 0 }), null);
  assert.equal(portfolioCreatorId({ created_by: -3 }), null);
  assert.equal(portfolioCreatorId({ created_by: 1.5 }), null);
  assert.equal(portfolioCreatorId({ created_by: "0" }), null);
  assert.equal(portfolioCreatorId({ created_by: "12abc" }), null);
  assert.equal(portfolioCreatorId({ created_by: "" }), null);
  assert.equal(portfolioCreatorId({ creator: { id: 9 } }), "9");
  assert.equal(portfolioCreatorId({ creator: { id: "9" } }), "9");
  assert.equal(portfolioCreatorId({ created_by: 4, creator: { id: 9 } }), "4");
  assert.equal(portfolioCreatorId({ creator: { id: 0 } }), null);
  assert.equal(portfolioCreatorId({ creator: null }), null);
  assert.equal(portfolioCreatorId({ creator: [{ id: 9 }] }), null);
  assert.equal(portfolioCreatorId({}), null);
});

test("creator match is false only when both ids are known and differ", () => {
  const row = { created_by: 7 };
  assert.equal(isPortfolioCreator(row, 7), true);
  assert.equal(isPortfolioCreator(row, 8), false);
  assert.equal(isPortfolioCreator(row, null), null);
  assert.equal(isPortfolioCreator(row, undefined), null);
  assert.equal(isPortfolioCreator(row, 0), null);
  assert.equal(isPortfolioCreator({}, 7), null);
  assert.equal(canShareShowcase(row, 7), true);
  assert.equal(canShareShowcase(row, 8), false);
  assert.equal(canShareShowcase({}, 8), true);
  assert.equal(canShareShowcase(row, null), true);
});

test("close is allowed for the creator, an unknown creator, or an admin", () => {
  const row = { created_by: 7 };
  assert.equal(canClosePortfolio(row, 7, false), true);
  assert.equal(canClosePortfolio({}, 8, false), true);
  assert.equal(canClosePortfolio(row, null, false), true);
  assert.equal(canClosePortfolio(row, 8, true), true);
  assert.equal(canClosePortfolio(row, 8, false), false);
  assert.equal(canShareShowcase(row, 8), false);
  assert.equal(SHOWCASE_DENIED, "Vitrin bağlantısı oluşturma yetkiniz yok.");
});

test("ClosingForm skips the three close reads unless the viewer may close", () => {
  const source = readFileSync(new URL("../components/portal/office/work.tsx", import.meta.url), "utf8");
  const start = source.indexOf("function ClosingForm");
  const end = source.indexOf("\nfunction ", start + 1);
  const body = source.slice(start, end);
  const gate = body.indexOf("canClosePortfolio(");
  const contacts = body.indexOf("contacts?limit=100");
  const demands = body.indexOf("closable-demands");
  const requirements = body.indexOf("compliance-requirements");
  assert.equal(gate > 0, true);
  assert.equal(contacts > gate, true);
  assert.equal(demands > gate, true);
  assert.equal(requirements > gate, true);
  assert.match(body, /const closeReads = status !== "closed" && mayClose;/);
  assert.match(body, /useData\(closeReads \? "contacts\?limit=100" : ""\)/);
  assert.match(body, /useData\(closeReads \? `portfolios\/\$\{id\}\/closable-demands` : ""\)/);
  assert.match(body, /useData\(closeReads \? `portfolios\/\$\{id\}\/compliance-requirements\?stage=\$\{stage\}` : ""\)/);
  assert.match(body, /<p className="glass-muted">Portföyü yalnızca ilanın sorumlu danışmanı kapatabilir\.<\/p>/);
  assert.match(source, /if \(!showcaseAllowed \|\| !showcaseOpen\) return;/);
});
