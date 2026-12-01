import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { MODEL_HALF, positionToWorld, createDoorMarker } from "./map3d.js";

// Minimal THREE stub: only the constructors map3d.js touches.
class FakeObject {
  constructor() {
    this.children = [];
    this.position = {
      x: 0, y: 0, z: 0,
      set(x, y, z) { this.x = x; this.y = y; this.z = z; },
    };
    this.rotation = { x: 0, y: 0, z: 0 };
    this.userData = {};
  }
  add(child) { this.children.push(child); return this; }
}
class FakeGeometry { constructor(...args) { this.args = args; } }
class FakeMaterial { constructor(opts) { this.opts = opts; } }
globalThis.THREE = {
  Group: FakeObject,
  Mesh: FakeObject,
  BoxGeometry: FakeGeometry,
  SphereGeometry: FakeGeometry,
  CylinderGeometry: FakeGeometry,
  RingGeometry: FakeGeometry,
  PlaneGeometry: FakeGeometry,
  MeshStandardMaterial: FakeMaterial,
  DoubleSide: 2,
};

const doors = JSON.parse(
  readFileSync(new URL("../data/doors.json", import.meta.url), "utf8"),
);

test("schematic door positions map to the model edges", () => {
  for (const gate of doors.gates) {
    const world = positionToWorld(gate.position);
    assert.equal(Math.abs(world.x), MODEL_HALF * Math.abs(gate.position.x));
    assert.equal(Math.abs(world.z), MODEL_HALF * Math.abs(gate.position.z));
    // Every gate sits on an edge of the square model (|x| == 1 or |z| == 1).
    assert.ok(
      Math.abs(gate.position.x) === 1 || Math.abs(gate.position.z) === 1,
      `${gate.id} is not on a model edge`,
    );
  }
  assert.deepEqual(positionToWorld({ x: 0, z: 1 }), { x: 0, z: MODEL_HALF });
  assert.deepEqual(positionToWorld({ x: -1, z: 0.5 }), { x: -MODEL_HALF, z: 5 });
});

test("door marker is placed at its gate position and carries the gate", () => {
  assert.equal(doors.gates.length, 5);
  for (const gate of doors.gates) {
    const marker = createDoorMarker(gate);
    const world = positionToWorld(gate.position);
    assert.equal(marker.position.x, world.x);
    assert.equal(marker.position.z, world.z);
    assert.equal(marker.userData.gate, gate);
  }
});
