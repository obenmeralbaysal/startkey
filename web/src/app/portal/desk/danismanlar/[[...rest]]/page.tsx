import { permanentRedirect } from "next/navigation";

import { legacyConsultantsTarget } from "@/components/portal/desk/ekip/routes";

export const dynamic = "force-dynamic";

export default async function LegacyConsultantsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  permanentRedirect(legacyConsultantsTarget(query));
}
