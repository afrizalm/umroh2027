// Peta 3D Masjidil Haram (stylized / skematis, bukan skala resmi).
//
// Uses the vendored Three.js 0.160.0 global (`window.THREE`, loaded via
// `static/vendor/three.min.js`) and the doors from `GET /api/doors`.
// Schematic axes from the API's model_note: x -1 (barat) -> 1 (timur),
// z -1 (utara) -> 1 (selatan). Orbit/zoom are implemented inline
// (drag to rotate, scroll / pinch to zoom) — no OrbitControls dependency.
//
// `initMap3D(container, doors)` is the entry point; the model-building
// helpers are exported so later tasks can reuse the model pieces.

export const MODEL_HALF = 10; // world units per schematic unit (1 = edge)

// Top surface of the mosque platform (BoxGeometry height 0.4, centre
// y = 0.2). Every model element that sits on the platform uses this as
// its y datum so nothing is buried inside the platform.
export const PLATFORM_TOP = 0.4;

// Convert a schematic door position {x, z} (each in [-1, 1]) to a
// position on the model's ground plane.
export function positionToWorld(position) {
  return { x: position.x * MODEL_HALF, z: position.z * MODEL_HALF };
}

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

export function createKaaba() {
  const group = new THREE.Group();
  // Black cube with a gold band near the top.
  group.add(mesh(
    new THREE.BoxGeometry(2.6, 2.6, 2.6),
    new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 }),
    0, PLATFORM_TOP + 1.3, 0,
  ));
  group.add(mesh(
    new THREE.BoxGeometry(2.66, 0.28, 2.66),
    new THREE.MeshStandardMaterial({
      color: 0xc9a227, roughness: 0.35, metalness: 0.6,
    }),
    0, PLATFORM_TOP + 2.15, 0,
  ));
  return group;
}

export function createTawafRing() {
  // Flat ring (Mataf) around the Ka'bah.
  const ring = mesh(
    new THREE.RingGeometry(2.2, 5, 64),
    new THREE.MeshStandardMaterial({
      color: 0xe8e2d4, roughness: 0.9, side: THREE.DoubleSide,
    }),
    0, PLATFORM_TOP + 0.02, 0,
  );
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

export function createSaiCorridor() {
  // Mas'a (Safa–Marwah) corridor on the east side of the model,
  // running north (Marwah) to south (Safa).
  const group = new THREE.Group();
  const floor = mesh(
    new THREE.BoxGeometry(3, 0.3, 14),
    new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.9 }),
    8, PLATFORM_TOP + 0.15, 0,
  );
  group.add(floor);
  // Endpoint pillars: Marwah at the north end, Safa at the south end.
  const pillarMaterial = new THREE.MeshStandardMaterial({
    color: 0x0b6e4f, roughness: 0.5,
  });
  for (const z of [-7, 7]) {
    group.add(mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 1.6, 16),
      pillarMaterial,
      8, PLATFORM_TOP + 0.8, z,
    ));
  }
  return group;
}

export function createDoorMarker(gate) {
  // Gold sphere on a short stem, placed at the gate's schematic edge.
  const group = new THREE.Group();
  const { x, z } = positionToWorld(gate.position);
  group.position.set(x, PLATFORM_TOP, z);
  group.add(mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a6d1b, roughness: 0.5 }),
    0, 0.45, 0,
  ));
  const head = mesh(
    new THREE.SphereGeometry(0.45, 24, 16),
    new THREE.MeshStandardMaterial({
      color: 0xc9a227, roughness: 0.3, metalness: 0.5,
      emissive: 0x332200,
    }),
    0, 1.15, 0,
  );
  head.userData.gate = gate;
  group.add(head);
  group.userData.gate = gate;
  return group;
}

// Assemble the full stylized model: ground, mosque platform, Ka'bah,
// tawaf ring, sa'i corridor, and one marker per door.
export function buildModel(doors) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2efe9);

  const ground = mesh(
    new THREE.PlaneGeometry(48, 48),
    new THREE.MeshStandardMaterial({ color: 0xdfe3da, roughness: 1 }),
    0, 0, 0,
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Mosque platform (edges at +/-MODEL_HALF, where the doors sit).
  scene.add(mesh(
    new THREE.BoxGeometry(MODEL_HALF * 2 + 1, 0.4, MODEL_HALF * 2 + 1),
    new THREE.MeshStandardMaterial({ color: 0xefe6d0, roughness: 0.9 }),
    0, 0.2, 0,
  ));

  scene.add(createKaaba());
  scene.add(createTawafRing());
  scene.add(createSaiCorridor());

  const markers = (doors ?? []).map((gate) => {
    const marker = createDoorMarker(gate);
    scene.add(marker);
    return marker;
  });

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(12, 20, 8);
  scene.add(sun);

  return { scene, markers };
}

// Fetch the gates from GET /api/doors. Same error pattern as renderMap
// in app.js: a non-OK response throws an HTTP error (instead of surfacing
// a confusing JSON.parse error on an HTML error page), and a response
// without a `gates` array throws instead of rendering a marker-less map.
export async function fetchDoors() {
  const response = await fetch("/api/doors");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.gates)) {
    throw new Error("Respons /api/doors tidak berisi gates.");
  }
  return data.gates;
}

// Build the interactive map inside `container`.
// `doors` is the array of gates from GET /api/doors; when omitted it is
// fetched from /api/doors. Returns handles for the scene, or throws when
// Three.js failed to load.
export async function initMap3D(container, doors) {
  if (typeof THREE === "undefined") {
    throw new Error("Three.js belum dimuat (vendor/three.min.js).");
  }
  const gates = doors ?? await fetchDoors();
  const { scene, markers } = buildModel(gates);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio ?? 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(
    50,
    container.clientWidth / container.clientHeight,
    0.1,
    200,
  );

  // Inline orbit controls: drag rotates, wheel / pinch zooms.
  const target = new THREE.Vector3(0, 1, 0);
  const orbit = { theta: 0.7, phi: 1.05, radius: 30 };
  const MIN_RADIUS = 9;
  const MAX_RADIUS = 55;
  function applyCamera() {
    orbit.phi = Math.max(0.15, Math.min(Math.PI / 2 - 0.05, orbit.phi));
    orbit.radius = Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, orbit.radius));
    camera.position.set(
      target.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      target.y + orbit.radius * Math.cos(orbit.phi),
      target.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta),
    );
    camera.lookAt(target);
  }
  applyCamera();

  const pointers = new Map();
  let downAt = null;
  let pinchDistance = 0;
  renderer.domElement.addEventListener("pointerdown", (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    renderer.domElement.setPointerCapture(event.pointerId);
    if (pointers.size === 1) downAt = { x: event.clientX, y: event.clientY };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  renderer.domElement.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    const prev = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      orbit.theta -= (event.clientX - prev.x) * 0.005;
      orbit.phi -= (event.clientY - prev.y) * 0.005;
      applyCamera();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0) orbit.radius *= pinchDistance / distance;
      pinchDistance = distance;
      applyCamera();
    }
  });
  function endPointer(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchDistance = 0;
  }
  renderer.domElement.addEventListener("pointerup", (event) => {
    // A tap (not a drag) on a marker opens its popup.
    if (downAt && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) < 6) {
      pickMarker(event);
    }
    downAt = null;
    endPointer(event);
  });
  renderer.domElement.addEventListener("pointercancel", endPointer);
  renderer.domElement.addEventListener("wheel", (event) => {
    event.preventDefault();
    orbit.radius *= 1 + Math.sign(event.deltaY) * 0.08;
    applyCamera();
  }, { passive: false });

  // Popup shown when a door marker is tapped.
  const popup = document.createElement("div");
  popup.className = "map-popup";
  popup.hidden = true;
  container.appendChild(popup);
  function showGate(gate) {
    popup.replaceChildren();
    const title = document.createElement("h3");
    title.textContent = gate.number
      ? `${gate.name} (No. ${gate.number})` : gate.name;
    const desc = document.createElement("p");
    desc.textContent = gate.description;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "map-popup-close";
    close.textContent = "Tutup";
    close.setAttribute("aria-label", "Tutup info pintu");
    close.addEventListener("click", () => { popup.hidden = true; });
    popup.append(title, desc, close);
    popup.hidden = false;
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pickMarker(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(markers, true)[0];
    const gate = hit?.object?.userData?.gate
      ?? hit?.object?.parent?.userData?.gate;
    if (gate) showGate(gate);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  window.addEventListener("resize", resize);

  // Pause rendering while the map is scrolled off-screen: six WebGL
  // contexts rendering at full frame rate would drain a phone battery
  // for nothing. The RAF loop keeps running so rendering resumes the
  // moment the map is visible again.
  let visible = true;
  const visibilityObserver = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
  });
  visibilityObserver.observe(container);

  let raf = 0;
  let disposed = false;
  function frame() {
    if (disposed) return;
    if (visible) renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  frame();

  return {
    scene,
    camera,
    renderer,
    markers,
    showGate,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener("resize", resize);
      renderer.dispose();
      renderer.domElement.remove();
      popup.remove();
    },
  };
}
