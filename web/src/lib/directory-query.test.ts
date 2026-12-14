import assert from "node:assert/strict";
import test from "node:test";

import { directoryHref, foldTurkish, officeNameMatches, officeSelectOptions, officeTermKey, selectedOfficeId, sortTurkish } from "./directory-query.ts";

test("city names fold Turkish letters", () => {
  assert.equal(foldTurkish("İzmir"), foldTurkish("izmir"));
  assert.equal(foldTurkish("Iğdır"), foldTurkish("igdir"));
  assert.equal(foldTurkish("Şişli"), foldTurkish("sisli"));
  assert.equal(foldTurkish("Çankaya"), foldTurkish("cankaya"));
});

test("district names sort with Turkish collation", () => {
  assert.deepEqual(sortTurkish(["Şişli", "Çankaya", "Kadıköy", "Beşiktaş"]), [
    "Beşiktaş",
    "Çankaya",
    "Kadıköy",
    "Şişli",
  ]);
});

test("office filter ignores case and surrounding space", () => {
  assert.equal(officeTermKey(" Office "), officeTermKey("office"));
  assert.equal(officeTermKey("  ZİRVE "), officeTermKey("zirve"));
  assert.equal(officeNameMatches(" Office ", "office"), true);
  assert.equal(officeNameMatches("Zirve", "  ZİRVE "), true);
  assert.equal(officeNameMatches("Zirve", "burak"), false);
  assert.equal(selectedOfficeId([{ id: " 12 " }, { id: "13" }], "12"), " 12 ");
  assert.equal(selectedOfficeId([{ id: "AB" }], " ab "), "AB");
  assert.equal(selectedOfficeId([{ id: "9", name: "ZİRVE" }, { id: "13", name: "Burak" }], "ZİRVE"), "9");
  assert.equal(selectedOfficeId([{ id: "9", name: "ZİRVE" }], " zirve "), "9");
  assert.equal(selectedOfficeId([{ id: "9", name: "ZİRVE" }], "yok"), "");
  assert.equal(selectedOfficeId([{ id: "9" }], "ZİRVE"), "");
  const zirve = { id: "9", name: "ZİRVE" };
  const burak = { id: "13", name: "Burak" };
  assert.deepEqual(officeSelectOptions([burak], zirve), [zirve, burak]);
  assert.deepEqual(officeSelectOptions([zirve, burak], zirve), [zirve, burak]);
  assert.deepEqual(officeSelectOptions([burak], undefined), [burak]);
  assert.equal(
    selectedOfficeId(
      [
        { id: "ZİRVE", name: "Diğer" },
        { id: "9", name: "Zirve" },
      ],
      " zirve ",
    ),
    "ZİRVE",
  );
  assert.equal(
    directoryHref("/tr/danismanlar", { q: "", il: "", ilce: "", ofis: " 12 " }),
    "/tr/danismanlar?ofis=12",
  );
  assert.equal(
    directoryHref("/tr/danismanlar", { q: "", il: "", ilce: "", ofis: "   " }),
    "/tr/danismanlar",
  );
});

test("live search keeps q in the directory URL", () => {
  assert.equal(
    directoryHref("/tr/danismanlar", { q: "Cevdet Kömürcüoğlu", il: "İstanbul", ilce: "Şişli", ofis: "" }),
    "/tr/danismanlar?q=Cevdet+K%C3%B6m%C3%BCrc%C3%BCo%C4%9Flu&il=%C4%B0stanbul&ilce=%C5%9Ei%C5%9Fli",
  );
  assert.equal(directoryHref("/tr/ofisler", { q: "", il: "", ilce: "", ofis: "" }), "/tr/ofisler");
});
