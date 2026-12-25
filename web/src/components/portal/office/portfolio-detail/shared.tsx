"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { OfficeError, errorText, isRecord, officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";

import styles from "./portfolio-detail.module.css";

export type Remote = { data: unknown; loading: boolean; error: string; status: number; reload: () => void };

/** useData gibi okur ama hatayı bildirim olarak değil bölümün içinde gösterir. Boş yol istek atmaz. */
export function useRemote(path: string): Remote {
  const { officeId } = useOffice();
  const [state, setState] = useState<{ path: string; data: unknown; error: string; status: number }>({ path: "", data: undefined, error: "", status: 0 });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (path === "") return;
    let cancelled = false;
    officeCall(path, officeId)
      .then((data) => {
        if (!cancelled) setState({ path, data, error: "", status: 200 });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({
          path,
          data: undefined,
          error: error instanceof Error && error.message ? error.message : "Bilgi alınamadı.",
          status: error instanceof OfficeError ? error.status : 0,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, version]);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const current = state.path === path;
  return {
    data: current ? state.data : undefined,
    loading: path !== "" && !current,
    error: current ? state.error : "",
    status: current ? state.status : 0,
    reload,
  };
}

export function Block({ id, title, count, action, children }: { id: string; title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.block} id={id} aria-labelledby={`${id}-title`} data-detail={id}>
      <header className={styles.blockHead}>
        <h3 id={`${id}-title`}>{title}{count ? <span className={styles.count}>{count}</span> : null}</h3>
        {action}
      </header>
      {children}
    </section>
  );
}

export function RemoteState({ remote, empty, isEmpty }: { remote: Remote; empty: string; isEmpty: boolean }) {
  if (remote.loading) return <p className="glass-muted" role="status">Yükleniyor…</p>;
  if (remote.error) {
    return (
      <div className={styles.error} role="alert">
        <span>{remote.error}</span>
        <button className="glass-btn-lite" type="button" onClick={remote.reload}>Yeniden dene</button>
      </div>
    );
  }
  return isEmpty ? <p className="glass-muted">{empty}</p> : null;
}

const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Evrak dosyası oturumla indirilir; depolama adresi sayfaya yazılmaz. */
export async function downloadDetailFile(path: string, officeId: number, name: string): Promise<void> {
  const response = await fetch(`/api/v1/portal/office/${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/pdf, image/*, application/octet-stream, application/json", "X-Portal-Office": String(officeId) },
  });
  const type = (response.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
  if (!response.ok || type.includes("json") || type.startsWith("text/")) {
    const payload = (await response.json().catch(() => null)) as unknown;
    throw new Error((isRecord(payload) ? errorText(payload).trim() : "") || "Dosya indirilemedi.");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = EXTENSIONS[type] ? `${name}.${EXTENSIONS[type]}` : name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
