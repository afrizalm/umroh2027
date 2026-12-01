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
class FakeVector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
}
class FakeCamera extends FakeObject {
  lookAt() { this.lookedAt = true; }
  updateProjectionMatrix() { this.projectionUpdated = true; }
}
class FakeRenderer {
  constructor(opts) {
    this.opts = opts;
    this.renderCalls = 0;
    this.disposed = false;
    this.sizes = [];
    this.domElement = {
      removed: false,
      remove() { this.removed = true; },
    };
  }
  setPixelRatio() {}
  setSize(w, h) { this.sizes.push([w, h]); }
  render() { this.renderCalls += 1; }
  dispose() { this.disposed = true; }
}
globalThis.THREE = {
  Group: FakeObject,
  Mesh: FakeObject,
  Scene: FakeObject,
  Color: FakeColor,
  Vector3: FakeVector3,
  PerspectiveCamera: FakeCamera,
  WebGLRenderer: FakeRenderer,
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

test("cukur stages a pilgrim at the Marwah end of the corridor", () => {
  const { scene } = buildModel([]);
  const staged = SCENES.cukur(scene);
  const [pilgrim] = staged.group.children;
  assert.equal(pilgrim.position.x, 8);
  assert.equal(pilgrim.position.z, -6);
  assert.ok(pilgrim.position.z < 0, "pilgrim at the Marwah (north) end");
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
  // Sa'i starts at Safa (south, z = 6); cukur/tahallul is where sa'i
  // ends, at Marwah (north, z = -6).
  const byStep = Object.fromEntries(
    pilgrims.map((p) => [p.userData.stepId, p]),
  );
  assert.equal(byStep.sai.position.z, 6);
  assert.equal(byStep.cukur.position.z, -6);
});

test("showScene throws on an unknown step id", () => {
  assert.throws(() => showScene({}, "bukan-langkah"), /tidak dikenal/);
});

test("showScene skips rendering while the container is off-screen", () => {
  // Same stub surface as the test above, but the IntersectionObserver
  // callback is held so the test can flip visibility by hand.
  const saved = {
    document: globalThis.document,
    window: globalThis.window,
    ResizeObserver: globalThis.ResizeObserver,
    IntersectionObserver: globalThis.IntersectionObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  };
  class FakeElement {
    constructor() { this.className = ""; this.textContent = ""; this.removed = false; }
    remove() { this.removed = true; }
  }
  class FakeContainer {
    constructor() {
      this.clientWidth = 320;
      this.clientHeight = 260;
      this.children = [];
    }
    replaceChildren() { this.children = []; }
    appendChild(el) { this.children.push(el); return el; }
  }
  class FakeResizeObserver {
    observe() {}
    disconnect() {}
  }
  let visibilityCallback;
  let visibilityObserver;
  class FakeIntersectionObserver {
    constructor(cb) { visibilityCallback = cb; this.disconnected = false; visibilityObserver = this; }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  const rafCallbacks = [];
  let nextRafId = 0;
  globalThis.document = { createElement: () => new FakeElement() };
  globalThis.window = {
    devicePixelRatio: 1,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  globalThis.ResizeObserver = FakeResizeObserver;
  globalThis.IntersectionObserver = FakeIntersectionObserver;
  globalThis.requestAnimationFrame = (cb) => {
    rafCallbacks.push(cb);
    return ++nextRafId;
  };
  globalThis.cancelAnimationFrame = () => {};

  try {
    const container = new FakeContainer();
    const handle = showScene(container, "tawaf");
    assert.ok(visibilityCallback, "IntersectionObserver observes the container");

    // Off-screen: driving frames renders nothing, but the loop keeps
    // scheduling the next frame so it can resume.
    visibilityCallback([{ isIntersecting: false }]);
    rafCallbacks[0](performance.now() + 100);
    assert.equal(handle.renderer.renderCalls, 0, "no render while hidden");
    assert.equal(rafCallbacks.length, 2, "loop keeps scheduling while hidden");
    rafCallbacks[1](performance.now() + 200);
    assert.equal(handle.renderer.renderCalls, 0, "still no render while hidden");

    // Back on-screen: the next frame renders again.
    visibilityCallback([{ isIntersecting: true }]);
    rafCallbacks[2](performance.now() + 300);
    assert.equal(handle.renderer.renderCalls, 1, "render resumes when visible");

    handle.dispose();
    assert.ok(visibilityObserver.disconnected, "visibility observer disconnected");
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test("showScene renders a scene with its caption and dispose() stops the loop", () => {
  // Stub the browser surface showScene touches: DOM, window,
  // ResizeObserver, and requestAnimationFrame (recorded, never invoked
  // automatically, so the test drives the loop by hand).
  const saved = {
    document: globalThis.document,
    window: globalThis.window,
    ResizeObserver: globalThis.ResizeObserver,
    IntersectionObserver: globalThis.IntersectionObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  };
  class FakeElement {
    constructor() { this.className = ""; this.textContent = ""; this.removed = false; }
    remove() { this.removed = true; }
  }
  class FakeContainer {
    constructor() {
      this.clientWidth = 320;
      this.clientHeight = 260;
      this.children = [];
    }
    replaceChildren() { this.children = []; }
    appendChild(el) { this.children.push(el); return el; }
  }
  let observer;
  class FakeResizeObserver {
    constructor() { observer = this; this.disconnected = false; }
    observe(target) { this.observed = target; }
    disconnect() { this.disconnected = true; }
  }
  const addedListeners = [];
  const removedListeners = [];
  const rafCallbacks = [];
  const cancelledRaf = [];
  let nextRafId = 0;
  globalThis.document = { createElement: () => new FakeElement() };
  globalThis.window = {
    devicePixelRatio: 1,
    addEventListener: (type, fn) => addedListeners.push([type, fn]),
    removeEventListener: (type, fn) => removedListeners.push([type, fn]),
  };
  globalThis.ResizeObserver = FakeResizeObserver;
  // The container starts visible: the observer reports intersecting
  // as soon as it observes, so the loop renders as before.
  globalThis.IntersectionObserver = class {
    constructor() { this.disconnected = false; }
    observe() {}
    disconnect() { this.disconnected = true; }
  };
  globalThis.requestAnimationFrame = (cb) => {
    rafCallbacks.push(cb);
    return ++nextRafId;
  };
  globalThis.cancelAnimationFrame = (id) => cancelledRaf.push(id);

  try {
    const container = new FakeContainer();
    const handle = showScene(container, "tawaf");

    assert.equal(handle.stepId, "tawaf");
    assert.equal(handle.caption, CAPTIONS.tawaf);
    // Caption overlay is rendered into the container.
    const caption = container.children.find(
      (el) => el.className === "scene-caption",
    );
    assert.ok(caption, "caption element rendered");
    assert.equal(caption.textContent, CAPTIONS.tawaf);
    // Renderer canvas is mounted and sized to the container.
    assert.ok(container.children.includes(handle.renderer.domElement));
    assert.deepEqual(handle.renderer.sizes[0], [320, 260]);
    assert.ok(observer.observed === container, "ResizeObserver observes container");
    assert.ok(
      addedListeners.some(([type]) => type === "resize"),
      "window resize listener registered",
    );

    // Drive one animation frame by hand: the loop renders and
    // re-requests the next frame.
    assert.equal(rafCallbacks.length, 1);
    rafCallbacks[0](performance.now() + 100);
    assert.equal(handle.renderer.renderCalls, 1);
    assert.equal(rafCallbacks.length, 2);

    // dispose() stops the loop, tears down the observer/listener, and
    // removes the canvas and caption.
    handle.dispose();
    assert.deepEqual(cancelledRaf, [2], "latest frame cancelled");
    assert.ok(handle.renderer.disposed, "renderer disposed");
    assert.ok(handle.renderer.domElement.removed, "canvas removed");
    assert.ok(caption.removed, "caption removed");
    assert.ok(observer.disconnected, "ResizeObserver disconnected");
    assert.ok(
      removedListeners.some(([type]) => type === "resize"),
      "window resize listener removed",
    );

    // A frame callback fired after dispose renders nothing.
    rafCallbacks[1](performance.now() + 200);
    assert.equal(handle.renderer.renderCalls, 1);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});
