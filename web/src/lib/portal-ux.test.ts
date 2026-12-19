import assert from "node:assert/strict";
import test from "node:test";

import type { OfficeMembership } from "../components/portal/office/access.ts";
import { PORTAL_UX_COPY } from "../content/portal-ux.ts";
import { NETWORK_MENU } from "./portal-network.ts";
import {
  PORTAL_SEARCH_READY,
  SEARCH_DEBOUNCE_MS,
  PROFILE_SCREEN_FIELDS,
  QUICK_ACTIONS,
  SECTION_DENIED_TEXT,
  UNVAN_CANDIDATE_FIELDS,
  appointmentLines,
  earningsDeepLink,
  greetingTitle,
  networkChrome,
  notificationBadge,
  notificationLines,
  officeBottomNav,
  officeCaption,
  menuCurrent,
  officeMenu,
  pendingWorkLabel,
  personTitle,
  officeRoleBadge,
  officeSectionDenied,
  pendingPortfolios,
  readSearchGroups,
  searchPath,
  portalLandingHref,
  reportsHubTab,
  collaborationPath,
  dashboardMeta,
  hideDashboardKpis,
  portalDocumentTitle,
  showPendingCard,
  summaryFigures,
} from "./portal-ux.ts";

const office = (role: string, extra: Partial<OfficeMembership> = {}): OfficeMembership => ({
  id: 7,
  office_name: "Lider · Bayraklı",
  role_slug: role,
  ...extra,
});

test("role badges stay Turkish labels and never raw slugs", () => {
  assert.equal(SECTION_DENIED_TEXT, "Bu sekmeye erişiminiz yok.");
  assert.equal(officeRoleBadge("owner", "tr"), "Ofis Sahibi");
  assert.equal(officeRoleBadge("manager", "tr"), "Yönetici");
  assert.equal(officeRoleBadge("office_manager", "tr"), "Ofis Yöneticisi");
  assert.equal(officeRoleBadge("agent", "tr"), "Danışman");
  assert.equal(officeRoleBadge("owner", "en"), "Office owner");
  assert.equal(officeRoleBadge("office_manager", "de"), "Büroleiter");
  for (const slug of ["owner", "manager", "office_manager", "agent"]) {
    for (const locale of ["tr", "en", "de"] as const) {
      assert.equal(officeRoleBadge(slug, locale) === slug, false);
    }
  }
  assert.equal(officeRoleBadge("franchise_admin", "tr"), "");
});

test("office menu follows role access and the mobile bar is the four work items", () => {
  const owner = officeMenu("owner", office("owner"), "tr");
  assert.deepEqual(owner.filter((entry) => entry.group === "manage").map((entry) => entry.id), ["office", "team", "permissions", "branches", "turnover", "aidat", "toplu-bildirim", "notifications", "settings"]);
  assert.equal(owner.find((entry) => entry.id === "gm-dosyalar")?.group, "work");
  assert.equal(owner.find((entry) => entry.id === "reports")?.label, "Raporlar");
  assert.equal(owner.some((entry) => entry.id === "earnings"), false);
  const portfolios = owner.find((entry) => entry.id === "portfolios");
  assert.equal(portfolios?.label, "Portföyler");
  assert.equal(portfolios?.href, "/portal/office/listings");
  assert.equal(portfolios?.bottomLabel, portfolios?.label);
  assert.equal(portfolios?.icon, "building");
  assert.equal(menuCurrent("portfolios", ["listings"]), true);
  assert.equal(menuCurrent("portfolios", ["portfolios", "9"]), true);
  assert.equal(owner.find((entry) => entry.id === "lease")?.label, PORTAL_UX_COPY.tr.lease);
  assert.equal(owner.find((entry) => entry.id === "calendar")?.label, "Etkinlik Takvimi");
  assert.equal(owner.findIndex((entry) => entry.id === "tasks"), owner.findIndex((entry) => entry.id === "calendar") + 1);
  assert.equal(owner.find((entry) => entry.id === "tasks")?.label, "Görevler");
  assert.equal(owner.find((entry) => entry.id === "tasks")?.href, "/portal/office/tasks");
  assert.equal(owner.find((entry) => entry.id === "meetings")?.label, "Görüşmeler");
  assert.equal(owner.find((entry) => entry.id === "meetings")?.href, "/portal/office/meetings");
  assert.equal(owner.find((entry) => entry.id === "activities")?.label, "Tamamlanmış Aktiviteler");
  assert.equal(owner.find((entry) => entry.id === "activities")?.href, "/portal/office/activities");
  assert.equal(owner.find((entry) => entry.id === "activities")?.icon, "chart");
  assert.equal(owner.findIndex((entry) => entry.id === "projects"), owner.findIndex((entry) => entry.id === "activities") + 1);
  assert.equal(owner.find((entry) => entry.id === "projects")?.label, "Projeler");
  assert.equal(owner.find((entry) => entry.id === "projects")?.href, "/portal/office/projects");
  assert.equal(owner.find((entry) => entry.id === "additional-services")?.label, "Ek Hizmetler");
  assert.equal(owner.find((entry) => entry.id === "additional-services")?.href, "/portal/office/additional-services");
  assert.equal(owner.find((entry) => entry.id === "presentations")?.label, "Portföy TV Sunumu");
  assert.equal(owner.find((entry) => entry.id === "presentations")?.href, "/portal/office/presentations");
  assert.equal(owner.find((entry) => entry.id === "portfolio-tasks")?.label, "Portföy Görevleri");
  assert.equal(owner.find((entry) => entry.id === "portfolio-tasks")?.href, "/portal/office/portfolio-tasks");
  assert.equal(officeMenu("owner", office("owner"), "en").find((entry) => entry.id === "projects")?.label, "Projeler");
  assert.equal(officeMenu("manager", office("manager"), "de").find((entry) => entry.id === "presentations")?.label, "Portföy TV Sunumu");
  assert.equal(countText(PORTAL_UX_COPY.tr, "Kira takvimi"), 1);
  assert.equal(countText(PORTAL_UX_COPY.en, "Lease calendar"), 1);
  assert.equal(countText(PORTAL_UX_COPY.de, "Mietkalender"), 1);
  assert.equal(JSON.stringify(PORTAL_UX_COPY).includes("Kira radarı"), false);
  assert.equal(JSON.stringify(PORTAL_UX_COPY).includes("Lease radar"), false);
  assert.deepEqual(officeBottomNav(owner).map((entry) => entry.bottomLabel), ["Özet", "Kişiler", "Portföyler", "Talepler"]);

  const agent = officeMenu("agent", office("agent"), "tr").map((entry) => entry.id);
  assert.equal(agent.includes("team"), false);
  assert.equal(agent.includes("permissions"), false);
  assert.equal(agent.includes("office"), false);
  assert.equal(agent.includes("branches"), false);
  assert.equal(agent.includes("notifications"), true);
  assert.equal(agent.includes("mesajlar"), true);
  assert.equal(agent.includes("eposta"), true);
  assert.equal(agent.includes("toplu-bildirim"), false);
  assert.equal(agent.includes("tasks"), true);
  assert.equal(agent.includes("meetings"), true);
  assert.equal(agent.includes("activities"), true);
  assert.equal(agent.includes("projects"), true);
  assert.equal(agent.includes("additional-services"), true);
  assert.equal(agent.includes("presentations"), true);
  assert.equal(agent.includes("portfolio-tasks"), true);
  assert.equal(agent.includes("earnings"), false);
  assert.equal(officeMenu("agent", office("agent"), "tr").find((entry) => entry.id === "reports")?.label, "Performansım");

  const manager = officeMenu("manager", office("manager"), "tr");
  assert.equal(manager.some((entry) => entry.id === "earnings"), false);
  assert.equal(manager.find((entry) => entry.id === "reports")?.label, "Raporlar");
  assert.equal(officeMenu("manager", office("manager", { managers_can_view_earnings: true }), "tr").some((entry) => entry.id === "reports" && entry.label === "Raporlar"), true);
  const branched = officeMenu("office_manager", office("office_manager", { branch_id: 4 }), "en").map((entry) => entry.id);
  assert.equal(branched.includes("office"), true);
  assert.equal(branched.includes("branches"), true);
  assert.equal(branched.includes("team"), true);
  assert.equal(branched.includes("projects"), true);
  assert.equal(branched.includes("portfolio-tasks"), true);
  assert.equal(officeSectionDenied(["projects"], "agent", office("agent")), false);
  assert.equal(officeSectionDenied(["additional-services"], "agent", office("agent")), false);
  assert.equal(officeSectionDenied(["presentations"], "manager", office("manager")), false);
  assert.equal(officeSectionDenied(["portfolio-tasks"], "office_manager", office("office_manager")), false);
  assert.equal(menuCurrent("projects", ["projects", "4"]), true);
  assert.equal(portalDocumentTitle(["presentations"], "tr"), "Portföy TV Sunumu - StartKey Emlak Sistemi");

  assert.equal(officeSectionDenied(["turnover"], "owner", office("owner")), false);
  assert.equal(officeSectionDenied(["turnover"], "office_manager", office("office_manager")), false);
  assert.equal(officeSectionDenied(["turnover"], "agent", office("agent")), true);
  assert.equal(officeSectionDenied(["aidat"], "owner", office("owner")), false);
  assert.equal(officeSectionDenied(["aidat"], "manager", office("manager")), false);
  assert.equal(officeSectionDenied(["aidat"], "office_manager", office("office_manager")), false);
  assert.equal(officeSectionDenied(["aidat"], "agent", office("agent")), true);
  assert.equal(officeMenu("agent", office("agent"), "tr").some((entry) => entry.id === "aidat"), false);
  assert.equal(officeSectionDenied(["toplu-bildirim"], "agent", office("agent")), true);
  assert.equal(officeSectionDenied(["toplu-bildirim"], "office_manager", office("office_manager")), false);
  assert.equal(officeSectionDenied(["mesajlar"], "agent", office("agent")), false);
  assert.equal(officeSectionDenied(["earnings"], "manager", office("manager")), true);
  assert.equal(officeSectionDenied(["reports", "earnings"], "manager", office("manager")), true);
  assert.equal(officeSectionDenied(["reports"], "manager", office("manager")), false);
  assert.equal(officeSectionDenied(["earnings"], "manager", office("manager", { managers_can_view_earnings: true })), true);
  assert.equal(officeSectionDenied(["reports", "earnings"], "owner", office("owner")), true);
  assert.equal(reportsHubTab(["reports"], "earnings", true), "reports");
  assert.equal(reportsHubTab(["reports"], "earnings", false), "reports");
  assert.equal(reportsHubTab(["reports", "earnings"], null, true), "reports");
  assert.equal(earningsDeepLink("agent"), "/portal/office/reports");
  assert.equal(earningsDeepLink("owner"), "/portal/office/reports");
  assert.equal(earningsDeepLink("office_manager"), "/portal/office/reports");
  assert.equal(pendingWorkLabel("4", "tr"), "Bekleyen işler: 4");
  assert.equal(menuCurrent("reports", ["earnings"], false), true);
  assert.equal(menuCurrent("reports", ["reports", "earnings"], false), true);
  assert.equal(menuCurrent("reports", ["earnings"], true), false);
  assert.equal(officeSectionDenied(["earnings"], "agent", office("agent")), true);
  assert.equal(officeSectionDenied(["settings", "team"], "agent", office("agent")), true);
  assert.equal(officeSectionDenied(["settings", "notifications"], "agent", office("agent")), false);
  assert.equal(officeSectionDenied(["branches"], "agent", office("agent")), true);
  assert.equal(officeSectionDenied(["contacts", "new"], "agent", office("agent")), false);
  assert.equal(PORTAL_UX_COPY.tr.denied, SECTION_DENIED_TEXT);
});

test("portal home sends office roles to the summary and network roles to the network", () => {
  assert.equal(portalLandingHref({ offices: [{ id: 3, role: "agent" }], role: "agent" }, "tr"), "/portal/office");
  assert.equal(portalLandingHref({ offices: [{ id: 3 }], role: "owner" }, "de"), "/portal/office?lang=de");
  assert.equal(portalLandingHref({ context: "network", role: "franchise_staff" }, "en"), "/portal/desk/panel?lang=en");
  assert.equal(portalLandingHref({ data: { user: { context: "network", role: "franchise_admin" } } }, null), "/portal/desk/panel");
  assert.equal(portalLandingHref({ is_admin: true, offices: [{ id: 1 }] }, "tr"), "/portal/office");
  assert.equal(portalLandingHref({ is_admin: true, offices: [{ id: 1 }] }, "tr", "1"), "/portal/desk/panel");
  assert.equal(portalLandingHref({ is_admin: true, offices: [] }, "tr"), "/portal/desk/panel");
});

test("network chrome stays the three read-only items", () => {
  const chrome = networkChrome();
  assert.deepEqual(chrome.sections, ["summary", "offices", "consultants"]);
  assert.deepEqual(chrome.sections, NETWORK_MENU.map((entry) => entry.section));
  assert.equal(chrome.sections.length, 3);
  assert.equal(chrome.officeSelector, false);
  assert.deepEqual(chrome.quickActions, []);
  assert.deepEqual(chrome.writes, []);
  assert.deepEqual(QUICK_ACTIONS.map((entry) => entry.href), [
    "/portal/office/portfolios/new",
    "/portal/office/contacts/new",
    "/portal/office/demands/new",
    "/portal/office/calendar",
  ]);
  assert.equal(PORTAL_SEARCH_READY, false);
  assert.equal(SEARCH_DEBOUNCE_MS, 300);
  assert.equal(searchPath("a"), null);
  assert.equal(searchPath(` ${"k".repeat(121)} `), null);
  assert.equal(searchPath("  Kadıköy "), "global-search?q=Kad%C4%B1k%C3%B6y&limit=8");
  assert.deepEqual(readSearchGroups({
    data: {
      portfolios: [{ id: 1, title: "Bornova" }],
      demands: [{ id: 2, name: "Kiralık" }],
      contacts: [{ id: 3, full_name: "Mehmet K." }],
    },
  }), {
    portfolios: [{ id: "1", title: "Bornova" }],
    demands: [{ id: "2", title: "Kiralık" }],
    contacts: [{ id: "3", title: "Mehmet K." }],
  });
});

test("greeting and office line drop an empty title instead of leaving a dash", () => {
  assert.equal(greetingTitle(9, "Ayşe", "tr"), "Günaydın, Ayşe");
  assert.equal(greetingTitle(13, "Ayşe", "tr"), "İyi günler, Ayşe");
  assert.equal(greetingTitle(19, "Ayşe", "tr"), "İyi akşamlar, Ayşe");
  assert.equal(greetingTitle(8, "", "tr"), "Günaydın");
  assert.equal(greetingTitle(8, "Ada", "en"), "Good morning, Ada");
  assert.equal(greetingTitle(20, "Ada", "de"), "Guten Abend, Ada");
  assert.equal(officeCaption("Lider · Bayraklı", "Broker", "tr"), "Lider · Bayraklı ofisi");
  assert.equal(officeCaption("Lider · Bayraklı", "Lider", "tr"), "Lider · Lider · Bayraklı ofisi");
  assert.equal(officeCaption("Lider · Bayraklı", "", "tr"), "Lider · Bayraklı ofisi");
  assert.equal(officeCaption("Lider · Bayraklı", " - ", "tr"), "Lider · Bayraklı ofisi");
  assert.equal(officeCaption("", "", "en"), "");
  assert.equal(officeCaption("Kadıköy", "owner", "tr"), "Kadıköy ofisi");
  assert.equal(officeCaption("Kadıköy", "office-manager", "en"), "Kadıköy office");
  assert.equal(officeCaption("Kadıköy", "AGENT", "de"), "Büro Kadıköy");
  assert.equal(personTitle({ title: "Gayrimenkul Danışmanı" }), "");
  assert.equal(personTitle({ title: "Broker" }), "");
  assert.equal(personTitle({ job_title: "Lider" }), "");
  assert.equal(personTitle({ position_name: "Lider" }), "");
  assert.equal(personTitle({ unvan: "Lider" }), "");
  for (const field of UNVAN_CANDIDATE_FIELDS) {
    assert.equal((PROFILE_SCREEN_FIELDS as readonly string[]).includes(field), false);
  }
});

test("summary figures use numbers only and hide manager earnings without the flag", () => {
  const stats = {
    portfolios: { active: 102, added_this_month: 6 },
    matches: { last_7_days: 11 },
    financials: { income: 186400 },
    closings: { this_month: 3 },
  };
  const shown = summaryFigures(stats, { counts: { activations: 4, closings: 0 } }, true);
  assert.equal(shown.active, 102);
  assert.equal(shown.activeDelta, 6);
  assert.equal(shown.pending, 4);
  assert.equal(shown.matches, 11);
  assert.equal(shown.matchesAreWeek, true);
  assert.equal(shown.earnings, null);
  assert.equal(shown.closings, 3);
  const hidden = summaryFigures(stats, null, false);
  assert.equal(hidden.earnings, null);
  assert.equal(hidden.closings, 3);
  const contract = summaryFigures({
    scope: "office",
    portfolios: { active: 4 },
    new_matches_last_7_days: null,
    portfolios_added_this_month: null,
    closings_this_month: null,
    earnings_this_month: null,
  }, null, true);
  assert.equal(contract.active, 4);
  assert.equal(contract.activeDelta, null);
  assert.equal(contract.matches, null);
  assert.equal(contract.earnings, null);
  assert.equal(contract.closings, null);
  const mine = summaryFigures({
    scope: "mine",
    new_matches_last_7_days: 1,
    portfolios_added_this_month: 2,
    closings_this_month: 0,
    earnings_this_month: 10,
  }, null, true);
  assert.equal(mine.matches, 1);
  assert.equal(mine.matchesAreWeek, true);
  assert.equal(mine.activeDelta, 2);
  assert.equal(mine.closings, 0);
  assert.equal(mine.earnings, null);
  assert.equal(summaryFigures({ earnings_this_month: 50 }, null, false).earnings, null);
  const empty = summaryFigures(null, { unexpected: { raw: true } }, true);
  assert.deepEqual(empty, {
    active: 0,
    activeDelta: null,
    pending: 0,
    matches: 0,
    matchesAreWeek: false,
    earnings: null,
    closings: 0,
  });
  assert.deepEqual(pendingPortfolios({ pending_activations: [{ id: 9, title: "Bornova 2+1", agent_name: "Mehmet K." }] }), [
    { id: "9", title: "Bornova 2+1", meta: "Mehmet K." },
  ]);
  assert.deepEqual(pendingPortfolios({ status: "pending", data: { raw: true } }), []);
  const day = new Date("2026-10-26T12:00:00");
  assert.deepEqual(appointmentLines({
    appointments: [
      { id: 1, title: "Yer gösterme", starts_at: "2026-10-26T10:30:00", contact_name: "Mehmet K." },
      { id: 2, title: "Yarın", starts_at: "2026-10-27T10:30:00" },
    ],
  }, day, "tr").map((line) => line.title), ["Yer gösterme"]);
  assert.equal(notificationBadge({ unread_count: 3, data: [{ id: 1 }] }), 3);
  assert.deepEqual(notificationLines({ notifications: [{ id: 1, title: "Portföy onay bekliyor" }] }), [
    { id: "1", title: "Portföy onay bekliyor", meta: "", href: "" },
  ]);
  assert.deepEqual(notificationLines({
    unread_count: 1,
    data: [{
      id: 4,
      title: "Portföy onay bekliyor",
      body: "Bornova 2+1",
      type: "demand_match",
      read_at: null,
      created_at: "2026-10-26T10:00:00",
      link: "/portal/office/portfolios/9",
    }],
  }), [{
    id: "4",
    title: "Portföy onay bekliyor",
    meta: "Bornova 2+1",
    href: "/portal/office/portfolios/9",
  }]);
  assert.equal(JSON.stringify(empty).includes("unexpected"), false);
  const meta = dashboardMeta({ data: { scope: "office", role: "owner", portfolios: { active: 1 } } });
  assert.deepEqual(meta, { scope: "office", role: "owner" });
  assert.equal(showPendingCard(meta, "owner", false), true);
  assert.equal(showPendingCard(dashboardMeta({ data: { scope: "mine", role: "agent" } }), "owner", false), false);
  assert.equal(showPendingCard({ scope: "", role: "" }, "agent", false), false);
  assert.equal(showPendingCard({ scope: "office", role: "owner" }, "owner", true), false);
  assert.equal(hideDashboardKpis(false, true, true), false);
  assert.equal(hideDashboardKpis(true, true, false), false);
  assert.equal(hideDashboardKpis(true, true, true), true);
  assert.equal(hideDashboardKpis(true, false, true), false);
  assert.equal(portalDocumentTitle([], "tr"), "Özet - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["portfolios"], "tr"), "Portföyler - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["listings", "1"], "tr"), "Portföyler - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["demands"], "tr"), "Talepler - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["tasks"], "tr"), "Görevler - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["meetings"], "en"), "Meetings - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["activities"], "de"), "Abgeschlossene Aktivitäten - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["settings", "office"], "en"), "Office settings - StartKey Emlak Sistemi");
  assert.equal(portalDocumentTitle(["earnings"], "de").startsWith("Giriş"), false);
  assert.equal(collaborationPath("in"), "collaboration-requests?direction=in");
  assert.equal(collaborationPath("out"), "collaboration-requests?direction=out");
});

function countText(value: unknown, needle: string): number {
  if (typeof value === "string") return value.includes(needle) ? 1 : 0;
  if (!value || typeof value !== "object") return 0;
  return Object.values(value).reduce<number>((sum, item) => sum + countText(item, needle), 0);
}
