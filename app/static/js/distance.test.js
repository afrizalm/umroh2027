import { test } from "node:test";
import assert from "node:assert/strict";

import { haversineMeters } from "./distance.js";

test("kaaba to masjid nabawi is about 340km", () => {
  const d = haversineMeters(21.422487, 39.826206, 24.4672, 39.6111);
  assert.ok(d > 335000 && d < 345000, `got ${d}`);
});

test("same point is zero", () => {
  assert.equal(haversineMeters(21.422487, 39.826206, 21.422487, 39.826206), 0);
});
