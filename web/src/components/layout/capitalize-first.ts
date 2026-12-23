/** Upper-cases the first letter with Turkish rules. */
export function capitalizeFirst(value: string): string {
  const text = value.trimStart();
  if (text === "") return text;
  return text.charAt(0).toLocaleUpperCase("tr-TR") + text.slice(1);
}
