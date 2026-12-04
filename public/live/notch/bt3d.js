// Bluetooth device card: a small 3D model of the device that spins in when it connects (renderer/app.js › showBtCard).
// Every model is built here from simple shapes (our own stylized designs, no outside 3D assets), one per device kind
// from src/bluetooth.js: earbuds, headphones, speaker, keyboard, mouse, gamepad, generic.
// three.js (~690 KB) is loaded the first time a device connects, not at startup. The renderer and the lighting are
// kept for the next card; the model is thrown away and the frame loop stops as soon as the card closes.
//
//   window.notchBt3D.show(canvas, kind, model?, { zoom, turntable, eye }?) → Promise<boolean>   false: no WebGL here (the caller shows the pill)
//     model: { url: 'models/airpods-3.glb', opts: { rotation: [x, y, z] degrees, tilt: degrees, spinIn: turns, hide: ['Case*'] } }
//     a 3D model file (main.js finds it in renderer/models); if it can't be loaded, the built-in model for `kind`
//   window.notchBt3D.stop()

let T = null, renderer = null, scene = null, camera = null, envTex = null, model = null, raf = 0, t0 = 0;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

async function setup(canvas) {
  if (!T) T = await import('../node_modules/three/build/three.module.min.js');
  // a different canvas (compact pill ↔ large card): start over; the lighting belongs to the old WebGL context too
  if (renderer && renderer.domElement !== canvas) {
    stop();
    if (envTex) envTex.dispose();
    renderer.dispose(); renderer = null; scene = null; envTex = null;
  }
  if (!renderer) {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(30, 1, 0.1, 30);
    camera.position.set(0, 0.45, 5.4);
    camera.lookAt(0, 0, 0);
    // a soft studio to reflect: dim walls, a big light above, strips left and right (glossy plastic and metal need
    // something to reflect, or they look flat and dark)
    const studio = new T.Scene();
    studio.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.MeshBasicMaterial({ color: 0x1c1d22, side: T.BackSide })));
    const panel = (w, h, x, y, z, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
    panel(8, 4, 0, 7, 1, 0xffffff);
    panel(2, 7, -6, 1, 3, 0xc8d4ff);
    panel(2, 7, 6, 1, 3, 0xffe9d6);
    panel(6, 2, 0, -2, 7, 0x6a6d75);
    const pmrem = new T.PMREMGenerator(renderer);
    envTex = pmrem.fromScene(studio, 0.035).texture;
    pmrem.dispose();
    studio.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    scene.environment = envTex;
    const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(2.5, 4, 5); scene.add(key);
    const rim = new T.DirectionalLight(0x9fb8ff, 2.2); rim.position.set(-3, 2, -4); scene.add(rim);
    const rim2 = new T.DirectionalLight(0xffe2c4, 1.4); rim2.position.set(3.5, 1, -3); scene.add(rim2);
    scene.add(new T.HemisphereLight(0xffffff, 0x30323a, 0.5));
  }
  // the canvas's CSS size (it must be showing): 116 px in the card, about the pill's height in the compact view
  const r = canvas.getBoundingClientRect();
  const w = Math.round(r.width) || canvas.clientWidth || 116, h = Math.round(r.height) || canvas.clientHeight || 116;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

/* ---------- model files (.glb) ---------- */
// three's glTF loader imports 'three' by name: index.html maps that name to the same file (import map), so the loader
// and this module share one copy of three. Loaded once per file, then cloned for each card.
let GLTFLoader = null;
const fileCache = new Map();
async function loadFile(url) {
  if (!GLTFLoader) ({ GLTFLoader } = await import('../node_modules/three/examples/jsm/loaders/GLTFLoader.js'));
  if (!fileCache.has(url)) {
    fileCache.set(url, new GLTFLoader().loadAsync(url).then((g) => g.scene).catch((e) => { fileCache.delete(url); throw e; }));
  }
  return fileCache.get(url);
}
async function fileModel(model) {
  const scene = await loadFile(model.url), o = model.opts || {}, rad = (d) => (+d || 0) * Math.PI / 180;
  const g = new T.Group(), copy = scene.clone(true);
  // "hide": parts of the file to leave out (e.g. the charging case), matched by name, case-insensitive; "*" = any text.
  // Removed rather than made invisible, so the framing (fit) only measures what's shown.
  if (Array.isArray(o.hide) && o.hide.length) {
    const res = o.hide.map((p) => new RegExp('^' + String(p).split('*').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i'));
    const drop = [];
    copy.traverse((n) => { if (n !== copy && n.name && res.some((r) => r.test(n.name))) drop.push(n); });
    drop.forEach((n) => n.parent && n.parent.remove(n));
  }
  if (Array.isArray(o.rotation)) copy.rotation.set(rad(o.rotation[0]), rad(o.rotation[1]), rad(o.rotation[2]));
  g.add(copy);
  g.userData.tilt = o.tilt != null ? rad(o.tilt) : 0;   // model files are seen straight from the front unless told otherwise
  if (o.spinIn != null) g.userData.spinIn = +o.spinIn;
  g.userData.shared = true;   // geometry / materials belong to the cached file: never disposed with the card
  return g;
}

/* ---------- materials + small shape helpers ---------- */
function materials() {
  return {
    gloss: new T.MeshPhysicalMaterial({ color: 0xf4f4f1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }),
    tip: new T.MeshStandardMaterial({ color: 0xd9d9d6, roughness: 0.8 }),
    grille: new T.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.55, metalness: 0.4 }),
    alu: new T.MeshStandardMaterial({ color: 0xc8cad0, roughness: 0.3, metalness: 1 }),
    graphite: new T.MeshStandardMaterial({ color: 0x6b6e78, roughness: 0.35, metalness: 0.75 }),
    cushion: new T.MeshStandardMaterial({ color: 0x45474e, roughness: 0.9 }),
    fabric: new T.MeshStandardMaterial({ color: 0x7d8086, roughness: 1 }),
    black: new T.MeshPhysicalMaterial({ color: 0x0d0d0f, roughness: 0.2, clearcoat: 1 }),
    key: new T.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.6 }),
    glow: new T.MeshStandardMaterial({ color: 0x0a84ff, emissive: 0x2f8fff, emissiveIntensity: 2.2, roughness: 0.4 }),
    red: new T.MeshStandardMaterial({ color: 0xff453a, roughness: 0.4 }),
    green: new T.MeshStandardMaterial({ color: 0x30d158, roughness: 0.4 }),
    blue: new T.MeshStandardMaterial({ color: 0x0a84ff, roughness: 0.4 }),
    yellow: new T.MeshStandardMaterial({ color: 0xffd60a, roughness: 0.4 }),
    inside: new T.MeshStandardMaterial({ color: 0xc4c6cc, roughness: 0.6, side: T.DoubleSide }),
    well: new T.MeshStandardMaterial({ color: 0x8a8d95, roughness: 0.7 }),
    led: new T.MeshStandardMaterial({ color: 0x30d158, emissive: 0x30d158, emissiveIntensity: 2.5 })
  };
}
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); return m; };
/* a rounded cylinder (radius r, height h, edge radius e) along y, as a lathe */
function roundedCylinder(r, h, e, seg = 64) {
  const pts = [new T.Vector2(0, -h / 2)];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * (i / 8); pts.push(new T.Vector2(r - e + Math.cos(a) * e, -h / 2 + e + Math.sin(a) * e)); }
  for (let i = 0; i <= 8; i++) { const a = (Math.PI / 2) * (i / 8); pts.push(new T.Vector2(r - e + Math.cos(a) * e, h / 2 - e + Math.sin(a) * e)); }
  pts.push(new T.Vector2(0, h / 2));
  return new T.LatheGeometry(pts, seg);
}

/* ---------- models (each is built roughly 2 units tall; fit() scales it to the frame) ---------- */
/* NotchAll's own earbud design (deliberately not any maker's product): a rounded bud with a brushed-metal touch pad on
   its outer face, a short flattened stem with a metal collar, and a pebble-shaped case with a metal seam that opens. */
function bud(m, side) {             // side: -1 left, 1 right
  const g = new T.Group();
  const head = mesh(new T.SphereGeometry(0.34, 48, 32), m.gloss); head.scale.set(1, 0.88, 1.12); g.add(head);
  const tip = mesh(new T.SphereGeometry(0.2, 32, 24), m.tip, -side * 0.27, 0.02, -0.12); tip.scale.set(0.85, 1, 0.8); g.add(tip);
  const n = new T.Vector3(side * 0.95, 0.18, 0.3).normalize();
  const pad = mesh(new T.CircleGeometry(0.13, 40), m.alu); pad.scale.set(1, 0.75, 1);
  pad.position.set(n.x * 0.35, n.y * 0.305, n.z * 0.385); pad.lookAt(pad.position.clone().add(n)); g.add(pad);
  const stem = mesh(new T.CapsuleGeometry(0.095, 0.42, 12, 32), m.gloss, side * 0.03, -0.42, 0.04); stem.scale.set(1, 1, 0.8); g.add(stem);
  const collar = mesh(new T.TorusGeometry(0.094, 0.017, 12, 40), m.alu, side * 0.03, -0.29, 0.04); collar.rotation.x = Math.PI / 2; collar.scale.set(1, 0.8, 1); g.add(collar);
  return g;
}
const LID_OPEN = -1.75;             // radians the lid swings back
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const MODELS = {
  earbuds(m) {
    const g = new T.Group();
    // case: two halves of a flattened sphere ("pebble"), metal seam ring, lid hinged at the back, status light at the front
    const SX = 1, SY = 0.38, SZ = 0.7;
    const base = mesh(new T.SphereGeometry(1, 72, 36, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m.gloss); base.scale.set(SX, SY, SZ); g.add(base);
    const floor = mesh(new T.CircleGeometry(0.97, 72), m.inside, 0, 0.002); floor.rotation.x = -Math.PI / 2; floor.scale.set(SX, SZ, 1); g.add(floor);
    for (const s of [-1, 1]) { const w = mesh(new T.CircleGeometry(0.2, 40), m.well, s * 0.4, 0.004); w.rotation.x = -Math.PI / 2; w.scale.set(1, 1.3, 1); g.add(w); }
    const seam = mesh(new T.TorusGeometry(1, 0.022, 12, 120), m.alu); seam.rotation.x = Math.PI / 2; seam.scale.set(SX, SZ, 1); g.add(seam);
    g.add(mesh(new T.SphereGeometry(0.03, 16, 12), m.led, 0, -0.1, SZ * 0.985));
    const hinge = new T.Group(); hinge.position.set(0, 0, -SZ); g.add(hinge);
    const lid = mesh(new T.SphereGeometry(1, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2), m.gloss, 0, 0, SZ); lid.scale.set(SX, 0.3, SZ); hinge.add(lid);
    const ceil = mesh(new T.CircleGeometry(0.97, 72), m.inside, 0, -0.002, SZ); ceil.rotation.x = Math.PI / 2; ceil.scale.set(SX, SZ, 1); hinge.add(ceil);
    // the buds hover above their wells once the lid is open
    const buds = [-1, 1].map((s) => { const b = bud(m, s); b.position.set(s * 0.42, 0.95, 0.05); b.rotation.y = -s * 0.55; g.add(b); return b; });
    hinge.rotation.x = LID_OPEN;   // fit() measures the open pose; update() then plays the opening from closed
    g.userData.tilt = 0.32;
    g.userData.spinIn = 0.5;       // half a turn on the way in: the lid and the buds are the show here
    g.userData.update = (t) => {
      hinge.rotation.x = LID_OPEN * easeOut(clamp01((t - 0.25) / 0.75));
      buds.forEach((b, i) => {
        const k = clamp01((t - 0.75 - i * 0.12) / 0.7);
        b.visible = k > 0;
        b.position.y = 0.2 + 0.75 * easeBack(k) + (k >= 1 ? Math.sin(t * 2.4 + i * 1.7) * 0.03 : 0);
        b.scale.setScalar(0.5 + 0.5 * easeOut(k));
      });
    };
    return g;
  },
  headphones(m) {
    const g = new T.Group();
    g.add(mesh(new T.TorusGeometry(0.95, 0.07, 20, 96, Math.PI), m.alu, 0, 0.15));
    const pad = mesh(new T.TorusGeometry(0.88, 0.06, 16, 80, Math.PI * 0.7), m.cushion, 0, 0.15); pad.rotation.z = Math.PI * 0.15; g.add(pad);
    for (const s of [-1, 1]) {
      g.add(mesh(new T.CylinderGeometry(0.028, 0.028, 0.32, 16), m.alu, s * 0.95, 0.04));
      const cup = mesh(roundedCylinder(0.4, 0.34, 0.12), m.graphite, s * 0.95, -0.42); cup.rotation.z = Math.PI / 2; g.add(cup);
      const cush = mesh(new T.TorusGeometry(0.27, 0.1, 20, 48), m.cushion, s * 0.74, -0.42); cush.rotation.y = Math.PI / 2; g.add(cush);
    }
    return g;
  },
  speaker(m) {
    const g = new T.Group();
    g.add(mesh(roundedCylinder(0.6, 1.4, 0.22), m.fabric));
    const top = mesh(new T.CircleGeometry(0.44, 48), m.black, 0, 0.701); top.rotation.x = -Math.PI / 2; g.add(top);
    const ring = mesh(new T.TorusGeometry(0.26, 0.022, 12, 64), m.glow, 0, 0.71); ring.rotation.x = Math.PI / 2; g.add(ring);
    g.userData.tilt = 0.4;
    return g;
  },
  mouse(m) {
    const g = new T.Group();
    const shell = mesh(new T.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), m.gloss); shell.scale.set(0.58, 0.32, 1); g.add(shell);
    const base = mesh(new T.CircleGeometry(1, 64), m.graphite, 0, 0.001); base.rotation.x = Math.PI / 2; base.scale.set(0.58, 1, 1); g.add(base);
    g.userData.tilt = 0.75;
    return g;
  },
  keyboard(m) {
    const g = new T.Group();
    g.add(mesh(new T.BoxGeometry(2.3, 0.08, 0.86), m.alu));
    const cols = 12, rows = 4, k = 0.15, gap = 0.035;
    const keys = new T.InstancedMesh(new T.BoxGeometry(k, 0.05, k), m.key, cols * rows + 1);
    const o = new T.Object3D(); let i = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      o.position.set((c - (cols - 1) / 2) * (k + gap), 0.06, (r - rows / 2) * (k + gap)); o.updateMatrix(); keys.setMatrixAt(i++, o.matrix);
    }
    o.position.set(0, 0.06, (rows / 2) * (k + gap)); o.scale.set(6, 1, 1); o.updateMatrix(); keys.setMatrixAt(i, o.matrix);
    g.add(keys);
    g.userData.tilt = 0.85;
    return g;
  },
  gamepad(m) {
    const g = new T.Group();
    const body = mesh(new T.CapsuleGeometry(0.4, 0.9, 12, 32), m.gloss); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.55); g.add(body);
    for (const s of [-1, 1]) {
      const grip = mesh(new T.CapsuleGeometry(0.26, 0.5, 12, 24), m.gloss, s * 0.68, -0.38, -0.02); grip.rotation.z = s * 0.55; grip.scale.set(1, 1, 0.8); g.add(grip);
    }
    const b = new T.SphereGeometry(0.065, 16, 12);
    [[0.55, 0.12, m.yellow], [0.68, 0, m.red], [0.42, 0, m.blue], [0.55, -0.12, m.green]].forEach(([x, y, mat]) => g.add(mesh(b, mat, x, y, 0.2)));
    g.add(mesh(new T.BoxGeometry(0.3, 0.08, 0.06), m.black, -0.55, 0, 0.2), mesh(new T.BoxGeometry(0.08, 0.3, 0.06), m.black, -0.55, 0, 0.2));
    g.userData.tilt = 0.3;
    return g;
  },
  generic(m) {
    const g = new T.Group();
    g.add(mesh(roundedCylinder(0.75, 0.3, 0.12), m.gloss));
    const ring = mesh(new T.TorusGeometry(0.42, 0.025, 12, 64), m.glow, 0, 0.152); ring.rotation.x = Math.PI / 2; g.add(ring);
    g.userData.tilt = 0.7;
    return g;
  }
};

/* holder (tilted toward the camera, scaled to the frame) › spin (turns on the device's own up axis) › centred model.
   Scaled so it fills the frame from every angle while it turns. */
function fit(obj) {
  const s = new T.Box3().setFromObject(obj).getBoundingSphere(new T.Sphere());
  const holder = new T.Group(), spin = new T.Group(), inner = new T.Group();
  inner.add(obj);
  inner.position.copy(s.center).multiplyScalar(-1);
  spin.add(inner);
  holder.add(spin);
  holder.rotation.x = obj.userData.tilt || 0;
  holder.scale.setScalar(1.4 / s.radius);
  holder.userData = { spin, s: holder.scale.x, update: obj.userData.update, spinIn: obj.userData.spinIn ?? 1, shared: !!obj.userData.shared };
  if (holder.userData.update) holder.userData.update(0);
  return holder;
}

function disposeModel() {
  if (!model) return;
  scene.remove(model);
  if (model.userData.shared) { model = null; return; }
  const mats = new Set();
  model.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); mats.add(o.material); } });
  mats.forEach((mt) => mt.dispose());
  model = null;
}

const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeBack = (x) => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function frame(now) {
  raf = requestAnimationFrame(frame);
  const t = (now - t0) / 1000, e = Math.min(1, t / 1.6);
  const spin = model.userData.spin;
  const update = model.userData.update;
  if (reduceMotion.matches) { spin.rotation.y = model.userData.turntable ? 0 : 0.5; if (update) update(99); }
  else if (model.userData.turntable) {
    // compact view: a plain turntable, starting from the front, about one turn while it shows; pops in once
    spin.rotation.y = t * 1.3;
    if (update) update(t);
    model.scale.setScalar(model.userData.s * (0.75 + 0.25 * easeBack(Math.min(1, t / 0.5))));
  } else {
    // spins in (a full turn by default, slowing down), then keeps turning slowly and floats a little
    spin.rotation.y = -0.35 - Math.PI * 2 * model.userData.spinIn * (1 - easeOut(e)) + t * 0.6;
    if (update) update(t);
    model.position.y = Math.sin(t * 2.1) * 0.035;
    model.scale.setScalar(model.userData.s * (0.6 + 0.4 * easeBack(Math.min(1, t / 0.7))));
  }
  renderer.render(scene, camera);
}

async function show(canvas, kind, file, { zoom = 1, turntable = false, eye = 0.45 } = {}) {
  try {
    await setup(canvas);
  } catch (err) {
    console.warn('[bt3d] no 3D here:', err && err.message);
    return false;
  }
  let obj = null;
  if (file && file.url) {
    try { obj = await fileModel(file); } catch (err) { console.warn('[bt3d] could not load', file.url, err && err.message); }
  }
  stop();
  model = fit(obj || (MODELS[kind] || MODELS.generic)(materials()));
  model.userData.s *= zoom; model.scale.setScalar(model.userData.s);   // a little closer in the small compact view
  model.userData.turntable = turntable;
  camera.position.set(0, eye, 5.4); camera.lookAt(0, 0, 0);   // eye 0 = level with the model (straight-on front view)
  scene.add(model);
  t0 = performance.now();
  raf = requestAnimationFrame(frame);
  return true;
}

function stop() {
  cancelAnimationFrame(raf); raf = 0;
  if (scene) disposeModel();
}

window.notchBt3D = { show, stop };
