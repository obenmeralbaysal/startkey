export function optionPairs(value: unknown): [string, string][] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, label]) => (typeof label === "string" ? [[key, label] as [string, string]] : []));
}

export function pairsWithCurrent(pairs: readonly (readonly [string, string])[], current: string): [string, string][] {
  const next = pairs.map(([key, label]) => [key, label] as [string, string]);
  if (current !== "" && !next.some(([key]) => key === current)) next.push([current, `Eski değer: ${current}`]);
  return next;
}
