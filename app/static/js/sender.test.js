// Tests for sender.js (run with: node --test static/js/sender.test.js)
import { test } from "node:test";
import assert from "node:assert/strict";

import { resolveSender } from "./sender.js";

const NAMES = { name1: "Afrizal", name2: "Zizi" };

test("resolveSender returns the first name by default", () => {
  assert.equal(resolveSender(NAMES, "name1"), "Afrizal");
  assert.equal(resolveSender(NAMES, undefined), "Afrizal");
  assert.equal(resolveSender(NAMES, null), "Afrizal");
});

test("resolveSender returns the second name when name2 is stored", () => {
  assert.equal(resolveSender(NAMES, "name2"), "Zizi");
});

test("resolveSender falls back to the first name for an unknown stored value", () => {
  assert.equal(resolveSender(NAMES, "name3"), "Afrizal");
  assert.equal(resolveSender(NAMES, ""), "Afrizal");
});
