import assert from "node:assert/strict";
import test from "node:test";

import { formatColumn } from "../components/portal/desk/reports/format.ts";
import { buildXlsx, crc32, excelSerial, exportFileName, safeCellText, xmlText } from "./xlsx.ts";

test("crc32 matches the known check value", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("xlsx is a stored zip with every OOXML part", () => {
  const bytes = buildXlsx(
    [
      { key: "title", label: "Başlık", type: "text" },
      { key: "price", label: "Fiyat", type: "money" },
      { key: "closed_at", label: "Tarih", type: "date" },
    ],
    [{ title: "A & B <C>", price: 1250.5, closed_at: "2026-01-02" }],
  );
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);
  const text = new TextDecoder().decode(bytes);
  for (const name of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml"]) {
    assert.equal(text.includes(name), true, name);
  }
  assert.equal(text.includes("A &amp; B &lt;C&gt;"), true);
  assert.equal(text.includes("<v>1250.5</v>"), true);
  assert.equal(text.includes(`<v>${excelSerial(2026, 1, 2)}</v>`), true);
  assert.equal(text.includes("#,##0.00 &quot;₺&quot;"), true);
  assert.equal(text.includes("dd.mm.yyyy"), true);
  assert.equal(text.includes('s="1"'), true);
});

test("xml escape strips control characters", () => {
  assert.equal(xmlText(`a<b>&"c\u0001`), "a&lt;b&gt;&amp;&quot;c");
});

test("export file name uses the local calendar date", () => {
  assert.equal(exportFileName("kapama-listesi", new Date(2026, 11, 1)), "kapama-listesi-20261201.xlsx");
});

test("formula-like text is quoted and numeric cells stay numbers", () => {
  assert.equal(safeCellText("=HYPERLINK(\"http://evil\")"), "'=HYPERLINK(\"http://evil\")");
  assert.equal(safeCellText("+1+1"), "'+1+1");
  assert.equal(safeCellText("-1+1"), "'-1+1");
  assert.equal(safeCellText("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(safeCellText("\tcmd"), "'\tcmd");
  assert.equal(safeCellText("\r=cmd"), "'\r=cmd");
  assert.equal(safeCellText("Merhaba"), "Merhaba");

  const bytes = buildXlsx(
    [
      { key: "title", label: "=HYPERLINK(\"a\")", type: "text" },
      { key: "amount", label: "Tutar", type: "number" },
      { key: "rate", label: "Oran", type: "percent" },
    ],
    [{ title: "+cmd", amount: -5, rate: 0.125 }],
  );
  const text = new TextDecoder().decode(bytes);
  assert.equal(text.includes("'=HYPERLINK(&quot;a&quot;)"), true);
  assert.equal(text.includes("'+cmd"), true);
  assert.equal(text.includes("<v>-5</v>"), true);
  assert.equal(text.includes("<v>0.125</v>"), true);
  assert.equal(text.includes('formatCode="0.00%"'), true);
  assert.equal(text.includes("0.00&quot;%&quot;"), false);
  assert.equal(text.includes("'-5"), false);
});

test("numeric zero stays a number cell and dates are Istanbul serials with dd.mm.yyyy", () => {
  const istanbulDay = new Date(Date.UTC(2026, 11, 1, 21, 0, 0));
  const serial = excelSerial(2026, 12, 2);
  const bytes = buildXlsx(
    [
      { key: "count", label: "Adet", type: "number" },
      { key: "closed_at", label: "Tarih", type: "date" },
    ],
    [
      { count: 0, closed_at: "2026-12-01T21:00:00.000Z" },
      { count: null, closed_at: "2026-12-02 00:00:00" },
      { count: "", closed_at: "2026-12-02" },
      { count: undefined, closed_at: istanbulDay },
      { count: 0, closed_at: "2026-12-02T00:00:00+03:00" },
    ],
  );
  const parts = unzipStored(bytes);
  const sheet = parts.get("xl/worksheets/sheet1.xml");
  const styles = parts.get("xl/styles.xml");
  assert.ok(sheet);
  assert.ok(styles);

  const zero = readCell(sheet, "A2");
  assert.equal(zero.inner, "<v>0</v>");
  assert.equal(/t="/.test(zero.attrs), false);
  assert.equal(zero.inner.includes("inlineStr"), false);
  assert.equal(zero.raw.includes('t="s"'), false);

  for (const ref of ["A3", "A4", "A5"]) {
    const empty = readCell(sheet, ref);
    assert.equal(empty.inner, "");
    assert.equal(empty.raw.includes("<v>"), false);
  }

  for (const ref of ["B2", "B3", "B4", "B5", "B6"]) {
    const date = readCell(sheet, ref);
    assert.equal(date.inner, `<v>${serial}</v>`);
    assert.equal(/t="/.test(date.attrs), false);
    assert.equal(date.raw.includes("inlineStr"), false);
    const style = /s="(\d+)"/.exec(date.attrs);
    assert.ok(style);
    assert.equal(numberFormat(styles, Number(style[1])), "dd.mm.yyyy");
  }

  assert.equal(formatColumn(0, "number"), "0");
  assert.equal(formatColumn(null, "number"), "—");
  assert.equal(formatColumn(undefined, "number"), "—");
  assert.equal(formatColumn("", "number"), "—");
  assert.equal(formatColumn("2026-12-02", "date"), "02.12.2026");
  assert.equal(formatColumn("2026-12-02 00:00:00", "date"), "02.12.2026");
  assert.equal(formatColumn("2026-12-01T21:00:00.000Z", "date"), "02.12.2026");
  assert.equal(formatColumn(istanbulDay, "date"), "02.12.2026");
});

function unzipStored(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = new Map<string, string>();
  const decoder = new TextDecoder();
  let offset = 0;
  while (offset + 30 <= bytes.length) {
    if (view.getUint32(offset, true) !== 0x04034b50) break;
    const method = view.getUint16(offset + 8, true);
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLength));
    const dataStart = nameStart + nameLength + extraLength;
    if (method !== 0) throw new Error(name);
    files.set(name, decoder.decode(bytes.subarray(dataStart, dataStart + size)));
    offset = dataStart + size;
  }
  return files;
}

function readCell(sheet: string, ref: string): { attrs: string; inner: string; raw: string } {
  const match = new RegExp(`<c r="${ref}"([^>/]*)(?:/>|>([\\s\\S]*?)</c>)`).exec(sheet);
  assert.ok(match, ref);
  const attrs = match[1] ?? "";
  const inner = match[2] ?? "";
  return { attrs, inner, raw: match[0] };
}

function numberFormat(styles: string, styleIndex: number): string | null {
  const cellXfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? "";
  const items = [...cellXfs.matchAll(/<xf\b([^>]*)\/?>/g)];
  const numFmtId = /numFmtId="(\d+)"/.exec(items[styleIndex]?.[1] ?? "")?.[1];
  if (!numFmtId) return null;
  return new RegExp(`<numFmt numFmtId="${numFmtId}" formatCode="([^"]*)"`).exec(styles)?.[1] ?? null;
}
