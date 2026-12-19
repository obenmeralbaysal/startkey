/**
 * HQ desk extension contract (P1–P15).
 * New section: append ONE object at the end of DESK_SECTION_DEFS (trailing comma)
 * and ONE line in `components/portal/desk/screens.tsx` DESK_SCREENS.
 * New office tab: append ONE object at the end of OFFICE_TAB_DEFS
 * and ONE line in `components/portal/desk/office/tabs.tsx`.
 * Do not reorder existing entries. Own files live under `desk/<paket>/` or `desk/office/`.
 *
 * `sub`:
 * - "none" — `/portal/desk/<section>`; extra segments parse as null.
 *   `panel` keeps its historical behaviour and ignores extra segments.
 *   Optional `tabs` accepts one known segment and the menu path uses the first tab.
 * - "office-id" — optional numeric id (`/portal/desk/<section>/:id`).
 * - "office-id-tab" — optional numeric id and office tab.
 * - "id-or-tab" — optional numeric id, or one named `pathTabs` segment and no third segment.
 *   The default path is the section root. `pathTabs` is not the office-tab list and
 *   does not make the first tab the default URL.
 *
 * `aliases` feed the legacy hash map (`#danisman` → basvurular, `#paket` → ofisler, `#danismanlar` → ekip).
 * `danisman`, `paket`, `danismanlar` and `consultants` are hash-only: they are not URL path aliases.
 */

export const BASVURULAR_CONSULTANT_TAB = "danisman-basvurulari" as const;

export type DeskMenuIcon = "chart" | "inbox" | "grid" | "people" | "tag" | "wallet" | "receipt";

export type DeskSectionDef = {
  readonly section: string;
  readonly label: string;
  readonly icon: DeskMenuIcon;
  readonly adminOnly: boolean;
  readonly aliases: readonly string[];
  readonly sub: "none" | "office-id" | "office-id-tab" | "id-or-tab";
  /** Second-segment names for `sub: "id-or-tab"`. Omitted on every other mode. */
  readonly pathTabs?: readonly string[];
  /** Known second segments for a `sub: "none"` section whose menu path uses the first tab. */
  readonly tabs?: readonly string[];
};

export const DESK_SECTION_DEFS = [
  { section: "panel", label: "Panel", icon: "chart", adminOnly: false, aliases: ["panel"], sub: "none" },
  { section: "basvurular", label: "Başvurular", icon: "inbox", adminOnly: false, aliases: ["basvurular", "basvuru", "danisman"], sub: "id-or-tab", pathTabs: [BASVURULAR_CONSULTANT_TAB] },
  { section: "ofisler", label: "Ofisler", icon: "grid", adminOnly: false, aliases: ["ofisler", "ofis", "paket"], sub: "office-id-tab" },
  { section: "ekip", label: "Ekip Yönetimi", icon: "people", adminOnly: true, aliases: ["danismanlar", "consultants"], sub: "none", tabs: ["kullanicilar", "portfoy-aktarimi", "unvanlar", "roller"] },
  { section: "bolgeler", label: "Ofis/Bölge Yönetimi", icon: "grid", adminOnly: true, aliases: [], sub: "none" },
  { section: "portfoyler", label: "Portföyler", icon: "tag", adminOnly: true, aliases: [], sub: "none" },
  { section: "talepler", label: "Marka Talepleri", icon: "inbox", adminOnly: true, aliases: [], sub: "none" },
  { section: "bildirimler", label: "Toplu Bildirim", icon: "inbox", adminOnly: true, aliases: [], sub: "none" },
  { section: "mesajlar", label: "Mesajlar", icon: "people", adminOnly: false, aliases: [], sub: "none" },
  { section: "eposta", label: "E-Posta", icon: "tag", adminOnly: false, aliases: [], sub: "none" },
  { section: "entegrasyon", label: "Entegrasyon Takip", icon: "grid", adminOnly: false, aliases: [], sub: "none" },
  { section: "egitim", label: "Eğitim/Seminer", icon: "people", adminOnly: false, aliases: [], sub: "none" },
  { section: "oduller", label: "Ödüller", icon: "tag", adminOnly: false, aliases: [], sub: "none" },
  { section: "kulupler", label: "Kulüpler", icon: "grid", adminOnly: false, aliases: [], sub: "none" },
  { section: "raporlar", label: "Raporlar", icon: "chart", adminOnly: true, aliases: ["raporlar", "rapor"], sub: "none" },
  { section: "finans", label: "Finans", icon: "wallet", adminOnly: true, aliases: [], sub: "none" },
  { section: "aidat", label: "Aidat", icon: "receipt", adminOnly: true, aliases: [], sub: "office-id" },
  { section: "gelen-kutusu", label: "Gelen Kutusu", icon: "inbox", adminOnly: true, aliases: [], sub: "none" },
  { section: "yorumlar", label: "Danışman Müşteri Yorumları", icon: "tag", adminOnly: true, aliases: [], sub: "none" },
  { section: "website", label: "Website Yönetimi", icon: "grid", adminOnly: true, aliases: [], sub: "id-or-tab", pathTabs: ["menuler", "icerik-sayfalari", "haberler", "anasayfa-duzeni", "slider", "seo", "sss", "iletisim", "sosyal-medya", "analitik", "yasal-metinler", "footer", "popup", "gm-dosyalar", "gm-ekibimiz", "website-yorumlari", "basari-listeleri"] },
] as const satisfies readonly DeskSectionDef[];

export type DeskSection = (typeof DESK_SECTION_DEFS)[number]["section"];

export const DESK_SECTIONS: readonly DeskSection[] = DESK_SECTION_DEFS.map((def) => def.section);

export const OFFICE_TAB_DEFS = [
  { id: "genel", label: "Genel bilgi" },
  { id: "danismanlar", label: "Danışmanlar" },
  { id: "gorseller", label: "Görseller" },
  { id: "paket", label: "Paket-limit" },
  { id: "aidat", label: "Aidat" },
] as const;

export type OfficeTab = (typeof OFFICE_TAB_DEFS)[number]["id"];

export const OFFICE_TABS: readonly OfficeTab[] = OFFICE_TAB_DEFS.map((tab) => tab.id);

/** Hash-only aliases. They redirect old anchors and do not parse as path segments. */
const HASH_ONLY_ALIASES = new Set(["danisman", "paket", "danismanlar", "consultants"]);

/**
 * Sections that historically ignore extra path segments.
 * New `sub: "none"` sections reject extras instead.
 */
const IGNORE_EXTRA_SECTIONS = new Set(["panel"]);

export type ParsedDeskParts = {
  section: string;
  officeId: string | null;
  officeTab: string | null;
  /** Set only for an `id-or-tab` named segment. Never an office tab. */
  namedTab?: string;
};

export function hashSection(defs: readonly DeskSectionDef[], key: string): string {
  const token = key.toLowerCase();
  for (const def of defs) {
    if (def.aliases.includes(token)) return def.section;
  }
  return "panel";
}

export const HASH_TO_SECTION: Readonly<Record<string, DeskSection>> = Object.fromEntries(
  DESK_SECTION_DEFS.flatMap((def) => def.aliases.map((alias) => [alias, def.section] as const)),
);

export function deskPathWith(
  defs: readonly DeskSectionDef[],
  section: string,
  officeId?: string | number | null,
  officeTab?: string | null,
): string {
  const def = defs.find((item) => item.section === section);
  const id = officeId != null && String(officeId) !== "" ? String(officeId) : "";
  if (def?.sub === "office-id-tab" && id) {
    const base = `/portal/desk/${section}/${encodeURIComponent(id)}`;
    if (officeTab && officeTab !== "genel") return `${base}/${officeTab}`;
    return base;
  }
  if (def?.sub === "office-id" && id) {
    return `/portal/desk/${section}/${encodeURIComponent(id)}`;
  }
  if (def?.sub === "id-or-tab") {
    if (id && /^\d+$/.test(id)) return `/portal/desk/${section}/${encodeURIComponent(id)}`;
    if (officeTab && (def.pathTabs ?? []).includes(officeTab)) return `/portal/desk/${section}/${officeTab}`;
    return `/portal/desk/${section}`;
  }
  if (def?.tabs && def.tabs.length > 0) {
    return `/portal/desk/${section}/${def.tabs[0]}`;
  }
  return `/portal/desk/${section}`;
}

export function parseDeskPartsWith(
  defs: readonly DeskSectionDef[],
  parts: string[] | undefined,
  tabs: readonly string[] = OFFICE_TABS,
): ParsedDeskParts | null {
  const list = parts ?? [];
  const first = (list[0] ?? "panel").toLowerCase();
  const def = defs.find((item) => item.section === first || item.aliases.some((alias) => alias === first && !HASH_ONLY_ALIASES.has(alias)));
  if (!def) return null;
  if (def.sub === "none") {
    const extra = (list[1] ?? "").toLowerCase();
    if (extra !== "") {
      const tabs = def.tabs ?? [];
      if (tabs.includes(extra) && (list[2] ?? "") === "") {
        return { section: def.section, officeId: null, officeTab: null };
      }
      if (!IGNORE_EXTRA_SECTIONS.has(def.section)) return null;
    }
    return { section: def.section, officeId: null, officeTab: null };
  }
  if (def.sub === "office-id") {
    const raw = list[1] ?? "";
    const officeId = /^\d+$/.test(raw) ? raw : null;
    if (raw && officeId === null) return null;
    if (list[2]) return null;
    return { section: def.section, officeId, officeTab: null };
  }
  if (def.sub === "id-or-tab") {
    const raw = list[1] ?? "";
    if (list[2]) return null;
    if (raw === "") return { section: def.section, officeId: null, officeTab: null };
    if (/^\d+$/.test(raw)) return { section: def.section, officeId: raw, officeTab: null };
    const named = raw.toLowerCase();
    if ((def.pathTabs ?? []).includes(named)) {
      return { section: def.section, officeId: null, officeTab: null, namedTab: named };
    }
    return null;
  }
  const raw = list[1] ?? "";
  const officeId = /^\d+$/.test(raw) ? raw : null;
  if (raw && officeId === null) return null;
  const tabRaw = (list[2] ?? "genel").toLowerCase();
  if (officeId && list[2] && !tabs.includes(tabRaw)) return null;
  if (list[3]) return null;
  return { section: def.section, officeId, officeTab: officeId ? (tabs.includes(tabRaw) ? tabRaw : "genel") : null };
}
