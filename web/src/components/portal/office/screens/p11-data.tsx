"use client";

import { useEffect, useState } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";

export function useOfficeList(path: string) {
  const { officeId } = useOffice();
  const [data, setData] = useState<unknown>(undefined);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setData(undefined);
    setError("");
  }, [path, officeId]);

  useEffect(() => {
    if (!path) {
      setData(null);
      setError("");
      return;
    }
    let cancelled = false;
    setError("");
    officeCall(path, officeId)
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setData(null);
        const message = caught instanceof OfficeError ? caught.message.trim() : "";
        setError(message || "Liste alınamadı. Bağlantınızı kontrol edip tekrar deneyin.");
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, version]);

  return {
    data,
    error,
    loading: path !== "" && data === undefined && error === "",
    reload: () => setVersion((value) => value + 1),
  };
}
