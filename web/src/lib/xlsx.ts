import { calendarDay } from "./calendar-day.ts";

export type XlsxColumn = {
  key: string;
  label: string;
  type?: "text" | "money" | "date" | "number" | "percent";
};

/** Stops spreadsheet apps from treating text as a formula. Numeric cells stay numbers. */
export function safeCellText(value: string): string {
  if (value.length === 0) return value;
  const first = value[0];
  if (first === "=" || first === "+" || first === "-" || first === "@" || first === "\t" || first === "\r") {
    return `'${value}`;
  }
  return value;
}

const encoder = new TextEncoder();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < data.length; index += 1) {
    crc ^= data[index];
    for (let bit = 0; bit < 8; bit += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function stripXmlControls(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

export function xmlText(value: string): string {
  return stripXmlControls(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportFileName(report: string, date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${report}-${year}${month}${day}.xlsx`;
}

/** Excel 1900 date system. Serial 1 is 1900-01-01. */
export function excelSerial(year: number, month: number, day: number): number {
  const utc = Date.UTC(year, month - 1, day);
  const epoch = Date.UTC(1899, 11, 30);
  return Math.round((utc - epoch) / 86400000);
}

export type XlsxSheet = {
  name: string;
  columns: readonly XlsxColumn[];
  rows: readonly Record<string, unknown>[];
};

/** Several worksheets. `buildXlsx` stays a single sheet named Sayfa1. */
export function buildXlsxSheets(sheets: readonly XlsxSheet[]): Uint8Array {
  const list = sheets.length > 0 ? sheets : [{ name: "Sayfa1", columns: [], rows: [] }];
  const parts: Array<[string, string]> = [
    ["[Content_Types].xml", contentTypesMany(list.length)],
    ["_rels/.rels", rootRels()],
    ["xl/workbook.xml", workbookMany(list)],
    ["xl/_rels/workbook.xml.rels", workbookRelsMany(list.length)],
    ["xl/styles.xml", styles()],
  ];
  list.forEach((item, index) => {
    parts.push([`xl/worksheets/sheet${index + 1}.xml`, sheet(item.columns, item.rows)]);
  });
  return zipStore(parts.map(([name, xml]) => ({ name, data: encoder.encode(xml) })));
}

function contentTypesMany(count: number): string {
  const sheets = Array.from({ length: count }, (_, index) => (
    `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
  )).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheets}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;
}

function workbookMany(sheets: readonly XlsxSheet[]): string {
  const rows = sheets.map((item, index) => (
    `<sheet name="${sheetName(item.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`
  )).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${rows}</sheets>
</workbook>`;
}

function workbookRelsMany(count: number): string {
  const sheets = Array.from({ length: count }, (_, index) => (
    `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`
  )).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets}
<Relationship Id="rId${count + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
}

function sheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31);
  return xmlText(cleaned || "Sayfa");
}

export function buildXlsx(columns: readonly XlsxColumn[], rows: readonly Record<string, unknown>[]): Uint8Array {
  const parts: Array<[string, string]> = [
    ["[Content_Types].xml", contentTypes()],
    ["_rels/.rels", rootRels()],
    ["xl/workbook.xml", workbook()],
    ["xl/_rels/workbook.xml.rels", workbookRels()],
    ["xl/styles.xml", styles()],
    ["xl/worksheets/sheet1.xml", sheet(columns, rows)],
  ];
  return zipStore(parts.map(([name, xml]) => ({ name, data: encoder.encode(xml) })));
}

function contentTypes(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;
}

function rootRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
}

function workbook(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Sayfa1" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;
}

function workbookRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
}

function styles(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3">
<numFmt numFmtId="164" formatCode="#,##0.00 &quot;₺&quot;"/>
<numFmt numFmtId="165" formatCode="dd.mm.yyyy"/>
<numFmt numFmtId="166" formatCode="0.00%"/>
</numFmts>
<fonts count="2">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
</fonts>
<fills count="2">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function sheet(columns: readonly XlsxColumn[], rows: readonly Record<string, unknown>[]): string {
  const header = columns.map((column, index) => inlineCell(colName(index), 1, column.label, "1")).join("");
  const body = rows.map((row, rowIndex) => {
    const cells = columns.map((column, index) => dataCell(colName(index), rowIndex + 2, row[column.key], column.type ?? "text")).join("");
    return `<row r="${rowIndex + 2}">${cells}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetData><row r="1">${header}</row>${body}</sheetData>
</worksheet>`;
}

function dataCell(column: string, row: number, value: unknown, type: NonNullable<XlsxColumn["type"]>): string {
  const ref = `${column}${row}`;
  if (value == null || value === "") return `<c r="${ref}"/>`;
  if (type === "money" || type === "number" || type === "percent") {
    const numeric = typeof value === "number" ? value : Number(String(value).replace(/\s/g, "").replace(",", "."));
    if (Number.isFinite(numeric)) {
      const style = type === "money" ? "2" : type === "percent" ? "4" : "0";
      return `<c r="${ref}" s="${style}"><v>${numeric}</v></c>`;
    }
  }
  if (type === "date") {
    const serial = dateSerial(value);
    if (serial != null) return `<c r="${ref}" s="3"><v>${serial}</v></c>`;
  }
  return inlineCell(column, row, stringifyCell(value), "0");
}

function inlineCell(column: string, row: number, value: string, style: string): string {
  const text = xmlText(safeCellText(value));
  const space = text !== value.trim() || text.includes("\n") ? ` xml:space="preserve"` : "";
  return `<c r="${column}${row}" t="inlineStr" s="${style}"><is><t${space}>${text}</t></is></c>`;
}

function stringifyCell(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function dateSerial(value: unknown): number | null {
  const day = calendarDay(value);
  if (!day) return null;
  return excelSerial(day.year, day.month, day.day);
}

function colName(index: number): string {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/** Fixed entry date (1980-01-01) so output is deterministic and the DOS date is valid. */
const DOS_DATE_1980_01_01 = 0x0021;

function zipStore(entries: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const local = new Uint8Array(30 + name.length + entry.data.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(8, 0, true);
    view.setUint16(12, DOS_DATE_1980_01_01, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, entry.data.length, true);
    view.setUint32(22, entry.data.length, true);
    view.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(entry.data, 30 + name.length);
    locals.push(local);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(14, DOS_DATE_1980_01_01, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, entry.data.length, true);
    centralView.setUint32(24, entry.data.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint32(42, offset, true);
    central.set(name, 46);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + end.length);
  let cursor = 0;
  for (const part of locals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centrals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(end, cursor);
  return out;
}
