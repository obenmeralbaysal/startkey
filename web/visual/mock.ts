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
const photo = (color: string) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="' + color + '"/><path d="M6 20 20 9l14 11z" fill="#7a3b2e"/><rect x="9" y="20" width="22" height="14" fill="#f5efe4"/></svg>');
/** Liste satırları: her rozet, uyarı ve eylem en az bir kartta görünür. */
const listed = [
  { ...portfolios[0], media: [{ id: 1, type: "image", url: photo("#9db4d6"), is_showcase: true }, { id: 2, type: "image", url: photo("#c9b48f") }], is_listed: true, publish_channels: { web: { status: "published" } }, remaining_days: 74, eids_status: "active", office_demand_matches_count: 3, seekers_count: 2, appointments_count: 1, latitude: 40.98, longitude: 29.02 },
  { ...portfolios[1], completeness: { next_stage: "active", is_ready: false, missing_labels: ["Tapu durumu", "Brüt metrekare"] }, remaining_days: 5, eids_status: "active", active_duration_days: 12 },
  { ...portfolio(104, "Örnek kiralık dükkan", "38000.00", "incomplete_data", "rent"), activation_errors: [{ label: "Mahalle" }, { label: "Bina yaşı" }], source_listing_id: "1190000104", active_duration_days: 9 },
  { ...portfolio(105, "Örnek imarlı arsa", "12750000.00", "pending_activation_approval"), created_by: 4, creator: { id: 4, first_name: "Deniz", last_name: "Deneme" }, contact: { id: 13, first_name: "Ö", last_name: "K", is_masked: true }, active_duration_days: 3 },
  { ...portfolio(106, "Örnek ikiz villa", "31500000.00", "revisions_requested"), rejection_reason: "Tapu fotoğrafı okunmuyor.", compliance_stage: "activate", active_duration_days: 20 },
  { ...portfolios[2], display_price: "42500.00", price_is_realized: true },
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
const portfolioReport = {
  columns: [["id", "No", "number"], ["office_name", "Ofis", "text"], ["consultant_name", "Danışman", "text"], ["title", "Başlık", "text"], ["listing_type", "İlan Tipi", "text"], ["category", "Kategori", "text"], ["city", "İl", "text"], ["district", "İlçe", "text"], ["price", "Fiyat", "money"], ["m2", "m²", "number"], ["status", "Durum", "text"], ["created_at", "Kayıt Tarihi", "date"]].map(([key, label, type]) => ({ key, label, type })),
  rows: [
    { id: 3193, office_name: "Startkey Örnek", consultant_name: "Ada Deneme", title: "Örnek deniz manzaralı, geniş balkonlu 3+1 daire", listing_type: "Satılık", category: "Daire", city: "İstanbul", district: "Kadıköy", price: 24900000, m2: 145, status: "Aktif", created_at: "2026-12-20" },
    { id: 3243, office_name: "Startkey Deneme", consultant_name: "Deniz Deneme", title: "Merkezi konumda kiralık dükkan", listing_type: "Kiralık", category: "Dükkan ve mağaza", city: "Kahramanmaraş", district: "Dulkadiroğlu", price: 45000, m2: 80, status: "Aktivasyon onayı bekliyor", created_at: "2026-11-02" },
  ],
  totals: { count: 2 }, meta: { total: 2, page: 1, per_page: 50, last_page: 1 },
};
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
  if (path.endsWith("/desk/reports/portfoy")) return { data: portfolioReport };
  if (path.includes("/desk/reports/")) return { data: report };
  if (/\/portfolios\/101$/.test(path)) return { data: portfolios[0] };
  if (/\/portfolios(\/(my|office))?$/.test(path)) return { ...list(listed), pagination: { current_page: 1, per_page: 20, total_items: listed.length, total_pages: 1 }, meta: { status_counts: { prospect: 4, active: 1, closed: 1 } } };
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
