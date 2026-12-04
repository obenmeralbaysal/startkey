"use client";

import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/portal/common/EmptyState";
import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { rows, type OfficeRecord } from "@/components/portal/office/api";
import { usagePage, usageView, walletView } from "@/components/portal/office/listing-ai-logic";
import { PageFrame, RecordTable, Skeleton } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";

export function RebitScreen({ parts, tab }: { parts: string[]; tab: string }) {
  void parts;
  void tab;
  const [page, setPage] = useState(1);
  const wallet = useData("rebit/wallet");
  const list = useData(`rebit/usages?page=${page}&per_page=20`);
  const card = walletView(wallet.data);
  const parsed = usagePage(list.data);
  const views = (parsed.rows.length > 0 ? parsed.rows : rows(list.data)).map((row) => usageView(row));
  const tableRows: OfficeRecord[] = views.map((view) => ({
    id: view.id,
    title: view.action,
    status: view.summary,
    portfolio_href: view.portfolioHref,
  }));
  const failed = wallet.failed || list.failed;
  const loading = list.data === undefined && !list.failed;

  return (
    <PageFrame
      title="ReBit"
      description="Satın alma henüz açık değil."
      action={
        <button className="glass-btn" type="button" onClick={() => { wallet.reload(); list.reload(); }}>
          Bakiye Yenile
        </button>
      }
    >
      {failed ? <ErrorNote message="ReBit bilgisi alınamadı." onRetry={() => { wallet.reload(); list.reload(); }} /> : null}
      {card ? (
        <dl className="sk-rebit-balance">
          <div><dt>Bakiye</dt><dd>{card.balance}</dd></div>
          <div><dt>Bu ay kullanılan (ölçüm)</dt><dd>{card.used}</dd></div>
          <div><dt>İstek sayısı</dt><dd>{card.requests}</dd></div>
          <div><dt>Ofis sınırı</dt><dd>{card.officeLimit}</dd></div>
          <div><dt>Kullanıcı sınırı</dt><dd>{card.userLimit}</dd></div>
        </dl>
      ) : wallet.data === undefined && !wallet.failed ? <Skeleton lines={3} label="Bakiye yükleniyor" /> : null}
      {card?.notice ? <p className="glass-notice">{card.notice}</p> : null}
      <h2>Kullanım Geçmişi</h2>
      {loading ? <Skeleton label="Kullanım geçmişi yükleniyor" /> : null}
      {!loading && views.length === 0 ? <EmptyState message="Kullanım kaydı yok." /> : null}
      {views.length > 0 ? (
        <>
          <div className="sk-rebit-desktop">
            <RecordTable
              rows={tableRows}
              href={(row) => (typeof row.portfolio_href === "string" && row.portfolio_href ? row.portfolio_href : "/portal/office/rebit")}
              recordLabel="İşlem"
              summaryLabel="Ayrıntı"
              empty="Kullanım kaydı yok."
            />
          </div>
          <ul className="sk-rebit-cards">
            {views.map((view) => (
              <li key={view.id} className="sk-rebit-card">
                <strong>{view.action}</strong>
                <span>{view.when}</span>
                {view.credits ? <span>{view.credits} kredi</span> : null}
                {view.charge ? <span>Ücretlendirilmedi</span> : null}
                <span>{view.status}</span>
                {view.portfolioHref ? <Link href={view.portfolioHref}>Portföy</Link> : null}
                {view.applied ? <span>Forma aktarıldı</span> : null}
              </li>
            ))}
          </ul>
          {parsed.last > 1 ? (
            <div className="glass-actions">
              <button className="glass-btn-lite" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Önceki</button>
              <span>{page} / {parsed.last}</span>
              <button className="glass-btn-lite" type="button" disabled={page >= parsed.last} onClick={() => setPage((current) => current + 1)}>Sonraki</button>
            </div>
          ) : null}
        </>
      ) : null}
    </PageFrame>
  );
}
