"use client";

import { useEffect, useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";

export function useOfficeData(path: string) {
  const { officeId, notice } = useOffice();
  const [data, setData] = useState<unknown>(undefined);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (path === "" || /(?:^|[?&])(?:city_id|district_id)=0(?:&|$)/.test(path)) {
      return;
    }
    let cancelled = false;
    setFailed(false);
    officeCall(path, officeId)
      .then((payload) => {
        if (!cancelled) {
          setFailed(false);
          setData(payload);
        }
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setFailed(true);
          setData((current: unknown) => (current === undefined ? null : current));
        }
        notice(`Hata: ${error.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, [path, officeId, notice, version]);
  return { data, failed, reload: () => setVersion((value) => value + 1) };
}
