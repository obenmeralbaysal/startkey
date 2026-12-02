import assert from "node:assert/strict";
import test from "node:test";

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
