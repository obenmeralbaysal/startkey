"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { reosCall } from "./client";
import { staleSummaryCounts } from "./logic";
import styles from "./reos-portfolios.module.css";

export function StaleBand({
  apiBase,
  officeId = null,
  href,
}: {
  apiBase: string;
  officeId?: number | null;
  href: string;
}) {
  const [counts, setCounts] = useState<{ stale_count: number; auto_passived_count: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    reosCall({ apiBase, officeId, path: "stale-summary" })
      .then((payload) => {
        if (!cancelled) setCounts(staleSummaryCounts(payload));
      })
      .catch(() => {
        if (!cancelled) setCounts(null);
      });
    return () => {
      cancelled = true;
    };
  }, [apiBase, officeId]);

  if (!counts || (counts.stale_count === 0 && counts.auto_passived_count === 0)) return null;

  return (
    <Link className={styles.band} href={href}>
      {`PORTFÖY GÜNCELLEME UYARISI – ${counts.stale_count} portföy uzun süredir güncellenmedi; ${counts.auto_passived_count} portföy pasife çekildi.`}
    </Link>
  );
}
