export type ReportTab = "closings" | "performance" | "advisors" | "expenses" | "advisor-dues";

export function reportTabFromView(view: string | null): ReportTab {
  return view === "performance" || view === "advisors" || view === "expenses" || view === "advisor-dues" ? view : "closings";
}

/** Rapor sekmeleri arasında geçişte URL sorgusu: yalnız hedef sekmeyi belirten view kalır. */
export function tabSwitchQuery(next: ReportTab): string {
  return next === "closings" ? "" : "view=" + next;
}
