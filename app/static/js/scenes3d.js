// 3D ritual scenes, one per guide step (Task 5).
//
// Each entry of `SCENES` stages a small view on top of the Task 4 model
// (built by `buildModel` in map3d.js — platform, Ka'bah, tawaf ring,
// Sa'i corridor): it adds pilgrim markers to the given scene and returns
// `{ caption, group, update }`, where `update(elapsedSeconds)` animates
// the staged markers (tawaf circling, sa'i walking) and is undefined for
// the static scenes. `showScene(container, stepId)` is the browser entry
// point: it builds the model, stages the scene, renders it into
// `container` with a caption, and returns a handle with `dispose()`.

import { buildModel, PLATFORM_TOP } from "./map3d.js";

// One-line caption per step, in Indonesian, matching the guide text.
export const CAPTIONS = {
  "niat-ihram":
    "Berpakaian ihram dan berniat umrah di miqat, lalu perbanyak talbiyah.",
  tawaf:
    "Mengelilingi Ka'bah tujuh putaran berlawanan arah jarum jam, Ka'bah selalu di sebelah kiri.",
  sai:
    "Berjalan tujuh kali antara Safa dan Marwah, dimulai dari Safa dan berakhir di Marwah.",
  cukur:
    "Mencukur atau memotong rambut — ihram berakhir dan larangan ihram pun gugur.",
  tertib:
    "Umrah dilakukan berurutan: niat ihram, tawaf, sa'i, lalu cukur.",
};

// Fixed camera framing per scene: [x, y, z] position and look-at target.
export const SCENE_VIEWS = {
  "niat-ihram": { camera: [0, 8, 18], target: [0, 1, 6] },
  tawaf: { camera: [0, 16, 10], target: [0, 1, 0] },
  sai: { camera: [18, 8, 0], target: [8, 1, 0] },
  cukur: { camera: [14, 6, -10], target: [8, 1, -6] },
  tertib: { camera: [0, 18, 18], target: [0, 1, 0] },
};

// A small stylized pilgrim in white ihram: body cylinder standing on the
// platform (bottom = PLATFORM_TOP) with a round head. `userData.role` and
// `userData.order`/`userData.stepId` let tests and later tasks identify
// the marker without raycasting.
export function createPilgrim(x, z, color = 0xffffff) {
  const group = new THREE.Group();
  group.position.set(x, PLATFORM_TOP, z);
  group.userData.role = "pilgrim";

  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.9, 12),
    cloth,
  );
  body.position.set(0, 0.45, 0);
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.9 }),
  );
  head.position.set(0, 1.05, 0);
  group.add(head);

  return group;
}

function stage(scene, stepId, pilgrims, update) {
  const group = new THREE.Group();
  group.userData.stepId = stepId;
  for (const pilgrim of pilgrims) group.add(pilgrim);
  scene.add(group);
  return { caption: CAPTIONS[stepId], group, update };
}

const TAWAF_RADIUS = 3.6;

export const SCENES = {
  "niat-ihram"(scene) {
    // One pilgrim at the south entrance (King Abdulaziz Gate side),
    // about to enter for tawaf.
    return stage(scene, "niat-ihram", [createPilgrim(0, 9.5)]);
  },

  tawaf(scene) {
    // Seven pilgrims on the Mataf ring around the Ka'bah. Viewed from
    // above (north up), counter-clockwise is x = r·cos(a),
    // z = −r·sin(a) with a increasing: east → north → west → south.
    const pilgrims = [];
    const baseAngles = [];
    for (let i = 0; i < 7; i++) {
      const angle = (i * 2 * Math.PI) / 7;
      baseAngles.push(angle);
      pilgrims.push(createPilgrim(
        TAWAF_RADIUS * Math.cos(angle),
        -TAWAF_RADIUS * Math.sin(angle),
      ));
    }
    return stage(scene, "tawaf", pilgrims, (elapsed) => {
      for (let i = 0; i < pilgrims.length; i++) {
        const angle = baseAngles[i] + elapsed * 0.25;
        pilgrims[i].position.set(
          TAWAF_RADIUS * Math.cos(angle),
          PLATFORM_TOP,
          -TAWAF_RADIUS * Math.sin(angle),
        );
      }
    });
  },

  sai(scene) {
    // One pilgrim walking the Mas'a corridor (x = 8, between the Safa
    // pillar at z = 7 and the Marwah pillar at z = −7). The sine sweep
    // turns around smoothly at each end.
    const pilgrim = createPilgrim(8, 0);
    return stage(scene, "sai", [pilgrim], (elapsed) => {
      pilgrim.position.set(8, PLATFORM_TOP, 6 * Math.sin(elapsed * 0.35));
    });
  },

  cukur(scene) {
    // One pilgrim at the Marwah (north) end of the corridor, where
    // sa'i ends and tahallul begins.
    return stage(scene, "cukur", [createPilgrim(8, -6)]);
  },

  tertib(scene) {
    // One pilgrim per ritual step, in order along the route: south
    // entrance (niat ihram), tawaf ring, corridor south end (sa'i,
    // which starts at Safa), corridor north end (cukur/tahallul,
    // where sa'i ends at Marwah).
    const stops = [
      { stepId: "niat-ihram", x: 0, z: 9.5, color: 0xffffff },
      { stepId: "tawaf", x: 3.6, z: 0, color: 0xc9a227 },
      { stepId: "sai", x: 8, z: 6, color: 0x0b6e4f },
      { stepId: "cukur", x: 8, z: -6, color: 0x2f6fb2 },
    ];
    const pilgrims = stops.map(({ stepId, x, z, color }, index) => {
      const pilgrim = createPilgrim(x, z, color);
      pilgrim.userData.order = index + 1;
      pilgrim.userData.stepId = stepId;
      return pilgrim;
    });
    return stage(scene, "tertib", pilgrims);
  },
};

// Render the scene for `stepId` inside `container` (a `.scene-viewer`
// div created per guide step by app.js): the Task 4 model plus the
// step's staged markers, a fixed camera, and the one-line caption below
// the canvas. Re-rendering into the same container disposes the
// previous viewer first. Throws on an unknown step id or when Three.js
// failed to load. Returns a handle with `dispose()`.
export function showScene(container, stepId) {
  const sceneFn = SCENES[stepId];
  if (typeof sceneFn !== "function") {
    throw new Error(`Langkah tidak dikenal: ${stepId}`);
  }
  if (typeof THREE === "undefined") {
    throw new Error("Three.js belum dimuat (vendor/three.min.js).");
  }

  container._sceneViewer?.dispose();
  container.replaceChildren();

  const { scene } = buildModel([]);
  const staged = sceneFn(scene);
  const view = SCENE_VIEWS[stepId];

  const width = container.clientWidth || 320;
  const height = container.clientHeight || 260;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio ?? 1, 2));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 200);
  camera.position.set(...view.camera);
  camera.lookAt(new THREE.Vector3(...view.target));

  const caption = document.createElement("p");
  caption.className = "scene-caption";
  caption.textContent = staged.caption;
  container.appendChild(caption);

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  window.addEventListener("resize", resize);

  const startedAt = performance.now();
  // Pause rendering while the scene is scrolled off-screen (same
  // pattern as initMap3D): the RAF loop keeps running so rendering
  // resumes the moment the viewer is visible again. The animation
  // clock is absolute (now - startedAt), so skipping frames while
  // hidden does not desync the staged animation.
  let visible = true;
  const visibilityObserver = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
  });
  visibilityObserver.observe(container);
  let raf = 0;
  let disposed = false;
  function frame(now) {
    if (disposed) return;
    if (visible) {
      staged.update?.((now - startedAt) / 1000);
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  const handle = {
    stepId,
    caption: staged.caption,
    scene,
    camera,
    renderer,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener("resize", resize);
      renderer.dispose();
      renderer.domElement.remove();
      caption.remove();
    },
  };
  container._sceneViewer = handle;
  return handle;
}
