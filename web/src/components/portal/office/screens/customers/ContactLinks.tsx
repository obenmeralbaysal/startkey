"use client";

import Link from "next/link";

import { Skeleton, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { contactDemandRows, contactPortfolioRows, type ContactLinkRow } from "@/lib/contact-links";
import { withLang } from "@/lib/portal-ux";

/** Listings the contact owns and demands the contact made, limited to what the viewer may list. */
export function ContactLinks({ id }: { id: string }) {
  const activity = useData(`contacts/${id}/activity`);
  if (activity.data === undefined) return <Skeleton />;
  if (activity.failed) return <p className="glass-muted">Portföyler ve talepler yüklenemedi.</p>;
  return (
    <>
      <LinkList title="Portföyleri (malik)" empty="Bu kişiye bağlı portföy yok." list={contactPortfolioRows(activity.data)} name="contact-portfolios" />
      <LinkList title="Talepleri (müşteri)" empty="Bu kişiye bağlı talep yok." list={contactDemandRows(activity.data)} name="contact-demands" />
    </>
  );
}

function LinkList({ title, empty, list, name }: { title: string; empty: string; list: ContactLinkRow[]; name: string }) {
  const { locale } = useOffice();
  return (
    <section data-list={name}>
      <h3>{title}{list.length > 0 ? ` (${list.length})` : ""}</h3>
      {list.length === 0 ? <p className="glass-muted">{empty}</p> : (
        <ul className="glass-list">
          {list.map((row) => (
            <li key={row.id}>
              <Link className="glass-list-row" href={withLang(row.href, locale)}><strong>{row.title}</strong><span>{row.detail}</span></Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
