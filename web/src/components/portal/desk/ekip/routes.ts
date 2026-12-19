import { withLang } from "../../../../lib/portal-ux.ts";

export const EKIP_TABS = ["kullanicilar", "portfoy-aktarimi", "unvanlar", "roller"] as const;

export type EkipTab = (typeof EKIP_TABS)[number];

const USER_KEYS = ["q", "role", "status", "page"] as const;

export type EkipQuery = URLSearchParams | Record<string, string | string[] | undefined | null>;

function isSearchParams(value: EkipQuery): value is URLSearchParams {
  return typeof (value as URLSearchParams).forEach === "function" && typeof (value as URLSearchParams).get === "function";
}

export function toSearchParams(input: EkipQuery): URLSearchParams {
  if (isSearchParams(input)) {
    const next = new URLSearchParams();
    input.forEach((value, key) => {
      next.append(key, value);
    });
    return next;
  }
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string") next.append(key, value);
    else if (Array.isArray(value)) {
      for (const item of value) next.append(key, item);
    }
  }
  return next;
}

export function ekipTabFromPath(pathname: string): EkipTab {
  const path = pathname.split("?")[0] ?? "";
  const parts = path.split("/").filter(Boolean);
  const index = parts.lastIndexOf("ekip");
  const raw = (index >= 0 ? parts[index + 1] : "")?.toLowerCase() ?? "";
  if ((EKIP_TABS as readonly string[]).includes(raw)) return raw as EkipTab;
  return "kullanicilar";
}

export function ekipNeedsDefaultTab(pathname: string): boolean {
  const path = pathname.split("?")[0] ?? "";
  const parts = path.split("/").filter(Boolean);
  const index = parts.lastIndexOf("ekip");
  if (index < 0) return false;
  return (parts[index + 1] ?? "") === "";
}

export function ekipHref(tab: EkipTab, params: EkipQuery): string {
  const source = toSearchParams(params);
  const lang = source.get("lang");
  const next = new URLSearchParams();
  const officeId = source.get("office_id");
  if (officeId) next.set("office_id", officeId);
  if (tab === "kullanicilar") {
    for (const key of USER_KEYS) {
      const value = source.get(key);
      if (value) next.set(key, value);
    }
  }
  if (tab === "portfoy-aktarimi") {
    const fromUserId = source.get("from_user_id");
    if (fromUserId) next.set("from_user_id", fromUserId);
  }
  const query = next.toString();
  return withLang(`/portal/desk/ekip/${tab}${query ? `?${query}` : ""}`, lang);
}

/** Permanent redirect target. Every query parameter is kept, including lang. */
export function legacyConsultantsTarget(searchParams: EkipQuery): string {
  const query = toSearchParams(searchParams).toString();
  return `/portal/desk/ekip/kullanicilar${query ? `?${query}` : ""}`;
}
