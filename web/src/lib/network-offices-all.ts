type JsonBody = Record<string, unknown>;

export const NETWORK_OFFICES_PAGE_SIZE = 500;

function rowsOf(body: JsonBody): unknown[] {
  return Array.isArray(body.data) ? body.data : [];
}

function totalPagesOf(body: JsonBody): number {
  const pagination = body.pagination;
  if (!pagination || typeof pagination !== "object") return 1;
  const pages = Number((pagination as { total_pages?: unknown }).total_pages);
  return Number.isFinite(pages) && pages > 0 ? pages : 1;
}

/**
 * #3187: reads every page of the network office list so office pickers are not cut at the first page.
 * Stops after 50 pages as a safety bound.
 */
export async function loadAllNetworkOffices(
  fetcher: (url: string) => Promise<JsonBody>,
  base = "/api/v1/portal/network/offices",
): Promise<unknown[]> {
  const first = await fetcher(base + "?per_page=" + NETWORK_OFFICES_PAGE_SIZE + "&page=1");
  const rows = [...rowsOf(first)];
  const pages = Math.min(totalPagesOf(first), 50);
  for (let page = 2; page <= pages; page++) {
    const next = await fetcher(base + "?per_page=" + NETWORK_OFFICES_PAGE_SIZE + "&page=" + page);
    rows.push(...rowsOf(next));
  }
  return rows;
}
