const LISTING_LABEL = "Profesyonellerimiz";

type ListingTrail = { href: string | null; label: string };

type ListingCopy = {
  kind: string;
  heading: string;
  breadcrumb: { heading: string; trail: ListingTrail[] };
  meta?: { title?: string | null; ogTitle?: string | null } | null;
  foundLabel?: string;
};

function retitle(value: string): string {
  return value.split("Danışmanlarımız").join(LISTING_LABEL).split("Danışmanlar").join(LISTING_LABEL);
}

/**
 * Turkish consultants listing title. Routes stay `/tr/danismanlar`.
 * Counts such as «Danışman Bulundu» are left as they are.
 */
export function applyConsultantListingLabel<T extends { kind: string }>(locale: string, data: T): T {
  if (locale !== "tr" || data.kind !== "consultant-list") return data;
  const page = data as T & ListingCopy;
  return {
    ...page,
    heading: retitle(page.heading),
    breadcrumb: {
      heading: retitle(page.breadcrumb.heading),
      trail: page.breadcrumb.trail.map((item) => ({ ...item, label: retitle(item.label) })),
    },
    meta: page.meta
      ? {
          ...page.meta,
          title: page.meta.title ? retitle(page.meta.title) : page.meta.title,
          ogTitle: page.meta.ogTitle ? retitle(page.meta.ogTitle) : page.meta.ogTitle,
        }
      : page.meta,
  };
}
