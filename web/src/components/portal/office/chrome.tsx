"use client";

import { useEffect, useState } from "react";

import { NotificationBell as PortalNotificationBell } from "@/components/portal/common/NotificationBell";
import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { initials } from "@/components/portal/shell";
import { officeRoleBadge, readSearchGroups, SEARCH_DEBOUNCE_MS, searchPath, withLang, type SearchGroups } from "@/lib/portal-ux";
import type { Locale } from "@/lib/locales";

export function PortalSearch({ label, placeholder }: { label: string; placeholder: string }) {
  const { officeId } = useOffice();
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<SearchGroups | null>(null);

  useEffect(() => {
    const path = searchPath(query);
    if (!path) {
      setGroups(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      officeCall(path, officeId)
        .then((payload) => {
          if (!cancelled) setGroups(readSearchGroups(payload));
        })
        .catch(() => {
          if (!cancelled) setGroups(null);
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [officeId, query]);

  const hits = groups ? [...groups.portfolios, ...groups.demands, ...groups.contacts] : [];

  return (
    <div className="ux-search">
      <label>
        <span className="ux-sr">{label}</span>
        <input type="search" value={query} placeholder={placeholder} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {hits.length > 0 ? (
        <ul className="ux-search-results">
          {hits.slice(0, 12).map((hit) => <li key={`${hit.id}-${hit.title}`}>{hit.title}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

export function UserChip({ first, last, role, locale }: { first: string; last: string; role: string; locale: Locale }) {
  const name = `${first} ${last}`.trim();
  const badge = officeRoleBadge(role, locale);
  return (
    <div className="ux-user">
      <span className="glass-avatar">{initials(first, last)}</span>
      {name ? <span className="ux-user-name">{name}</span> : null}
      {badge ? <span className="ux-role">{badge}</span> : null}
    </div>
  );
}

export function NotificationBell({ allHref }: { allHref?: string | null } = {}) {
  const { locale } = useOffice();
  const listHref = allHref === undefined ? withLang("/portal/office/eposta#tercihler", locale) : allHref;
  return <PortalNotificationBell listHref={listHref} />;
}
