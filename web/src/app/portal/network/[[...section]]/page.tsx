import { redirect } from "next/navigation";

import { deskPathFromNetworkParts } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";

export const dynamic = "force-dynamic";

export default async function NetworkPage({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { section } = await params;
  const query = await searchParams;
  let path = deskPathFromNetworkParts(section ?? []);
  const q = typeof query.q === "string" ? query.q : "";
  const lang = typeof query.lang === "string" ? query.lang : null;
  if (q && (path.includes("/ofisler") || path.includes("/danismanlar"))) {
    path += (path.includes("?") ? "&" : "?") + `q=${encodeURIComponent(q)}`;
  }
  redirect(withLang(path, lang));
}
