"use client";

import Link from "next/link";

import type { OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import {
  attributeGroups,
  basicFacts,

  detailPin,
  directionsUrl,
  highlightFacts,
  isRow,
  locationParts,
  mapSearchUrl,
  missingStageText,
  personName,
  str,
  yes,
  type DetailFact,
} from "@/lib/portfolio-detail";
import { withLang } from "@/lib/portal-ux";

import { DetailMap } from "./map";
import styles from "./portfolio-detail.module.css";
import { Block } from "./shared";

export function DetailInfo({ portfolio, sidePanel = false }: { portfolio: OfficeRecord; sidePanel?: boolean }) {
  const missing = missingStageText(portfolio);
  const highlights = highlightFacts(portfolio.attributes);
  const groups = attributeGroups(portfolio.attributes);
  const description = str(portfolio.description);
  const rejection = str(portfolio.rejection_reason);
  return (
    <>
      {missing && !sidePanel ? <p className={styles.warning}>{missing}</p> : null}
      {rejection ? <p className={styles.warning}>Düzeltme gerekçesi: {rejection}</p> : null}
      {highlights.length > 0 ? (
        <Block id="detay-one-cikan" title="Öne çıkan özellikler">
          <ul className={styles.highlights}>
            {highlights.map((item) => <li key={item.id}><span>{item.label}</span><strong>{item.value}</strong></li>)}
          </ul>
        </Block>
      ) : null}
      <Block id="detay-aciklama" title="Açıklama">
        {description ? <p className={styles.description}>{description}</p> : <p className="glass-muted">Açıklama girilmemiş.</p>}
      </Block>
      <Block id="detay-ozellikler" title="Özellikler">
        {groups.length === 0 ? <p className="glass-muted">Özellik girilmemiş.</p> : groups.map((group) => (
          <div className={styles.group} key={group.id}>
            <h4>{group.title}</h4>
            <Facts items={group.items} />
          </div>
        ))}
      </Block>
      <Block id="detay-bilgiler" title="Temel bilgiler">
        <Facts items={basicFacts(portfolio)} />
      </Block>
    </>
  );
}

function Facts({ items }: { items: DetailFact[] }) {
  return (
    <dl className={styles.facts}>
      {items.map((item) => <div key={item.id}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
    </dl>
  );
}

export function LocationBlock({ portfolio }: { portfolio: OfficeRecord }) {
  const parts = locationParts(portfolio);
  const address = str(portfolio.address_detail);
  const pin = detailPin(portfolio);
  const search = mapSearchUrl(portfolio);
  const directions = directionsUrl(portfolio);
  return (
    <Block id="detay-konum" title="Konum">
      {parts.length > 0 ? <p><strong>{parts.join(" / ")}</strong></p> : null}
      {address ? <p className={styles.description}>{address}</p> : null}
      {pin ? <DetailMap key={`${pin.latitude},${pin.longitude}`} pin={pin} /> : <p className="glass-muted">Haritada işaretlenmemiş.</p>}
      {search ? (
        <div className={styles.actions}>
          <a className="glass-btn-lite" href={search} target="_blank" rel="noopener noreferrer">Haritada aç</a>
          {directions ? <a className="glass-btn-lite" href={directions} target="_blank" rel="noopener noreferrer">Yol tarifi</a> : null}
        </div>
      ) : null}
    </Block>
  );
}

export function OwnerBlock({ portfolio }: { portfolio: OfficeRecord }) {
  const { locale } = useOffice();
  const contact = isRow(portfolio.contact) ? portfolio.contact : null;
  const masked = contact !== null && yes(contact.is_masked);
  const phone = contact ? str(contact.phone) : "";
  const email = contact ? str(contact.email) : "";
  return (
    <Block id="detay-malik" title="Mülk sahibi">
      {!contact ? <p className="glass-muted">Mülk sahibi bağlı değil.</p> : masked ? (
        <p className="glass-muted">İletişim bilgileri gizli. Yalnız ilanın danışmanı görebilir.</p>
      ) : (
        <div className={styles.person}>
          <strong>{personName(contact) || "Kişi"}</strong>
          {phone ? <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> : null}
          {email ? <a href={`mailto:${email}`}>{email}</a> : null}
          <Link className="glass-btn-lite" href={withLang(`/portal/office/contacts/${str(contact.id)}`, locale)}>Kişi kartı</Link>
        </div>
      )}
    </Block>
  );
}
