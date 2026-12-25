import assert from "node:assert/strict";
import { test } from "node:test";

import { UI_COPY } from "./copy.ts";
import { caretAfter, filterOptions, formatPriceText, pageItems, parsePriceText, priceToText, searchKey, sortOptions } from "./helpers.ts";

test("arama Türkçe harfleri ve büyük/küçük farkını yok sayar", () => {
  assert.equal(searchKey("İSTANBUL"), "istanbul");
  assert.equal(searchKey("Iğdır"), "igdir");
  const options = [
    { value: "1", label: "Şişli", keywords: "İstanbul" },
    { value: "2", label: "Çankaya", keywords: "Ankara" },
  ];
  assert.deepEqual(filterOptions(options, "sis ist").map((item) => item.value), ["1"]);
  assert.deepEqual(filterOptions(options, "CANKAYA").map((item) => item.value), ["2"]);
  assert.equal(filterOptions(options, "  ").length, 2);
  assert.equal(filterOptions(options, "izmir").length, 0);
});

test("seçenekler Türkçe alfabeye göre sıralanır", () => {
  const sorted = sortOptions(["Zonguldak", "Çorum", "Iğdır", "Denizli", "İzmir", "Cizre"].map((label) => ({ value: label, label })));
  assert.deepEqual(sorted.map((item) => item.label), ["Cizre", "Çorum", "Denizli", "Iğdır", "İzmir", "Zonguldak"]);
});

test("sayfa numaraları kısalır", () => {
  assert.deepEqual(pageItems(1, 1), [1]);
  assert.deepEqual(pageItems(2, 4), [1, 2, 3, 4]);
  assert.deepEqual(pageItems(1, 12), [1, 2, "gap", 12]);
  assert.deepEqual(pageItems(4, 12), [1, 2, 3, 4, 5, "gap", 12]);
  assert.deepEqual(pageItems(6, 12), [1, "gap", 5, 6, 7, "gap", 12]);
  assert.deepEqual(pageItems(99, 3), [1, 2, 3]);
  assert.deepEqual(pageItems(Number.NaN, 0), [1]);
});

test("fiyat yazımı ve değeri", () => {
  assert.equal(formatPriceText("8000000"), "8.000.000");
  assert.equal(formatPriceText("8.000.0001"), "80.000.001");
  assert.equal(formatPriceText("1250,505"), "1.250,50");
  assert.equal(formatPriceText(",5"), "0,5");
  assert.equal(formatPriceText("007"), "7");
  assert.equal(parsePriceText("1.250,5"), 1250.5);
  assert.equal(parsePriceText("abc"), undefined);
  assert.equal(parsePriceText("0"), 0);
  assert.equal(priceToText(1250000.5), "1.250.000,5");
  assert.equal(priceToText(undefined), "");
  assert.equal(caretAfter("1.234", 1), 1);
  assert.equal(caretAfter("12.345", 3), 4);
  assert.equal(caretAfter("12.345", 0), 0);
});

test("üç dilde aynı metinler vardır", () => {
  const keys = Object.keys(UI_COPY.tr).sort();
  assert.deepEqual(Object.keys(UI_COPY.en).sort(), keys);
  assert.deepEqual(Object.keys(UI_COPY.de).sort(), keys);
});
