import { test } from "node:test";
import assert from "node:assert/strict";

import { countdownTarget } from "./countdown.js";

test("countdown targets 17 Jan 2027 10:00 WIB", () => {
  const target = countdownTarget();
  assert.equal(target.toISOString(), "2027-01-17T03:00:00.000Z"); // 10:00 WIB = 03:00 UTC
});
