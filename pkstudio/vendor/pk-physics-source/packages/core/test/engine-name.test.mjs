import assert from "node:assert/strict";
import { test } from "node:test";

import { ENGINE_NAME } from "../dist/index.js";

test("the core package exposes its engine name", () => {
  assert.equal(ENGINE_NAME, "PK Physics");
});
