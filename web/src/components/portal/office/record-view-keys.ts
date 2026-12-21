/**
 * RecordView (labelFor olmadan) için gösterilecek alanlar.
 * omitKeys, labelFor verilmese de her zaman uygulanır.
 */
export function recordViewEntries(
  value: Record<string, unknown>,
  skip: ReadonlySet<string>,
  omitKeys?: readonly string[],
): Array<[string, unknown]> {
  return Object.entries(value).filter(
    ([key, item]) => !skip.has(key) && !(omitKeys?.includes(key) ?? false) && item != null && typeof item !== "function",
  );
}
