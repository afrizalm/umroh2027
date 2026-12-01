import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { MODEL_HALF, PLATFORM_TOP, positionToWorld, createDoorMarker, buildModel, fetchDoors, initMap3D } from "./map3d.js";

// Minimal THREE stub: only the constructors map3d.js touches.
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

const doors = JSON.parse(
  readFileSync(new URL("../data/doors.json", import.meta.url), "utf8"),
);

// y positions are sums like PLATFORM_TOP + 0.15 − 0.15, so compare with a
// small epsilon instead of strict equality.
function assertY(actual, expected, message) {
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${message ?? "y mismatch"}: got ${actual}, expected ${expected}`,
  );
}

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
    assert.equal(marker.position.y, PLATFORM_TOP);
    assert.equal(marker.userData.gate, gate);
    // The marker stem stands on the platform, not inside it: its bottom
    // (group y + stem centre y − stem half-height) is the platform top.
    const stem = marker.children.find(
      (child) => child.ctorArgs[0] instanceof FakeCylinderGeometry,
    );
    assertY(
      marker.position.y + stem.position.y - stem.ctorArgs[0].args[2] / 2,
      PLATFORM_TOP,
      "marker stem bottom",
    );
  }
});

// Collect every mesh in a group/scene subtree: a FakeObject whose first
// constructor argument is a FakeGeometry.
function collectMeshes(node, out = []) {
  if (node.ctorArgs?.[0] instanceof FakeGeometry) out.push(node);
  for (const child of node.children) collectMeshes(child, out);
  return out;
}

test("buildModel places every element on or above the platform top", () => {
  const { scene, markers } = buildModel(doors.gates);
  assert.equal(markers.length, 5);

  const meshes = collectMeshes(scene);
  const box = (w, h, d) => meshes.find((m) =>
    m.ctorArgs[0] instanceof FakeBoxGeometry
    && m.ctorArgs[0].args[0] === w && m.ctorArgs[0].args[1] === h
    && m.ctorArgs[0].args[2] === d);

  // Mosque platform: centre y = 0.2, height 0.4, so its top is PLATFORM_TOP.
  const platform = box(MODEL_HALF * 2 + 1, 0.4, MODEL_HALF * 2 + 1);
  assert.ok(platform, "platform mesh missing");
  assertY(platform.position.y + 0.4 / 2, PLATFORM_TOP, "platform top");

  // Ka'bah cube sits on the platform: bottom (centre − half-height) is
  // the platform top, not y = 0 inside the platform.
  const kaaba = box(2.6, 2.6, 2.6);
  assert.ok(kaaba, "Ka'bah cube missing");
  assertY(kaaba.position.y - 2.6 / 2, PLATFORM_TOP, "Ka'bah bottom");

  // Tawaf ring floats just above the platform top, visible from above.
  const ring = meshes.find((m) =>
    m.ctorArgs[0] instanceof FakeRingGeometry);
  assert.ok(ring, "tawaf ring missing");
  assert.ok(ring.position.y > PLATFORM_TOP, "tawaf ring is buried in the platform");

  // Sa'i corridor floor sits on the platform (bottom = platform top) and
  // its endpoint pillars stand on the platform too.
  const floor = box(3, 0.3, 14);
  assert.ok(floor, "sa'i floor missing");
  assertY(floor.position.y - 0.3 / 2, PLATFORM_TOP, "sa'i floor bottom");
  assert.ok(floor.position.y + 0.3 / 2 > PLATFORM_TOP);
  const pillars = meshes.filter((m) =>
    m.ctorArgs[0] instanceof FakeCylinderGeometry
    && m.ctorArgs[0].args[2] === 1.6);
  assert.equal(pillars.length, 2);
  for (const pillar of pillars) {
    assertY(pillar.position.y - 1.6 / 2, PLATFORM_TOP, "pillar bottom");
  }

  // No box in the model (other than the platform itself) dips below the
  // platform top.
  for (const m of meshes) {
    const args = m.ctorArgs[0].args;
    if (m === platform || !(m.ctorArgs[0] instanceof FakeBoxGeometry)) continue;
    assert.ok(
      m.position.y - args[1] / 2 >= PLATFORM_TOP - 1e-9,
      `box at y=${m.position.y} dips below the platform top`,
    );
  }

  // Markers sit on the platform top.
  for (const marker of markers) {
    assert.equal(marker.position.y, PLATFORM_TOP);
  }
});

test("fetchDoors throws an HTTP error on a non-OK response", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: false, status: 500 });
    await assert.rejects(fetchDoors(), /HTTP 500/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fetchDoors throws when the response has no gates array", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ gates: undefined }),
    });
    await assert.rejects(fetchDoors(), /tidak berisi gates/);
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ gates: "not-an-array" }),
    });
    await assert.rejects(fetchDoors(), /tidak berisi gates/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fetchDoors returns the gates array on success", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ gates: doors.gates }),
    });
    assert.deepEqual(await fetchDoors(), doors.gates);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("initMap3D skips rendering while the map is off-screen", async () => {
  // Same stub-THREE pattern as scenes.test.js, extended with the
  // browser surface initMap3D touches (canvas element, popup element,
  // ResizeObserver, IntersectionObserver, requestAnimationFrame).
  const saved = {
    THREE: globalThis.THREE,
    document: globalThis.document,
    window: globalThis.window,
    ResizeObserver: globalThis.ResizeObserver,
    IntersectionObserver: globalThis.IntersectionObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  };
  class FakeVector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  }
  class FakeVector2 {
    set() {}
  }
  class FakeRaycaster {
    setFromCamera() {}
    intersectObjects() { return []; }
  }
  class FakeCamera extends FakeObject {
    lookAt() {}
    updateProjectionMatrix() {}
  }
  class FakeDomElement {
    constructor() { this.removed = false; this.listeners = {}; }
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
    setPointerCapture() {}
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 320, height: 260 };
    }
    remove() { this.removed = true; }
  }
  class FakeRenderer {
    constructor() {
      this.renderCalls = 0;
      this.disposed = false;
      this.domElement = new FakeDomElement();
    }
    setPixelRatio() {}
    setSize() {}
    render() { this.renderCalls += 1; }
    dispose() { this.disposed = true; }
  }
  class FakeElement {
    constructor() { this.className = ""; this.hidden = false; this.removed = false; }
    replaceChildren() {}
    append() {}
    addEventListener() {}
    remove() { this.removed = true; }
  }
  class FakeContainer {
    constructor() {
      this.clientWidth = 320;
      this.clientHeight = 260;
      this.children = [];
    }
    appendChild(el) { this.children.push(el); return el; }
  }
  class FakeResizeObserver {
    observe() {}
    disconnect() {}
  }
  let visibilityCallback;
  let visibilityObserver;
  class FakeIntersectionObserver {
    constructor(cb) {
      visibilityCallback = cb;
      this.disconnected = false;
      visibilityObserver = this;
    }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  const rafCallbacks = [];
  globalThis.THREE = {
    ...globalThis.THREE,
    Vector3: FakeVector3,
    Vector2: FakeVector2,
    Raycaster: FakeRaycaster,
    PerspectiveCamera: FakeCamera,
    WebGLRenderer: FakeRenderer,
  };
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
    return rafCallbacks.length;
  };
  globalThis.cancelAnimationFrame = () => {};

  try {
    const container = new FakeContainer();
    const handle = await initMap3D(container, doors.gates);
    assert.ok(visibilityCallback, "IntersectionObserver observes the container");
    // The synchronous first frame renders while visible.
    assert.equal(handle.renderer.renderCalls, 1);
    assert.equal(rafCallbacks.length, 1);

    // Off-screen: the next frame renders nothing, but the loop keeps
    // scheduling the next frame so it can resume.
    visibilityCallback([{ isIntersecting: false }]);
    rafCallbacks[0]();
    assert.equal(handle.renderer.renderCalls, 1, "no render while hidden");
    assert.equal(rafCallbacks.length, 2, "loop keeps scheduling while hidden");

    // Back on-screen: rendering resumes.
    visibilityCallback([{ isIntersecting: true }]);
    rafCallbacks[1]();
    assert.equal(handle.renderer.renderCalls, 2, "render resumes when visible");

    handle.dispose();
    assert.ok(visibilityObserver.disconnected, "visibility observer disconnected");
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});
