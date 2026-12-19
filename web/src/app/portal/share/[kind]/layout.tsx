import type { Metadata } from "next";
import type { ReactNode } from "react";

import { shareDocumentTitle } from "@/lib/share-page";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kind: string }>;
}): Promise<Metadata> {
  const { kind } = await params;
  return { title: { absolute: shareDocumentTitle(kind) } };
}

export default function ShareKindLayout({ children }: { children: ReactNode }) {
  return children;
}
