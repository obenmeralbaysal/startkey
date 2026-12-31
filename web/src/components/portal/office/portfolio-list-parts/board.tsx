"use client";

import { useEffect, useState } from "react";

import { ErrorNote } from "@/components/portal/common";
import { officeCall, rows } from "@/components/portal/office/api";
import { Button, Spinner } from "@/components/portal/ui";
import { PORTFOLIO_LIST_COPY } from "@/content/portfolio-list-copy";
import { cardRights, portfolioStage } from "@/lib/portfolio-card";
import { PORTFOLIO_STAGES, portfolioBoardPath, readPortfolioPager, stageCounts, tabCountLabel, type PortfolioListState, type PortfolioRow, type PortfolioStage } from "@/lib/portfolio-list";

import { BoardCard, stageLabels, type CardHandlers } from "./card";
import styles from "./portfolio-list.module.css";

/** Three stage columns. Each one loads its own pages, so a long column does not hold up the others. */
export function PortfolioBoard({ state, officeId, version, handlers }: { state: PortfolioListState; officeId: number | null; version: number; handlers: CardHandlers }) {
  const copy = PORTFOLIO_LIST_COPY[handlers.locale];
  const [dragged, setDragged] = useState<PortfolioRow | null>(null);
  const [totals, setTotals] = useState<Partial<Record<PortfolioStage, number>>>({});
  return (
    <>
      <p className={styles.hint}>{copy.boardHint}</p>
      <div className={styles.board}>
        {PORTFOLIO_STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            pathOf={(page) => portfolioBoardPath(state, state.sort, handlers.viewer.userId, stage, page)}
            officeId={officeId}
            version={version}
            total={totals[stage]}
            onTotals={setTotals}
            handlers={handlers}
            dragged={dragged}
            onDragged={setDragged}
          />
        ))}
      </div>
    </>
  );
}

function Column({ stage, pathOf, officeId, version, total, onTotals, handlers, dragged, onDragged }: {
  stage: PortfolioStage;
  pathOf: (page: number) => string;
  officeId: number | null;
  version: number;
  total: number | undefined;
  onTotals: (totals: Partial<Record<PortfolioStage, number>>) => void;
  handlers: CardHandlers;
  dragged: PortfolioRow | null;
  onDragged: (row: PortfolioRow | null) => void;
}) {
  const copy = PORTFOLIO_LIST_COPY[handlers.locale];
  const first = pathOf(1);
  const [items, setItems] = useState<PortfolioRow[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [failed, setFailed] = useState("");
  const [loading, setLoading] = useState(false);
  const [over, setOver] = useState(false);
  const [retry, setRetry] = useState(0);
  const [asked, setAsked] = useState(1);
  const key = `${first}|${officeId}|${version}|${retry}`;
  const [shown, setShown] = useState(key);

  // A new filter starts the column again from its first page.
  if (shown !== key) {
    setShown(key);
    setItems(null);
    setNext(null);
    setAsked(1);
  }

  const path = pathOf(asked);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed("");
    officeCall(path, officeId)
      .then((payload) => {
        if (cancelled) return;
        const found = rows(payload).filter((row) => portfolioStage(row) === stage);
        setItems((current) => {
          if (asked === 1 || !current) return found;
          const known = new Set(current.map((row) => row.id));
          return [...current, ...found.filter((row) => !known.has(row.id))];
        });
        setNext(readPortfolioPager(payload, asked).next);
        if (asked === 1) onTotals(stageCounts(payload));
      })
      .catch((error: Error) => {
        if (!cancelled) setFailed(error.message || copy.failed);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, version, retry, asked, stage, onTotals, copy.failed]);

  const accepts = dragged !== null && portfolioStage(dragged) !== stage;
  return (
    <section
      className={styles.column}
      data-stage={stage}
      data-over={(accepts && over) || undefined}
      aria-label={stageLabels(handlers.locale)[stage]}
      onDragOver={(event) => { if (accepts) { event.preventDefault(); setOver(true); } }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(event) => {
        setOver(false);
        if (!accepts || !dragged) return;
        event.preventDefault();
        handlers.onStage(dragged, stage);
        onDragged(null);
      }}
    >
      <h2 className={styles.columnTitle}><span>{stageLabels(handlers.locale)[stage]}</span><span className={styles.count}>{tabCountLabel(total)}</span></h2>
      {failed ? <ErrorNote message={failed} onRetry={() => setRetry((value) => value + 1)} /> : null}
      {items && items.length === 0 && !next && !loading ? <p className={styles.columnEmpty}>{copy.boardEmpty}</p> : null}
      <ul className={styles.columnList}>
        {(items ?? []).map((row) => (
          <li key={String(row.id)}>
            <BoardCard
              row={row}
              handlers={handlers}
              dragging={dragged?.id === row.id}
              onDragStart={(event) => {
                if (!cardRights(row, handlers.viewer).stage) return;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", String(row.id));
                onDragged(row);
              }}
              onDragEnd={() => onDragged(null)}
            />
          </li>
        ))}
      </ul>
      {items === null && !failed ? <p className={styles.columnEmpty} role="status"><Spinner /></p> : null}
      {next && items ? <Button variant="ghost" size="sm" fullWidth loading={loading} onClick={() => setAsked(next)}>{copy.boardMore}</Button> : null}
    </section>
  );
}
