"use client";

import { useEffect, useRef, useState } from "react";

import { useOffice } from "@/components/portal/office/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { listRange, portfolioPageLabel, type PortfolioPager } from "@/lib/portfolio-list";
import { SEARCH_DEBOUNCE_MS } from "@/lib/portal-ux";

/** Record range, page number, and previous/next for a list the server pages. */
export function ListPager({ pager, pageSize, onPage }: { pager: PortfolioPager; pageSize: number; onPage: (page: number) => void }) {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale].listings;
  const range = listRange(pager, pageSize);
  return (
    <nav className="ux-port-pager" aria-label={copy.pagerLabel} data-list-pager="">
      {range ? (
        <span aria-live="polite">
          {copy.range.replace("{from}", String(range.from)).replace("{to}", String(range.to)).replace("{total}", String(range.total))}
        </span>
      ) : null}
      {pager.lastPage > 1 ? (
        <>
          <button type="button" disabled={pager.prev == null} onClick={() => { if (pager.prev) onPage(pager.prev); }}>{copy.prev}</button>
          <span>{copy.pageOf.replace("{page} / {total}", portfolioPageLabel(pager.page, pager.lastPage))}</span>
          <button type="button" disabled={pager.next == null} onClick={() => { if (pager.next) onPage(pager.next); }}>{copy.next}</button>
        </>
      ) : null}
    </nav>
  );
}

/** Text that is reported after typing pauses, so each key press does not start a request. */
export function useSearchText(value: string, onSearch: (value: string) => void): [string, (value: string) => void] {
  const [text, setText] = useState(value);
  const sent = useRef(value);
  const report = useRef(onSearch);

  useEffect(() => {
    report.current = onSearch;
  });

  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    setText(value);
  }, [value]);

  useEffect(() => {
    const next = text.trim();
    if (next === sent.current) return;
    const timer = window.setTimeout(() => {
      sent.current = next;
      report.current(next);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  return [text, setText];
}

export function SearchInput({ value, placeholder, onSearch }: { value: string; placeholder: string; onSearch: (value: string) => void }) {
  const [text, setText] = useSearchText(value, onSearch);
  return <input type="search" value={text} placeholder={placeholder} onChange={(event) => setText(event.target.value)} />;
}
