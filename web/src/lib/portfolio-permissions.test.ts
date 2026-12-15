import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  PORTFOLIO_DENIED,
  portfolioAccessDenied,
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
  assert.equal(canShareShowcase(row, 8, true), true);
  assert.equal(SHOWCASE_DENIED, "Vitrin bağlantısı oluşturma yetkiniz yok.");
});

test("an office owner may share and close another member's listing in the same office", () => {
  const row = { created_by: 7, office_id: 3 };
  const ownerA = { role: "owner", officeId: 3 };
  const ownerB = { role: "owner", officeId: 3 };
  assert.equal(canShareShowcase(row, 8, false, ownerA), true);
  assert.equal(canClosePortfolio(row, 8, false, ownerA), true);
  assert.equal(canShareShowcase(row, 9, false, ownerB), true);
  assert.equal(canClosePortfolio(row, 9, false, ownerB), true);
  assert.equal(canShareShowcase(row, 7, false, { role: "agent", officeId: 3 }), true);
  assert.equal(canClosePortfolio(row, 7, false, { role: "agent", officeId: 3 }), true);
  assert.equal(canShareShowcase(row, 8, true, { role: "agent", officeId: 3 }), true);
  assert.equal(canClosePortfolio(row, 8, true, { role: "agent", officeId: 3 }), true);
  assert.equal(canShareShowcase({}, 8, false, { role: "manager", officeId: 3 }), true);
  assert.equal(canClosePortfolio({}, 8, false, { role: "agent", officeId: 3 }), true);
  assert.equal(canShareShowcase(row, 8, false, { role: "manager", officeId: 3 }), false);
  assert.equal(canClosePortfolio(row, 8, false, { role: "manager", officeId: 3 }), false);
  assert.equal(canShareShowcase(row, 8, false, { role: "office_manager", officeId: 3 }), false);
  assert.equal(canClosePortfolio(row, 8, false, { role: "office_manager", officeId: 3 }), false);
  assert.equal(canShareShowcase(row, 8, false, { role: "agent", officeId: 3 }), false);
  assert.equal(canClosePortfolio(row, 8, false, { role: "agent", officeId: 3 }), false);
  assert.equal(canShareShowcase(row, 8, false, { role: "owner", officeId: 4 }), false);
  assert.equal(canClosePortfolio(row, 8, false, { role: "owner", officeId: 4 }), false);
  assert.equal(canShareShowcase({ created_by: 7 }, 8, false, { role: "owner", officeId: 3 }), true);
  assert.equal(canClosePortfolio({ created_by: 7 }, 8, false, { role: "owner" }), true);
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
  assert.match(body, /<p className="glass-muted">Portföyü yalnızca ilanın danışmanı veya ofis sahibi kapatabilir\.<\/p>/);
  assert.match(source, /if \(!showcaseAllowed \|\| !showcaseOpen\) return;/);
});

test("portfolio detail shows the denied screen only after a 403 or 404 load with no portfolio", () => {
  assert.equal(portfolioAccessDenied(true, 404, null), true);
  assert.equal(portfolioAccessDenied(true, 403, null), true);
  assert.equal(portfolioAccessDenied(true, 404, undefined), true);
  assert.equal(portfolioAccessDenied(true, 500, null), false);
  assert.equal(portfolioAccessDenied(true, 0, null), false);
  assert.equal(portfolioAccessDenied(false, 404, null), false);
  assert.equal(portfolioAccessDenied(true, 404, { id: 1 }), false);
  assert.equal(PORTFOLIO_DENIED, "Bu portföye erişim yetkiniz yok veya portföy bulunamadı.");
});

test("denied portfolio screen renders no action buttons", () => {
  const source = readFileSync(new URL("../components/portal/office/work.tsx", import.meta.url), "utf8");
  const start = source.indexOf("if (denied) {");
  const end = source.indexOf("return (", start + 1);
  const block = source.slice(start, source.indexOf("\n  }\n", start));
  assert.equal(start > 0, true);
  assert.equal(end > start, true);
  assert.equal(block.includes("<button"), false);
  assert.equal(block.includes("ConfirmButton"), false);
  assert.equal(block.includes("PortfolioCompletion"), false);
  assert.match(block, /Portföylere dön/);
  assert.match(source, /canShareShowcase\(portfolio \?\? \{\}, userId, isSuperAdmin,/);
  assert.match(source, /canClosePortfolio\(portfolio, userId, isSuperAdmin,/);
});

test("only the Reonix super admin flag grants every office", () => {
  const app = readFileSync(new URL("../components/portal/office/OfficeApp.tsx", import.meta.url), "utf8");
  assert.match(app, /isSuperAdmin: isRecord\(me\.user\) && me\.user\.system_access === "admin"/);
});
