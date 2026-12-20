/** Rapor sekmeleri arasında geçişte URL sorgusu: yalnız hedef sekmeyi belirten view kalır. */
export function tabSwitchQuery(next: "closings" | "performance"): string {
  return next === "performance" ? "view=performance" : "";
}
