export type MatchRow = {
  id?: number;
  office_id?: number;
  office_name?: string | null;
  office_label?: string | null;
  is_own_office?: boolean;
  contact?: unknown;
  contact_hidden?: boolean;
  match_score?: number;
  title?: string;
};

export function officeLabelOf(row: MatchRow, ownOfficeId: number): string | null {
  if (row.office_label) return row.office_label;
  const officeId = Number(row.office_id ?? 0);
  if (!officeId || officeId === ownOfficeId || row.is_own_office) return null;
  const name = String(row.office_name ?? "").trim();
  return name ? `Ofis: ${name}` : "Ofis: X";
}

export function contactHidden(row: MatchRow, ownOfficeId: number): boolean {
  if (row.contact_hidden) return true;
  const officeId = Number(row.office_id ?? 0);
  return officeId > 0 && officeId !== ownOfficeId;
}

export function sortOwnOfficeFirst<T extends MatchRow>(rows: T[], ownOfficeId: number): T[] {
  return [...rows].sort((a, b) => {
    const aOwn = Number(a.office_id ?? 0) === ownOfficeId || a.is_own_office ? 0 : 1;
    const bOwn = Number(b.office_id ?? 0) === ownOfficeId || b.is_own_office ? 0 : 1;
    if (aOwn !== bOwn) return aOwn - bOwn;
    return Number(b.match_score ?? 0) - Number(a.match_score ?? 0);
  });
}
