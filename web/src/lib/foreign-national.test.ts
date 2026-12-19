import assert from "node:assert/strict";
import test from "node:test";

import { FOREIGN_NATIONAL_HELP } from "./foreign-national.ts";

test("foreign national help says the mark alone does not open external publishing", () => {
  assert.equal(FOREIGN_NATIONAL_HELP.includes("tek başına dış yayını açmaz"), true);
});
