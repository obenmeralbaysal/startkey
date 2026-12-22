/** The desk route parsed from the current address, or null when the path is not a desk page. */
export function deskRouteFromPathname<R>(
  pathname: string,
  parse: (parts: string[]) => R | null,
): R | null {
  const cleaned = (pathname.split(/[?#]/)[0] ?? "").replace(/\/+$/, "");
  const marker = "/portal/desk";
  const at = cleaned.indexOf(marker);
  if (at < 0) return null;
  const rest = cleaned.slice(at + marker.length);
  if (rest !== "" && !rest.startsWith("/")) return null;
  const parts = rest
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
  return parse(parts);
}
