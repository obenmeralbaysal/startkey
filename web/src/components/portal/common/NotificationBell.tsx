"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { Icon } from "@/components/portal/shell";
import { BELL_POLL_MS, badgeLabel, bellItems, bellReadPath, unreadCount, type BellItem } from "@/lib/p12-bell";

export function NotificationBell({ listHref }: { listHref?: string | null }) {
  const { officeId } = useOffice();
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    bellReadPath("refresh", "");
    try {
      const body = await officeCall("notifications", officeId);
      setPayload(body);
      setError("");
    } catch (caught) {
      setPayload(null);
      setError(caught instanceof OfficeError && caught.message ? caught.message : "Bildirimler alınamadı.");
    }
  }, [officeId]);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (!cancelled) void load();
    };
    run();
    const timer = window.setInterval(run, BELL_POLL_MS);
    window.addEventListener("focus", run);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", run);
    };
  }, [load]);

  const count = unreadCount(payload);
  const label = badgeLabel(count);
  const items = bellItems(payload).slice(0, 6);

  function toggle() {
    bellReadPath(open ? "close" : "open", "");
    setOpen((value) => !value);
    void load();
  }

  async function activate(item: BellItem) {
    const path = bellReadPath("activate", item.id);
    if (!path) return;
    try {
      await officeCall(path, officeId, { method: "POST", body: {} });
      await load();
      if (item.href) {
        window.location.assign(item.href);
        return;
      }
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof OfficeError && caught.message ? caught.message : "Bildirim okunamadı.");
    }
  }

  return (
    <div className="ux-bell-wrap p12-bell">
      <button className="ux-bell" type="button" aria-label="Bildirimlerim" aria-expanded={open} onClick={toggle}>
        <Icon name="bell" />
        {label ? <span className="ux-bell-count">{label}</span> : null}
      </button>
      {open ? (
        <div className="ux-note">
          <header>
            <h2>Bildirimlerim</h2>
          </header>
          {error ? <p className="sk-error-note" role="alert">{error}</p> : null}
          {items.length === 0 ? <p className="ux-muted">Bildirim yok.</p> : (
            <ul>
              {items.map((item) => (
                <li key={item.id} data-unread={item.unread ? "true" : "false"}>
                  <button type="button" onClick={() => void activate(item)}>
                    <strong>{item.title}</strong>
                    {item.meta ? <small className="ux-muted">{item.meta}</small> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {listHref ? <Link href={listHref}>Bildirimlerim</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
