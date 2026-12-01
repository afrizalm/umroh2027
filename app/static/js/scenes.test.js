// Tests for scenes3d.js (run with: node --test static/js/scenes.test.js)
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  SCENES,
  CAPTIONS,
  SCENE_VIEWS,
  showScene,
} from "./scenes3d.js";
import { PLATFORM_TOP, buildModel } from "./map3d.js";

// Minimal THREE stub: only the constructors scenes3d.js / map3d.js touch.
class FakeObject {
  constructor(...args) {
    this.ctorArgs = args;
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
class FakeBoxGeometry extends FakeGeometry {}
class FakeSphereGeometry extends FakeGeometry {}
class FakeCylinderGeometry extends FakeGeometry {}
class FakeRingGeometry extends FakeGeometry {}
class FakePlaneGeometry extends FakeGeometry {}
class FakeMaterial { constructor(opts) { this.opts = opts; } }
class FakeColor { constructor(value) { this.value = value; } }
globalThis.THREE = {
  Group: FakeObject,
  Mesh: FakeObject,
  Scene: FakeObject,
  Color: FakeColor,
  AmbientLight: FakeObject,
  DirectionalLight: FakeObject,
  BoxGeometry: FakeBoxGeometry,
  SphereGeometry: FakeSphereGeometry,
  CylinderGeometry: FakeCylinderGeometry,
  RingGeometry: FakeRingGeometry,
  PlaneGeometry: FakePlaneGeometry,
  MeshStandardMaterial: FakeMaterial,
  DoubleSide: 2,
};

const STEPS = ["niat-ihram", "tawaf", "sai", "cukur", "tertib"];

// Brief's verbatim check.
test("every guide step has a scene", () => {
  for (const id of STEPS) assert.equal(typeof SCENES[id], "function", id);
});

test("every guide step has a one-line caption and a camera view", () => {
  for (const id of STEPS) {
    assert.equal(typeof CAPTIONS[id], "string", id);
    assert.ok(CAPTIONS[id].length > 0, id);
    assert.ok(!CAPTIONS[id].includes("\n"), `${id} caption is one line`);
    const view = SCENE_VIEWS[id];
    assert.ok(view, `${id} has a camera view`);
    assert.equal(view.camera.length, 3, `${id} camera`);
    assert.equal(view.target.length, 3, `${id} target`);
  }
});

test("every scene returns its caption and adds markers on the platform", () => {
  for (const id of STEPS) {
    const { scene } = buildModel([]);
    const before = scene.children.length;
    const staged = SCENES[id](scene);
    assert.equal(staged.caption, CAPTIONS[id], id);
    assert.ok(scene.children.length > before, `${id} adds staged content`);
    assert.equal(staged.group.userData.stepId, id);
    // Every staged pilgrim stands on the platform top, inside the model.
    const pilgrims = staged.group.children.filter(
      (child) => child.userData.role === "pilgrim",
    );
    assert.ok(pilgrims.length > 0, `${id} has at least one pilgrim marker`);
    for (const pilgrim of pilgrims) {
      assert.equal(pilgrim.position.y, PLATFORM_TOP, `${id} pilgrim y`);
      assert.ok(Math.abs(pilgrim.position.x) <= 10.5, `${id} pilgrim x`);
      assert.ok(Math.abs(pilgrim.position.z) <= 10.5, `${id} pilgrim z`);
    }
  }
});

test("niat-ihram stages a pilgrim at the south entrance", () => {
  const { scene } = buildModel([]);
  const staged = SCENES["niat-ihram"](scene);
  const [pilgrim] = staged.group.children;
  assert.equal(pilgrim.position.x, 0);
  assert.ok(pilgrim.position.z > 8, "pilgrim near the south edge");
  assert.equal(staged.update, undefined);
});

test("tawaf stages seven pilgrims circling the Ka'bah counter-clockwise", () => {
  const { scene } = buildModel([]);
  const staged = SCENES.tawaf(scene);
  const pilgrims = staged.group.children;
  assert.equal(pilgrims.length, 7);
  assert.equal(typeof staged.update, "function");
  for (const pilgrim of pilgrims) {
    const radius = Math.hypot(pilgrim.position.x, pilgrim.position.z);
    assert.ok(Math.abs(radius - 3.6) < 1e-9, `tawaf radius ${radius}`);
  }
  // Counter-clockwise viewed from above (north up): the angle
  // atan2(-z, x) increases as the animation advances, radius preserved.
  const angle = (p) => Math.atan2(-p.position.z, p.position.x);
  const before = pilgrims.map(angle);
  staged.update(1);
  const after = pilgrims.map(angle);
  for (let i = 0; i < pilgrims.length; i++) {
    assert.ok(after[i] > before[i], `pilgrim ${i} moves counter-clockwise`);
    const radius = Math.hypot(pilgrims[i].position.x, pilgrims[i].position.z);
    assert.ok(Math.abs(radius - 3.6) < 1e-9, `tawaf radius kept ${radius}`);
  }
});

test("sai stages a pilgrim moving along the corridor", () => {
  const { scene } = buildModel([]);
  const staged = SCENES.sai(scene);
  const [pilgrim] = staged.group.children;
  assert.equal(pilgrim.position.x, 8);
  assert.equal(typeof staged.update, "function");
  staged.update(0);
  assert.equal(pilgrim.position.z, 0);
  staged.update(1);
  assert.ok(pilgrim.position.z !== 0, "pilgrim moves along the corridor");
  // Over a full sweep the pilgrim stays between the Safa/Marwah pillars.
  for (let t = 0; t <= 40; t += 0.5) {
    staged.update(t);
    assert.ok(
      pilgrim.position.z >= -6 && pilgrim.position.z <= 6,
      `sai z=${pilgrim.position.z} at t=${t}`,
    );
    assert.equal(pilgrim.position.x, 8);
  }
});

test("cukur stages a pilgrim at the Safa end of the corridor", () => {
  const { scene } = buildModel([]);
  const staged = SCENES.cukur(scene);
  const [pilgrim] = staged.group.children;
  assert.equal(pilgrim.position.x, 8);
  assert.ok(pilgrim.position.z > 0, "pilgrim at the Safa (south) end");
});

test("tertib stages the four ritual steps in order", () => {
  const { scene } = buildModel([]);
  const staged = SCENES.tertib(scene);
  const pilgrims = staged.group.children;
  assert.equal(pilgrims.length, 4);
  const orders = pilgrims.map((p) => p.userData.order);
  assert.deepEqual(orders, [1, 2, 3, 4]);
  assert.deepEqual(
    pilgrims.map((p) => p.userData.stepId),
    ["niat-ihram", "tawaf", "sai", "cukur"],
  );
});

test("showScene throws on an unknown step id", () => {
  assert.throws(() => showScene({}, "bukan-langkah"), /tidak dikenal/);
});
