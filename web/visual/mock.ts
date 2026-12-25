import type { Page, Route } from "@playwright/test";

/** Tümü uydurma veri. Gerçek kişi, telefon veya adres eklemeyin. */
const user = { id: 3, first_name: "Ada", last_name: "Deneme", email: "ada@ornek.test" };
const office = { id: 7, office_id: 7, name: "Startkey Örnek", office_name: "Startkey Örnek", role: "owner", role_slug: "owner" };
const people = [
  { id: 11, first_name: "Örnek", last_name: "Müşteri", phone: "0555 000 00 11", email: "ornek@ornek.test", type: "buyer", created_at: "2026-12-20T09:00:00Z" },
  { id: 12, first_name: "Deneme", last_name: "Alıcı", phone: "0555 000 00 12", email: "", type: "seller", created_at: "2026-12-18T09:00:00Z" },
];

const portfolio = (id: number, title: string, price: string, status: string, type = "sale") => ({
  id, title, price, status, type, office_id: 7, created_by: 3, currency: "TRY", portfolio_code: `SK-${id}`,
  province: "İstanbul", district: "Kadıköy", neighborhood: "Caferağa", city_id: 34, district_id: 340, neighborhood_id: 3400,
  category_breadcrumb: ["Konut", "Satılık", "Daire"], creator: { id: 3, first_name: "Ada", last_name: "Deneme" },
  contact: { ...people[0], is_masked: false }, contact_id: 11, media: [], attributes: [], visits: [], seekers: [], external_listings: [],
  created_at: "2026-11-02T09:00:00Z", activated_at: "2026-11-10T09:00:00Z", active_duration_days: 45,
});
const portfolios = [
  portfolio(101, "Örnek deniz manzaralı 3+1 daire", "8250000.00", "active"),
  portfolio(102, "Örnek bahçeli villa", "24900000.00", "prospect"),
  portfolio(103, "Örnek merkezi ofis", "45000.00", "closed", "rent"),
];
const demand = {
  id: 900, type: "sale", status: "active", contact_id: 12, contact: people[1], category_ids: [2], categories: [{ id: 2, name: "Daire" }],
  locations: [{ city_id: 34, district_id: 340, neighborhood_id: 3400, city_name: "İstanbul", district_name: "Kadıköy", neighborhood_name: "Caferağa" }],
  min_price: "5000000.00", max_price: "8000000.00", min_size: 80, max_size: null, notes: "Örnek not", assigned_to: user, demand_attributes: [], created_at: "2026-12-20T09:00:00Z",
};
const tree = [{ id: 1, name: "Konut", children: [{ id: 2, name: "Daire", children: [] }, { id: 3, name: "Villa", children: [] }] }];

const teamUser = (id: number, first: string, last: string, title: string) => ({
  user_id: id, office_id: 7, office_name: "Startkey Örnek", first_name: first, last_name: last, email: `kisi${id}@ornek.test`, phone: `0555 000 00 ${id}`,
  role: "agent", role_id: 4, title_id: 1, title_name: title, ttbs_no: "", myk_no: "", status: "active", portfolio_count: id, can_publish_without_approval: false, has_photo: false,
});
const report = {
  columns: [{ key: "office", label: "Ofis", type: "text" }, { key: "count", label: "İşlem", type: "number" }, { key: "amount", label: "Ciro", type: "money" }],
  rows: [{ office: "Startkey Örnek", count: 4, amount: 1250000 }, { office: "Startkey Deneme", count: 2, amount: 640000 }],
  totals: { count: 6, amount: 1890000 }, meta: { total: 120, page: 1, per_page: 50, last_page: 3 },
};

function answer(path: string, desk: boolean): unknown {
  const list = (data: unknown[], extra = {}) => ({ data, meta: { total: data.length, page: 1, current_page: 1, last_page: 1, per_page: 20, total_pages: 1, ...extra } });
  const account = desk ? { ...user, is_admin: true, role: "admin", system_access: "admin", offices: [] } : { ...user, offices: [office] };
  if (path.endsWith("/portal/session")) return { data: { user: account } };
  if (/\/me$/.test(path)) return desk ? { user: account, offices: [] } : { user: { id: 3, office_id: 7 }, offices: [office] };
  if (path.endsWith("/hq/users")) return list([teamUser(21, "Örnek", "Danışman", "Danışman"), teamUser(22, "Deneme", "Danışman", "Kıdemli danışman")], { total: 45, total_pages: 3, last_page: 3 });
  if (path.includes("/desk/reports/")) return { data: report };
  if (/\/portfolios\/101$/.test(path)) return { data: portfolios[0] };
  if (/\/portfolios(\/(my|office))?$/.test(path)) return list(portfolios);
  if (/\/demands\/900$/.test(path)) return { data: demand };
  if (/\/demands$/.test(path)) return list([demand]);
  if (/\/contacts$/.test(path)) return list(people);
  if (path.endsWith("/categories/tree")) return tree;
  if (path.endsWith("/locations/cities")) return { data: [{ id: 6, name: "Ankara" }, { id: 34, name: "İstanbul" }] };
  if (path.endsWith("/locations/districts")) return { data: [{ id: 340, name: "Kadıköy" }] };
  if (path.endsWith("/locations/neighborhoods")) return { data: [{ id: 3400, name: "Caferağa" }] };
  if (path.endsWith("/collaboration-requests")) return list([{ id: 1, title: "Örnek iş birliği talebi", status: "pending", office_name: "Startkey Deneme" }]);
  return { data: [] };
}

export async function mockPortal(page: Page, { desk = false, signedIn = true } = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00+03:00"));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, (route) => route.abort());
  await page.route("**/api/v1/**", (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    return signedIn ? json(200, answer(path, desk)) : json(401, { message: "Oturum yok." });
  });
  return errors;
}
