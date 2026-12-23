"use client";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { roleOf } from "@/components/portal/office/access";
import { useOffice } from "@/components/portal/office/ui";

import { ContractsPanel } from "./ContractsPanel";
import { ImportPanel } from "./ImportPanel";
import { ListPanel } from "./ListPanel";
import { MapPanel } from "./MapPanel";
import { SettingsPanel } from "./SettingsPanel";
import { visibleTabs, type ScreenTabId } from "./logic";
import styles from "./reos-portfolios.module.css";

const TAB_DEFAULTS = { tab: "liste" };

export function ReosPortfoliosApp({
  mount,
  apiBase,
  readOnly = false,
  onlyOwn = false,
  embedded = false,
}: {
  mount: "hq" | "office";
  apiBase: string;
  readOnly?: boolean;
  /** #3168: office "Portföylerim" scope lists only the viewer's own portfolios. */
  onlyOwn?: boolean;
  embedded?: boolean;
}) {
  const office = useOffice();
  const role = mount === "office" ? roleOf(office.office) : "";
  const officeId = mount === "office" ? office.officeId : null;
  const tabs = visibleTabs(mount, role, readOnly ? "read" : "write");
  const stored = usePersistentFilters(`reos-portfolios-${mount}-tab`, TAB_DEFAULTS);
  const current = tabs.some((tab) => tab.id === stored.values.tab) ? stored.values.tab as ScreenTabId : "liste";

  return (
    <section className={`glass-card ${styles.screen}`} data-screen="reos-portfolios">
      {embedded ? null : <h1>Portföyler</h1>}
      {embedded ? null : (
      <div className={styles.tabs} role="tablist" aria-label="Portföyler">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={styles.tab}
            type="button"
            role="tab"
            data-on={current === tab.id ? "true" : "false"}
            aria-selected={current === tab.id}
            onClick={() => stored.setValues({ tab: tab.id })}
          >
            {tab.label}
          </button>
        ))}
      </div>
      )}
      {current === "liste" ? <ListPanel mount={mount} apiBase={apiBase} officeId={officeId} mode="list" readOnly={readOnly} onlyOwn={onlyOwn} /> : null}
      {current === "harita" ? <MapPanel mount={mount} apiBase={apiBase} officeId={officeId} /> : null}
      {current === "sozlesmeler" ? <ContractsPanel mount={mount} apiBase={apiBase} officeId={officeId} readOnly={readOnly} /> : null}
      {current === "guncel-olmayanlar" ? <ListPanel mount={mount} apiBase={apiBase} officeId={officeId} mode="stale" readOnly={readOnly} /> : null}
      {current === "pasife-cekilenler" ? <ListPanel mount={mount} apiBase={apiBase} officeId={officeId} mode="auto" readOnly={readOnly} /> : null}
      {current === "excel" ? <ImportPanel apiBase={apiBase} officeId={officeId} readOnly={readOnly} /> : null}
      {current === "ayarlar" ? <SettingsPanel mount={mount} apiBase={apiBase} officeId={officeId} readOnly={readOnly} /> : null}
    </section>
  );
}
