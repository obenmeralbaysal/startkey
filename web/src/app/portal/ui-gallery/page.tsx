import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { UiGallery } from "./gallery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ortak parçalar - Startkey", robots: { index: false, follow: false } };

/** Ortak bileşenlerin örnek sayfası. Yalnız UI_GALLERY=1 ile başlatılan sunucuda açılır; TEST ve canlıda 404 döner. */
export default async function UiGalleryPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (process.env.UI_GALLERY !== "1") notFound();
  const { lang } = await searchParams;
  return <UiGallery locale={lang === "en" || lang === "de" ? lang : "tr"} />;
}
