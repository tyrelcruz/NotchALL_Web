// NotchAll renderer
const $ = (s) => document.querySelector(s);
const notch = $('#notch');
const api = window.notchAPI;
/* features that only exist on macOS: their tab or menu item is not shown on Windows / Linux (see also settings.js) */
const IS_MAC = api.platform === 'darwin';
const MAC_ONLY_TABS = new Set(['stack']);   // Site Stack reads the browser's tab through Apple Events

/* ---------- hover tooltips ----------
   Native title tooltips open BEHIND the notch (it floats at screen-saver level) and restart whenever a 1-second
   refresh rewrites the title (TTL, limits…). So every title in this window is drawn in-page instead:
   el.title = '…' stores data-tip, and static / innerHTML title="" attributes are converted as they appear. */
(() => {
  const tip = document.createElement('div');
  tip.id = 'tip';
  document.body.appendChild(tip);
  let cur = null, timer = 0;
  const place = () => {
    if (!cur || !tip.classList.contains('on')) return;
    const text = cur.getAttribute('data-tip') || '';
    if (!cur.isConnected || !text || !cur.getClientRects().length) return hide();
    if (tip.textContent !== text) tip.textContent = text;
    const r = cur.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, M = 6;
    const x = Math.min(Math.max(M, r.left + r.width / 2 - w / 2), innerWidth - w - M);
    let y = r.bottom + M;
    if (y + h > innerHeight - M) y = Math.max(M, r.top - h - M);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const hide = () => { clearTimeout(timer); cur = null; tip.classList.remove('on'); };
  const show = (el) => {
    hide(); cur = el;
    timer = setTimeout(() => { if (cur !== el) return; tip.textContent = el.getAttribute('data-tip') || ''; tip.classList.add('on'); place(); }, 450);
  };
  Object.defineProperty(HTMLElement.prototype, 'title', {
    configurable: true,
    get() { return this.getAttribute('data-tip') || ''; },
    set(v) {
      if (v) this.setAttribute('data-tip', String(v)); else this.removeAttribute('data-tip');
      if (this === cur) place();   // live text (e.g. the TTL countdown) updates in place, no flicker
    }
  });
  const adopt = (el) => {
    if (!el.hasAttribute || !el.hasAttribute('title')) return;
    const v = el.getAttribute('title');
    el.removeAttribute('title');
    if (v) el.setAttribute('data-tip', v); else el.removeAttribute('data-tip');
  };
  const adoptTree = (n) => { if (n.nodeType !== 1) return; adopt(n); n.querySelectorAll('[title]').forEach(adopt); };
  adoptTree(document.body);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'attributes') adopt(m.target);
      else m.addedNodes.forEach(adoptTree);
    }
    if (cur && !cur.isConnected) hide();
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (el === cur) return;
    if (el && el.getAttribute('data-tip')) show(el); else hide();
  });
  document.addEventListener('mouseleave', hide);
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('wheel', hide, { capture: true, passive: true });
  window.addEventListener('blur', hide);
})();

/* size the closed pill to the real notch height */
const notchH = +new URLSearchParams(location.search).get('h') || 32;
document.documentElement.style.setProperty('--closed-h', notchH + 'px');
// Linux top bar (GNOME / Pop!_OS): the strip of the notch behind the bar takes no clicks, so the closed notch reaches
// through it and its content sits below (style.css: --bar-top / --mini-h). 0 everywhere else.
const barTop = Math.min(+new URLSearchParams(location.search).get('bar') || 0, notchH);
document.documentElement.style.setProperty('--bar-top', barTop + 'px');
// collapsed pill = real camera width + 4px each side, so wing content always sits outside the camera
const camW = +new URLSearchParams(location.search).get('cam') || 0;
if (camW) document.documentElement.style.setProperty('--closed-w', camW + 8 + 'px');
// the real camera width (0 without one): the open notch's title row only has to keep clear of THIS, not of a wider custom pill
document.documentElement.style.setProperty('--cam-w', (new URLSearchParams(location.search).get('notch') === '1' && camW ? camW + 8 : 0) + 'px');

/* Linux top bar (GNOME / Pop!_OS): the bar's clock is centred, right under the pill, so the closed pill shows the time
   in its middle instead (like the camera on a Mac: the wings' content goes either side of it). main.js ›
   linuxClockFormat: "<12h|24h>,<date>,<weekday>,<seconds>", GNOME's own clock settings. */
const barClock = (() => {
  const qs = new URLSearchParams(location.search), q = qs.get('clock');
  const el = document.getElementById('barClock');
  if (!q || !el) return null;
  const [fmt, date, wd, sec] = q.split(',');
  // the bar's own font (GNOME › interface font), so it reads like the clock it replaces
  const font = qs.get('clockFont');
  if (font) el.style.fontFamily = `"${font.replace(/["\\]/g, '')}", system-ui, sans-serif`;
  const time = { hour: 'numeric', minute: '2-digit', ...(sec === '1' ? { second: '2-digit' } : {}), hour12: fmt === '12h' };
  /* busy = the pill is showing something either side (music, a call, a download…: it is wider than its idle width).
     Then the clock drops the date and steps back (style.css › #notch.clock-busy), so the wings' content leads. */
  let lastText = null, busy = false;
  const tick = () => {
    const d = new Date();
    const day = !busy && (date === '1' || wd === '1')
      ? d.toLocaleDateString(undefined, { ...(wd === '1' ? { weekday: 'short' } : {}), ...(date === '1' ? { month: 'short', day: 'numeric' } : {}) }) + '\u2002'
      : '';
    const t = day + d.toLocaleTimeString(undefined, time);
    if (t === lastText) return;
    // a longer or shorter text (9:59 → 10:00, the date coming or going): resize the pill around it
    // (not on the first tick: the settings aren't loaded yet, and applySettings sizes the pill anyway)
    const resize = lastText !== null && t.length !== lastText.length;
    el.textContent = lastText = t;
    if (resize) applySize();
  };
  new ResizeObserver(() => {
    if (notch.classList.contains('open')) return;
    const idleW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--closed-w')) || 0;
    const b = notch.offsetWidth > idleW + 20;   // + hover's grow (12 px) and some slack
    if (b === busy) return;
    busy = b;
    notch.classList.toggle('clock-busy', b);
    lastText = null; tick(); applySize();   // the gap either side of the clock changes too
  }).observe(notch);
  el.hidden = false;
  document.documentElement.classList.add('bar-clock');
  tick();
  setInterval(tick, 1000);
  return el;
})();

/* ---------- open / close + click-through ----------
   hover  -> highlight only (slight grow)
   click  -> open
   click elsewhere (window loses focus) or Esc -> close            */
let isOpen = false;
// features can hold the notch open (teleprompter running / locked); while held, clicks outside
// the notch pass through to the apps underneath instead of closing it
const holds = {};
const holdOpen = () => Object.values(holds).some((f) => f());
let prompterBusy = false;   // teleprompter counting down / scrolling (set by the Teleprompter section)
let coachBusy = false;      // Prompter coach listening (Interview / Practice)
/* open ⇄ closed hand-off: the header row (tab title + battery) and the collapsed wings (a meeting's title + "in 4m",
   an alert…) sit in the same spots beside the camera. Closing, the wings wait (.closing, style.css) until the header
   has faded, then play their entrance, so the two never show on top of each other. */
let closingT = 0;
function openClass(open) {
  const was = notch.classList.contains('open');
  notch.classList.toggle('open', open);
  clearTimeout(closingT);
  if (open || !was) { notch.classList.remove('closing'); return; }
  notch.classList.add('closing');
  closingT = setTimeout(() => notch.classList.remove('closing'), 170);
}
function setOpen(open) {
  if (open && !isOpen && S.glass && !glassNative()) { if (glassScreen()) glassBackdrop(); glassMorph(); }
  glassLive(open);   // live glass while open (stops when it closes)
  // Windows: Glass is a tint until Screen glass is turned on (src/glassmode.js): say so once, the first time it opens
  if (open && !isOpen && api.platform === 'win32' && S.glass && !S.glassCapture) setTimeout(() => tip('screen-glass', 'Want the glass to bend what\'s behind it? Turn on Screen glass in Settings › Look'), 1500);
  isOpen = open;
  openClass(open);
  glassNativeSync();   // system glass (macOS): show it under the opening notch / hide it once closed
  try { if (open) ssOnOpen(); else ssClosePopups(); } catch {}   // Site Stack: rescan the front tab if showing; closing the notch closes its pop-ups
  if (!open) try { calPopHide(); } catch {}   // the calendar overview (see calendar + clock; not set up yet during init)
  try { calStripHome(); } catch {}            // the week strip starts on this week every time the notch opens
  try { lyrLoop(); if (open) lyrSync(true); } catch {}   // lyrics follow the song only while the notch is open
  if (open && agAlert) {   // opened from a Claude heads-up: go straight to that session
    const id = agAlert.id, dir = agAlert.dir; clearAgAlert();
    const b = document.querySelector('#tabs [data-tab="agents"]');
    if (b && !b.hidden) {
      // a session from the other account: show that account's sessions first, or it isn't in the list to select
      if (dir && agAcct && dir !== agAcct) { agAcct = dir; try { localStorage.setItem('agAccount', dir); } catch {} renderAcctPill(); renderAgLimits(); pollAgents(); }
      if (typeof selected !== 'undefined' && id) selected = id; b.click(); if (typeof renderAgents === 'function') renderAgents();
    }
  }
  // clicked while something is downloading: show the downloads
  if (open && !agAlert && typeof dlState !== 'undefined' && dlState.active) showTab('downloads');
  if (open) { api.capture(true); api.focus(); refreshAll(); }
  else if (!notch.matches(':hover')) setTimeout(() => !isOpen && !notch.matches(':hover') && api.capture(false), 400);
}
function holdChanged() {
  // released while the cursor is outside → capture again so a click elsewhere closes as usual
  if (isOpen && !holdOpen() && !notch.matches(':hover')) api.capture(true);
}
/* ---------- Glass: blur + bend the real desktop behind the notch ----------
   main takes a still of what's behind this window while the notch is closed (hover / about to open); it is drawn
   under the tint, blurred and run through the #glassWarp ripple. Opening "morphs": the ripple and blur start strong
   and settle as the notch springs open. Without Screen Recording the still is null and the glass stays a tint. */
/* ---- GPU glass (WebGL2): the fast path ----
   Draws the desktop behind the notch on a canvas inside #clip, on the GPU: lens bend at the rim (same shape as
   glassLensMap below: sides + bottom, rounded bottom corners), a light blur (mipmaps + a 16-tap spiral), a hint of
   colour fringing where the rim bends hardest, and the same saturation / brightness as the CSS filter. Redrawn every
   animation frame while open (cheap: only the notch's pixels), so a new desktop frame shows on the next screen
   refresh, and resizing / opening stays smooth. No WebGL2 → the CSS path (#glassBg + SVG filter) is used instead. */
const glassGL = (() => {
  const cv = document.createElement('canvas'); cv.id = 'glassGL'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const vs = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
  const fs = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uView, uCanvas; uniform vec4 uRect;
uniform float uDpr, uRadius, uRim, uWarp, uBlur, uTexScale, uBgr;
out vec4 o;
vec3 tap(vec2 q, float lod) { vec3 c = textureLod(uTex, q / uView, lod).rgb; return uBgr > .5 ? c.bgr : c; }   // raw X11 frames are BGRA
void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) / uDpr;      // notch-local CSS px, y down
  float w = uRect.z, h = uRect.w, r = uRadius, d; vec2 n;
  float cx = p.x < r ? r : (p.x > w - r ? w - r : -1.);
  if (cx >= 0. && p.y > h - r) { vec2 dv = p - vec2(cx, h - r); float L = max(length(dv), 1e-3); d = r - L; n = dv / L; }
  else { float dl = p.x, dr = w - p.x, db = h - p.y; d = min(dl, min(dr, db)); n = d == db ? vec2(0., 1.) : (d == dl ? vec2(-1., 0.) : vec2(1., 0.)); }
  float t = 1. - clamp(d / uRim, 0., 1.), s = t * t * (3. - 2. * t);   // smoothstep: squeezes, never folds
  vec2 off = -n * s * uWarp * .5;                                        // pull the picture inward near the rim
  vec2 base = uRect.xy + p + off;
  float lod = max(0., log2(max(1., uBlur * uTexScale / 3.)));
  vec3 acc = vec3(0.);
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996, rr = sqrt((float(i) + .5) / 16.) * uBlur;
    vec2 q = base + vec2(cos(a), sin(a)) * rr;
    acc += vec3(tap(q + off * .07, lod).r, tap(q, lod).g, tap(q - off * .07, lod).b);   // slight fringe at the rim
  }
  vec3 c = acc / 16.;
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = clamp(mix(vec3(l), c, 1.6) * 1.05, 0., 1.);
  o = vec4(c, 1.);
}`;
  const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  let prog;
  try {
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.log('[glass] WebGL shader failed, using CSS glass:', e.message); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(aLoc); gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const k of ['uTex', 'uView', 'uCanvas', 'uRect', 'uDpr', 'uRadius', 'uRim', 'uWarp', 'uBlur', 'uTexScale', 'uBgr']) U[k] = gl.getUniformLocation(prog, k);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let texW = 0, texH = 0, have = false, raf = 0, running = false, bgr = false;
  const st = { warp: 90, blur: 4 };
  function frame(bitmap) {          // a decoded desktop picture (ImageBitmap / canvas) → texture
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    texW = bitmap.width; texH = 0; have = true; bgr = false;
    if (bitmap.close) bitmap.close();
    if (!running) draw();
  }
  function frameRaw(w, h, px) {     // raw BGRA bytes (Linux live glass) → texture, no decode at all
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (w === texW && h === texH) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);   // same size: reuse the storage
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.generateMipmap(gl.TEXTURE_2D);
    texW = w; texH = h; have = true; bgr = true;
    if (!running) draw();
  }
  function draw() {
    if (!have || !cv.isConnected) return;
    const r = notch.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    const cw = Math.max(1, Math.round(r.width * dpr)), ch = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    gl.viewport(0, 0, cw, ch);
    gl.uniform1i(U.uTex, 0); gl.uniform2f(U.uView, innerWidth, innerHeight); gl.uniform2f(U.uCanvas, cw, ch);
    gl.uniform4f(U.uRect, r.left, r.top, r.width, r.height); gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uRadius, Math.min(GLASS_RADIUS, r.height / 2)); gl.uniform1f(U.uRim, GLASS_RIM);
    gl.uniform1f(U.uWarp, st.warp); gl.uniform1f(U.uBlur, st.blur); gl.uniform1f(U.uTexScale, texW / innerWidth); gl.uniform1f(U.uBgr, bgr ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /* While open, redraw only when something changed: a new desktop picture (frame), the notch's box (it grows,
     slides, follows the content) or the warp / blur (the opening splash). Redrawing every screen refresh kept the
     GPU busy at 60 fps for a picture that changes a few times a second at most. After ~0.5 s with nothing new the
     loop sleeps; wake() (a frame, a class / size change, the splash) starts it again. */
  let dirty = true, quiet = 0, lastKey = '';
  const boxKey = () => { const r = notch.getBoundingClientRect(); return `${r.left}|${r.top}|${r.width}|${r.height}|${st.warp}|${st.blur}|${devicePixelRatio}`; };
  function step() {
    raf = 0;
    if (!running) return;
    const k = boxKey();
    if (dirty || k !== lastKey) { lastKey = k; dirty = false; quiet = 0; draw(); }
    else if (++quiet > 30) return;                                   // settled: sleep until wake()
    raf = requestAnimationFrame(step);
  }
  function wake() { dirty = true; quiet = 0; if (running && !raf) raf = requestAnimationFrame(step); }
  function loop(on) {               // follows the notch while open; nothing while closed
    cancelAnimationFrame(raf); raf = 0; running = !!on;
    if (on) wake();
  }
  // the notch changes size / place with CSS transitions: catch their start (the loop then follows until they settle)
  new MutationObserver(() => wake()).observe(notch, { attributes: true, attributeFilter: ['class', 'style'] });
  new ResizeObserver(() => wake()).observe(notch);
  addEventListener('resize', () => wake());
  return { cv, frame, draw, loop, wake, st, has: () => have };
})();
if (glassGL) { $('#clip').insertBefore(glassGL.cv, $('#clip').firstChild); notch.classList.add('gl'); }
/* desktop picture (data URL) → decoded off the main thread → GPU glass, or the CSS backdrop without WebGL.
   Only the newest picture matters: one decodes at a time, a newer one waiting replaces any older one. */
/* how bright the desktop under the open notch is (0 black … 1 white) → --glass-lum: style.css darkens the tint over a
   bright desktop so text stays readable, and keeps it clear over a dark one. Sampled small and at most twice a second. */
const glassLumCv = document.createElement('canvas'); glassLumCv.width = 48; glassLumCv.height = 16;
let glassLumAt = 0;
function glassMeasure(src) {
  const now = performance.now();
  if (now - glassLumAt < 500) return;
  glassLumAt = now;
  const run = (img) => {
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    if (!iw || !ih) return;
    const r = notch.getBoundingClientRect(), cx = r.left + r.width / 2;
    const w = Math.min(innerWidth, parseFloat(getComputedStyle(notch).getPropertyValue('--open-w')) || 690), h = Math.min(innerHeight, 260);
    const kx = iw / innerWidth, ky = ih / innerHeight;
    try {
      const g = glassLumCv.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, Math.max(0, (cx - w / 2) * kx), 0, w * kx, h * ky, 0, 0, 48, 16);
      const d = g.getImageData(0, 0, 48, 16).data, L = [];
      for (let i = 0; i < d.length; i += 4) L.push((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255);
      L.sort((a, b) => a - b);
      const mean = L.reduce((a, b) => a + b, 0) / L.length, p80 = L[Math.floor(L.length * 0.8)];
      $('#clip').style.setProperty('--glass-lum', (mean * 0.5 + p80 * 0.5).toFixed(3));   // bright patches count extra: text crosses them
    } catch (e) { /* unreadable picture: keep the last value */ }
  };
  if (typeof src !== 'string') return run(src);
  const img = new Image(); img.onload = () => run(img); img.src = src;
}
let glassPending = null, glassBusy = false;
function glassShow(url) {
  dockGlassImage(url);
  if (!glassGL) { $('#glassBg').style.backgroundImage = `url("${url}")`; notch.classList.add('glass-blur'); glassMeasure(url); return Promise.resolve(); }
  glassPending = url;
  if (glassBusy) return Promise.resolve();
  glassBusy = true;
  const next = () => {
    const u = glassPending; glassPending = null;
    if (!u) { glassBusy = false; return; }
    return fetch(u).then((r) => r.blob()).then((b) => createImageBitmap(b))
      .then((bm) => { glassMeasure(bm); glassGL.frame(bm); notch.classList.add('glass-blur'); }, () => {})
      .then(next);
  };
  return next();
}
let glassAt = 0, glassReq = null;
function glassBackdrop() {
  if (!glassScreen() || !api.glass || isOpen || glassReq || Date.now() - glassAt < 1500) return glassReq;
  glassReq = api.glass.backdrop().then((url) => {
    glassAt = Date.now(); glassReq = null;
    if (glassLiveGot) return;   // live frames already showing: they're newer than this still
    if (url) glassShow(url);
    else notch.classList.remove('glass-blur');
  }, () => { glassReq = null; });
  return glassReq;
}
/* live frames while open: decode off-screen first, then swap, so the glass never flashes empty */
let glassLiveOn = false, glassDecoding = false, glassLiveGot = false;
if (api.glass && api.glass.onFrame) api.glass.onFrame((url) => {
  if (!glassLiveOn) return;
  if (glassGL) { glassLiveGot = true; glassShow(url); return; }   // GPU: decoded off the main thread, newest wins
  if (glassDecoding) return;            // CSS path: still decoding the last one: skip, the next is coming
  glassDecoding = true;
  const img = new Image();
  img.onload = img.onerror = () => {
    glassDecoding = false;
    if (!glassLiveOn || !img.naturalWidth) return;
    $('#glassBg').style.backgroundImage = `url("${url}")`;
    notch.classList.add('glass-blur'); glassLiveGot = true; glassMeasure(img);
    dockGlassImage(url);
  };
  img.src = url;
});
/* ---- the dock under the notch: Glass too ----
   It floats outside the notch's glass, over the bare desktop, and Electron can't blur what's behind a window, so
   CSS backdrop-filter there blurs nothing. Instead it gets the same desktop picture as the notch, positioned so it
   lines up with the screen behind the dock, and blurred under a smoked tint (style.css #dockGlass). Live frames are
   taken at most ~3 times a second: the dock is small and the picture is blurred, so that's plenty. */
const dockGlassEl = document.getElementById('dockGlass'), dockGlassImg = dockGlassEl && dockGlassEl.firstElementChild;
let dockUrl = '', dockNext = '', dockT = 0, dockAt = 0;
function dockGlassImage(url) {
  if (!dockGlassImg || !url) return;
  dockNext = url;
  if (dockT) return;
  const wait = Math.max(0, 330 - (Date.now() - dockAt));
  dockT = setTimeout(() => {
    dockT = 0; dockAt = Date.now();
    if (dockNext === dockUrl) return;
    dockUrl = dockNext;
    dockGlassImg.style.backgroundImage = `url("${dockUrl}")`;
    dockGlassEl.classList.add('ready');
    dockGlassPlace();
  }, wait);
}
/* ---------- Dock: favourites + ⋯ More ----------
   With 13 tabs the dock was a long row of look-alike icons. Now it shows your favourites (S.dockTabs, up to 7, in that
   order), the tab you're on if it isn't one (until you leave it), Downloads while something downloads, then ⋯ More and
   Settings. More opens a grid of every tab with its name, in four groups; the pin on a tile adds it to the dock or takes
   it out. Right-click a tab in the dock to remove it. Hovering the dock magnifies the icon and names it at once
   (style.css › Dock). */
const TAB_GROUPS = [
  ['Media', ['home', 'prompter', 'notes']],
  ['Files', ['shelf', 'downloads']],
  ['Coding', ['agents', 'servers', 'ports', 'stack', 'color']],
  ['At a glance', ['system', 'display', 'stocks', 'activity']],
];
const DOCK_DEFAULT = ['home', 'shelf', 'agents', 'notes', 'activity'], DOCK_MAX = 7;
const dockNav = $('#tabs'), moreBtn = $('#moreBtn'), morePop = $('#morePop'), dockMenu = $('#dockMenu');
const dockBtn = (t) => dockNav.querySelector(`button[data-tab="${t}"]`);
const dockAll = () => S.dockMode === 'all';   // Settings › Tabs › Dock shows: every tab that's on, no ⋯ More
const dockPinned = () => (dockAll() ? TAB_GROUPS.flatMap(([, tabs]) => tabs).filter((t) => t !== 'downloads')
  : Array.isArray(S.dockTabs) ? S.dockTabs : DOCK_DEFAULT).filter((t) => dockBtn(t) && tabOn(t));
// the names show at once on hover (style.css), so the slow native tooltip would only double them
dockNav.querySelectorAll('button[data-tab]').forEach((b) => { if (b.title) { b.setAttribute('aria-label', b.title); b.removeAttribute('title'); } });
function dockApply() {
  const pinned = dockPinned(), cur = dockNav.querySelector('button[data-tab].on'), curT = cur && cur.dataset.tab;
  // favourites in their order, then the one you're on, then the rest (kept in the DOM for their badges and handlers)
  const order = [...pinned, ...[...dockNav.querySelectorAll('button[data-tab]')].map((b) => b.dataset.tab).filter((t) => !pinned.includes(t))];
  for (const t of order) dockNav.insertBefore(dockBtn(t), moreBtn);
  let undocked = 0;
  for (const b of dockNav.querySelectorAll('button[data-tab]')) {
    const t = b.dataset.tab;
    if (t === 'downloads') { b.classList.remove('undocked', 'temp'); continue; }   // shows itself while downloading
    const show = pinned.includes(t) || t === curT;
    b.classList.toggle('undocked', !show);
    b.classList.toggle('temp', show && !pinned.includes(t));
    if (!show && !b.hidden) undocked++;
  }
  moreBtn.classList.toggle('has-more', undocked > 0 && !dockAll());
  if (!morePop.hidden) moreRender();
}
async function dockSave(list) {
  S.dockTabs = list; dockApply();
  const r = await api.settings.set('dockTabs', list).catch(() => null);
  if (r && r.ok === false) console.log('[dock] could not save:', r.error);
}
function dockToggle(t) {
  const pinned = dockPinned();
  if (pinned.includes(t)) return dockSave(pinned.filter((x) => x !== t));
  if (pinned.length >= DOCK_MAX) { moreNote(`The dock holds ${DOCK_MAX}. Unpin one first.`); return; }
  dockSave([...pinned, t]);
}
/* More, Apple style (Control Center / Home Screen): a compact grid of plain icon tiles with their names under them,
   in the groups' order. A dot under a tile = it's in the dock. "Edit Dock" puts a ＋ / − badge on every
   tile (like customizing Control Center); a tap adds it to the dock or takes it out. */
const MORE_NAME = { home: 'Media', prompter: 'Prompter', agents: 'Agents', color: 'Color', stack: 'Stack', ports: 'Ports' };
let moreEdit = false;
function moreNote(msg) {
  const n = morePop.querySelector('.more-count');
  if (!n) return;
  n.textContent = msg; n.classList.add('warn');
  clearTimeout(moreNote.t); moreNote.t = setTimeout(() => { n.classList.remove('warn'); moreCount(); }, 2400);
}
function moreCount() { const n = morePop.querySelector('.more-count'); if (n && !n.classList.contains('warn')) n.textContent = `${dockPinned().length} of ${DOCK_MAX} in Dock`; }
function moreRender() {
  const pinned = dockPinned(), cur = dockNav.querySelector('button[data-tab].on');
  morePop.classList.toggle('editing', moreEdit);
  const head = document.createElement('header');
  const title = document.createElement('div'); title.className = 'more-title';
  title.append(Object.assign(document.createElement('b'), { textContent: moreEdit ? 'Edit Dock' : 'Tabs' }),
    Object.assign(document.createElement('span'), { className: 'more-count' }));
  const edit = document.createElement('span');
  edit.className = 'more-edit'; edit.setAttribute('role', 'button'); edit.tabIndex = 0;
  edit.textContent = moreEdit ? 'Done' : 'Edit Dock';
  edit.addEventListener('click', (e) => { e.stopPropagation(); moreEdit = !moreEdit; moreRender(); });
  edit.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); edit.click(); } });
  head.append(title, edit);
  const grid = document.createElement('div'); grid.className = 'more-grid';
  for (const [, tabs] of TAB_GROUPS) for (const t of tabs) {
    if (!dockBtn(t) || t === 'downloads' || !tabOn(t)) continue;
    const b = dockBtn(t), docked = pinned.includes(t);
    const tile = document.createElement('span');
    tile.className = 'more-tile' + (cur === b ? ' on' : '') + (docked ? ' docked' : '');
    tile.setAttribute('role', 'menuitem'); tile.tabIndex = 0; tile.dataset.tab = t;
    const name = MORE_NAME[t] || b.dataset.title || t;
    tile.title = moreEdit ? (docked ? `Remove ${name} from the Dock` : `Add ${name} to the Dock`) : name;
    const plate = document.createElement('i'); plate.className = 'more-plate';
    const ic = b.querySelector('svg'); if (ic) plate.append(ic.cloneNode(true));
    const badge = document.createElement('em'); badge.className = 'more-badge'; badge.setAttribute('aria-hidden', 'true');
    badge.innerHTML = docked ? '<svg viewBox="0 0 12 12"><path d="M3 6h6"/></svg>' : '<svg viewBox="0 0 12 12"><path d="M3 6h6M6 3v6"/></svg>';
    plate.append(badge);
    tile.append(plate, Object.assign(document.createElement('b'), { textContent: name }));
    tile.addEventListener('click', (e) => {
      e.stopPropagation();
      if (moreEdit) { dockToggle(t); return; }
      moreOpen(false); b.click();
    });
    tile.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); dockToggle(t); });   // shortcut: right-click pins / unpins
    tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tile.click(); } });
    tile.style.setProperty('--i', grid.children.length);   // the entrance's stagger (style.css › .intro)
    grid.append(tile);
  }
  const foot = Object.assign(document.createElement('p'), { className: 'more-foot',
    textContent: moreEdit ? 'Tap to add to the Dock or take out' : 'Dot = in the Dock · Right-click to pin' });
  if (!moreEdit) {
    const all = document.createElement('span');
    all.className = 'more-all'; all.setAttribute('role', 'button'); all.tabIndex = 0; all.textContent = 'Show all tabs in the Dock';
    all.addEventListener('click', (e) => { e.stopPropagation(); S.dockMode = 'all'; moreOpen(false); dockApply(); api.settings.set('dockMode', 'all').catch(() => {}); });
    foot.append(document.createElement('br'), all);
  }
  morePop.replaceChildren(head, grid, foot);
  moreCount();
  if (!morePop.hidden) morePlace();
}
/* below the dock if it fits in the window (a fixed 600 px tall), else above it if it fits there, else on the roomier
   side, capped to it and scrolling. Layout sizes only: offsetHeight ignores the entrance animation's scale */
function morePlace() {
  morePop.style.maxHeight = '';
  const d = dockNav.getBoundingClientRect(), h = morePop.offsetHeight;
  const below = innerHeight - 6 - (d.bottom + 8), above = d.top - 8 - 6;
  const up = h > below && (h <= above || above > below);
  const room = up ? above : below;
  morePop.classList.toggle('up', up);
  morePop.classList.toggle('capped', h > room);
  if (h > room) morePop.style.maxHeight = `${Math.max(120, Math.floor(room))}px`;
}
/* open: grows out of the ⋯ button (transform-origin at it) with a little overshoot, the tiles popping in one after
   another; close: shrinks back into it. Both short (style.css › morePopIn / morePopOut). */
let moreCloseT = 0, moreIntroT = 0;
function moreOpen(on) {
  clearTimeout(moreCloseT);
  moreBtn.classList.toggle('on', on);
  moreBtn.setAttribute('aria-expanded', String(on));
  if (on) {
    dockMenuHide(); moreEdit = false; moreRender();
    morePop.classList.remove('closing');
    morePop.hidden = false;
    morePlace();
    const pr =morePop.getBoundingClientRect(), br = moreBtn.getBoundingClientRect();
    morePop.style.setProperty('--more-ox', `${Math.round(br.left + br.width / 2 - pr.left)}px`);
    morePop.classList.remove('intro'); void morePop.offsetWidth; morePop.classList.add('intro');   // replay the entrance
    clearTimeout(moreIntroT); moreIntroT = setTimeout(() => morePop.classList.remove('intro'), 500);
    return;
  }
  if (morePop.hidden) return;
  morePop.classList.remove('intro');
  morePop.classList.add('closing');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  moreCloseT = setTimeout(() => { morePop.hidden = true; morePop.classList.remove('closing'); }, reduce ? 0 : 140);
}
moreBtn.addEventListener('click', (e) => { e.stopPropagation(); moreOpen(morePop.hidden); });
moreBtn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); moreBtn.click(); } });
// right-click a tab in the dock → "Remove from Dock"
let dockMenuTab = null;
function dockMenuHide() { dockMenu.hidden = true; dockMenuTab = null; }
dockNav.querySelectorAll('button[data-tab]').forEach((b) => b.addEventListener('contextmenu', (e) => {
  const t = b.dataset.tab;
  if (t === 'downloads' || dockAll() || !dockPinned().includes(t)) return;
  e.preventDefault(); e.stopPropagation();
  moreOpen(false);
  dockMenuTab = t;
  const nr = dockNav.getBoundingClientRect(), br = b.getBoundingClientRect();
  dockMenu.style.left = `${br.left - nr.left + br.width / 2}px`;
  dockMenu.hidden = false;
}));
dockMenu.addEventListener('click', (e) => { e.stopPropagation(); const t = dockMenuTab; dockMenuHide(); if (t) dockToggle(t); });
document.addEventListener('mousedown', (e) => {
  if (!morePop.hidden && !e.target.closest('#morePop, #moreBtn')) moreOpen(false);
  if (!dockMenu.hidden && !e.target.closest('#dockMenu')) dockMenuHide();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (!morePop.hidden || !dockMenu.hidden)) { moreOpen(false); dockMenuHide(); } });
// leaving a tab that isn't a favourite takes it out of the dock again
dockNav.querySelectorAll('button[data-tab]').forEach((b) => b.addEventListener('click', () => setTimeout(dockApply)));

// line the picture up with the window (it's the size of the window): offset by where the dock is in it
function dockGlassPlace() {
  if (!dockGlassImg || !dockGlassEl.classList.contains('ready')) return;
  const t = $('#tabs'), r = t.getBoundingClientRect();
  dockGlassImg.style.left = `${-(r.left + t.clientLeft)}px`;
  dockGlassImg.style.top = `${-(r.top + t.clientTop)}px`;
}
if (dockGlassEl) {
  new ResizeObserver(dockGlassPlace).observe($('#tabs'));   // a tab's label shows / hides: the dock's width changes
  window.addEventListener('resize', dockGlassPlace);
  // opening: the dock slides and scales in; follow it until it settles
  let dockRaf = 0;
  new MutationObserver(() => {
    if (!notch.classList.contains('open')) return;
    cancelAnimationFrame(dockRaf);
    const end = performance.now() + 1300;
    const step = () => { dockGlassPlace(); if (performance.now() < end) dockRaf = requestAnimationFrame(step); };
    step();
  }).observe(notch, { attributes: true, attributeFilter: ['class'] });
}
/* ---- System glass (macOS, src/nativeglass.js): the window server draws the glass under this page, so nothing captures
   the screen (no Screen Recording, no sharing indicator). The page only says where the notch is: every frame while its
   size or corners animate, main moves the native view along. Settings › Look › Screen glass switches back to the
   captured glass above. ---- */
let glassSys = null;   // what this Mac offers: 'glass' (Liquid Glass, macOS 26+) | 'blur' | null (settingsInfo › glassNative)
/* Screen glass: the desktop captured and bent (mirrors src/glassmode.js › capture). macOS: whenever it isn't the system
   glass; Windows and Linux X11: only when Settings › Look › Screen glass is on, else the glass is a tint (no capture). */
let glassScreenOk = true;   // false on Linux Wayland (settingsInfo › glassScreen)
function glassScreen(z = S) {
  if (!z || !z.glass) return false;
  if (api.platform === 'darwin') return !glassNative();
  return !!z.glassCapture && glassScreenOk && (api.platform === 'win32' || api.platform === 'linux');
}
function glassNative() { return !!(S.glass && glassSys && !S.glassCapture && api.glass && api.glass.native); }
let glassNativeShown = false, glassNativeUntil = 0, glassNativeRaf = 0, glassNativeHideT = 0;
function glassNativeSend() {
  if (!glassNativeShown) return api.glass.native({ show: false });
  const r = notch.getBoundingClientRect(), rad = parseFloat(getComputedStyle(notch).borderBottomLeftRadius) || 0;
  // 1 px inside the page's shape: if the view trails the animation by a frame, its edge still never shows outside
  api.glass.native({ show: true, x: r.left + 1, y: r.top, w: r.width - 2, h: r.height - 1, r: Math.max(0, rad - 1) });
}
function glassNativeFollow() {   // follow the notch every frame for a while after anything that moves / resizes it
  glassNativeUntil = performance.now() + 1300;   // longer than the slowest open / close transition (1.1 s)
  if (glassNativeRaf) return;
  const step = () => {
    glassNativeSend();
    glassNativeRaf = glassNativeShown && performance.now() < glassNativeUntil ? requestAnimationFrame(step) : 0;
  };
  glassNativeRaf = requestAnimationFrame(step);
}
function glassNativeSync() {
  if (!api.glass || !api.glass.native) return;
  const on = glassNative();
  notch.classList.toggle('glass-native', on);
  clearTimeout(glassNativeHideT);
  if (on && isOpen) { glassNativeShown = true; glassNativeFollow(); return; }
  if (!glassNativeShown) return;
  // closing: the tint fades back to solid black over the glass (style.css › --glass-on, .45 s), then the glass goes
  if (on) { glassNativeFollow(); glassNativeHideT = setTimeout(() => { if (!isOpen) { glassNativeShown = false; glassNativeSend(); } }, 600); }
  else { glassNativeShown = false; glassNativeSend(); }
}
if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (glassNativeShown) glassNativeFollow(); }).observe(notch);
window.addEventListener('resize', () => { if (glassNativeShown) glassNativeFollow(); });
function glassLive(on) {
  on = !!(on && glassScreen() && api.glass && api.glass.live);
  if (on === glassLiveOn) return;
  glassLiveOn = on; glassLiveGot = false;
  if (glassGL) glassGL.loop(on);   // GPU glass redraws every frame while open only
  api.glass && api.glass.live && api.glass.live(on);   // macOS: the native helper streams frames (glass:frame)
  if (api.platform === 'win32') winGlass(on);
}
/* Windows: live glass like the Mac's. The screen is streamed (main keeps the notch window out of captures, so it
   never sees itself) and each new video frame is cropped to this window and handed to the GPU glass: no files, no
   copies through main. Stops the moment the notch closes. Without WebGL2 the hover still is all there is. */
let winGlassStream = null, winGlassGen = 0;
async function winGlass(on) {
  const gen = ++winGlassGen;
  if (winGlassStream) { winGlassStream.getTracks().forEach((t) => t.stop()); winGlassStream = null; }
  if (!on || !glassGL || !api.glass.source) return;
  const src = await api.glass.source().catch(() => null);
  if (!src || gen !== winGlassGen) return;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: {
      chromeMediaSource: 'desktop', chromeMediaSourceId: src.id, maxFrameRate: src.fps || 60,   // 30 on battery (src/glassmode.js)
      maxWidth: Math.round(src.dw * Math.min(2, devicePixelRatio || 1)), maxHeight: Math.round(src.dh * Math.min(2, devicePixelRatio || 1)) } } });
  } catch (e) { console.log('[glass] live stream failed:', e.message); return; }
  if (gen !== winGlassGen) { stream.getTracks().forEach((t) => t.stop()); return; }
  winGlassStream = stream;
  const v = document.createElement('video'); v.muted = true; v.srcObject = stream;
  await v.play().catch(() => {});
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { alpha: false });
  const each = () => {
    if (gen !== winGlassGen || !v.videoWidth) return;
    // the video is the whole screen: this window's part of it, at the video's own scale (1× – 2×)
    const k = v.videoWidth / src.dw, cw = Math.round(innerWidth * k), ch = Math.round(innerHeight * k);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    g.drawImage(v, src.x * k, src.y * k, cw, ch, 0, 0, cw, ch);
    glassGL.frame(cv, true); glassLiveGot = true; notch.classList.add('glass-blur');
    glassMeasure(cv);   // brightness under the notch (at most twice a second)
    v.requestVideoFrameCallback(each);   // only when the screen actually changed
  };
  v.requestVideoFrameCallback(each);
}
let glassMorphRaf = 0;
// the rim may pull the picture at most ~2/3 of its own width (warp/2 < rim/1.5), or the picture folds over and the
// desktop shows mirrored at the edge; the smoothstep profile keeps it a squeeze, like real thick glass
const GLASS_WARP = 42, GLASS_SPLASH = 64, GLASS_BLUR = 4, GLASS_BLUR_SPLASH = 12;   // rim bend (px ×2) and blur (px, GPU glass; the CSS path's blur is in style.css), at rest / as it opens
function glassMorph() {   // the rim's bend: 64 → 42 over 0.9 s as the notch opens (ease-out), then still
  const map = document.getElementById('glassWarpMap');
  glassLensMap();
  if (!map || !S.glass || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  cancelAnimationFrame(glassMorphRaf);
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3);
    map.setAttribute('scale', String(GLASS_SPLASH - (GLASS_SPLASH - GLASS_WARP) * e));
    if (glassGL) { glassGL.st.warp = GLASS_SPLASH - (GLASS_SPLASH - GLASS_WARP) * e; glassGL.st.blur = GLASS_BLUR_SPLASH - (GLASS_BLUR_SPLASH - GLASS_BLUR) * e; glassGL.wake(); }
    if (k < 1) glassMorphRaf = requestAnimationFrame(step);
  };
  glassMorphRaf = requestAnimationFrame(step);
}
/* the lens: a bend map the size of the window (#glassBg lines up with it), drawn for the OPEN notch's shape: width
   --open-w, height --open-h, centred plus --shift, bottom corners rounded 28px. Red/green = how far to pull the picture
   sideways/up-down (128 = not at all). The middle stays 128 (clear glass); within GLASS_RIM px of the sides and the
   bottom it pulls inward, strongest at the very edge, so the desktop seems to curve around the rim. Redrawn only when
   that shape changes. */
const GLASS_RIM = 34, GLASS_RADIUS = 28;
let glassLensKey = '';
function glassLensMap() {
  const fe = document.getElementById('glassLens');
  if (!fe || !S.glass || glassGL) return;   // the GPU glass computes the rim itself
  const cs = getComputedStyle(document.documentElement);
  const W = innerWidth, H = innerHeight;
  const w = Math.min(W, Math.round(parseFloat(cs.getPropertyValue('--open-w')) || 0)), h = Math.min(H, Math.round(parseFloat(cs.getPropertyValue('--open-h')) || 0));
  const shift = parseFloat(cs.getPropertyValue('--shift')) || 0;
  if (!w || !h) return;
  const key = [W, H, w, h, shift].join();
  if (key === glassLensKey) return;
  glassLensKey = key;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = 'rgb(128,128,0)'; g.fillRect(0, 0, W, H);
  const x0 = Math.round((W - w) / 2 + shift), img = g.getImageData(0, 0, W, H), px = img.data, r = GLASS_RADIUS, R = GLASS_RIM;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // distance to the nearest side / bottom edge (the top is the screen edge, all black), and which way is "out"
    let d, nx = 0, ny = 0;
    const cx = x < r ? r : x > w - r ? w - r : -1;
    if (cx >= 0 && y > h - r) {   // rounded bottom corner
      const dx = x - cx, dy = y - (h - r), len = Math.hypot(dx, dy) || 1;
      d = r - len; nx = dx / len; ny = dy / len;
    } else {
      const dl = x, dr = w - 1 - x, db = h - 1 - y;
      d = Math.min(dl, dr, db);
      if (d === db) ny = 1; else if (d === dl) nx = -1; else nx = 1;
    }
    if (d >= R || d < -1) continue;
    const t = 1 - Math.max(0, d) / R, s = t * t * (3 - 2 * t);   // 1 at the edge → 0 at GLASS_RIM inside (smoothstep: no fold)
    const i = ((y * W) + x0 + x) * 4; if (x0 + x < 0 || x0 + x >= W) continue;
    px[i] = Math.round(128 - nx * s * 127); px[i + 1] = Math.round(128 - ny * s * 127);
  }
  g.putImageData(img, 0, 0);
  fe.setAttribute('width', W); fe.setAttribute('height', H);
  fe.setAttribute('href', c.toDataURL());
}
window.addEventListener('resize', () => { glassLensKey = ''; if (isOpen) glassLensMap(); });
let hoverOpenT = 0, hoverCloseT = 0;   // Settings › General › open the notch: on hover
/* hover mode: the pointer leaving the open notch closes it again, after a short grace so crossing the gap to the tab
   dock, or briefly overshooting the edge, doesn't snap it shut. It stays open while something holds it (teleprompter,
   coach), while you type in one of its fields, or while the calendar pop-over is under the pointer. */
// snappy both ways: opens almost as soon as the pointer rests on the notch, closes right after it leaves (still long
// enough to cross the 10 px gap to the tab dock below without it shutting)
const HOVER_OPEN_MS = 90, HOVER_CLOSE_MS = 150;
// right after a drag ends, the page's idea of "pointer over the notch" (:hover) is stale until the mouse moves again,
// so a drop would look like the pointer left: hold off for a moment, then check again
const DROP_GRACE_MS = 1500;
let dropGraceUntil = 0;
// where the pointer last moved: inside the notch (incl. the tab dock) or not. After a drag the page's :hover can stay
// stale, so hover mode also trusts the last real mouse move
let ptrInNotch = false;
window.addEventListener('mousemove', (e) => { ptrInNotch = notch.contains(e.target); }, { passive: true, capture: true });
document.addEventListener('mouseleave', () => { ptrInNotch = false; });
function armHoverClose() {
  clearTimeout(hoverCloseT);
  if (S.openOn !== 'hover' || !isOpen) return;
  const grace = dropGraceUntil - Date.now();
  if (grace > 0) { hoverCloseT = setTimeout(armHoverClose, grace); return; }
  hoverCloseT = setTimeout(() => {
    const typing = document.activeElement && notch.contains(document.activeElement) && document.activeElement.matches('input, textarea, select, [contenteditable="true"]');
    const pop = document.getElementById('calPop');
    // a file being dragged in or out: the pointer "leaves" as far as the page can tell, but you're still using it
    const dragging = (typeof dragDepth !== 'undefined' && dragDepth > 0) || (typeof draggingOut !== 'undefined' && draggingOut);
    if (!isOpen || notch.matches(':hover') || ptrInNotch || (pop && pop.matches(':hover')) || holdOpen() || typing || dragging) return;
    setOpen(false);
  }, HOVER_CLOSE_MS);
}
notch.addEventListener('mouseenter', () => {
  clearTimeout(hoverCloseT);
  glassBackdrop();
  api.capture(true); notch.classList.add('hover');
  // a peeking lip (Hide the notch › on click) only opens when clicked
  if (S.openOn === 'hover' && !isOpen && !notch.classList.contains('lip')) { clearTimeout(hoverOpenT); hoverOpenT = setTimeout(() => { if (!isOpen && notch.matches(':hover')) setOpen(true); }, HOVER_OPEN_MS); }
});
notch.addEventListener('mouseleave', () => {
  clearTimeout(hoverOpenT);
  notch.classList.remove('hover');
  if (!isOpen || holdOpen()) api.capture(false);
  armHoverClose();
});
notch.addEventListener('click', () => { if (!isOpen) setOpen(true); });
/* Linux: the notch window sits above the top bar unmanaged by the window manager, so it never gets a "lost focus"
   when you click elsewhere, and the bar swallows hover over the pill. main watches the pointer through X11 instead:
   - pointing at the pill inside the bar highlights it; it opens on a press there ("Open on: click", the default) or
     after resting on it ("Open on: hover"). The open notch hangs below the bar, where it can be used normally.
   - a click anywhere outside the open notch closes it, like losing focus does on macOS */
if (api.platform === 'linux') {
  let barT = 0, ptrOver = false;
  api.onPointer && api.onPointer((p) => {
    // open: the panel's final layout size (offset* ignore the opening animation's transform), centred in the window;
    // the tab dock floats below the open notch (#tabs: top 100% + 10px): count it, and the gap, as inside
    const pn = $('#panel'), r = isOpen
      ? { left: (innerWidth - pn.offsetWidth) / 2, right: (innerWidth + pn.offsetWidth) / 2,
          bottom: Math.max(pn.offsetHeight, $('#tabs').getBoundingClientRect().bottom + 6, $('#morePop').hidden ? 0 : $('#morePop').getBoundingClientRect().bottom + 6) }
      : notch.getBoundingClientRect();
    const over = p.inWin && p.x >= r.left && p.x < r.right && p.y >= 0 && p.y < r.bottom;
    if (p.down) {
      // a press on the closed pill inside the bar: the bar swallowed the real click, so this is the click
      if (over && p.inBar && !isOpen) { clearTimeout(barT); setOpen(true); }
      else if (!over && isOpen && !holdOpen()) setOpen(false);
      return;
    }
    if (over && !ptrOver && p.inBar && !isOpen) {
      api.capture(true); notch.classList.add('hover');
      clearTimeout(barT);
      // only with "Open on: hover"; a touch longer than usual: the bar sees passing pointers too
      if (S.openOn === 'hover' && !notch.classList.contains('lip')) barT = setTimeout(() => { if (!isOpen && ptrOver) setOpen(true); }, HOVER_OPEN_MS + 60);
    } else if (!over && ptrOver) {
      clearTimeout(barT);
      if (isOpen) armHoverClose();
      if (!isOpen) { notch.classList.remove('hover'); api.capture(false); }
    }
    ptrOver = over;
  });
}
window.addEventListener('blur', () => onNotchBlur());   // same rules as main's lost-focus message (drag-aware)
// click on the transparent area around the notch (still inside our window) → close
document.addEventListener('mousedown', (e) => { if (isOpen && !holdOpen() && !notch.contains(e.target)) setOpen(false); });
// main process tells us when the window lost focus (click in another app / desktop)
/* click mode: another app taking focus closes the notch. Not during a file drag (Finder or the drop target can take
   focus mid-drag): that focus loss is remembered and acted on when the drag ends outside the notch. */
let blurInDrag = false;
const isDragging = () => (typeof dragDepth !== 'undefined' && dragDepth > 0) || (typeof draggingOut !== 'undefined' && draggingOut);
function onNotchBlur() {
  if (!isOpen || holdOpen()) return;
  if (isDragging()) { blurInDrag = true; return; }
  setOpen(false);
}
/* a drag ended: dropped on the notch → keep it open (and focused, so a click elsewhere closes it later);
   ended elsewhere → close if focus went away meanwhile (click mode) or the pointer is off it (hover mode) */
function dragFinished(droppedHere) {
  const blurred = blurInDrag; blurInDrag = false;
  if (!isOpen) return;
  if (droppedHere) { api.focus(); dropGraceUntil = Date.now() + DROP_GRACE_MS; if (S.openOn === 'hover') armHoverClose(); return; }
  if (S.openOn === 'hover') { if (!notch.matches(':hover')) armHoverClose(); }
  else if (blurred && !holdOpen()) setOpen(false);
}
api.onBlur && api.onBlur(onNotchBlur);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen && !e.defaultPrevented && !holdOpen()) setOpen(false); });

/* ---------- settings (from the Settings window; main sends the whole set whenever something changes) ---------- */
let S = { openOn: 'click', tabs: {}, agentPopup: true, coachHold: 3, coachFast: false };
/* Quiet mode (tray, Settings › Alerts): the notch's own pop-ups hold too (song, copy, Bluetooth, displays, charger,
   agent heads-ups); main holds Activity alerts. An agent waiting on you and the volume bar still show. */
const quietNow = () => S.quietUntil === -1 || (S.quietUntil || 0) > Date.now();
/* one-time tips: a small bubble below the notch (below the dock when it's open) the first time something is useful
   to know, then never again (Settings keeps tipsSeen, shared by every display) */
let tipT = 0;
function tip(id, text) {
  const seen = Array.isArray(S.tipsSeen) ? S.tipsSeen : [];
  const el = document.getElementById('tip');
  if (!el || seen.includes(id) || !el.hidden || quietNow()) return;
  S.tipsSeen = [...seen, id];
  api.settings.set('tipsSeen', S.tipsSeen).catch(() => {});
  el.querySelector('span').textContent = text;
  el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(tipT); tipT = setTimeout(() => { el.hidden = true; }, 7000);
}
let PLAN = 'pro', LIM = null;   // Free / Trial / Pro (main.js › license): Trial works like Pro; Free has the limits in LIM
let bridgeOn = true;   // NotchAll's Claude Code hooks are installed (Settings › "Approve and answer Claude from the notch")
let claudeAccounts = [];   // every Claude Code account on this Mac (login, limits, which one the coach uses)
function applySettings(info) {
  if (!info || !info.settings) return;
  S = info.settings;
  glassSys = info.glassNative || null;
  glassScreenOk = info.glassScreen !== false;
  const L = info.license || {};
  PLAN = L.plan || 'pro'; LIM = PLAN === 'free' ? L.limits || null : null;
  if (PLAN === 'free') {   // what Pro adds reads as off; the saved choices are kept for when Pro comes back
    const off = Object.fromEntries((L.proSettings || []).map((k) => [k, false]));
    S = { ...S, ...off, tabs: { ...S.tabs, ...Object.fromEntries((L.proTabs || []).map((t) => [t, false])) } };
  }
  bridgeOn = !!info.bridge;
  claudeAccounts = info.accounts || [];
  if (typeof setAgLimits === 'function') {
    for (const a of claudeAccounts) noteLimits(a.dir, a.limits);   // each account's last coach figures
    if (info.agentLimits) { noteLimits(info.agentLimits.dir, info.agentLimits.limits); limErrors = info.agentLimits.errors || {}; limSignedOut = info.agentLimits.signedOut || []; limIssues = info.agentLimits.issues || {}; }
    setAgLimits(info.limits, null, info.agentLimits && info.agentLimits.byDir);
  }
  if (typeof cvUsage === 'function' && cv.lastUsage) cvUsage(cv.lastUsage);   // the switch suggestion may have changed
  // tabs you turned off disappear; if the open one went away, show the first one left
  document.querySelectorAll('#tabs button[data-tab]:not([data-tab="downloads"])').forEach((b) => { b.hidden = !tabOn(b.dataset.tab); });
  if (typeof dockApply === 'function') dockApply();   // the dock's favourites (S.dockTabs)
  notch.classList.toggle('quiet', quietNow());   // the moon beside the notch (it ends by itself: main re-sends the settings)
  notch.classList.toggle('glow', S.glow !== false);   // Settings › General › Look › Glow
  if (typeof renderDownloads === 'function' && typeof dlState !== 'undefined') renderDownloads();
  qnApply();   // Now Playing's right side: calendar or quick notes
  const cur = document.querySelector('#tabs button.on');
  if (cur && cur.hidden) { const first = document.querySelector('#tabs button[data-tab]:not([hidden])'); if (first) first.click(); }
  if (typeof cvRender === 'function' && $('#cvFast')) $('#cvFast').checked = !!S.coachFast;
  applySize();
  requestAnimationFrame(() => typeof fitToContent === 'function' && fitToContent());
}
/* ---------- custom notch size (Settings › General › Size) ----------
   size() = the saved size with any live slider preview on top; applySize() pushes it into the CSS vars */
let sizePreview = {}, previewT = 0;
const size = () => ({ ...S, ...sizePreview });
// never narrower than the camera notch either: the art and the waveform would sit behind the camera
const customClosedW = (w) => (camW && new URLSearchParams(location.search).get('notch') === '1' ? Math.max(w, camW + 8) : w);
// the floating oval's collapsed width (no camera to cover, so it can be a lot narrower than the 200 px notch)
var FLOAT_W = 20;
// on a Mac it shares the menu bar with app menus and status icons: a real oval you can see and hover, not a dot
const FLOAT_W_MAC = 80;
const floatW = () => (IS_MAC ? FLOAT_W_MAC : FLOAT_W);
function applySize() {
  const z = size(), custom = !!z.customSize;
  notch.classList.toggle('fixed-size', custom);
  // the custom height is yours, even shorter than the camera notch (then only the wings beside the camera show).
  // Under a Linux top bar it is the part below the bar (the part you can see and click).
  const camNotch = new URLSearchParams(location.search).get('notch') === '1';
  /* floating oval (Settings › General › Notch style; the default on Windows / Linux): a small pill hovering a few px
     below the top edge instead of a notch glued to it. Never over a real camera notch. style.css › html.float */
  const float = !camNotch && (z.notchStyle === 'float' || (z.notchStyle !== 'notch' && !IS_MAC));
  document.documentElement.classList.toggle('float', float);
  const bt = float ? 0 : barTop;   // the oval is drawn whole, nothing of it is pushed below a top bar
  const closedH = custom ? (camNotch || float ? z.closedH : barTop + z.closedH) : float ? Math.max(24, Math.min(30, notchH - 6)) : notchH;
  const rs = document.documentElement.style;
  rs.setProperty('--bar-top', bt + 'px');
  rs.setProperty('--closed-h', closedH + 'px');
  // --safe-h: where the open notch's content (and drop-down cards) may start: never behind the camera
  rs.setProperty('--safe-h', (camNotch ? Math.max(closedH, notchH) : float ? Math.max(closedH, 28) : closedH) + 'px');
  // a short pill: the collapsed icons shrink with it (sized for 22px+); under 12px it's a plain bar
  const miniH = closedH - bt;
  rs.setProperty('--mini-k', Math.min(1, miniH / 22).toFixed(3));
  notch.classList.toggle('mini-scaled', miniH < 22);
  notch.classList.toggle('mini-hidden', miniH < 12);
  // collapsed width: through the menu-bar layout once it has run; until then (or if it never does) set it directly
  // floating oval: slimmer music wings. macOS sizes them from the menu-bar room (layoutMenubar); Windows / Linux never
  // measure that, so they'd stay at the full 46 px each side and make a playing oval twice as long as it needs to be
  if (float && !(typeof lastMenubar !== 'undefined' && lastMenubar)) rs.setProperty('--wing', '30px');
  if (typeof lastMenubar !== 'undefined' && lastMenubar) relayoutMenubar();
  else document.documentElement.style.setProperty('--closed-w', (custom ? customClosedW(z.closedW) : float ? floatW() : (camW ? camW + 8 : 200)) + 'px');
  // Linux top bar: the pill stands in for the bar's clock it covers, so it is at least wide enough to show the time
  if (barClock && !barClock.hidden && barClock.offsetWidth) {
    // clear of the oval's round ends / the notch's corner curves; with content either side, a real gap from it too
    const pad = (float ? closedH : 28) + (notch.classList.contains('clock-busy') ? 24 : 0);
    const cur = parseFloat(rs.getPropertyValue('--closed-w')) || 0;
    rs.setProperty('--closed-w', Math.max(cur, Math.ceil(barClock.offsetWidth) + pad) + 'px');
  }
  // Liquid Glass (Settings › General › Look): black where the camera notch is, glass below it
  notch.classList.toggle('glass', !!z.glass);
  if (typeof glassLive === 'function') glassLive(isOpen && !!z.glass);   // turned on / off while open
  if (typeof glassLensMap === 'function' && z.glass) glassLensMap();
  if (!glassScreen(z)) notch.classList.remove('glass-blur');   // system glass or the tint: no captured picture under it
  if (typeof glassNativeSync === 'function') glassNativeSync();
  notch.style.setProperty('--glass-user', Math.max(0.2, Math.min(0.85, +z.glassTint || 0.5)));   // style.css › --glass-a
  if (typeof fitToContent === 'function') fitToContent();
}
api.settings.onPreview && api.settings.onPreview((v) => {
  sizePreview = { ...sizePreview, ...v };
  applySize();
  // dragging an expanded-size slider: show the open notch for a moment so you can see it (no focus / capture)
  if (('openW' in v || 'openH' in v || 'glassTint' in v) && !isOpen) {
    openClass(true); notch.classList.add('previewing');
    clearTimeout(previewT);
    previewT = setTimeout(() => { if (!isOpen) openClass(false); notch.classList.remove('previewing'); }, 1200);
  }
  clearTimeout(applySize.t);   // the saved value arrives via settings:changed; drop the preview after
  applySize.t = setTimeout(() => { sizePreview = {}; applySize(); }, 1500);
});
api.settings.get().then(applySettings);
api.settings.onChanged(applySettings);

/* a Free limit, inside the open notch: why, and Upgrade (Settings › License). Gone after a few seconds. */
let proNoteT = 0;
function proNote(msg) {
  let el = document.getElementById('proNote');
  if (!el) {
    el = document.createElement('div'); el.id = 'proNote'; el.setAttribute('role', 'status');
    el.innerHTML = '<b>Pro</b><span></span><button>Upgrade</button>';
    el.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); api.settings.open('license'); el.classList.remove('show'); });
    el.addEventListener('click', (e) => e.stopPropagation());
    $('#clip').appendChild(el);
  }
  el.querySelector('span').textContent = msg;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(proNoteT); proNoteT = setTimeout(() => el.classList.remove('show'), 6500);
}
$('#settingsBtn').addEventListener('click', (e) => { e.stopPropagation(); setOpen(false); api.settings.open(); });
$('#settingsBtn').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#settingsBtn').click(); } });
window.addEventListener('keydown', (e) => { if (e.key === ',' && (e.metaKey || e.ctrlKey) && isOpen) { e.preventDefault(); setOpen(false); api.settings.open(); } });

/* ---------- tabs ---------- */
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', (ev) => {
  ev.stopPropagation();
  document.querySelectorAll('#tabs button, .tab').forEach((e) => e.classList.remove('on'));
  b.classList.add('on');
  $('#tabTitle').textContent = b.dataset.title || '';
  $('#tab-' + b.dataset.tab).classList.add('on');
  const q = pendingOnShow[b.dataset.tab]; delete pendingOnShow[b.dataset.tab];
  if (q) requestAnimationFrame(() => q.forEach((fn) => fn()));
}));
/* Hidden tabs keep their layout cached (content-visibility: hidden, see style.css), so reading or setting
   scroll/size inside one forces a synchronous layout. Run such work now if the tab is showing, else when it opens. */
const pendingOnShow = {};
function whenShown(el, key, fn) {
  const tab = el.closest('.tab');
  if (!tab || tab.classList.contains('on')) return fn();
  const q = (pendingOnShow[tab.id.slice(4)] ||= new Map());
  q.set(key, fn);   // keyed, so repeated calls while hidden collapse into the latest one
}

/* ---------- media ---------- */
const fmt = (s) => (!s || !isFinite(s) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
let np = null;

let npAt = 0;   // when np arrived (performance.now), to move its position along between polls
async function pollMedia() {
  // Now Playing turned off: stop asking the music player (AppleScript / SMTC / playerctl every 2 s) and drop the song
  if (!tabOn('home')) { if (np) { np = null; renderMedia(); lyrTrack(); } return; }
  np = await api.media.get().catch(() => null);
  npAt = performance.now();
  // just seeked: a player that hasn't caught up yet (Windows updates its timeline lazily) would snap the bar back
  if (np && seekHold && typeof seekHold === 'object') {
    const age = (Date.now() - seekHold.at) / 1000, expect = seekHold.secs + (np.playing ? age : 0);
    if (age > 3 || Math.abs(np.position - expect) <= 2) seekHold = null;
    else { np.position = Math.min(expect, np.duration || expect); np.posAt = Date.now(); }
  }
  renderMedia();
  lyrTrack();
}
let lastTrack = '';

/* ---------- Lyrics (Home tab) ----------
   The lyrics button beside the controls swaps the calendar for the playing song's lyrics (LRCLIB, via main ›
   src/lyrics.js; works with any player NotchAll reads: Spotify, Music, browsers…). Synced lyrics scroll with the song:
   the current line bright and centred, its neighbours dimmer; click a line to jump there. Unsynced lyrics are a list
   you can scroll. The choice is remembered. */
const lyrEl = $('#lyrics'), lyrLines = $('#lyrLines'), lyrMsg = $('#lyrMsg'), lyrBtn = $('#lyrBtn');
let lyrOn = false; try { lyrOn = localStorage.getItem('lyricsOn') === '1'; } catch {}
let lyr = { key: '', data: null, idx: -2 }, lyrRaf = 0;
const lyrKey = () => (np && np.title ? [np.title, np.artist, np.album].join('|') : '');
// where the song is now: the player's position, moved on by the time since the player reported it (np.posAt, set in
// main at the moment it was read; falls back to when it reached the notch)
const npPos = () => {
  if (!np) return 0;
  const since = np.posAt ? (Date.now() - np.posAt) / 1000 : (performance.now() - npAt) / 1000;
  return Math.min(np.duration || Infinity, Math.max(0, (np.position || 0) + (np.playing ? since : 0)));
};
function lyrShow() {
  // lyrics replace the calendar only while a song is loaded: with nothing playing the calendar (or Notes) comes back
  $('#tab-home').classList.toggle('lyrics-on', lyrOn && !$('#player').classList.contains('idle'));
  lyrBtn.classList.toggle('on', lyrOn);
  lyrBtn.title = lyrOn ? 'Hide lyrics (show the calendar)' : 'Lyrics';
  lyrTrack(); lyrLoop();
}
lyrBtn.addEventListener('click', (e) => {
  e.stopPropagation(); lyrOn = !lyrOn; try { localStorage.setItem('lyricsOn', lyrOn ? '1' : '0'); } catch {}
  if (lyrOn && upnOn) upnSet(false);   // one of the two at a time in the calendar's place
  lyrShow();
});
function lyrSay(msg) { lyrLines.replaceChildren(); lyrMsg.textContent = msg; lyrEl.classList.add('msg'); }
/* song change animation, matching the player's (applyTrack): the old lyrics blur and fade out (SWAP_OUT), then the
   new ones come in (SWAP_IN) with the lines around the current one rising in one after another. Only filter /
   translate are animated on #lyrics, never transform, which the synced view uses to scroll. */
const LYR_OUT = [{ filter: 'blur(0px) opacity(1)', translate: '0 0' }, { filter: 'blur(4px) opacity(0)', translate: '0 -10px' }];
const LYR_IN = [{ filter: 'blur(4px) opacity(0)', translate: '0 10px' }, { filter: 'blur(0px) opacity(1)', translate: '0 0' }];
const LYR_LINE_IN = [{ filter: 'blur(2px) opacity(0)', translate: '0 8px' }, { filter: 'blur(0px) opacity(1)', translate: '0 0' }];
let lyrOutAnim = null;
const lyrReduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function lyrFadeOut() {
  if (lyrReduce() || !isOpen || (!lyrLines.children.length && !lyrMsg.textContent)) return Promise.resolve();
  if (lyrOutAnim) lyrOutAnim.cancel();
  lyrOutAnim = lyrEl.animate(LYR_OUT, { duration: SWAP_OUT, easing: EASE_IN, fill: 'forwards' });
  return lyrOutAnim.finished.catch(() => {});
}
function lyrFadeIn(lines) {
  if (lyrOutAnim) { lyrOutAnim.cancel(); lyrOutAnim = null; }
  if (lyrReduce() || !isOpen) return;
  lyrEl.animate(LYR_IN, { duration: SWAP_IN, easing: EASE_OUT, fill: 'backwards' });
  if (!lines) return;
  // the lines in view rise in one after another, starting from the one being sung
  const from = Math.max(0, lyr.idx >= 0 ? lyr.idx - 2 : 0);
  [...lyrLines.children].slice(from, from + 6).forEach((el, n) =>
    el.animate(LYR_LINE_IN, { duration: SWAP_IN, easing: EASE_OUT, delay: 60 + n * 45, fill: 'backwards' }));
}
/* a new song: fetch its lyrics (only while the lyrics view is on) */
function lyrTrack() {
  if (!lyrOn) return;
  const k = lyrKey();
  if (!k) { if (lyr.key || !lyrMsg.textContent) { lyr = { key: '', data: null, idx: -2 }; lyrFadeOut().then(() => { if (!lyrKey()) { lyrSay('Play a song to see its lyrics'); lyrFadeIn(false); } }); } return; }
  if (k === lyr.key) return;
  lyr = { key: k, data: null, idx: -2 };
  const out = lyrFadeOut();
  // "Looking for lyrics…" only if the lookup takes a moment (a cached song shows straight away, no flash)
  const looking = setTimeout(() => out.then(() => { if (lyr.key === k && !lyr.data) { lyrSay('Looking for lyrics…'); lyrFadeIn(false); } }), 260);
  const q = { title: np.title, artist: np.artist, album: np.album, duration: np.duration };
  api.media.lyrics(q).then(async (d) => {
    await out;
    clearTimeout(looking);
    if (lyr.key !== k) return;   // the song changed meanwhile
    lyr.data = d || { none: true };
    if (d && d.error) { lyrSay('Couldn\'t reach the lyrics service. Trying again with the next song.'); return lyrFadeIn(false); }
    if (!d || d.none) { lyrSay('No lyrics found for this song'); return lyrFadeIn(false); }
    if (d.instrumental) { lyrSay('♪ Instrumental'); return lyrFadeIn(false); }
    lyrEl.classList.remove('msg'); lyrMsg.textContent = '';
    const lines = d.synced ? d.synced : String(d.plain).split('\n').map((text) => ({ t: null, text }));
    lyrEl.classList.toggle('plain', !d.synced);
    lyrLines.replaceChildren(...lines.map((l, i) => {
      const el = document.createElement('div'); el.className = 'ly' + (l.text ? '' : ' gap'); el.textContent = l.text || '♪';
      if (l.t != null) { el.dataset.t = l.t; el.title = 'Jump here'; }
      el.dataset.i = i; return el;
    }));
    lyrLines.style.transform = ''; lyrEl.scrollTop = 0; lyrY = 0; lyrAim = -1;
    clearTimeout(lyrBrowseT); lyrBrowseUntil = 0; lyrEl.classList.remove('browsing');
    lyr.idx = -2; lyrSync(true);
    lyrFadeIn(true);
  }, async () => { await out; clearTimeout(looking); if (lyr.key === k) { lyrSay('Couldn\'t load lyrics'); lyrFadeIn(false); } });
}
/* the lyrics' clock: the song position, but it never steps back a little while playing. Each new reading from the
   player can land a few hundredths of a second behind the estimate; at a line change that flicked the highlight back
   to the previous line for a moment. Small backward steps are ignored (the clock just keeps going); a real jump
   (seek, rewind, new song, more than 1.5 s off) or a pause snaps it to the player. */
let lyrShown = { pos: 0, at: 0, key: '' };
function lyrClock() {
  const target = npPos(), now = performance.now(), k = lyrKey();
  if (!np || !np.playing || k !== lyrShown.key || !lyrShown.at) { lyrShown = { pos: target, at: now, key: k }; return target; }
  const est = lyrShown.pos + (now - lyrShown.at) / 1000;      // where our own clock is by now
  const pos = Math.abs(target - est) > 1.5 ? target            // a seek / rewind: follow it
    : target >= est ? est + (target - est) * 0.5                // behind: catch up quickly
    : Math.max(lyrShown.pos, est - (est - target) * 0.3);      // slightly ahead: slow down (never back) until in step
  lyrShown = { pos, at: now, key: k };
  return pos;
}
/* synced: light the line being sung and glide it to the middle */
function lyrSync(jump) {
  const d = lyr.data;
  if (!d || !d.synced) return;
  const pos = lyrClock() + 0.25, L = d.synced;   // a quarter second early reads in time with the singing
  let i = -1; for (let a = 0, b = L.length - 1; a <= b;) { const m = (a + b) >> 1; if (L[m].t <= pos) { i = m; a = m + 1; } else b = m - 1; }
  if (i === lyr.idx && !jump) return;
  const prev = lyrLines.children[lyr.idx], cur = lyrLines.children[i];
  if (prev) prev.classList.remove('cur');
  lyr.idx = i;
  for (const el of lyrLines.querySelectorAll('.near')) el.classList.remove('near');
  if (!cur) { if (!lyrBrowsing()) lyrMove(0, !!jump); return; }
  cur.classList.add('cur');
  for (const n of [cur.previousElementSibling, cur.nextElementSibling]) if (n) n.classList.add('near');
  if (lyrBrowsing()) return;   // you're scrolling the lyrics yourself: leave them where you put them
  lyrMove(cur.offsetTop + cur.offsetHeight / 2 - lyrEl.clientHeight / 2, !!jump);
}
/* the synced view's scroll position (px from the top), drawn as a transform so it glides */
let lyrY = 0;
function lyrMove(y, jump, quick) {
  const last = lyrLines.lastElementChild;
  const max = last ? Math.max(0, last.offsetTop + last.offsetHeight / 2 - lyrEl.clientHeight / 2) : 0;
  lyrY = Math.max(0, Math.min(max, y));
  lyrLines.classList.toggle('jump', !!jump); lyrLines.classList.toggle('quick', !!quick);
  lyrLines.style.transform = `translateY(${-lyrY}px)`;
}
/* scroll the lyrics yourself (trackpad / wheel, up and down). A firm trackpad tick each time a line passes the middle,
   and that line is marked (click it to jump the song there). 3 s after you stop, it glides back to the line being sung. */
let lyrBrowseUntil = 0, lyrBrowseT = 0, lyrAim = -1;
const lyrBrowsing = () => performance.now() < lyrBrowseUntil;
function lyrAimAt(centerY) {           // the line nearest the middle of the view → mark it, tick when it changes
  let best = -1, bd = Infinity;
  for (const el of lyrLines.children) { const d = Math.abs(el.offsetTop + el.offsetHeight / 2 - centerY); if (d < bd) { bd = d; best = +el.dataset.i; } }
  if (best === lyrAim) return;
  const old = lyrLines.querySelector('.aim'); if (old) old.classList.remove('aim');
  if (lyrAim !== -1 && api.haptic) api.haptic('level');
  lyrAim = best;
  const el = lyrLines.children[best]; if (el && lyrEl.classList.contains('browsing')) el.classList.add('aim');
}
function lyrEndBrowse() {
  lyrBrowseUntil = 0; lyrEl.classList.remove('browsing');
  const a = lyrLines.querySelector('.aim'); if (a) a.classList.remove('aim');
  lyrAim = -1; lyr.idx = -2; lyrSync(false);   // glide back to the line being sung
}
lyrEl.addEventListener('wheel', (e) => {
  if (!lyr.data || !lyrLines.children.length) return;
  if (lyrEl.classList.contains('plain')) return;   // plain lyrics scroll natively (ticks: see the scroll listener)
  e.preventDefault(); e.stopPropagation();
  const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 16 : 1);
  if (!lyrBrowsing()) { lyrEl.classList.add('browsing'); lyrAim = -1; lyrAimAt(lyrY + lyrEl.clientHeight / 2); }
  lyrBrowseUntil = performance.now() + 3000;
  lyrMove(lyrY + d * 0.6, false, true);   // a little slower than the page would: easier to land on a line
  lyrAimAt(lyrY + lyrEl.clientHeight / 2);
  clearTimeout(lyrBrowseT); lyrBrowseT = setTimeout(lyrEndBrowse, 3000);
}, { passive: false });
// unsynced lyrics scroll natively: tick as each line passes the middle too
lyrEl.addEventListener('scroll', () => { if (lyrEl.classList.contains('plain')) lyrAimAt(lyrEl.scrollTop + lyrEl.clientHeight / 2); }, { passive: true });
/* ~8 times a second while the notch is open on Home with lyrics on; nothing otherwise */
function lyrLoop() {
  clearInterval(lyrRaf); lyrRaf = 0;
  if (!lyrOn || !isOpen) return;
  let n = 0;
  lyrRaf = setInterval(() => {
    if (!(isOpen && lyrOn && $('#tab-home').classList.contains('on'))) return;
    lyrSync(false);
    if (++n % 8 === 0) pollMedia();   // re-read the player every second: a seek in Spotify shows up quickly
  }, 125);
}
lyrLines.addEventListener('click', (e) => {
  const el = e.target.closest('.ly'); if (!el || el.dataset.t == null || !np) return;
  e.stopPropagation();
  const t = Math.max(0, +el.dataset.t - 0.1);
  api.media.seek(t); np.position = t; np.posAt = Date.now(); npAt = performance.now(); lyrShown.at = 0;
  clearTimeout(lyrBrowseT); lyrBrowseUntil = 0; lyrEl.classList.remove('browsing');
  const a = lyrLines.querySelector('.aim'); if (a) a.classList.remove('aim');
  lyrAim = -1; lyr.idx = -2; lyrSync(false);
});
lyrShow();   // the remembered choice

/* ---------- Up Next (Home tab; Apple Music only) ----------
   The list button beside Lyrics swaps the calendar for the rest of the playlist (or album) the song plays from, up to
   25 songs with their art (main › src/media/mac.js › upNext; Music doesn't share its real "Playing Next" queue).
   Tap a song to play it. Shown only while Music is the player; Lyrics and Up Next take turns. The choice is remembered. */
const upnEl = $('#upnext'), upnList = $('#upnList'), upnMsg = $('#upnMsg'), upnBtn = $('#upnBtn');
let upnOn = false; try { upnOn = localStorage.getItem('upNextOn') === '1'; } catch {}
let upnKey = '', upnBusy = false;
const upnAvail = () => !!(np && np.title && np.app === 'Music' && np.source !== 'youtube');
function upnSet(on) { upnOn = on; try { localStorage.setItem('upNextOn', on ? '1' : '0'); } catch {} upnShow(); }
function upnShow() {
  const avail = upnAvail(), on = upnOn && avail;
  upnBtn.hidden = !avail;
  upnBtn.classList.toggle('on', on);
  upnBtn.title = on ? 'Hide Up Next (show the calendar)' : 'Up Next';
  $('#tab-home').classList.toggle('upnext-on', on);
  if (on && lyrKey() !== upnKey) upnLoad();
}
upnBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!upnOn && lyrOn) { lyrOn = false; try { localStorage.setItem('lyricsOn', '0'); } catch {} lyrShow(); }
  upnSet(!upnOn);
});
function upnSay(msg) { upnList.replaceChildren(); upnMsg.textContent = msg; upnEl.classList.add('msg'); }
async function upnLoad() {
  if (upnBusy) return;
  upnBusy = true;
  const key = lyrKey();
  if (!upnList.children.length) upnSay('Loading…');
  try { upnRender(await api.media.upNext().catch(() => null)); upnKey = key; }
  finally { upnBusy = false; }
  if (lyrKey() !== upnKey && upnOn && upnAvail()) upnLoad();   // the song changed while loading
}
function upnRender(r) {
  $('#upnFrom').textContent = r ? r.playlist + (r.shuffle ? ' · Shuffle' : '') : '';
  if (!r) return upnSay('Up Next shows the playlist or album playing in Apple Music.');
  if (!r.tracks.length) return upnSay(r.shuffle ? 'Shuffle is on: Music picks the next song.' : 'This is the last song in the playlist.');
  upnMsg.textContent = ''; upnEl.classList.remove('msg');
  upnList.replaceChildren(...r.tracks.map((t) => {
    const b = document.createElement('button'); b.className = 'upn'; b.title = `Play ${t.title}`;
    const img = document.createElement('img'); img.alt = ''; img.draggable = false; img.src = t.art || ART_PLACEHOLDER;
    const tx = document.createElement('span'); tx.className = 'tx';
    tx.append(Object.assign(document.createElement('b'), { textContent: t.title }), Object.assign(document.createElement('span'), { textContent: t.artist }));
    b.append(img, tx, Object.assign(document.createElement('em'), { textContent: fmt(t.duration) }));
    b.addEventListener('click', async (e) => {
      e.stopPropagation(); b.classList.add('busy');
      const ok = await api.media.playUpNext(t.id).catch(() => false);
      b.classList.remove('busy');
      if (!ok) { b.classList.add('fail'); setTimeout(() => b.classList.remove('fail'), 1200); return; }
      upnKey = ''; setTimeout(pollMedia, 300);   // the new song shows at once; the list follows it
    });
    return b;
  }));
  upnList.scrollTop = 0;
}

/* pick a vivid colour from the artwork for the waveform */
let lastArtForColor = '';
function updateAccent(src) {
  if (!src || src === lastArtForColor) return;
  lastArtForColor = src;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data;
      let best = null, bestScore = -1;
      for (let i = 0; i < d.length; i += 4) {
        const [r, gg, b] = [d[i], d[i + 1], d[i + 2]];
        const max = Math.max(r, gg, b), min = Math.min(r, gg, b);
        const sat = max ? (max - min) / max : 0, lum = max / 255;
        const score = sat * 0.7 + lum * 0.3 - (lum < 0.2 ? 1 : 0); // vivid, not too dark
        if (score > bestScore) { bestScore = score; best = [r, gg, b]; }
      }
      if (!best) return;
      // lift dark colours so they read on black
      const m = Math.max(...best), k = m < 170 ? 170 / Math.max(m, 1) : 1;
      const [r, gg, b] = best.map((v) => Math.min(255, Math.round(v * k)));
      notch.style.setProperty('--accent', `rgb(${r}, ${gg}, ${b})`);
    } catch (e) { console.log('accent colour unavailable:', e.message); }
  };
  img.src = src;
}
function animateSwap() {
  notch.classList.remove('pulse'); void notch.offsetWidth; notch.classList.add('pulse');
}

/* ---------- smooth track change (open player + collapsed wing) ----------
   The old artwork and text blur + fade out while the new artwork downloads and decodes, then everything fades back in
   together, so the cover never pops in a beat after the title. Only `filter` and the individual `scale` / `translate`
   properties are animated, never `opacity` / `transform`, so it can't fight the notch's own open / close animation of
   these same elements (or show the player while the notch is collapsed). A cover that changes on its own (artwork
   arriving after the title, a better YouTube thumbnail) crossfades just the image. */
const SWAP_OUT = 180, SWAP_IN = 420, EASE_IN = 'cubic-bezier(.4, 0, 1, 1)', EASE_OUT = 'cubic-bezier(.16, 1, .3, 1)';
const shown = { title: null, artist: null, big: null, mini: null };
let swapping = null, swapTarget = null;   // a swap in progress; the newest track it should land on
const imgReady = (src) => {
  if (!src || src.startsWith('data:')) return Promise.resolve();
  const i = new Image(); i.src = src;
  return Promise.race([i.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
};
const ART_OUT = [{ filter: 'blur(0px) opacity(1)', scale: '1' }, { filter: 'blur(6px) opacity(0)', scale: '.9' }];
const ART_IN = [{ filter: 'blur(6px) opacity(0)', scale: '1.06' }, { filter: 'blur(0px) opacity(1)', scale: '1' }];
const TXT_OUT = [{ filter: 'blur(0px) opacity(1)', translate: '0 0' }, { filter: 'blur(3px) opacity(0)', translate: '-8px 0' }];
const TXT_IN = [{ filter: 'blur(3px) opacity(0)', translate: '8px 0' }, { filter: 'blur(0px) opacity(1)', translate: '0 0' }];
const fadeOut = (el, kf) => el.animate(kf, { duration: SWAP_OUT, easing: EASE_IN, fill: 'forwards' });
const fadeIn = (el, kf, delay = 0) => el.animate(kf, { duration: SWAP_IN, easing: EASE_OUT, delay, fill: 'backwards' });

function applyTrack(t) {
  if (shown.title !== t.title) $('#title').textContent = shown.title = t.title;
  if (shown.artist !== t.artist) $('#artist').textContent = shown.artist = t.artist;
  if (shown.big !== t.big) $('#art').src = shown.big = t.big;
  if (shown.mini !== t.mini) $('#miniArt').src = shown.mini = t.mini;
}
async function swapTrack(t, textToo) {
  swapTarget = t;
  if (swapping) return;   // already fading: it lands on the newest target
  const els = textToo ? [$('#art'), $('#miniArt'), $('#title'), $('#artist')] : [$('#art'), $('#miniArt')];
  const outs = els.map((el) => fadeOut(el, el.tagName === 'IMG' ? ART_OUT : TXT_OUT));
  if (textToo) { $('#bar').classList.add('reset'); setTimeout(() => $('#bar').classList.remove('reset'), 900); }
  swapping = Promise.all([new Promise((r) => setTimeout(r, SWAP_OUT)), imgReady(t.big), imgReady(t.mini)]);
  await swapping;
  let last;
  do { last = swapTarget; await Promise.all([imgReady(last.big), imgReady(last.mini)]); } while (last !== swapTarget);
  applyTrack(last);
  els.forEach((el, i) => fadeIn(el, el.tagName === 'IMG' ? ART_IN : TXT_IN, el.id === 'artist' ? 50 : 0));
  outs.forEach((a) => a.cancel());
  swapping = null;
}
function showTrack(t) {
  if (shown.title == null) return applyTrack(t);   // first render: no animation
  if (swapping) { swapTarget = t; return; }
  const textChanged = shown.title !== t.title || shown.artist !== t.artist;
  const artChanged = shown.big !== t.big || shown.mini !== t.mini;
  if (textChanged) swapTrack(t, true);
  else if (artChanged) swapTrack(t, false);
}
/* YouTube: logo in the collapsed wing, waveform in YouTube red */
const YT_RED = '#ff0033';
const YT_LOGO = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#ff0033"/><path d="M10 8.6v6.8l5.8-3.4z" fill="#fff"/></svg>');
/* shown in the player when there's no track (or no artwork): a soft music note on a dark tile */
const ART_PLACEHOLDER = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 84"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2a2e"/><stop offset="1" stop-color="#161618"/></linearGradient></defs><rect width="84" height="84" fill="url(#g)"/><path d="M35 54V28l22-5v26" fill="none" stroke="#5a5a60" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="54" r="5.5" fill="#5a5a60"/><circle cx="52" cy="49" r="5.5" fill="#5a5a60"/></svg>');
/* SVG transport icons: the ⏮ ▶ ⏭ glyphs render as blue emoji tiles on Windows */
const ICON_PLAY = '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.9v14.2a1 1 0 0 0 1.53.85l11.2-7.1a1 1 0 0 0 0-1.7L8.53 4.05A1 1 0 0 0 7 4.9z"/></svg>';
const ICON_PAUSE = '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/></svg>';
function renderMedia() {
  const has = !!(np && np.title);
  const yt = has && np.source === 'youtube';
  const key = has ? np.title + '|' + np.artist : '';
  if (key && lastTrack && key !== lastTrack) { animateSwap(); songPop(); }
  if (key) lastTrack = key;
  notch.classList.toggle('yt', yt);
  if (yt) { lastArtForColor = ''; notch.style.setProperty('--accent', YT_RED); }
  else if (has && np.artwork) updateAccent(np.artwork);
  else if (has && lastArtForColor !== 'none') { lastArtForColor = 'none'; notch.style.removeProperty('--accent'); }   // no art: default green, not the last colour (e.g. YouTube red)
  notch.classList.toggle('peek', has);
  notch.classList.toggle('playing', has && np.playing);
  if ($('#player').classList.contains('idle') !== !has) { $('#player').classList.toggle('idle', !has); lyrShow(); }
  upnShow();   // Up Next: only while Music plays; reloads when the song changes
  volShow();   // the volume button: only for players that report their own volume
  const ppIcon = has && np.playing ? 'pause' : 'play';
  if ($('#pp').dataset.icon !== ppIcon) { $('#pp').dataset.icon = ppIcon; $('#pp').innerHTML = ppIcon === 'pause' ? ICON_PAUSE : ICON_PLAY; }
  const art = has && np.artwork ? np.artwork : '';
  const mini = yt ? YT_LOGO : (art || (has ? ART_PLACEHOLDER : ''));   // no artwork: placeholder, not a broken image
  const big = art || ART_PLACEHOLDER;
  showTrack({ title: has ? np.title : 'Nothing playing', artist: has ? `${np.artist}${np.app ? ' · ' + np.app : ''}` : 'Play something in any media app or browser', big, mini });
  renderSources(has ? np.sources : null);
  try { petRender(); } catch {}   // music on / off: the pet dances or stops (not yet set up on the very first render)
  $('#dur').textContent = fmt(has ? np.duration : 0);
  $('#bar').classList.toggle('seekable', canSeek());
  if (seekDrag) return;   // dragging the bar: the drag owns the time + fill until it lets go
  $('#cur').textContent = fmt(has ? np.position : 0);
  $('#fill').style.width = has && np.duration ? `${(np.position / np.duration) * 100}%` : '0';
}
// advance the progress bar locally between polls
setInterval(() => { if (np && np.playing) { np.position = Math.min(np.position + 1, np.duration); renderMedia(); } }, 1000);

/* click or drag the progress bar to jump in the track (Spotify, Music, YouTube, Windows/Linux players).
   Live streams (no finite length) and YouTube without JavaScript access can't seek. */
let seekDrag = null, seekHold = null;   // seekHold: { secs, at } — trust our jump over a stale poll for a moment
function canSeek() {
  return !!(np && np.title && Number.isFinite(np.duration) && np.duration > 0 && (np.source !== 'youtube' || np.controllable !== false));
}
const barEl = $('#bar');
const seekAt = (e) => {
  const r = barEl.getBoundingClientRect();
  return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * np.duration;
};
const seekShow = (secs) => { $('#cur').textContent = fmt(secs); $('#fill').style.width = `${(secs / np.duration) * 100}%`; };
barEl.addEventListener('pointerdown', (e) => {
  if (!canSeek() || e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  barEl.setPointerCapture(e.pointerId);
  seekDrag = { secs: seekAt(e) };
  barEl.classList.add('dragging');
  seekShow(seekDrag.secs);
});
barEl.addEventListener('pointermove', (e) => { if (seekDrag) { seekDrag.secs = seekAt(e); seekShow(seekDrag.secs); } });
const seekEnd = async (e, commit) => {
  if (!seekDrag) return;
  const secs = seekDrag.secs;
  seekDrag = null; barEl.classList.remove('dragging');
  if (!commit) return renderMedia();
  np.position = secs; renderMedia();          // move now; the next poll confirms where the player really is
  seekHold = { secs, at: Date.now() };
  await api.media.seek(secs);
  setTimeout(pollMedia, 400);
};
barEl.addEventListener('pointerup', (e) => seekEnd(e, true));
barEl.addEventListener('pointercancel', (e) => seekEnd(e, false));
barEl.addEventListener('lostpointercapture', (e) => seekEnd(e, false));   // after pointerup this is a no-op
barEl.addEventListener('click', (e) => e.stopPropagation());
setInterval(pollMedia, 2000);
pollMedia();

document.querySelectorAll('#controls button[data-cmd]').forEach((b) => b.addEventListener('click', async () => {
  if (b.dataset.cmd === 'playpause' && np) { np.playing = !np.playing; renderMedia(); }
  await api.media.cmd(b.dataset.cmd);
  setTimeout(pollMedia, 300);
}));

/* ---------- New song on the closed notch (Settings › Now Playing › Show each new song) ----------
   The song changed while the notch is closed: it widens for 3.5 s, art + title on the left wing, the artist on the
   right. Never over something more important (a recording, an alert, a call, the volume bar): then it just skips. */
const SONG_BUSY = ['open', 'recording', 'act-pill', 'act-alert', 'ocr-alert', 'rcv-alert', 'charge-alert', 'bt-alert', 'bt-card', 'hud-on', 'ag-alert', 'in-call', 'meeting'];
let songT = 0;
function songPop() {
  if (S.songPop === false || quietNow() || !np || !np.title || isOpen || SONG_BUSY.some((c) => notch.classList.contains(c))) return;
  const img = $('#miniSong img');
  img.src = np.source === 'youtube' ? YT_LOGO : (np.artwork || ART_PLACEHOLDER);
  $('#miniSong b').textContent = np.title;
  $('#miniSongT').textContent = np.artist || np.app || '';
  $('#miniSong').title = $('#miniSongT').title = [np.title, np.artist].filter(Boolean).join(' — ');
  notch.classList.remove('song-pop'); void notch.offsetWidth; notch.classList.add('song-pop');
  // each wing = the wider side + its margin + #mini's side padding (like the status pill), so the camera covers nothing
  const pad = parseFloat(getComputedStyle($('#mini')).paddingLeft) || 12;
  notch.style.setProperty('--song-wing', Math.ceil(Math.max($('#miniSong').offsetWidth, $('#miniSongT').offsetWidth) + 4 + pad + 6) + 'px');
  clearTimeout(songT);
  songT = setTimeout(function hide() { if (notch.matches(':hover')) { songT = setTimeout(hide, 1500); return; } notch.classList.remove('song-pop'); }, 3500);
}
new MutationObserver(() => { if (notch.classList.contains('open') && notch.classList.contains('song-pop')) { clearTimeout(songT); notch.classList.remove('song-pop'); } })
  .observe(notch, { attributes: true, attributeFilter: ['class'] });

/* ---------- Player volume (Spotify, Music: the app's own volume, not the Mac's) ----------
   The speaker button swaps the progress row for a volume slider; it goes back 4 s after the last change. Scrolling
   over the artwork changes it too (5 per notch). Changes are sent at most every 120 ms; the poll then confirms. */
const volBtn = $('#volBtn'), volRange = $('#volRange'), volPct = $('#volPct');
let volT = 0, volSendT = 0, volWant = null, volHeld = 0;
const volHas = () => !!(np && np.title && np.volume != null);
function volShow() {
  volBtn.hidden = !volHas();
  if (!volHas()) $('#player').classList.remove('vol-on');
  // the poll's value, unless you just moved it (the player takes a moment to report the new one)
  if (volHas() && Date.now() > volHeld && document.activeElement !== volRange) { volRange.value = np.volume; volPct.textContent = np.volume; volRange.style.setProperty('--vol', np.volume + '%'); }
}
let volBackT = 0;
function volOpen(on) {
  const pl = $('#player'), was = pl.classList.contains('vol-on');
  pl.classList.toggle('vol-on', on);
  // closing: the progress row animates back in (style.css › .vol-back)
  if (was && !on) { pl.classList.add('vol-back'); clearTimeout(volBackT); volBackT = setTimeout(() => pl.classList.remove('vol-back'), 450); }
  volBtn.classList.toggle('on', on);
  clearTimeout(volT);
  if (on) volT = setTimeout(() => volOpen(false), 4000);
}
function volSet(v) {
  v = Math.max(0, Math.min(100, Math.round(v)));
  volRange.value = v; volPct.textContent = v; volRange.style.setProperty('--vol', v + '%');
  if (np) np.volume = v;
  volHeld = Date.now() + 2500;
  volOpen(true);
  volWant = v;
  if (!volSendT) volSendT = setTimeout(function send() { volSendT = 0; if (volWant != null) { const w = volWant; volWant = null; api.media.volume(w); } }, 120);
}
volBtn.addEventListener('click', (e) => { e.stopPropagation(); volOpen(!$('#player').classList.contains('vol-on')); });
volRange.addEventListener('input', () => volSet(+volRange.value));
volRange.addEventListener('click', (e) => e.stopPropagation());
$('#art').addEventListener('wheel', (e) => {
  if (!volHas()) return;
  e.preventDefault();
  volSet((np.volume || 0) + (e.deltaY < 0 ? 5 : -5));
}, { passive: false });

const OPEN_GLYPH = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>');
/* ---------- Player switcher ----------
   Two or more players at once (Spotify and a YouTube tab…): a logo for each in the top line. Click one and the player
   shows and controls that one (pause the other without opening it); it stays until another player starts playing. */
let srcSig = '';
function renderSources(list) {
  const box = $('#npSrc');
  const sig = list && list.length > 1 ? JSON.stringify(list.map((s) => [s.key, s.on, s.playing, s.icon])) : '';
  if (sig === srcSig) return;
  srcSig = sig;
  box.innerHTML = '';
  if (!sig) return;
  for (const s of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(!!s.on));
    b.className = (s.on ? 'on ' : '') + (s.playing ? 'playing' : '');
    b.title = `${s.app}${s.title ? ': ' + s.title : ''}${s.playing ? '' : ' (paused)'}`;
    const icon = s.youtube ? YT_LOGO : s.icon;
    if (icon) { const i = document.createElement('img'); i.alt = ''; i.src = icon; b.appendChild(i); }
    else { const t = document.createElement('b'); t.textContent = (s.app || '?').charAt(0); b.appendChild(t); }
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (s.on) return;
      await api.media.select(s.key);
      pollMedia();
    });
    box.appendChild(b);
  }
}

/* Source hint: hovering the cover shows which app plays it (its logo); a click opens it (below) */
$('#art').addEventListener('mouseenter', () => {
  if (!(np && np.title)) return;
  const art = $('#art'), hint = $('#artHint');
  Object.assign(hint.style, { left: art.offsetLeft + 'px', top: art.offsetTop + 'px', width: art.offsetWidth + 'px', height: art.offsetHeight + 'px',
    borderRadius: getComputedStyle(art).borderRadius });
  const icon = np.source === 'youtube' ? YT_LOGO : np.sourceIcon || OPEN_GLYPH;   // no app icon (Windows, Linux): an open arrow
  const img = hint.querySelector('img');
  if (img.getAttribute('src') !== icon) img.setAttribute('src', icon);
});

/* ---------- Swipe on the notch ----------
   Two-finger swipe sideways over the closed notch (or over the open player): left → next track, right → previous
   (fingers moving left, like flicking the song away). Press and hold the closed notch: play / pause. A small nudge on
   the notch confirms it; the new song pops in as usual. A swipe on the closed notch also stops it opening on hover. */
const SWIPE_PX = 70, HOLD_MS = 450;
let swAcc = 0, swLock = false, swEndT = 0, swNudgeT = 0;
function swipeNudge(kind) {   // 'l' / 'r' / 'p'
  notch.classList.remove('sw-l', 'sw-r', 'sw-p'); void notch.offsetWidth;
  notch.classList.add('sw-' + kind);
  clearTimeout(swNudgeT); swNudgeT = setTimeout(() => notch.classList.remove('sw-' + kind), 450);
}
function swipeCmd(cmd) { api.media.cmd(cmd).then(() => setTimeout(pollMedia, 350)).catch(() => {}); }
notch.addEventListener('wheel', (e) => {
  if (!(np && np.title) || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;   // mostly sideways only
  if (isOpen && !(e.target.closest && e.target.closest('#player') && !e.target.closest('#volRow'))) return;
  e.preventDefault();
  clearTimeout(hoverOpenT);   // swiping, not opening
  clearTimeout(swEndT); swEndT = setTimeout(() => { swAcc = 0; swLock = false; }, 220);   // the gesture (and its inertia) ended
  if (swLock) return;
  swAcc += e.deltaX;
  if (Math.abs(swAcc) < SWIPE_PX) return;
  swLock = true;   // one track per swipe
  swipeCmd(swAcc > 0 ? 'next' : 'previous');
  swipeNudge(swAcc > 0 ? 'l' : 'r');
}, { passive: false });
let swHoldT = 0, swHeld = false;
notch.addEventListener('pointerdown', (e) => {
  swHeld = false;
  if (isOpen || e.button !== 0 || !(np && np.title) || (e.target.closest && e.target.closest('button, [role="button"]'))) return;
  clearTimeout(swHoldT);
  swHoldT = setTimeout(() => { swHeld = true; clearTimeout(hoverOpenT); swipeCmd('playpause'); swipeNudge('p'); }, HOLD_MS);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => notch.addEventListener(t, () => clearTimeout(swHoldT)));
notch.addEventListener('click', (e) => { if (swHeld) { swHeld = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // a hold isn't a click

/* click the artwork or the title / artist → bring the playing app (Spotify, Music, the YouTube tab…) to the front */
['#art', '#title', '#artist'].forEach((sel) => $(sel).addEventListener('click', (e) => {
  if (!(np && np.title)) return;
  e.stopPropagation();
  api.media.open();
  setOpen(false);
}));

/* ---------- camera / microphone in use (any app): green / orange dots on the closed notch ---------- */
function renderPrivacy(st) {
  const mic = !!(st && st.mic), cam = !!(st && st.cam);
  notch.classList.toggle('priv-mic', mic);
  notch.classList.toggle('priv-cam', cam);
  notch.classList.toggle('priv', mic || cam);
  $('#miniPriv').title = [cam && 'Camera in use', mic && 'Microphone in use'].filter(Boolean).join(' · ');
  renderCall(st && st.call);
}
/* a call (main.js / src/calls.js tell which app), Dynamic Island style:
   left wing = the app's own icon (Discord's logo, else a coloured initial) + the meeting it belongs to (from Calendar),
   else the app's name; right wing = how long the call has lasted, in green, + the microphone switch (red when muted) */
let dcLogo = null, lastCall = null, callStart = 0, callTick = 0;
const callIcons = {};                               // bundle id -> file URL | null | 'loading'
const CALL_MTG_APP = { zoom: 'Zoom', teams: 'Teams', webex: 'Webex' };
/* the calendar meeting this call is: one going on now (from 5 min before its start to 15 min after its end); one
   whose meeting link is this app's (Meet → a browser) wins over others; else, the only one */
function callMeeting(c) {
  if (!c || !c.on || typeof calWeek === 'undefined') return null;
  const now = Date.now();
  // meetings only: a call during your focus block or lunch isn't "Focus time"
  const live = calWeek.filter((ev) => !ev.allDay && (!ev.kind || ev.kind === 'meeting') && ev.start - 5 * 60e3 <= now && ev.end + 15 * 60e3 >= now);
  const fits = (ev) => (ev.app && (ev.app === CALL_MTG_APP[c.app] || (ev.app === 'Meet' && c.app === 'browser')));
  return live.find(fits) || (live.length === 1 && (!live[0].app || fits(live[0])) ? live[0] : null)
    || live.filter((ev) => !ev.app).sort((a, b) => Math.abs(a.start - now) - Math.abs(b.start - now))[0] || null;
}
const callClock = (ms) => {
  const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
function renderCall(c) {
  lastCall = c;
  const on = !!(c && c.on), cam = on && !!c.cam, muted = on && !!c.muted, discord = on && c.app === 'discord';
  if (discord && !dcLogo && api.privacy.discordLogo) {
    dcLogo = 'loading';
    api.privacy.discordLogo().then((url) => { dcLogo = url || null; if (url) $('#miniDcLogo').src = url; renderCall(lastCall); }).catch(() => { dcLogo = null; });
  }
  // the app's real icon (macOS): fetched once per app
  const bundle = on && c.bundle;
  if (bundle && !(bundle in callIcons) && api.privacy.appIcon) {
    callIcons[bundle] = 'loading';
    api.privacy.appIcon(bundle).then((u) => { callIcons[bundle] = u || null; renderCall(lastCall); }).catch(() => { callIcons[bundle] = null; });
  }
  const icon = bundle && callIcons[bundle] && callIcons[bundle] !== 'loading' ? callIcons[bundle] : null;
  const wasOn = notch.classList.contains('in-call');
  if (on && !wasOn) callStart = Date.now();
  if (on && !callTick) callTick = setInterval(() => renderCall(lastCall), 1000);
  if (!on && callTick) { clearInterval(callTick); callTick = 0; }
  notch.classList.toggle('in-call', on);
  if (on && S.micKey !== false) setTimeout(() => tip('mic-key', 'Press ⌃⌥M to mute your mic in any app, in or out of a call'), 3000);
  const useLogo = discord && !!dcLogo && dcLogo !== 'loading';
  notch.classList.toggle('dc-logo', useLogo);
  notch.classList.toggle('dc-icon', !useLogo && !!icon);
  if (icon && $('#miniDcIcon').getAttribute('src') !== icon) $('#miniDcIcon').src = icon;
  notch.classList.toggle('dc-cam', cam);
  notch.classList.toggle('dc-muted', muted);
  const badge = $('#miniCallBadge');
  badge.textContent = on ? (c.short || '') : '';
  badge.classList.toggle('generic', on && !c.short);   // app unknown: a microphone glyph instead of a letter
  notch.style.setProperty('--call-color', on && c.color ? c.color : '#8e8e93');
  if (!on) { if (wasOn && typeof renderMeeting === 'function') renderMeeting(); return; }
  const ev = callMeeting(c);
  const appName = ev && ev.app === 'Meet' && c.app === 'browser' ? 'Google Meet' : c.name && c.name !== 'Microphone' ? c.name : 'Call';
  const label = $('#miniDcL');
  if (label.textContent !== (ev ? ev.title : appName)) label.textContent = ev ? ev.title : appName;
  label.classList.toggle('mtg', !!ev);
  const clock = callClock(Date.now() - callStart);
  if ($('#miniDcClock').textContent !== clock) $('#miniDcClock').textContent = clock;
  $('#miniDcT b').textContent = muted ? 'Muted' : cam ? 'Video' : 'Call';
  // not named tip: that would shadow tip() above, which the mic-key hint calls 3 s later
  const hover = [ev ? `${ev.title}${ev.end > Date.now() ? ` · until ${calHm(ev.end)}` : ''}` : '',
    `${appName}${ev && ev.app === 'Meet' && c.name ? ` in ${c.name}` : ''} call · ${clock}${cam ? ' · camera on' : ''}`].filter(Boolean).join('\n');
  if ($('#miniDc').title !== hover) { $('#miniDc').title = hover; label.title = hover; $('#miniDcClock').title = hover; }
  $('#miniDcT').title = muted ? 'Microphone muted · click to unmute' : 'Click to mute the microphone';
  if (!wasOn && typeof renderMeeting === 'function') renderMeeting();   // the call takes over from the meeting's countdown
}
// the right wing mutes / unmutes the system microphone; the click must not open the notch
$('#miniDcT').addEventListener('click', async (e) => {
  e.stopPropagation();
  const el = $('#miniDcT');
  if (!api.privacy.toggleMic || el.classList.contains('busy')) return;
  el.classList.add('busy');
  try { await api.privacy.toggleMic(); } catch {}   // main broadcasts the new state
  el.classList.remove('busy');
});
if (api.privacy) { api.privacy.state().then(renderPrivacy).catch(() => {}); api.privacy.onState(renderPrivacy); }

/* ---------- calendar + clock ----------
   Days with events get dots (in their calendar's colour); hovering a day shows its events, hovering the meeting card
   shows that meeting's overview. Clicking opens Calendar: the header → the app, a day → its first event (Calendar jumps
   to that date), the meeting card → that meeting. calWeek comes from main (src/calendar.js), macOS only. */
let calWeek = [];                                   // events the strip can show: { id, ekId, title, start, end, allDay, color, … }
// the strip scrolls sideways: one week back to three weeks ahead (src/calendar.js › stripRange), 7 days visible.
// Day numbers (data-day) count from this week's Sunday, so last week is -7…-1.
const STRIP_FROM = -7, STRIP_DAYS = 35;
const calEsc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const calHm = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
/* what an event is (src/calendar.js › kindOf): only meetings get the meeting treatment; the rest say what they are */
const CAL_KIND = { meeting: 'Meeting', event: 'Event', focus: 'Focus time', break: 'Break', travel: 'Travel', away: 'Out of office', birthday: 'Birthday', holiday: 'Holiday' };
const calKind = (ev) => CAL_KIND[ev.kind] || '';
const calColor = (ev) => (/^#[0-9a-f]{6}$/i.test(ev.color || '') ? ev.color : '#0a84ff');
function calDayStart(i) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay() + i); return d; }
function calDayEvents(i) {
  const s = calDayStart(i).getTime(), e = calDayStart(i + 1).getTime();
  return calWeek.filter((ev) => ev.end > s && ev.start < e)
    .sort((a, b) => (b.allDay - a.allDay) || (a.start - b.start));
}
function renderCalendar() {
  const now = new Date();
  $('#calDow').textContent = now.toLocaleDateString(undefined, { weekday: 'long' });
  $('#calNum').textContent = now.getDate();
  calMonth();
  $('#clock').textContent = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  $('#week').innerHTML = Array.from({ length: STRIP_DAYS }, (_, k) => {
    const i = STRIP_FROM + k, d = calDayStart(i);
    const today = d.toDateString() === now.toDateString();
    const evs = calDayEvents(i);
    const cls = [today && 'today', (d.getDay() === 0 || d.getDay() === 6) && 'weekend', evs.length && 'has-ev'].filter(Boolean).join(' ');
    const dots = evs.length ? `<s>${[...new Set(evs.map(calColor))].slice(0, 3).map((c) => `<i style="background:${c}"></i>`).join('')}</s>` : '';
    return `<div class="${cls}" data-day="${i}">${d.toLocaleDateString(undefined, { weekday: 'narrow' })}<b>${d.getDate()}${dots}</b></div>`;
  }).join('');
}
setInterval(renderCalendar, 15000);

/* sideways scrolling, slowed down: wheel (up/down or left/right) and trackpad move the strip at CAL_SPEED of their
   usual distance, eased, then it settles on whole days so no date is cut in half */
const weekEl = $('#week'), CAL_SPEED = 0.3;
let calPos = null, calTarget = 0, calRaf = 0, calIdleT = 0;
const calDayW = () => weekEl.clientWidth / 7;
const calMax = () => Math.max(0, weekEl.scrollWidth - weekEl.clientWidth);
function calGlide() {
  cancelAnimationFrame(calRaf);
  const step = () => {
    calPos += (calTarget - calPos) * 0.16;
    if (Math.abs(calTarget - calPos) < 0.4) calPos = calTarget;
    weekEl.scrollLeft = calPos; calMonth(); calTick();
    if (calPos !== calTarget) calRaf = requestAnimationFrame(step);
  };
  calRaf = requestAnimationFrame(step);
}
weekEl.addEventListener('wheel', (e) => {
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (!d || !calDayW()) return;
  e.preventDefault();
  if (calPos === null) calPos = calTarget = weekEl.scrollLeft;
  if (calTickDay === null) calTickDay = Math.round(calPos / calDayW());   // count ticks from where this scroll starts
  calTarget = Math.max(0, Math.min(calMax(), calTarget + d * (e.deltaMode === 1 ? 16 : 1) * CAL_SPEED));
  calGlide();
  clearTimeout(calIdleT);
  calIdleT = setTimeout(() => { calTarget = Math.max(0, Math.min(calMax(), Math.round(calTarget / calDayW()) * calDayW())); calGlide(); }, 160);
}, { passive: false });
/* haptics: a firm tick on the trackpad each time a new day lines up with the edge while scrolling (Force Touch
   trackpads; macOS plays it only while your finger is on the trackpad), a double tap when a new week starts */
let calTickDay = null, calTickAt = 0, calTickT = 0;
function calTick() {
  const w = calDayW(); if (!w || !api.haptic) return;
  const day = Math.round(calPos / w);
  if (calTickDay === null) { calTickDay = day; return; }
  if (day === calTickDay) return;
  calTickDay = day;
  const kind = (day + STRIP_FROM) % 7 === 0 ? 'double' : 'level';   // firm tick per day; a new week (Sunday) taps twice
  // at most one tick per 35 ms, so a fast swipe never turns into a buzz: a tick that comes too soon is played a
  // moment later instead of dropped (one waiting at most)
  const now = performance.now(), wait = calTickAt + 35 - now;
  if (wait <= 0) { calTickAt = now; api.haptic(kind); return; }
  if (calTickT) return;
  calTickT = setTimeout(() => { calTickT = 0; calTickAt = performance.now(); api.haptic(kind); }, wait);
}
/* back to this week (Sunday first), no animation */
function calStripHome() {
  cancelAnimationFrame(calRaf); clearTimeout(calIdleT);
  calPos = calTarget = -STRIP_FROM * calDayW();
  weekEl.scrollLeft = calPos; calMonth(); calTickDay = calDayW() ? Math.round(calPos / calDayW()) : null;   // jumping home isn't a scroll: no tick, but it's where ticks count from
}
/* the month beside the big date: today's, or the month of the week scrolled to (with the year if it's another one) */
function calMonth() {
  const now = new Date(), w = calDayW();
  const first = w ? Math.round(weekEl.scrollLeft / w) + STRIP_FROM : 0;
  const d = first === 0 ? now : calDayStart(first + 3);
  const t = d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' });
  const m = $('#month'); if (m.textContent !== t) m.textContent = t;
}
// resized (layout change while open): stay on the same first day
let calLastW = 0;
new ResizeObserver(() => {
  const w = calDayW(); if (!w) return;
  if (!calLastW || calPos === null) calStripHome();
  else { cancelAnimationFrame(calRaf); calPos = calTarget = Math.round(calTarget / calLastW) * w; weekEl.scrollLeft = calPos; }
  calLastW = w;
}).observe(weekEl);
renderCalendar();

/* the overview popover: drawn in-page like #tip (native tooltips open behind the notch); never takes the mouse */
const calPop = document.createElement('div');
calPop.id = 'calPop';
document.body.appendChild(calPop);
let calPopFor = null, calPopT = 0;
function calWhen(ev) {
  if (ev.allDay) return 'All day';
  const mins = Math.round((ev.end - ev.start) / 60e3);
  const dur = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ' ' + (mins % 60) + ' min' : ''}`;
  return `${calHm(ev.start)} – ${calHm(ev.end)} · ${dur}`;
}
function calMeetingHtml(ev) {
  const now = Date.now();
  const day = new Date(ev.start).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const status = ev.end <= now ? 'Ended' : ev.start <= now ? 'Now' : (() => {
    const m = Math.round((ev.start - now) / 60e3);
    return m < 60 ? `In ${Math.max(1, m)} min` : m < 24 * 60 ? `In ${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : '';
  })();
  const ppl = ev.attendees || [];
  const row = (k, v) => (v ? `<div class="cp-row"><span>${k}</span><em>${v}</em></div>` : '');
  const kind = calKind(ev);
  return `<div class="cp-head" style="--c:${calColor(ev)}"><b>${calEsc(ev.title)}</b>${status ? `<small class="${status === 'Now' ? 'live' : ''}">${status}</small>` : ''}</div>`
    + `<div class="cp-when">${kind ? `<span class="cp-kind k-${ev.kind}">${kind}</span>` : ''}${calEsc(day)} · ${calEsc(calWhen(ev))}</div>`
    + row('Join', ev.app ? calEsc(ev.app) + ' link' : '')
    + row('Where', calEsc(ev.location))
    + row('Calendar', calEsc(ev.calendar))
    + row('Organizer', calEsc(ev.organizer))
    + row(`People (${ppl.length})`, ppl.length ? calEsc(ppl.slice(0, 6).join(', ')) + (ppl.length > 6 ? ` +${ppl.length - 6}` : '') : '')
    + (ev.notes ? `<div class="cp-notes">${calEsc(ev.notes)}</div>` : '')
    + `<div class="cp-hint">Click to open in Calendar</div>`;
}
function calDayHtml(i) {
  const evs = calDayEvents(i), now = Date.now(), MAX = 7;
  const day = calDayStart(i).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  // under the title: the call app for a meeting, else what it is (Focus time, Break, Birthday…), then the place
  const sub = (ev) => [ev.kind === 'meeting' ? ev.app || 'Meeting' : ev.kind === 'event' ? '' : calKind(ev), ev.location].filter(Boolean).join(' · ');
  const rows = evs.slice(0, MAX).map((ev) => `<div class="cp-ev k-${ev.kind || 'meeting'}${ev.end <= now ? ' past' : ''}${ev.start <= now && ev.end > now && !ev.allDay ? ' live' : ''}" style="--c:${calColor(ev)}">`
    + `<span class="cp-t">${ev.allDay ? 'All day' : calHm(ev.start)}</span>`
    + `<span class="cp-n"><b>${calEsc(ev.title)}</b>${sub(ev) ? `<small>${calEsc(sub(ev))}</small>` : ''}</span></div>`).join('');
  return `<div class="cp-when cp-day">${calEsc(day)}</div>`
    + (rows || '<div class="cp-empty">No events</div>')
    + (evs.length > MAX ? `<div class="cp-hint">+${evs.length - MAX} more</div>` : '')
    + `<div class="cp-hint">Click to open in Calendar</div>`;
}
function calPopHide() { clearTimeout(calPopT); calPopFor = null; calPop.classList.remove('on'); }
function calPopShow(anchor, html) {
  calPop.innerHTML = html;
  calPop.classList.add('on');
  const r = anchor.getBoundingClientRect(), w = calPop.offsetWidth, h = calPop.offsetHeight, M = 6;
  const x = Math.min(Math.max(M, r.left + r.width / 2 - w / 2), innerWidth - w - M);
  let y = r.bottom + M;
  if (y + h > innerHeight - M) y = Math.max(M, r.top - h - M);
  calPop.style.left = x + 'px'; calPop.style.top = y + 'px';
}
// which thing the pointer is over: a week day (with events) or the meeting card (not its buttons)
function calPopTarget(el) {
  if (!el || !el.closest || !notch.classList.contains('open')) return null;
  const day = el.closest('#week div[data-day]');
  if (day && day.classList.contains('has-ev')) return { key: 'day' + day.dataset.day, anchor: day, html: () => calDayHtml(+day.dataset.day) };
  const card = el.closest('#mtg');
  if (card && !el.closest('#mtgBtns') && mtg) return { key: 'mtg' + mtg.id, anchor: card, html: () => calMeetingHtml(mtg) };
  return null;
}
document.addEventListener('mouseover', (e) => {
  const t = calPopTarget(e.target);
  if (t && t.key === calPopFor) return;
  calPopHide();
  if (!t) return;
  calPopFor = t.key;
  calPopT = setTimeout(() => { if (calPopFor === t.key && t.anchor.isConnected) calPopShow(t.anchor, t.html()); }, 280);
});
document.addEventListener('mouseleave', calPopHide);
calPop.addEventListener('mouseleave', () => armHoverClose());   // hover mode: leaving the pop-over (not back onto the notch) closes too
document.addEventListener('pointerdown', calPopHide, true);
document.addEventListener('wheel', calPopHide, { capture: true, passive: true });
window.addEventListener('blur', calPopHide);

const calOpen = (ev) => { if (api.calendar && api.calendar.open) api.calendar.open(ev || null).catch(() => {}); };
$('#calHead').title = 'Open Calendar';
$('#calHead').addEventListener('click', () => { if (isOpen) calOpen(null); });
$('#week').addEventListener('click', (e) => {
  const day = e.target.closest('div[data-day]');
  if (!day || !isOpen) return;
  const evs = calDayEvents(+day.dataset.day);
  calOpen(evs.find((ev) => !ev.allDay) || evs[0]);   // opening an event makes Calendar jump to its day
});
$('#mtg').addEventListener('click', (e) => { if (isOpen && !e.target.closest('#mtgBtns') && mtg) calOpen(mtg); });

/* ---------- battery ---------- */
// the open notch shows no battery value (removed on request); the charger pop-up on the closed notch stays (onPlugged)
function renderBattery() { $('#battery').textContent = ''; }
function refreshAll() { renderCalendar(); renderBattery(); pollMedia(); refreshShelfInfo(); }

/* ---------- shelf (file tray) ---------- */
const shelfTab = $('#tab-shelf'), itemsEl = $('#items');
let shelf = [];
const loadShelf = () => {
  try { shelf = JSON.parse(localStorage.getItem('shelf') || '[]').filter((p) => typeof p === 'string'); } catch { shelf = []; }
};
const saveShelf = () => { try { localStorage.setItem('shelf', JSON.stringify(shelf)); } catch {} api.shelf.changed(); };
const fileInfo = new Map();          // path -> { exists, dir, size, icon, thumb }
const fresh = new Set();             // just added → pop-in animation once
let shelfSel = null;

const baseName = (p) => p.split(/[\\/]/).filter(Boolean).pop() || p;
const extOf = (name) => (name.includes('.') && !name.startsWith('.') ? name.split('.').pop() : '').slice(0, 4).toUpperCase();
const fmtSize = (n) => n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB`
  : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;

async function refreshShelfInfo(paths = shelf) {
  if (!paths.length) return;
  const list = await api.shelf.info(paths).catch(() => []);
  list.forEach((f) => fileInfo.set(f.path, f));
  renderShelf();
}
function addToShelf(paths) {
  let added = [...new Set(paths.filter((p) => p && !shelf.includes(p)))];
  if (!added.length) return;
  if (LIM && shelf.length + added.length > LIM.shelfFiles) {   // Free: room for a few files
    proNote(`The Shelf holds ${LIM.shelfFiles} files on Free. Pro has room for as many as you like.`);
    added = added.slice(0, Math.max(0, LIM.shelfFiles - shelf.length));
    if (!added.length) return;
  }
  shelf.push(...added);
  added.forEach((p) => fresh.add(p));
  shelfSel = added[added.length - 1];
  saveShelf(); renderShelf(); refreshShelfInfo(added);
  requestAnimationFrame(() => itemsEl.scrollTo({ left: itemsEl.scrollWidth, behavior: 'smooth' }));
  if (isOpen) setTimeout(() => tip('shelf-menu', 'Right-click a file for Copy Text, Send to iPhone and more'), 600);
}
/* ---------- Undo: a removal waits 6 s with "Undo" at the bottom of the open notch, then really happens ----------
   offerUndo(text, commit, revert): commit runs when the time is up (or another removal comes along); revert puts it back */
let undoT = 0, undoCommit = null, undoRevert = null;
function offerUndo(text, commit, revert) {
  if (undoCommit) { const c = undoCommit; undoCommit = null; c(); }   // the previous one is final now
  undoCommit = commit; undoRevert = revert;
  const t = $('#undoToast');
  t.querySelector('span').textContent = text;
  t.hidden = false; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
  clearTimeout(undoT);
  undoT = setTimeout(() => { t.hidden = true; const c = undoCommit; undoCommit = undoRevert = null; if (c) c(); }, 6000);
}
$('#undoToast button').addEventListener('click', (e) => {
  e.stopPropagation();
  clearTimeout(undoT); $('#undoToast').hidden = true;
  const r = undoRevert; undoCommit = undoRevert = null; if (r) r();
});
function removeFromShelf(p) {
  const i = shelf.indexOf(p);
  if (i < 0) return;
  const wasPinned = pinned.has(p);
  shelf.splice(i, 1);
  if (pinned.delete(p)) savePinned();
  if (shelfSel === p) shelfSel = shelf[Math.min(i, shelf.length - 1)] || null;
  saveShelf(); renderShelf();
  // a photo received from the iPhone goes to the Trash (main ignores anything else): only once Undo has passed
  offerUndo(`Removed ${baseName(p)}`, () => api.shelf.trash([p]), () => {
    if (!shelf.includes(p)) shelf.splice(Math.min(i, shelf.length), 0, p);
    if (wasPinned) { pinned.add(p); savePinned(); }
    shelfSel = p; saveShelf(); renderShelf();
  });
}

function shelfItem(p) {
  const f = fileInfo.get(p), name = baseName(p), missing = f && !f.exists;
  const el = document.createElement('div');
  el.className = 'item' + (f && f.thumb ? ' thumb' : '') + (missing ? ' missing' : '') + (p === shelfSel ? ' sel' : '') + (fresh.has(p) ? ' fresh' : '') + (pinned.has(p) ? ' pinned' : '');
  el.draggable = !missing;
  el.title = missing ? `${p}\n(moved or deleted)` : p;
  const ico = document.createElement('div'); ico.className = 'ico';
  if (f && f.icon) { const img = document.createElement('img'); img.src = f.icon; img.alt = ''; img.draggable = false; ico.append(img); }
  else ico.append(Object.assign(document.createElement('b'), { textContent: f && f.dir ? 'DIR' : extOf(name) || 'FILE' }));
  const nm = Object.assign(document.createElement('span'), { className: 'nm', textContent: name });
  const sub = Object.assign(document.createElement('span'), { className: 'sub', textContent: missing ? 'Missing' : f ? (f.dir ? (f.count ? `${f.count} item${f.count === 1 ? '' : 's'}` : 'Folder') : fmtSize(f.size)) : '' });
  const x = Object.assign(document.createElement('button'), { className: 'x', title: 'Remove from Shelf', textContent: '×' });
  const pin = Object.assign(document.createElement('button'), { className: 'pin', title: pinned.has(p) ? 'Unpin' : 'Pin: keep it first, and through Clear' });
  pin.innerHTML = '<svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><path d="M15 3l6 6-3 1-4 4 1 5-2 2-4-5-5 5-1-1 5-5-5-4 2-2 5 1 4-4z"/></svg>';
  pin.setAttribute('aria-pressed', String(pinned.has(p)));
  pin.addEventListener('click', (e) => { e.stopPropagation(); togglePin(p); });
  pin.addEventListener('dblclick', (e) => e.stopPropagation());
  el.append(ico, nm, sub, x, pin);

  el.addEventListener('click', () => { shelfSel = p; itemsEl.querySelectorAll('.item.sel').forEach((n) => n.classList.remove('sel')); el.classList.add('sel'); });
  el.addEventListener('dblclick', () => !missing && api.shelf.open(p));
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); el.click(); api.shelf.menu(p, !missing); });
  el.addEventListener('dragstart', (e) => { e.preventDefault(); draggingOut = true; api.shelf.drag(p); });
  x.addEventListener('click', (e) => { e.stopPropagation(); el.classList.add('leaving'); setTimeout(() => removeFromShelf(p), 160); });
  x.addEventListener('dblclick', (e) => e.stopPropagation());
  return el;
}

/* ---------- pinned items (the Shelf has no separate Tray any more) ----------
   Pin an item to keep it handy: pinned items stay first and survive "Clear" until you unpin or remove them.
   The old Tray's files are moved onto the Shelf as pinned items, once. */
let pinned = new Set();
try { pinned = new Set(JSON.parse(localStorage.getItem('shelfPinned') || '[]').filter((p) => typeof p === 'string')); } catch {}
const savePinned = () => { try { localStorage.setItem('shelfPinned', JSON.stringify([...pinned].filter((p) => shelf.includes(p)))); } catch {} };
const shelfOrder = () => [...shelf.filter((p) => pinned.has(p)), ...shelf.filter((p) => !pinned.has(p))];
function togglePin(p) { if (pinned.has(p)) pinned.delete(p); else pinned.add(p); savePinned(); renderShelf(); }
(() => {   // the old Tray → pinned Shelf items
  let old = [];
  try { old = JSON.parse(localStorage.getItem('tray') || '[]').filter((p) => typeof p === 'string'); } catch {}
  if (!old.length) return;
  loadShelf();   // the saved Shelf first (this runs before the Shelf's own load below): add to it, never replace it
  shelf = [...old.filter((p) => !shelf.includes(p)), ...shelf];   // in the Tray's order, first
  old.forEach((p) => pinned.add(p));
  saveShelf(); savePinned();
  try { localStorage.removeItem('tray'); } catch {}   // only once they're safely on the Shelf
  refreshShelfInfo(old);
})();

/* a photo on its way (copied on the iPhone, still being fetched): a loading tile until it lands or fails */
let pendingCount = 0, pendingT = 0;
function pendingItem() {
  const el = document.createElement('div'); el.className = 'item pending fresh';
  // a photo-shaped placeholder with a soft shimmer and macOS's own spoked spinner (what Finder shows while AirDrop copies)
  const spokes = Array.from({ length: 8 }, (_, i) => `<line x1="10" y1="2.6" x2="10" y2="6.2" transform="rotate(${i * 45} 10 10)" opacity="${(0.22 + 0.78 * (i / 7)).toFixed(2)}"/>`).join('');
  el.innerHTML = `<div class="ico"><div class="ph"><svg class="spk" viewBox="0 0 20 20" aria-hidden="true">${spokes}</svg></div></div><span class="nm">iPhone</span><span class="sub">Receiving…</span>`;
  return el;
}
function shelfPending(on, n = 1) {
  clearTimeout(pendingT);
  pendingCount = on ? Math.min(n, 20) : 0;
  if (on) pendingT = setTimeout(() => shelfPending(false), 30000);   // never arrived
  renderShelf();
  if (on) requestAnimationFrame(() => itemsEl.scrollTo({ left: itemsEl.scrollWidth, behavior: 'smooth' }));
}
function renderShelf() {
  const n = shelf.length;
  $('#shelfCount').textContent = n || '';
  shelfTab.classList.toggle('empty', !n && !pendingCount);
  itemsEl.replaceChildren(...shelfOrder().map(shelfItem), ...Array.from({ length: pendingCount }, pendingItem));
  fresh.clear();
  const infos = shelf.map((p) => fileInfo.get(p)).filter(Boolean);
  const total = infos.reduce((a, f) => a + (f.size || 0), 0), missing = infos.filter((f) => !f.exists).length;
  const np = shelf.filter((p) => pinned.has(p)).length;
  $('#shelfInfo').textContent = $('#shelfInfo').title = n ? `${n} item${n === 1 ? '' : 's'}${np ? ` · ${np} pinned` : ''}${total ? ' · ' + fmtSize(total) : ''}${missing ? ` · ${missing} missing` : ''}` : '';
  $('#shelfClear').hidden = !!n && np === n;   // only pinned items: nothing to clear
  resetClear();
  updateShelfFade();
}

// "Clear" asks for a second click instead of a dialog
let clearTimer;
/* paste onto the Shelf: Ctrl/⌘+V while the Shelf is showing, or the Paste button */
async function pasteToShelf() {
  if (!api.shelf.paste) return;
  const r = await api.shelf.paste().catch((e) => ({ paths: [], error: e.message }));
  if (r.paths && r.paths.length) { addToShelf(r.paths); return; }
  const hint = $('#shelfHint'), t2 = document.querySelector('#drop .dz-t2');
  for (const el of [hint, t2]) {
    if (!el) continue;
    if (!el.dataset.text) el.dataset.text = el.textContent;
    el.textContent = r.error || 'Nothing to paste';
    clearTimeout(el._t); el._t = setTimeout(() => { el.textContent = el.dataset.text; }, 2500);
  }
}
window.addEventListener('keydown', (e) => {
  if (!isOpen || !shelfTab.classList.contains('on') || e.target.closest('input, textarea, [contenteditable]')) return;
  if (e.key.toLowerCase() === 'v' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) { e.preventDefault(); pasteToShelf(); }
});
document.querySelectorAll('.shelfPaste').forEach((b) => b.addEventListener('click', async (e) => {
  e.stopPropagation();
  if (b.classList.contains('busy')) return;
  b.classList.add('busy');
  try { await pasteToShelf(); } finally { b.classList.remove('busy'); }
}));
/* ---------- text from an image (OCR): show where it's at, so you know when it's ready to paste ----------
   main sends 'ocr:status' for every way in (the buttons here, Shelf › right-click › Copy Text, the tray menu).
   Closed notch: a pill (spinner while reading, then ✓ / ✕). Open: the buttons and the Shelf hint show the result. */
const OCR_MSG = {
  clip: (st) => [st.label || 'Copied', st.kind === 'text' ? 'Copied' : ''],   // Show what you copy (main.js › copyPop)
  select: () => ['Drag over the text', 'Esc cancels'],
  cancel: () => ['Grab cancelled', ''],
  reading: () => ['Reading text…', ''],
  copied: (st) => ['Text copied', `${st.lines} line${st.lines === 1 ? '' : 's'}`],
  empty: () => ['No text found', ''],
  noimage: () => ['No image copied', ''],
  busy: () => ['Still reading…', ''],
  error: () => ['Couldn\'t read text', ''],
};
const OCR_BTN = {
  select: () => ['Drag over the text…', ''],
  cancel: () => ['Cancelled', 'warn'],
  copied: (st) => [`✓ Copied ${st.lines} line${st.lines === 1 ? '' : 's'} · ready to paste`, 'ok'],
  empty: () => ['No text in that image', 'warn'],
  noimage: () => ['Copy an image first', 'warn'],
  busy: () => ['Still reading the last one…', 'warn'],
  error: (st) => ['✕ Couldn\'t read the text', 'err'],
};
let ocrT = 0, ocrBtnT = 0;
function onOcrStatus(st) {
  if (!st || !OCR_MSG[st.state]) return;
  if (st.state === 'clip' && quietNow()) return;   // quiet: what you copy doesn't pop up
  let [left, right] = OCR_MSG[st.state](st);
  // copied: the text itself, so you can see at a glance it read the right thing ("“npm ERR! missing script…”  3 lines")
  const first = st.state === 'copied' || (st.state === 'clip' && st.kind !== 'image') ? String(st.preview || '').split('\n').map((l) => l.trim()).find(Boolean) || '' : '';
  if (first) left = `“${first.length > 60 ? first.slice(0, 59) + '…' : first}”`;
  // closed notch pill: stays while reading; then 5 s (copied: there's text to read) or 4.5 s (anything that went wrong)
  notch.dataset.ocr = st.state;
  $('#miniOcr b').textContent = left;
  $('#miniOcrT b').textContent = right;
  $('#miniOcr').title = st.state === 'copied' ? st.preview || '' : [st.error, st.hint].filter(Boolean).join(' ');
  notch.classList.toggle('ocr-text', !!first);
  if (st.state === 'reading' || st.state === 'select') { if (!notch.classList.contains('ocr-alert')) { notch.classList.add('ocr-alert'); } }
  else { notch.classList.remove('ocr-alert'); void notch.offsetWidth; notch.classList.add('ocr-alert'); }
  clearTimeout(ocrT);
  // the copied text sets the width: each wing as wide as its side needs (capped), like the status pill
  if (first) requestAnimationFrame(() => {
    const pad = parseFloat(getComputedStyle($('#mini')).paddingLeft) || 12;
    notch.style.setProperty('--ocr-wing', Math.min(260, Math.ceil(Math.max($('#miniOcr').offsetWidth, $('#miniOcrT').offsetWidth) + 4 + pad + 6)) + 'px');
  });
  else notch.style.removeProperty('--ocr-wing');
  ocrT = setTimeout(function hide() {
    if (notch.matches(':hover') && (st.state === 'copied' || st.state === 'clip')) { ocrT = setTimeout(hide, 1500); return; }   // reading it: stay
    notch.classList.remove('ocr-alert');
  }, st.state === 'select' ? 120000 : st.state === 'reading' ? 35000 : st.state === 'copied' ? 5000 : st.state === 'clip' || st.state === 'cancel' ? 2500 : 4500);
  if (st.state === 'select' || st.state === 'cancel' || st.state === 'clip') return;   // only the closed notch says so
  // open notch: every "Text from copied image" button + the Shelf hint line
  const btns = document.querySelectorAll('.ocrClip');
  clearTimeout(ocrBtnT);
  btns.forEach((b) => {
    if (!b.dataset.label) b.dataset.label = b.textContent;
    b.classList.remove('ok', 'warn', 'err');
    b.classList.toggle('busy', st.state === 'reading');
    if (st.state === 'reading') { b.textContent = 'Reading text…'; return; }
    const [t, cls] = OCR_BTN[st.state](st);
    b.textContent = t; b.classList.add(cls);
    b.title = st.state === 'copied' ? st.preview || '' : [st.error, st.hint].filter(Boolean).join(' ') || b.textContent;
  });
  const hint = $('#shelfHint');
  if (!hint.dataset.text) hint.dataset.text = hint.textContent;
  hint.classList.remove('ocr-ok', 'ocr-warn', 'ocr-err');
  if (st.state === 'reading') hint.textContent = 'Reading the text in the image…';
  else {
    const [t, cls] = OCR_BTN[st.state](st);
    hint.textContent = st.state === 'error' && st.error ? `✕ ${st.error}${st.hint ? ' ' + st.hint : ''}` : st.state === 'copied' ? `✓ Text copied (${st.lines} line${st.lines === 1 ? '' : 's'}): ready to paste` : t;
    hint.classList.add('ocr-' + cls);
  }
  if (st.state !== 'reading') {
    ocrBtnT = setTimeout(() => {
      btns.forEach((b) => { b.classList.remove('ok', 'warn', 'err', 'busy'); b.textContent = b.dataset.label; b.title = 'Read the text in the image on your clipboard and copy it'; });
      hint.classList.remove('ocr-ok', 'ocr-warn', 'ocr-err'); hint.textContent = hint.dataset.text;
    }, st.state === 'copied' ? 3500 : 5000);
  }
}
if (api.ocr && api.ocr.onStatus) api.ocr.onStatus(onOcrStatus);
// image → text from the clipboard: the click must not reach the drop zone / shelf behind it
document.querySelectorAll('.ocrClip').forEach((b) => b.addEventListener('click', async (e) => {
  e.stopPropagation();
  if (api.ocr && api.ocr.grab) setTimeout(() => tip('grab-key', 'Press ⌃⌥T to grab text from anywhere on screen, no screenshot needed'), 1500);
  if (!api.ocr || b.classList.contains('busy')) return;
  try { await api.ocr.clipboard(); } catch (err) { onOcrStatus({ state: 'error', error: err.message }); }
}));
/* ---------- colour picker: "Pick color" (Shelf), the tray, ⌃⌥C ----------
   main runs the macOS loupe and sends 'color:status'. The notch closes while you pick, then the closed notch shows the
   swatch + HEX for a moment. Recent colours sit next to the button: click = HEX, ⇧-click = rgb(), ⌥-click = hsl(),
   right-click = clear them all. */
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function hexHsl(h) {
  const [r, g, b] = hexRgb(h).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hue = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = Math.round(hue * 60 + 360) % 360;
  }
  return `hsl(${hue}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}
const colorFormats = (h) => ({ hex: h, rgb: `rgb(${hexRgb(h).join(', ')})`, hsl: hexHsl(h) });
function renderColorDots(history) {
  document.querySelectorAll('.colorDots').forEach((box) => {
    box.replaceChildren(...(history || []).slice(0, 6).map((h) => {
      const f = colorFormats(h), i = document.createElement('i');
      i.style.background = h; i.dataset.hex = h;
      i.title = `${f.hex} · ${f.rgb} · ${f.hsl}\nClick: copy HEX · ⇧ rgb() · ⌥ hsl() · right-click: clear`;
      return i;
    }));
  });
}
let colorT = 0, colorBtnT = 0;
function colorFlash(text, cls, hex) {
  const btns = document.querySelectorAll('.colorPick');
  clearTimeout(colorBtnT);
  btns.forEach((b) => {
    b.classList.remove('ok', 'warn', 'busy'); if (cls) b.classList.add(cls);
    b.textContent = text; b.style.setProperty('--sw', hex || 'transparent');
  });
  if (cls === 'busy') return;
  colorBtnT = setTimeout(() => btns.forEach((b) => { b.classList.remove('ok', 'warn'); b.textContent = 'Pick color'; }), 2500);
}
/* the Color tab (Apple-style card): the colour fills the card (big HEX, eyedropper, recent picks); beside it "Copy as"
   HEX / RGB / HSL / Swift, the value (click = copy), 9 tints → shades of the picked colour, and text contrast. */
let crBase = null, crCur = null, crHistory = [], crReopen = false, crCopiedT = 0;
let crFmt = (() => { try { return localStorage.getItem('crFmt') || 'hex'; } catch { return 'hex'; } })();
function lum(h) { return hexRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
  .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); }
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function hslHex(hue, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + hue / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round((l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))) * 255);
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}
const hslParts = (h) => hexHsl(h).match(/\d+/g).map(Number);
function crValue(h, fmt) {
  if (fmt === 'swift') { const [r, g, b] = hexRgb(h).map((v) => +(v / 255).toFixed(3)); return `Color(red: ${r}, green: ${g}, blue: ${b})`; }
  return colorFormats(h)[fmt];
}
/* 9 steps from a pale tint to a deep shade, same hue / saturation; the picked colour takes the step nearest it */
function crShadeList(h) {
  const [hue, sat, l] = hslParts(h), steps = [94, 86, 77, 67, 57, 46, 36, 26, 17].map((L) => hslHex(hue, sat, L));
  let near = 0; [94, 86, 77, 67, 57, 46, 36, 26, 17].forEach((L, i, a) => { if (Math.abs(L - l) < Math.abs(a[near] - l)) near = i; });
  steps[near] = h;
  return steps;
}
function crCopy(text) {
  if (!text || !api.color) return;
  api.color.copy(text);
  const c = $('#crCopied'); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
  clearTimeout(crCopiedT); crCopiedT = setTimeout(() => c.classList.remove('on'), 1600);
}
function renderColorTab() {
  const tab = $('#tab-color'); if (!tab) return;
  if (crBase && !crHistory.includes(crBase)) crBase = crCur = null;
  const base = crBase || crHistory[0] || null, h = crCur || base;
  tab.classList.toggle('empty', !h);
  const card = $('#crCard');
  card.style.background = h || '';
  card.classList.toggle('light', !!h && lum(h) > 0.36);
  $('#crHex').textContent = h || 'Pick a color';
  $('#crRecent').replaceChildren(...crHistory.slice(0, 6).map((c) => {
    const i = document.createElement('button');
    i.style.background = c; i.dataset.hex = c; i.title = c; i.classList.toggle('on', c === base);
    return i;
  }));
  tab.querySelectorAll('#crFmt button').forEach((b) => b.classList.toggle('on', b.dataset.fmt === crFmt));
  if (!h) {   // nothing picked yet: neutral placeholders on the right
    $('#crField b').textContent = '—';
    $('#crShades').replaceChildren(...Array.from({ length: 9 }, (_, i) => { const b = document.createElement('button'); b.style.background = `hsl(0 0% ${92 - i * 9}% / .25)`; return b; }));
    $('#crAa span').textContent = 'Contrast'; $('#crAa b').style.color = ''; $('#crAa b').style.background = '';
    $('#crOf').textContent = 'Shades';
    return;
  }
  const v = crValue(h, crFmt);
  $('#crField b').textContent = v; $('#crField').title = `Copy ${v}`;
  $('#crShades').replaceChildren(...crShadeList(base).map((c) => {
    const i = document.createElement('button');
    i.style.background = c; i.dataset.hex = c; i.title = c; i.classList.toggle('on', c === h);
    return i;
  }));
  const w = contrast(h, '#FFFFFF'), k = contrast(h, '#000000'), [r, on] = w >= k ? [w, 'white'] : [k, 'black'];
  const grade = r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA Large' : '';
  $('#crAa span').textContent = `${r.toFixed(1)}:1 on ${on}${grade ? ' · ' + grade : ''}`;
  $('#crAa b').style.color = h; $('#crAa b').style.background = on === 'white' ? '#fff' : '#000';
  $('#crAa').title = `Text contrast (WCAG): ${w.toFixed(2)}:1 on white · ${k.toFixed(2)}:1 on black`;
  $('#crOf').textContent = `Shades of ${base}`;
}
function onColorStatus(st) {
  if (!st) return;
  if (st.history) { renderColorDots(st.history); crHistory = st.history; if (st.hex) { crBase = crCur = st.hex; } renderColorTab(); }
  if (st.state === 'copied') { const c = $('#crCopied'); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); clearTimeout(crCopiedT); crCopiedT = setTimeout(() => c.classList.remove('on'), 1600); }
  if ((st.state === 'copied' || st.state === 'cancel') && crReopen) {
    crReopen = false; showTab('color'); setOpen(true); api.focus();
    return st.state === 'copied' ? colorFlash(`✓ ${st.hex} copied`, 'ok', st.hex) : colorFlash('Pick color', '');
  }
  if (st.state !== 'picking') crReopen = false;
  if (st.state === 'picking') { if (isOpen) setOpen(false); colorFlash('Click a colour… (Esc to cancel)', 'busy'); return; }
  if (st.state === 'copied') {
    colorFlash(`✓ ${st.hex} copied`, 'ok', st.hex);
    // closed notch: swatch + HEX on the left wing, rgb() on the right
    $('#miniColor i').style.background = st.hex;
    $('#miniColor b').textContent = st.hex;
    $('#miniColorT b').textContent = colorFormats(st.hex).rgb.replace(/^rgb\(|\)$/g, '');
    notch.classList.remove('color-alert'); void notch.offsetWidth; notch.classList.add('color-alert');
    clearTimeout(colorT); colorT = setTimeout(() => notch.classList.remove('color-alert'), 3000);
  } else if (st.state === 'cancel' || st.state === 'cleared') colorFlash('Pick color', '');
  else if (st.state === 'error') colorFlash('✕ Couldn\'t pick', 'warn');
}
async function pickColor() {
  if (!api.color) return;
  const st = await api.color.pick().catch((e) => ({ state: 'error', error: e.message }));
  if (!st || st.state !== 'unsupported') return;
  // Windows / Linux: Chromium's own eyedropper (needs the click we're handling)
  if (!window.EyeDropper) return colorFlash('Not available here', 'warn');
  try { const r = await new EyeDropper().open(); if (r && r.sRGBHex) api.color.save(r.sRGBHex); }
  catch { colorFlash('Pick color', ''); }
}
if (api.color) {
  api.color.onStatus(onColorStatus);
  Promise.resolve(api.color.history()).then((h) => { crHistory = Array.isArray(h) ? h : []; renderColorDots(crHistory); renderColorTab(); }).catch(() => {});
}
// Grab Text (Shelf button, ⌃⌥T, tray): the notch closes so you can drag over what is behind it
document.querySelectorAll('.grabText').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!api.ocr || !api.ocr.grab) return;
  setOpen(false);
  setTimeout(() => api.ocr.grab(), 250);
}));
document.querySelectorAll('.colorPick, #crPickBtn').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  if (b.classList.contains('busy')) return;
  crReopen = !!b.closest('#tab-color');   // picked from the Color tab: come back to it with the result
  pickColor();
}));
// empty card: a click anywhere on it picks too
$('#crCard').addEventListener('click', (e) => { if ($('#tab-color').classList.contains('empty') && !e.target.closest('button')) $('#crPickBtn').click(); });
$('#crFmt').addEventListener('click', (e) => {
  e.stopPropagation();
  const f = e.target.dataset && e.target.dataset.fmt; if (!f) return;
  crFmt = f; try { localStorage.setItem('crFmt', f); } catch {}
  renderColorTab();
});
$('#crField').addEventListener('click', (e) => { e.stopPropagation(); crCopy($('#crField b').textContent); });
$('#crShades').addEventListener('click', (e) => {
  e.stopPropagation();
  const h = e.target.dataset && e.target.dataset.hex; if (!h) return;
  crCur = h; renderColorTab(); crCopy(crValue(h, crFmt));
});
$('#crRecent').addEventListener('click', (e) => {
  e.stopPropagation();
  const h = e.target.dataset && e.target.dataset.hex; if (!h) return;
  crBase = crCur = h; renderColorTab(); crCopy(crValue(h, crFmt));
});
$('#crRecent').addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (api.color) api.color.clear(); });
document.querySelectorAll('.colorDots').forEach((box) => {
  box.addEventListener('click', (e) => {
    e.stopPropagation();
    const h = e.target.dataset && e.target.dataset.hex; if (!h || !api.color) return;
    const f = colorFormats(h), text = e.shiftKey ? f.rgb : e.altKey ? f.hsl : f.hex;
    api.color.copy(text); colorFlash(`✓ ${text}`, 'ok', h);
  });
  box.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (api.color) api.color.clear(); });
});
/* ---------- live activities: an order, ride, route or parcel you're waiting on (main.js › live) ----------
   Closed notch: while one is going, a pill (its icon + service on the left, ETA or stage on the right) like an
   iPhone Live Activity; a finished one shows "Delivered ✓" for a while. Activity tab: a card each with the stages.
   Click a card to jump to its browser tab. */
const LV_ICON = {
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  ride: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v2H3z"/><circle cx="7.5" cy="13" r=".8"/><circle cx="16.5" cy="13" r=".8"/></svg>',
  nav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 21 3l-8 18-2-8z"/></svg>',
  parcel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 7 9-4 9 4v10l-9 4-9-4z"/><path d="m3 7 9 4 9-4M12 11v10"/></svg>',
  ci: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7M18 15.5V11a3 3 0 0 0-3-3h-4"/><path d="m13 5.5-2.5 2.5L13 10.5"/></svg>',
};
const LV_STAGES = { food: ['Preparing', 'On the way', 'Arriving', 'Delivered'], ride: ['Finding', 'On the way', 'Arriving', 'Done'],
  parcel: ['Processing', 'In transit', 'Out for delivery', 'Delivered'], nav: null, ci: ['Queued', 'Running', 'Finishing', 'Done'] };
// a finished pull request: passed or failed, not just "Done"
const lvDone = (it) => it.kind === 'ci' ? (it.ok ? 'Passed ✓' : 'Failed ✗') : it.kind === 'nav' ? 'Arrived ✓' : 'Done ✓';
const LV_STEP = { prep: 0, track: 0, update: 0, way: 1, here: 2, done: 3 };
let liveList = [], liveT = 0;
/* how long a finished one keeps the closed-notch pill. A pull request's verdict is a glance: 15 s, then the notch is
   yours again (its card stays in the Activity tab for main.js's 10 minutes). Others keep the pill until they expire. */
const LV_PILL_DONE_MS = { ci: 15000 };
const lvPillLeft = (it) => it.done && LV_PILL_DONE_MS[it.kind] ? LV_PILL_DONE_MS[it.kind] - (Date.now() - (it.doneAt || 0)) : Infinity;
/* each side of the pill is as wide as its content (icon + "notchall #42" / ring + "3/5"), so nothing reaches the camera;
   measured only while the pill shows (a recording or copy alert can have the wings) */
function liveWing() {
  const sides = [$('#miniLive'), $('#miniLiveT')];
  if (!sides[0].offsetWidth) return;
  const need = (el) => [...el.children].reduce((s, c) => s + (c.offsetWidth || c.scrollWidth ? (c.tagName === 'B' ? c.scrollWidth : c.offsetWidth) + 6 : 0), -6);
  notch.style.setProperty('--lv-wing', Math.min(170, Math.max(100, Math.ceil(Math.max(...sides.map(need)) + 16 + 4))) + 'px');
}
function liveRender(list) {
  liveList = Array.isArray(list) ? list : [];
  const onPill = liveList.filter((x) => lvPillLeft(x) > 0);
  const top = onPill.find((x) => !x.done) || onPill.find((x) => x.done);
  // come back when the next verdict's pill time is up, to drop it
  clearTimeout(liveT);
  const next = Math.min(...onPill.map(lvPillLeft));
  if (next < Infinity) liveT = setTimeout(() => liveRender(liveList), next + 50);
  // closed notch pill
  notch.classList.toggle('live-on', !!top);
  if (top) {
    notch.dataset.livePhase = top.done ? (top.kind === 'ci' && !top.ok ? 'fail' : 'done') : top.phase;
    notch.dataset.liveKind = top.kind;
    $('#miniLive .lv-ic').innerHTML = LV_ICON[top.kind] || LV_ICON.parcel;
    $('#miniLive b').textContent = top.service;
    $('#miniLiveT b').textContent = top.done ? lvDone(top) : top.eta || top.status;
    $('#miniLive').title = [top.service, top.status, top.detail || top.title].filter(Boolean).join(' · ');
    $('#miniLiveT').title = top.kind === 'ci' ? top.status : '';
    const ck = top.checks, ring = $('#miniLiveT .lv-ring');
    if (ck && ck.total) { ring.style.setProperty('--pp', (100 * ck.passed / ck.total).toFixed(1) + '%'); ring.style.setProperty('--fp', (100 * (ck.passed + ck.failed) / ck.total).toFixed(1) + '%'); }
    requestAnimationFrame(liveWing);
  }
  // Activity tab cards
  const box = $('#acLive');
  box.replaceChildren(...liveList.map((it) => {
    const c = document.createElement('div'); c.className = 'lv-card' + (it.done ? ' done' : ''); c.dataset.phase = it.done ? (it.kind === 'ci' && !it.ok ? 'fail' : 'done') : it.phase; c.dataset.kind = it.kind;
    const stages = LV_STAGES[it.kind], step = it.done ? 3 : LV_STEP[it.phase] || 0, ck = it.kind === 'ci' && it.checks && it.checks.total ? it.checks : null;
    // a pull request: one bar split by how many checks passed / failed / are still running
    const bar = ck ? `<div class="lv-bar ci">${[['ok', ck.passed], ['bad', ck.failed], ['run', ck.running]].filter(([, n]) => n).map(([k, n]) => `<i class="${k}" style="flex-grow:${n}"></i>`).join('')}</div>`
      : stages ? `<div class="lv-bar">${stages.map((_, k) => `<i class="${k <= step ? 'on' : ''}"></i>`).join('')}</div>` : '';
    c.innerHTML = `<i class="lv-ic">${LV_ICON[it.kind] || LV_ICON.parcel}</i>
      <div class="lv-txt"><b></b><span class="lv-st"></span>${bar}</div>
      <div class="lv-eta"><b></b><span></span></div><button class="lv-x" title="Dismiss">✕</button>`;
    c.querySelector('.lv-txt b').textContent = it.service;
    c.querySelector('.lv-st').textContent = [it.done ? (it.kind === 'ci' ? it.status : stages ? stages[3] : 'Arrived') : it.status, it.detail && it.detail !== it.status ? it.detail : ''].filter(Boolean).join(' · ');
    c.querySelector('.lv-eta b').textContent = it.done ? (it.kind === 'ci' && !it.ok ? '✗' : '✓') : it.eta || '';
    c.querySelector('.lv-eta span').textContent = it.kind === 'ci' ? 'GitHub' : it.source === 'notif' ? 'from iPhone' : it.browser ? `${it.browser} tab` : '';
    c.title = it.title || it.url || '';
    c.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('.lv-x')) api.live.dismiss(it.key); else api.live.open(it.key); });
    return c;
  }));
  $('#tab-activity').classList.toggle('has-live', liveList.length > 0);
}
if (api.live) {
  api.live.onItems(liveRender);
  Promise.resolve(api.live.get()).then((l) => liveRender(l || [])).catch(() => {});
}
/* ---------- Site Stack: what the site in the browser's front tab is built with ----------
   main finds the tab, fetches it ('partial' within a second), then runs it in a hidden window ('done'). Chips are grouped
   by category; dashed ones are implied (WordPress → PHP), not seen directly. */
const SS_MSG = {
  nobrowser: ['Open a website first', 'Bring Chrome, Safari or Arc to the front on a site, then open this tab.'],
  firefox: ['Firefox isn\'t supported', 'Firefox doesn\'t share its tab address with other apps. Try Chrome, Safari, Arc, Brave or Edge.'],
  denied: ['Allow NotchAll to read the tab', 'macOS asks once per browser. Turn NotchAll on under Privacy & Security › Automation.'],
  nowindow: ['No browser window open', 'Open a site in the browser, then scan again.'],
  nopage: ['This tab isn\'t a website', 'Settings, new tabs and local files have nothing to scan.'],
  error: ['Couldn\'t reach the site', ''],
  unsupported: ['Mac only', 'Site Stack reads the browser tab through Apple Events.'],
};
let ssCur = null, ssScanning = false, ssScanT = 0;
/* one technology: round logo (brand colour; near-black brands drawn white on the dark notch) · name · version */
function ssRow(t, cat) {
  const row = document.createElement('div'); row.className = 'ss-row' + (t.implied ? ' implied' : '');
  const ic = document.createElement('i'), logo = (window.TECH_ICONS || {})[t.name];
  if (logo) {
    const [hex, d] = logo, rgb = [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16)), dark = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 < 60;
    ic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${dark ? '#f2f2f7' : '#' + hex}" d="${d}"/></svg>`;
  } else { ic.className = 'letter'; ic.textContent = t.name.replace(/[^A-Za-z0-9]/g, '')[0] || '?'; }
  const n = document.createElement('span'); n.textContent = t.name;
  row.append(ic, n);
  if (t.version) { const v = document.createElement('em'); v.textContent = t.version; row.append(v); }
  if (t.implied) { const l = document.createElement('small'); l.textContent = 'likely'; row.append(l); }
  row.title = t.implied ? `${t.name}: likely, from other clues (not seen directly)` : `${t.name}${t.version ? ' ' + t.version : ''} · ${cat}`;
  return row;
}

function ssRender(st) {
  const tab = $('#tab-stack'); if (!tab || !st) return;
  if (st.state === 'shot') { if (!ssCur || ssCur.url !== st.url) return; st = { ...st, state: 'done' }; }
  if (ssCur && st.url !== ssCur.url && tab.classList.contains('zoom')) ssZoom(false);   // the screenshot arrived (or belongs to an older site)
  ssCur = st;
  tab.dataset.state = st.state;
  const site = ['loading', 'partial', 'done', 'error'].includes(st.state);
  $('#ssHost').textContent = site ? st.host : 'Site Stack';
  $('#ssTitle').textContent = site ? (st.title || st.url) : 'What the site in your browser is built with';
  $('#ssVia').textContent = st.browser ? `from ${st.browser}${st.cached ? ' · cached' : ''}` : '';
  const img = $('#ssIcon'), fb = $('#ssIconFb');
  fb.textContent = site && st.host ? st.host.replace(/^www\./, '')[0].toUpperCase() : '';
  const icon = st.icon || (site && st.url ? new URL('/favicon.ico', st.url).href : '');
  if (icon && img.dataset.src !== icon) { img.classList.remove('ok'); img.dataset.src = icon; img.src = icon; }
  if (!icon) { img.classList.remove('ok'); img.removeAttribute('src'); img.dataset.src = ''; }
  // preview: the screenshot when it's there, else the site's share image (og:image), else its icon on a gradient
  const pic = st.shot || (site ? st.og : '') || '', im = $('#ssImg');
  if (pic !== (im.dataset.src || '')) {
    im.dataset.src = pic; im.className = '';
    if (pic) { im.src = pic; im.classList.toggle('og', !st.shot); } else im.removeAttribute('src');
  }
  tab.classList.toggle('has-shot', !!st.shot);
  $('#ssShot').classList.toggle('scanning', st.state === 'loading' || st.state === 'partial' || (st.state === 'done' && !st.shot && !st.cached));
  clearTimeout(ssScanT); if (st.state === 'done' && !st.shot) ssScanT = setTimeout(() => $('#ssShot').classList.remove('scanning'), 7000);   // no picture came
  const msg = SS_MSG[st.state];
  $('#ssMsg b').textContent = msg ? msg[0] : '';
  $('#ssMsg span').textContent = msg ? (st.state === 'error' ? st.error || '' : msg[1]) : '';
  const btn = $('#ssMsgBtn');
  btn.hidden = !(st.state === 'denied' || st.state === 'error' || st.state === 'nowindow');
  btn.textContent = st.state === 'denied' ? 'Open Settings' : 'Try again';
  const techs = st.techs || [];
  if (st.state === 'loading') {
    const sk = (n) => `<div class="ss-grp sk"><h4></h4>${'<div class="ss-row"><i></i><span></span></div>'.repeat(n)}</div>`;
    $('#ssList').innerHTML = `<div class="ss-col">${sk(2) + sk(1)}</div><div class="ss-col">${sk(1) + sk(2)}</div>`;
  } else if (st.state === 'partial' || st.state === 'done') {
    const groups = new Map();
    for (const t of techs) { if (!groups.has(t.cat)) groups.set(t.cat, []); groups.get(t.cat).push(t); }
    // two columns, each category into the shorter one (a heading counts as a row), so the list scrolls vertically
    const cols = [document.createElement('div'), document.createElement('div')], rows = [0, 0];
    cols.forEach((c) => { c.className = 'ss-col'; });
    for (const [cat, list] of groups) {
      const g = document.createElement('div'); g.className = 'ss-grp';
      const h = document.createElement('h4'); h.textContent = cat; g.append(h);
      for (const t of list) g.append(ssRow(t, cat));
      const k = rows[0] <= rows[1] ? 0 : 1;
      cols[k].append(g); rows[k] += list.length + 1.4;
    }
    $('#ssList').replaceChildren(...cols);
    if (!techs.length && st.state === 'done') { $('#ssMsg b').textContent = 'Nothing recognised'; $('#ssMsg span').textContent = 'The site hides its stack, or uses tools NotchAll doesn\'t know yet.'; }
  } else $('#ssList').replaceChildren();
  const seen = techs.filter((t) => !t.implied).length;
  $('#ssCount').textContent = st.state === 'done' || st.state === 'partial' ? `${st.oneTime ? 'Homepage scanned (that link looked one-time) · ' : ''}${seen} found${techs.length > seen ? ` · ${techs.length - seen} likely` : ''}${st.thin ? ' · page didn\'t run, results may be thin' : ''}` : '';
}
async function ssScan(force, pick) {
  if (!api.stack || ssScanning) return;
  ssScanning = true;
  ssView('result');
  $('#ssRescan').classList.add('spin');
  try { ssRender(await api.stack.scan(!!force, pick || null)); } catch (e) { ssRender({ state: 'error', error: e.message }); }
  finally { ssScanning = false; $('#ssRescan').classList.remove('spin'); }
}
/* the tab picker: your open tabs, newest browser first; click one to scan it. Typing filters; a URL + Return scans it. */
let ssTabs = [], ssPickInfo = null;
function ssView(v) { const t = $('#tab-stack'); if (!t) return; t.dataset.view = v; if (v === 'pick') ssClosePopups(); requestAnimationFrame(fitToContent); }
const ssHost = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return u; } };
function ssAsUrl(text) {
  const t = text.trim(); if (!t || /\s/.test(t)) return null;
  if (/^https?:\/\//i.test(t)) return t;
  return /^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(t) || /^localhost(:\d+)?(\/|$)/.test(t) ? (t.startsWith('localhost') ? 'http://' : 'https://') + t : null;
}
function ssPickRender() {
  const q = $('#ssPickInput').value.trim().toLowerCase(), url = ssAsUrl($('#ssPickInput').value);
  const list = ssTabs.filter((t) => !q || url || t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q));
  const rows = [];
  if (url) rows.push(ssPickRow({ url, title: 'Scan this address', browser: '', typed: true }));
  for (const t of list) rows.push(ssPickRow(t));
  const box = $('#ssPickList');
  box.replaceChildren(...rows);
  const info = ssPickInfo || {}, foot = [];
  if (info.state === 'loading') box.innerHTML = '<div class="ssp-row sk"><i></i><span></span></div>'.repeat(6);
  else if (!rows.length) {
    const m = document.createElement('div'); m.className = 'ssp-empty';
    m.innerHTML = info.none ? '<b>No browser open</b><span>Open a site in Chrome, Safari, Arc, Brave or Edge, or paste a URL above.</span>'
      : q ? '<b>No tab matches</b><span>Paste a full address to scan any site.</span>'
      : info.denied && info.denied.length ? '<b>NotchAll can\'t read your tabs yet</b><span>Allow it for your browser in Privacy &amp; Security › Automation, or paste a URL above.</span>'
      : '<b>No websites open</b><span>Open a site in your browser, or paste a URL above.</span>';
    box.append(m);
  }
  if (info.denied && info.denied.length) foot.push(`<span class="warn">Can't read ${info.denied.join(', ')} tabs · <button id="ssPickAllow">Allow…</button></span>`);
  if (info.firefox) foot.push(`<span>${info.firefox} tabs can't be read: paste the URL</span>`);
  if (info.state === 'ok' && ssTabs.length) foot.push(`<span class="n">${ssTabs.length} tab${ssTabs.length === 1 ? '' : 's'}</span>`);
  $('#ssPickFoot').innerHTML = foot.join('');
  const allow = $('#ssPickAllow'); if (allow) allow.addEventListener('click', (e) => { e.stopPropagation(); api.stack.automation(); });
}
function ssPickRow(t) {
  const b = document.createElement('button'); b.className = 'ssp-row' + (t.typed ? ' typed' : '');
  const host = ssHost(t.url), i = document.createElement('i');
  let h = 0; for (const c of host) h = (h * 31 + c.charCodeAt(0)) % 360;
  i.style.background = `hsl(${h} 42% 32%)`; i.textContent = t.typed ? '↵' : (host[0] || '?').toUpperCase();
  const tt = document.createElement('span'); tt.className = 't'; tt.textContent = t.title || host;
  const hh = document.createElement('span'); hh.className = 'h'; hh.textContent = t.typed ? t.url : host + (t.browser ? ' · ' + t.browser : '');
  const txt = document.createElement('span'); txt.className = 'x'; txt.append(tt, hh);
  b.append(i, txt);
  if (t.current) { const e = document.createElement('em'); e.textContent = 'Current'; b.append(e); }
  else if (t.scanned) { const e = document.createElement('em'); e.className = 'done'; e.textContent = '✓ Scanned'; b.append(e); }
  b.title = t.url;
  b.addEventListener('click', (e) => { e.stopPropagation(); ssScan(false, { url: t.url, title: t.typed ? '' : t.title, browser: t.browser }); });
  return b;
}
async function ssLoadTabs() {
  if (!api.stack || !api.stack.tabs) return;
  ssPickInfo = { state: 'loading' }; ssPickRender();
  $('#ssPickRefresh').classList.add('spin');
  try { const r = await api.stack.tabs(); ssPickInfo = r || { state: 'error' }; ssTabs = (r && r.tabs) || []; }
  catch (e) { ssPickInfo = { state: 'error', error: e.message }; ssTabs = []; }
  finally { $('#ssPickRefresh').classList.remove('spin'); }
  ssPickRender();
}
function ssZoom(on) {
  const tab = $('#tab-stack'); if (!tab) return;
  if (on) $('#ssCredits').hidden = true;
  tab.classList.toggle('zoom', !!on);
  $('#ssShot').title = on ? 'Click to shrink (Esc)' : 'Click to enlarge';
  requestAnimationFrame(fitToContent);
}
function ssClosePopups() { const c = document.getElementById('ssCredits'); if (c) c.hidden = true; if (document.getElementById('tab-stack')) ssZoom(false); }
// opening the tab never scans by itself: it shows your tabs to pick from (or keeps the results you were looking at)
function ssOnOpen() { const t = document.getElementById('tab-stack'); if (t && t.classList.contains('on') && t.dataset.view === 'pick') ssLoadTabs(); }
if (api.stack) {
  api.stack.onStatus(ssRender);   // loading → partial → done arrive in order
  const tb = document.querySelector('#tabs [data-tab="stack"]'); if (tb) tb.addEventListener('click', () => { if ($('#tab-stack').dataset.view === 'pick') ssLoadTabs(); });
  $('#ssBack').addEventListener('click', (e) => { e.stopPropagation(); ssView('pick'); ssLoadTabs(); });
  $('#ssPickRefresh').addEventListener('click', (e) => { e.stopPropagation(); ssLoadTabs(); });
  $('#ssPickInput').addEventListener('input', ssPickRender);
  $('#ssPickInput').addEventListener('mousedown', (e) => e.stopPropagation());
  $('#ssPickInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const first = $('#ssPickList .ssp-row:not(.sk)'); if (first) first.click(); }
    if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; ssPickRender(); }
  });
  document.querySelectorAll('#tabs button:not([data-tab="stack"])').forEach((b) => b.addEventListener('click', ssClosePopups));
  const ssAgain = () => ssScan(true, ssCur && ssCur.url ? { url: ssCur.url, title: ssCur.title, browser: ssCur.browser } : null);
  $('#ssRescan').addEventListener('click', (e) => { e.stopPropagation(); ssAgain(); });
  $('#ssMsgBtn').addEventListener('click', (e) => { e.stopPropagation(); if (ssCur && ssCur.state === 'denied') api.stack.automation(); else ssAgain(); });
  // the screenshot: click to enlarge (the notch grows to fit), click again / ✕ / Esc to shrink; "Open site" opens it
  $('#ssShot').addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('#ssOpenSite')) { if (ssCur && ssCur.url) api.stack.open(ssCur.url); return; }
    if (e.target.closest('#ssZoomClose')) return ssZoom(false);
    if (!$('#ssImg').classList.contains('ok')) { if (ssCur && ssCur.url) api.stack.open(ssCur.url); return; }   // nothing to enlarge yet
    ssZoom(!$('#tab-stack').classList.contains('zoom'));
  });
  $('#ssImg').addEventListener('load', (e) => { const i = e.target; i.classList.add('ok'); if (i.classList.contains('og') && i.naturalWidth >= 600) i.classList.add('wide'); });
  $('#ssImg').addEventListener('error', (e) => e.target.classList.remove('ok'));
  // logo credits: the logos under licences that ask for attribution (renderer/tech-icons.js)
  $('#ssCreditsBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const box = $('#ssCredits');
    box.querySelector('ul').replaceChildren(...(window.TECH_ICON_CREDITS || []).map((c) => {
      const li = document.createElement('li'); li.textContent = `${c.name}: © ${c.owner}, ${c.license}`; li.title = c.source; return li;
    }));
    box.hidden = !box.hidden;
  });
  $('#ssCreditsX').addEventListener('click', (e) => { e.stopPropagation(); $('#ssCredits').hidden = true; });
  $('#ssCredits').addEventListener('mousedown', (e) => e.stopPropagation());
  // a click anywhere else in the notch closes the credits
  document.addEventListener('mousedown', (e) => { const c = $('#ssCredits'); if (!c.hidden && !e.target.closest('#ssCredits, #ssCreditsBtn')) c.hidden = true; });
  // Esc closes the credits / the enlarged picture first (capture phase: before Esc closes the whole notch)
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen) return;
    if (!$('#ssCredits').hidden) { $('#ssCredits').hidden = true; e.preventDefault(); e.stopImmediatePropagation(); }
    else if ($('#tab-stack').classList.contains('zoom')) { ssZoom(false); e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  $('#ssIcon').addEventListener('load', (e) => e.target.classList.add('ok'));
  $('#ssIcon').addEventListener('error', (e) => e.target.classList.remove('ok'));
}
function resetClear() { clearTimeout(clearTimer); const b = $('#shelfClear'); b.classList.remove('confirm'); b.textContent = 'Clear'; }
$('#shelfClear').addEventListener('click', (e) => {
  e.stopPropagation();
  const b = e.currentTarget;
  if (!b.classList.contains('confirm')) {
    b.classList.add('confirm'); b.textContent = `Clear ${shelf.filter((p) => !pinned.has(p)).length}?`;
    clearTimer = setTimeout(resetClear, 2500);
    return;
  }
  // pinned items stay
  const before = shelf.slice(), gone = shelf.filter((p) => !pinned.has(p)); shelf = shelf.filter((p) => pinned.has(p));
  if (!shelf.includes(shelfSel)) shelfSel = null;
  saveShelf(); renderShelf(); resetClear();
  // photos received from the iPhone go to the Trash (files you dragged in stay where they are): after Undo has passed
  offerUndo(`Cleared ${gone.length} item${gone.length === 1 ? '' : 's'}`, () => api.shelf.trash(gone), () => {
    shelf = [...before.filter((p) => !shelf.includes(p) || pinned.has(p)), ...shelf.filter((p) => !before.includes(p))];
    saveShelf(); renderShelf();
  });
});

// vertical wheel scrolls the row sideways; edge fades only where there's more to see
itemsEl.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { itemsEl.scrollLeft += e.deltaY; e.preventDefault(); }
}, { passive: false });
function updateShelfFade() {
  if (!shelfTab.classList.contains('on')) return whenShown(itemsEl, 'fade', updateShelfFade);
  const { scrollLeft: l, scrollWidth: w, clientWidth: c } = itemsEl;
  itemsEl.classList.toggle('fade-l', l > 2);
  itemsEl.classList.toggle('fade-r', l + c < w - 2);
}
itemsEl.addEventListener('scroll', updateShelfFade, { passive: true });

// keyboard: ←/→ select, Enter open, Delete remove
window.addEventListener('keydown', (e) => {
  if (!isOpen || !shelfTab.classList.contains('on') || e.target.closest('input, textarea') || !shelf.length) return;
  const order = shelfOrder(), i = order.indexOf(shelfSel);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    shelfSel = order[Math.max(0, Math.min(order.length - 1, i < 0 ? 0 : i + (e.key === 'ArrowRight' ? 1 : -1)))];
    renderShelf();
    itemsEl.querySelector('.item.sel')?.scrollIntoView({ inline: 'nearest', behavior: 'smooth' });
  } else if (e.key === 'Enter' && shelfSel) api.shelf.open(shelfSel);
  else if ((e.key === 'Delete' || e.key === 'Backspace') && shelfSel) removeFromShelf(shelfSel);
  else return;
  e.preventDefault();
});

api.shelf.onRemove(removeFromShelf);
api.shelf.onReload(() => { loadShelf(); renderShelf(); refreshShelfInfo(); });

/* tabOn: the tab is turned on in Settings (Downloads has its own switch). showTab never opens a tab you turned off. */
/* shortcut labels: ⌘ on a Mac, Ctrl / Alt elsewhere (index.html is written with Mac symbols, or Ctrl+V for paste) */
/* …and the Mac's names elsewhere: Finder → File Explorer / folder, "this Mac" → "this computer" */
const FILE_APP = api.platform === 'win32' ? 'File Explorer' : 'your file manager';
const keyLabel = (t) => IS_MAC ? String(t).replace(/Ctrl\+V/g, '⌘V')
  : String(t).replace(/⌃⌥/g, 'Ctrl+Alt+').replace(/⌘,/g, 'Ctrl+,').replace(/⌘/g, 'Ctrl+').replace(/⌥/g, 'Alt+').replace(/⌃/g, 'Ctrl+')
    .replace(/\bFinder\b/g, FILE_APP).replace(/\bthis Mac\b/g, 'this computer');
for (const el of document.querySelectorAll('[title]')) el.title = keyLabel(el.title);
for (const el of document.querySelectorAll('.dz-t2, #tab-notes span')) if (el.children.length === 0) el.textContent = keyLabel(el.textContent);
function tabOn(name) { if (!IS_MAC && MAC_ONLY_TABS.has(name)) return false;
  return name === 'downloads' ? S.downloads !== false : !(S.tabs && S.tabs[name] === false); }
function showTab(name) {
  const b = document.querySelector(`#tabs [data-tab="${name}"]`);
  if (!b || !tabOn(name)) return false;
  if (!b.classList.contains('on')) b.click();   // don't restart the tab animation on every drag event
  return true;
}

/* spring-loaded tabs (like Finder folders): while dragging a file over the open notch, hold it over a tab button for a
   moment and that tab opens, so you can pick where to look before dropping (drops still land on the Shelf / Tray) */
const SPRING_MS = 450;
let springBtn = null, springT = 0;
function springCancel() { clearTimeout(springT); if (springBtn) springBtn.classList.remove('spring'); springBtn = null; }
document.querySelector('#tabs').addEventListener('dragover', (e) => {
  if (draggingOut || !hasFiles(e)) return;
  const b = e.target.closest && e.target.closest('#tabs button[data-tab]');
  if (b === springBtn) return;
  springCancel();
  if (!b || b.hidden || b.classList.contains('on')) return;
  springBtn = b; b.classList.add('spring');
  springT = setTimeout(() => { if (springBtn === b) { b.click(); springCancel(); } }, SPRING_MS);
});
document.querySelector('#tabs').addEventListener('dragleave', (e) => { if (!e.relatedTarget || !document.querySelector('#tabs').contains(e.relatedTarget)) springCancel(); });

/* drag files in from anywhere (Finder, desktop, browser downloads…) */
let dragDepth = 0, openedByDrag = false, draggingOut = false;
const hasFiles = (e) => tabOn('shelf') && Array.from(e.dataTransfer?.types || []).includes('Files');   // Shelf off: drops are ignored
let dragOutT = 0;
function dragOutEnded() {
  if (!draggingOut) return;
  draggingOut = false; clearTimeout(dragOutT);
  dragFinished(false);   // dragged out of the Shelf and dropped somewhere else
}
window.addEventListener('mousemove', dragOutEnded, { passive: true });   // our own drag-out has ended
// a drag out of the Shelf (macOS takes the mouse while it runs): keep the notch open for it; if no mouse move comes
// back (dropped far away, outside this window), give up after a while
document.addEventListener('dragstart', () => { clearTimeout(dragOutT); dragOutT = setTimeout(dragOutEnded, 15000); }, true);
window.addEventListener('dragenter', (e) => {
  if (draggingOut || !hasFiles(e)) return;
  e.preventDefault();
  if (dragDepth++ > 0) return;
  notch.classList.add('dragging');
  if (!isOpen) { openedByDrag = true; setOpen(true); }
  showTab('shelf');
});
/* the notch window is bigger than the notch (mostly see-through). Over that see-through part a drop is refused (the
   "not allowed" cursor), and after a moment there a notch the drag opened closes again, so the drag reaches whatever
   is underneath (Finder, the desktop…): dragging onto the notch and back out never drops the file on the Shelf. */
const OUTSIDE_CLOSE_MS = 450;
let outsideT = 0;
const overNotch = (e) => !!(e.target && e.target.nodeType === 1 && notch.contains(e.target));
window.addEventListener('dragover', (e) => {
  if (draggingOut || !hasFiles(e)) return;
  if (!overNotch(e)) {
    e.dataTransfer.dropEffect = 'none';   // no preventDefault: no drop here
    if (!outsideT) outsideT = setTimeout(() => {
      outsideT = 0;
      if (!dragDepth || !openedByDrag) return;
      dragDepth = 0; openedByDrag = false; springCancel();
      notch.classList.remove('dragging');
      setOpen(false);   // closed = click-through again: the rest of the drag goes to what's below
    }, OUTSIDE_CLOSE_MS);
    return;
  }
  clearTimeout(outsideT); outsideT = 0;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});
window.addEventListener('dragleave', (e) => {
  if (draggingOut || !hasFiles(e) || --dragDepth > 0) return;
  dragDepth = 0; springCancel();
  if (!openedByDrag) setTimeout(() => { if (!dragDepth) dragFinished(false); }, 250);   // passed over an already-open notch
  notch.classList.remove('dragging');
  // the drag passed by without dropping → put the notch back the way it was
  if (openedByDrag) setTimeout(() => { if (!dragDepth && openedByDrag) { openedByDrag = false; blurInDrag = false; setOpen(false); } }, 250);
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  clearTimeout(outsideT); outsideT = 0;
  const wasOpenedByDrag = openedByDrag;
  dragDepth = 0; openedByDrag = false;
  notch.classList.remove('dragging');
  if (draggingOut) { draggingOut = false; return; }
  if (!tabOn('shelf')) return;
  // let go over the see-through part of the window, not the notch: not a drop on the Shelf
  if (!overNotch(e)) { springCancel(); if (wasOpenedByDrag) setOpen(false); else dragFinished(false); return; }
  const paths = Array.from(e.dataTransfer.files, (f) => api.shelf.pathOf(f));
  addToShelf(paths);
  setTimeout(() => petFeed(paths), 0);   // after the 'dropped' excitement the class change sets off
  showTab('shelf');   // dropped while another tab was showing (spring-loaded): show where it went
  springCancel();
  dragFinished(true);
  notch.classList.remove('dropped'); void notch.offsetWidth; notch.classList.add('dropped');
});

// tell main where the closed notch is, so file drags onto it can be caught. Layout box, not the transformed one: the
// slide-away (.yield) moves and narrows the pill. alert = a short alert is showing (Linux: main keeps the window
// shape open for it even while the notch is tucked away under a window)
let lastZone = '';
const ALERTS = '.hud-on, .ag-alert, .bt-alert, .charge-alert, .ocr-alert';
function reportZone() {
  if (isOpen || !api.zone) return;
  const px = notch.offsetParent ? notch.offsetParent.getBoundingClientRect().left : 0;
  // h is measured from the window's top, so it covers the gap above a floating oval too (main hit-tests from y = 0)
  const z = { x: Math.round(px + notch.offsetLeft), w: notch.offsetWidth, h: notch.offsetTop + notch.offsetHeight, alert: notch.matches(ALERTS) };
  // Linux cuts the window down to the zone (src/linuxshape.js): the top-corner curves stick out past the pill, and the
  // notch pet hangs below it, so both are part of what's drawn
  const ear = document.querySelector('#notch > .ear.l');
  if (ear && ear.offsetWidth) z.ear = ear.offsetWidth;
  if (typeof petShapeBox === 'function') { const p = petShapeBox(); if (p) z.pet = p; }
  const k = JSON.stringify(z);
  if (k !== lastZone) { lastZone = k; api.zone(z); }
}
new ResizeObserver(reportZone).observe(notch);
new MutationObserver(reportZone).observe(notch, { attributes: true, attributeFilter: ['class'] });
/* the notch's containers never scroll (overflow: hidden can still be scrolled by focus / scrollIntoView): if one
   does, the open notch slides up out of view, so snap it back */
// (#panel is left alone: at small custom sizes it scrolls on purpose)
for (const el of [document.scrollingElement, document.body, notch, $('#clip')]) {
  const target = el === document.scrollingElement ? window : el;
  target.addEventListener('scroll', () => { if (el.scrollTop || el.scrollLeft) { console.log('[notch] content scrolled; reset'); el.scrollTop = 0; el.scrollLeft = 0; } }, { passive: true });
}
reportZone();

loadShelf();
renderShelf();
refreshShelfInfo();

/* ---------- size the open notch to its content ---------- */
const panel = $('#panel');
/* the widest the open notch may be: the window's width less room for the top-corner curves on both sides (same size
   as style.css › --ear-open), so the window edge never cuts a curve off, whatever the screen or the tab */
function openRoom() {
  const safeH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-h')) || 32;
  const ear = Math.round(Math.min(22, Math.max(12, safeH * 0.6)));
  return Math.min(740, innerWidth - 2 * (ear + 2));
}
function fitToContent() {
  const z = size(), room = openRoom();
  document.documentElement.style.setProperty('--open-max', room + 'px');
  if (z.customSize) {
    // never narrower than the collapsed pill: opening must not shrink the notch (same rule as the automatic size)
    const closedW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--closed-w')) || 0;
    document.documentElement.style.setProperty('--open-w', Math.min(Math.max(z.openW, closedW + 40), room) + 'px');
    document.documentElement.style.setProperty('--open-h', z.openH + 'px');
    return;
  }
  const w = Math.ceil(panel.offsetWidth), h = Math.ceil(panel.offsetHeight);
  const minW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--closed-w')) || 200;
  document.documentElement.style.setProperty('--open-w', Math.min(Math.max(w, minW + 40), room) + 'px');
  document.documentElement.style.setProperty('--open-h', h + 'px');
  if (typeof glassLensMap === 'function') glassLensMap();   // the glass rim follows the new shape
}
new ResizeObserver(fitToContent).observe(panel);
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => requestAnimationFrame(fitToContent)));
fitToContent();

/* notch ears are static CSS-anchored SVGs (see .ear in style.css) — no per-frame JS redraw */

/* ---------- menu-bar awareness ----------
   `half` = free px from screen centre to the nearest menu / status icon.
   Built-in MacBook screen: the pill hides behind the camera, only the music wings shrink.
   Screens WITHOUT a camera notch: the pill itself shrinks too, down to a slim handle. */
const rootStyle = document.documentElement.style;
const hasCameraNotch = new URLSearchParams(location.search).get('notch') === '1';
const AUTO_W = camW ? camW + 8 : 200;
let lastMenubar = null;
const AVAIL_HOLD_MS = 10 * 60e3, availSeen = [];   // [[ms, free px]]: see layoutMenubar
let lastAvail = null;
const relayoutMenubar = () => lastMenubar && layoutMenubar(...lastMenubar);
notch.classList.toggle('no-camera', !hasCameraNotch);
api.onMenubarSpace((half, offset) => { lastMenubar = [half, offset]; layoutMenubar(half, offset); });
function layoutMenubar(half, offset) {
  const custom = size().customSize, BASE_W = custom ? customClosedW(size().closedW) : document.documentElement.classList.contains('float') ? floatW() : AUTO_W;
  rootStyle.setProperty('--shift', offset + 'px');
  // free room changes every time you switch apps (VS Code's long menu vs a browser's short one): sizing to the
  // current app made the wings (Claude ✳ + cache timer, music) shrink and grow with every app switch. Use the
  // tightest room seen in the last 10 minutes instead: one shrink when a crowded app shows up, no bouncing back.
  const nowMs = Date.now();
  availSeen.push([nowMs, Math.max(0, half * 2 - 16)]);
  while (availSeen.length && nowMs - availSeen[0][0] > AVAIL_HOLD_MS) availSeen.shift();
  const avail = Math.min(...availSeen.map((x) => x[1]));   // total free width at the centre, 8px each side
  if (avail !== lastAvail) { if (lastAvail != null) console.log(`[notch] menu-bar room ${lastAvail} → ${avail}px (wings resize)`); lastAvail = avail; }
  const isFloat = document.documentElement.classList.contains('float');
  let closedW = BASE_W;
  if (!hasCameraNotch && !custom) closedW = Math.max(0, Math.min(BASE_W, avail));
  // not enough room → thin handle only. The floating oval is narrow on purpose, so it only turns into the handle
  // when the menu bar has no room for even a small oval (it used to always: FLOAT_W is under 90)
  const slim = !custom && !hasCameraNotch && (isFloat ? avail < 60 : closedW < 90);
  if (slim) closedW = 90;
  else if (isFloat && !custom) closedW = Math.max(60, closedW);
  rootStyle.setProperty('--closed-w', closedW + 'px');
  const wing = slim ? 0 : Math.max(0, Math.min(46, (avail - closedW) / 2));
  rootStyle.setProperty('--wing', wing + 'px');
  notch.classList.toggle('cramped', wing < 26);
  // wider wings used when music AND the Claude cache timer share the collapsed notch
  const wide = slim ? 0 : Math.max(0, Math.min(64, (avail - closedW) / 2));
  rootStyle.setProperty('--wing-wide', wide + 'px');
  notch.classList.toggle('roomy', wide >= 60);
  notch.classList.toggle('slim', slim);
  // short alerts (Bluetooth device…): wings as wide as the free menu-bar room allows, 56–110px per side (a slim handle
  // grows to the HUD's size); style.css widens them further when the details need it (--bt-wing).
  // --pill-spare: room inside the pill itself, per side: a custom pill wider than the camera has black of its own
  // beside the camera; on a screen without a camera the whole pill is free (half each side, less a gap in the middle).
  const alertWing = slim ? 74 : Math.round(Math.max(56, Math.min(110, (avail - closedW) / 2)));
  const spare = hasCameraNotch && camW ? Math.max(0, Math.floor((closedW - (camW + 8)) / 2)) : Math.max(0, Math.floor(closedW / 2) - 8);
  rootStyle.setProperty('--alert-wing', alertWing + 'px');
  rootStyle.setProperty('--pill-spare', spare + 'px');
  // a call stays on the notch for as long as it lasts, so (unlike the short alerts) it must not cover menu items:
  // the same sizes as style.css (--call-wing…, from the collapsed height) → full, icon only (.call-tight) or none
  const h = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--closed-h')) || 32) - barTop;
  const clamp = (lo, v, hi) => Math.min(hi, Math.max(lo, v));
  const font = clamp(10, h * .38, 15), icon = clamp(11, h * .4, 18), logo = clamp(12, h - 14, 32);
  const callFull = clamp(84, 30 + icon + font * 4.6, 140), callTight = 20 + Math.max(logo, icon + 14);
  const room = slim ? 0 : Math.max(0, (avail - closedW) / 2);
  rootStyle.setProperty('--room-wing', Math.floor(room) + 'px');   // all the menu-bar room per side (the cache timer may use it)
  notch.classList.toggle('call-none', room < callTight);
  notch.classList.toggle('call-tight', room >= callTight && room < callFull);
  if (custom) fitToContent();   // the open notch is kept wider than the collapsed one
}

/* another app opened a panel over the notch area, or (Linux, screen without a top bar) a window reaches the top edge
   → fade away until it's gone. The open notch stays regardless (style.css: .yield:not(.open)). */
/* Settings › Hide the notch: the same tuck-away, plus 'lip' = peeking ("click" to bring it back): only a sliver
   drops below the edge, and springs out into the whole notch when it's clicked open */
let revealT = 0;
api.onYield((state) => {
  const hide = state === true, lip = state === 'lip';
  const wasLip = notch.classList.contains('lip'), was = wasLip || notch.classList.contains('yield');
  // liquid: the notch itself vanishes and a goo copy of it melts into droplets / droplets rain down and merge into it
  // (gooOK: not while it's open or showing an alert, which keep it on screen anyway, nor with Reduce Motion)
  const goo = gooOK();
  const r = notch.getBoundingClientRect();   // where it is now (the lip's shape, or the whole notch)
  if (goo && hide && !was) gooKill();
  // style.css › lava-*: the fallback, and the lip, which beads out / slurps back itself
  notch.classList.toggle('from-lip', wasLip && !hide && !lip);
  notch.classList.toggle('lip-out', wasLip && hide);
  notch.classList.toggle('yield', hide);
  notch.classList.toggle('lip', lip);
  clearTimeout(revealT);
  notch.classList.remove('revealing');
  if (goo && hide && !was) gooMelt(r);
  else if (goo && was && !hide && !lip) gooForm(wasLip ? r : null);
  else if (was && !hide && !lip) { gooKill(); notch.classList.add('revealing'); revealT = setTimeout(() => notch.classList.remove('revealing', 'from-lip'), 1550); }
  else gooKill();
});

/* ---------- liquid hide / reveal ----------
   A blob of goo stands in for the notch (a layer under it, drawn through a blur + hard alpha threshold filter: blobs
   that touch flow into one, and pulling apart they neck thin and pinch off). Hiding (.6 s), the notch draws itself
   in into a small round drop of goo, which is drawn up into the top edge; a few little drops it leaves behind pinch
   off from it and shrink away a moment later. Coming back (.6 s), a small drop falls out of the edge, swells, and
   spreads out into the notch with a gooey overshoot; then the real notch fades in over it.
   Linux cuts the window shape 1 s after hiding (main.js › applyCoverHide), and the shape is only the notch (+4 px),
   so it all happens inside the notch's box and is over in time. */
const gooOK = () => !notch.matches('.open, .hud-on, .ag-alert, .bt-alert, .charge-alert, .ocr-alert')
  && !matchMedia('(prefers-reduced-motion: reduce)').matches && !!notch.animate;
let gooEl = null, gooTs = [];
// keepOut: the melt is over but it's still hidden: dropping .goo-out now would start style.css › lava-out over again
function gooKill(keepOut) {
  gooTs.forEach(clearTimeout); gooTs = [];
  if (gooEl) { gooEl.remove(); gooEl = null; }
  notch.classList.remove('goo-in');
  if (!keepOut) notch.classList.remove('goo-out');
}
function gooStage() {
  gooKill();
  if (!document.getElementById('gooSvg')) document.body.insertAdjacentHTML('beforeend',
    '<svg id="gooSvg" width="0" height="0" style="position:absolute" aria-hidden="true">'
    + '<filter id="gooF" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">'
    + '<feGaussianBlur stdDeviation="3.5"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/>'
    + '</filter></svg>');
  gooEl = document.createElement('div');
  gooEl.id = 'goo';
  notch.before(gooEl);   // painted under the notch: if it opens mid-way, it grows over the goo
  const bg = getComputedStyle(notch).backgroundColor;
  gooEl.style.setProperty('--goo', /rgba?\(.*,\s*0(\.\d+)?\)$/.test(bg) || bg === 'transparent' ? '#000' : bg);
  return gooEl.appendChild(document.createElement('i'));
}
const gooBox = (x, y, w, h, br) => ({ left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: br });
function gooMelt(r) {
  const body = gooStage();
  notch.classList.add('goo-out');   // gone at once: the goo copy takes its place
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, br = getComputedStyle(notch).borderRadius, T = 600;
  const d = Math.min(r.width, r.height * .9);   // the round drop it draws into
  body.animate([
    gooBox(r.left, r.top, r.width, r.height, br),
    { ...gooBox(cx - r.width * .28, r.top, r.width * .56, r.height * .92, '0 0 50% 50% / 0 0 70% 70%'), offset: .25 },
    { ...gooBox(cx - d / 2, cy - d / 2, d, d, '50%'), offset: .5 },                                   // a round drop of goo
    { ...gooBox(cx - d * .55, cy - d * .42, d * 1.1, d * .86, '50%'), offset: .62 },                   // ...gathers itself
    gooBox(cx - d * .3, r.top - d * 1.1, d * .6, d * .75, '50%'),                                      // drawn up into the edge
  ], { duration: T, easing: 'cubic-bezier(.45,0,.4,1)', fill: 'forwards' });
  // what it leaves behind: hidden inside the drop until it rises, then they hang back, pinch off and shrink away
  for (const [dx, k, late] of [[-.42, .34, 0], [.38, .27, 70], [.05, .22, 140]]) {
    const s = d * k, x = cx + dx * d, b = gooEl.appendChild(document.createElement('i'));
    Object.assign(b.style, gooBox(x - s / 2, cy - s / 2, s, s, '50%'));
    b.animate([
      { transform: 'none', offset: 0 },
      { transform: 'none', offset: .5 },
      { transform: `translate(0, ${r.height * .08}px) scale(1.15, .9)`, offset: .72 },   // stays put as the drop pulls away
      { transform: `translate(0, ${r.height * .14}px) scale(0)` },
    ], { duration: T + 220 + late, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' });
  }
  gooTs.push(setTimeout(() => gooKill(true), T + 400));
}
function gooForm(from) {
  const body = gooStage();
  notch.classList.add('goo-in');   // stays invisible (in its normal place) until the goo has become it
  const r = notch.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const br = getComputedStyle(notch).borderRadius, T = 600;
  const d = Math.min(r.width, r.height * .9);
  body.animate([
    from ? gooBox(from.left, r.top, from.width, Math.max(from.bottom - r.top, 1), '0 0 50% 50% / 0 0 70% 70%')   // the lip
         : gooBox(cx - d * .3, r.top - d * 1.1, d * .6, d * .75, '50%'),                                         // out of the edge
    { ...gooBox(cx - d * .45, cy - d * .58, d * .9, d * 1.12, '50%'), offset: .3 },                    // a drop hangs
    { ...gooBox(cx - d * .6, cy - d * .42, d * 1.2, d * .84, '50%'), offset: .42 },                    // squashes
    { ...gooBox(r.left - r.width * .02, r.top, r.width * 1.04, r.height * .86, br), offset: .7 },      // spreads out
    { ...gooBox(r.left + r.width * .01, r.top, r.width * .98, r.height * 1.05, br), offset: .86 },
    gooBox(r.left, r.top, r.width, r.height, br),
  ], { duration: T, easing: 'cubic-bezier(.45,0,.4,1)', fill: 'forwards' });
  gooTs.push(setTimeout(() => {
    notch.classList.remove('goo-in');
    notch.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }, T - 30));
  gooTs.push(setTimeout(() => gooKill(), T + 200));
}

/* ---------- Agents: live Claude Code progress ---------- */
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let sessions = [], allSessions = [], selected = null, todayUsage = null, showAll = false, hiddenCount = 0;
/* follow the session you're working in (main: agents.activeSession = where you typed last). Picking a chip yourself
   pins it until you type a new prompt in some session after that; then the tab follows you again. */
let activeId = null, agPin = null;   // agPin: { id, at } a session you picked by hand
let recentOnly = false, removedCount = 0;   // showing finished sessions because none is ongoing · sessions you removed
/* ongoing = working, waiting for you, or finished in the last 10 minutes */
const isLive = (x) => x.status === 'working' || x.status === 'waiting' || bridgeHas(x.id) ||
                      (x.status === 'done' && Date.now() - x.updatedAt < 10 * 60 * 1000);
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 48 * 60 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
let dismissed = {}; try { dismissed = JSON.parse(localStorage.getItem('dismissedSessions') || '{}'); } catch {}
const saveDismissed = () => { try { localStorage.setItem('dismissedSessions', JSON.stringify(dismissed)); } catch {} };
const bridgeHas = (id) => typeof bridgeState !== 'undefined' && bridgeState.pending.some((p) => p.sessionId === id);
const tok = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n);
const usd = (n) => n >= 100 ? '$' + n.toFixed(0) : '$' + n.toFixed(2);
async function pollAgents() {
  const res = (await api.agents().catch(() => null)) || { sessions: [], today: null };
  allSessions = res.sessions || []; todayUsage = res.today; activeId = res.activeId || null;
  renderAcctPill();
  const inAccount = allSessions.filter((x) => !agAcct || x.configDir === agAcct);   // account switch (pill in the header)
  const visible = inAccount.filter((x) => !(dismissed[x.id] && x.updatedAt <= dismissed[x.id] && !bridgeHas(x.id)));
  const ongoing = visible.filter(isLive);
  removedCount = inAccount.length - visible.length;
  // nothing ongoing: show the most recent sessions anyway (marked "idle · 2h ago" in the header), so switching to an
  // account never looks blank when it does have sessions; truly none → the empty state says so
  recentOnly = !showAll && !ongoing.length && visible.length > 0;
  hiddenCount = recentOnly ? 0 : visible.length - ongoing.length;
  sessions = showAll || recentOnly ? visible : ongoing;
  sessions.sort((a, b) => (isLive(b) - isLive(a)) || b.updatedAt - a.updatedAt);
  const act = activeId && sessions.find((x) => x.id === activeId);
  if (act && act.id !== selected && (!agPin || act.lastPromptAt > agPin.at)) { selected = act.id; agPin = null; }
  if (!sessions.find((x) => x.id === selected)) selected = act ? act.id : sessions[0] ? sessions[0].id : null;
  renderAgents();
  agHeadsUp();
}
/* ---- heads-up: a long Claude run (20s+) finished, needs approval or stopped → flash the collapsed notch ----
   Only transitions OUT of "working" count, so the sessions already sitting there when NotchAll starts stay quiet,
   and an interrupt (you pressed Esc) is not news. */
const AG_LONG_MS = 20000;
/* "waiting" from the transcript only means a tool call has run 15s+ (a slow test run looks the same as a permission
   prompt), and "stalled" means a long think: both still count as busy. Only the bridge's pending list is a real
   "needs your approval". */
const agBusy = (st) => st === 'working' || st === 'waiting' || st === 'stalled';
const agPrev = new Map();   // session id -> { status, since: when it became busy, asked: an approval already announced }
let agAlert = null, agAlertT = 0;
function agHeadsUp() {
  const now = Date.now();
  let fire = null;
  const seen = new Set();
  for (const x of allSessions) {
    seen.add(x.id);
    if (dismissed[x.id] && x.updatedAt <= dismissed[x.id]) continue;
    const ask = bridgeHas(x.id);
    const p = agPrev.get(x.id);
    if (!p) { agPrev.set(x.id, { status: x.status, since: agBusy(x.status) ? now : 0, asked: ask }); continue; }
    if (agBusy(x.status) && !agBusy(p.status)) p.since = now;
    if (ask && !p.asked) fire = { kind: 'waiting', id: x.id, project: x.project, agent: agentOf(x) };          // any run length
    else if (agBusy(p.status) && !agBusy(x.status) && now - p.since >= AG_LONG_MS && !(fire && fire.kind === 'waiting')) {
      if (x.status === 'error') fire = { kind: 'stopped', id: x.id, project: x.project, agent: agentOf(x) };
      else if (x.status === 'done' || x.status === 'idle') fire = { kind: 'done', id: x.id, project: x.project, agent: agentOf(x) };
      // interrupted: you stopped it yourself, not news
    }
    p.asked = ask;
    p.status = x.status;
  }
  for (const id of agPrev.keys()) if (!seen.has(id)) agPrev.delete(id);   // sessions that dropped off the list
  const looking = isOpen && $('#tab-agents').classList.contains('on');
  if (fire && S.agentHeadsUp !== false && !looking) showAgAlert(fire);
  if (fire && fire.kind === 'done') try { petFeel('party', 4000); } catch {}   // the pet cheers
}
const AG_ALERT_TXT = { done: 'Done', waiting: 'Needs you', stopped: 'Stopped', signedIn: 'Signed in', signedOut: 'Signed out', cooling: 'Cache cooling', cold: 'Cache expired' };
/* a Claude account signed in / out (found by main › accounts.watch): "✳ Work  Signed in" in the collapsed notch */
if (api.accounts) api.accounts.onEvent((ev) => {
  if (ev.type !== 'signedIn' && ev.type !== 'signedOut') return;
  if (S.agentHeadsUp === false) return;
  showAgAlert({ kind: ev.type, project: ev.name });
});
const AG_ALERT_ICON = { done: '✓', waiting: '●', stopped: '■' };
function showAgAlert(a) {
  if (quietNow() && a.kind !== 'waiting') return;   // quiet: only an agent waiting on you breaks through
  agAlert = a;
  const ag = AGENT_MARKS[a.agent] ? a.agent : 'claude';   // account sign-in / out: Claude
  /* a session's heads-up names the session, not just its state: "✳ NotchAll   ✓ Fix the floating oval". The
     colour and the mark (✓ done, ● needs you, ■ stopped) still say what happened; no title yet → the state word */
  const s = a.id && allSessions.find((x) => x.id === a.id), title = s && s.title;
  $('#miniAgA b').textContent = a.project || AGENT_MARKS[ag].short;
  $('#miniAgA .claude-mark').innerHTML = agentMarkSvg(ag);
  const t = $('#miniAgAT');
  if (a.text) { t.textContent = a.text; t.title = a.tip || ''; notch.classList.remove('ag-titled'); notch.dataset.agLevel = a.level || ''; }
  else {
    t.textContent = title ? `${AG_ALERT_ICON[a.kind] || ''} ${title}`.trim() : AG_ALERT_TXT[a.kind];
    t.title = title ? `${AG_ALERT_TXT[a.kind]}: ${title}` : '';
    notch.classList.toggle('ag-titled', !!title);
    notch.dataset.agLevel = '';
  }
  notch.dataset.agAlert = a.kind;
  notch.classList.remove('ag-alert'); void notch.offsetWidth;   // replay the entrance if one is already showing
  notch.classList.add('ag-alert');
  clearTimeout(agAlertT);
  agAlertT = setTimeout(clearAgAlert, a.kind === 'waiting' ? 12000 : 6000);
}
function clearAgAlert() { clearTimeout(agAlertT); notch.classList.remove('ag-alert'); agAlert = null; }
/* tiny markdown → HTML for Claude's replies. Everything is HTML-escaped FIRST, then only a fixed set of
   tags is added back, so message text can never inject markup. Links render as text (not clickable). */
function md(src) {
  const codes = [];
  const keep = (html) => `\u0000${codes.push(html) - 1}\u0000`;
  let t = esc(src).replace(/&#39;/g, "'");
  t = t.replace(/```[^\n]*\n([\s\S]*?)(?:```|$)/g, (_, c) => keep(`<pre><code>${c.replace(/\n$/, '')}</code></pre>`));
  t = t.replace(/`([^`\n]+)`/g, (_, c) => keep(`<code>${c}</code>`));
  const inline = (x) => x
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '<u>$1</u>')
    .replace(/\*\*([^*\n]+?)\*\*|__([^_\n]+?)__/g, (_, a, b) => `<b>${a || b}</b>`)
    .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<i>$2</i>')
    .replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  t = t.split('\n').map((line) => {
    let m;
    if ((m = line.match(/^\s{0,3}#{1,6}\s+(.*)$/))) return `<b class="h">${inline(m[1])}</b>`;
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) return '<hr>';
    if ((m = line.match(/^(\s*)[-*+]\s+(.*)$/))) return `${m[1]}• ${inline(m[2])}`;
    if ((m = line.match(/^\s*&gt;\s?(.*)$/))) return `<span class="q">${inline(m[1])}</span>`;
    if (/^\s*\|?\s*:?-{3,}/.test(line) && line.includes('|')) return '';   // table divider row
    return inline(line);
  }).join('\n');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[i]);
}
/* keyed, incremental step list: only new rows animate, the list scrolls like a terminal */
let stepsFor = null;
function renderSteps(sessionId, rows) {
  const ul = $('#agSteps');
  const instant = stepsFor !== sessionId;          // switching sessions → no animation
  if (instant) { ul.innerHTML = ''; stepsFor = sessionId; }
  const existing = new Map([...ul.children].map((li) => [li.dataset.key, li]));
  const keep = new Set(rows.map((r) => r.key));
  for (const [k, li] of existing) if (!keep.has(k)) {   // fade out rows that went away (e.g. "Thinking…")
    if (li.classList.contains('leaving')) continue;
    li.classList.add('leaving');
    // animationend never fires while the notch is hidden, so those rows piled up (8× "Thinking…"): a timer backs it up
    const gone = () => li.remove();
    li.addEventListener('animationend', gone, { once: true });
    setTimeout(gone, 400);
  }
  let added = false, prev = null;
  for (const r of rows) {
    let li = existing.get(r.key);
    if (!li || li.classList.contains('leaving')) {
      if (li) li.remove();                          // the same row coming back: drop the fading copy right away
      li = document.createElement('li');
      li.dataset.key = r.key;
      li.innerHTML = '<span class="ic"></span><span class="tx"></span>' + (r.key === '__thinking' ? '<span class="meta"></span>' : '');
      if (!instant) li.classList.add('entering');
      prev ? prev.after(li) : ul.prepend(li);
      added = true;
    }
    if (li.className.replace(/ ?entering| ?leaving| ?swap/g, '') !== r.state) li.className = r.state + (li.classList.contains('entering') ? ' entering' : '');
    const tx = li.querySelector('.tx');
    const text = notch.classList.contains('ag-expanded') && r.full ? r.full : r.label;
    if (tx.textContent !== text && r.key !== '__thinking') tx.textContent = text;   // thinkTick() owns that row's text
    li.title = r.full || r.label;
    prev = li;
  }
  if (added) whenShown(ul, 'steps', () => ul.scrollTo({ top: ul.scrollHeight, behavior: instant ? 'auto' : 'smooth' }));
  thinkTick();
}
/* Claude Code's "working" line: a twinkling glyph, a random verb that changes every few seconds, how long this turn has
   run and the output tokens Claude has written in it. The transcript only grows when a block (thinking, text, tool call)
   is finished, so the counter eases up toward each new total instead of jumping. */
const THINK_VERBS = ['Thinking', 'Computing', 'Channeling', 'Actioning', 'Pondering', 'Brewing', 'Cogitating', 'Conjuring',
  'Crafting', 'Deliberating', 'Musing', 'Noodling', 'Percolating', 'Processing', 'Reticulating', 'Ruminating', 'Simmering',
  'Synthesizing', 'Tinkering', 'Whirring', 'Wrangling', 'Forging', 'Mulling', 'Hatching', 'Marinating', 'Contemplating',
  'Spelunking', 'Finagling', 'Concocting', 'Orchestrating', 'Calculating', 'Divining', 'Scheming', 'Untangling'];
const think = { verb: 'Thinking', verbAt: 0, shown: 0, target: 0, start: 0, sid: null, agent: 'claude' };
/* Settings › Coding agents › Working line: each agent's own style (Claude Code: twinkle + playful verbs; Codex:
   "Working"; Gemini: a dot spinner + its phrases), or just "Thinking…" for all */
function thinkVerb() {
  if (S.agentVerbs === 'plain') return 'Thinking…';
  const w = (AGENT_MARKS[think.agent] || {}).word;
  if (typeof w === 'string' && w !== 'verbs') return w;   // one word, the agent's own ("Working")
  if (Date.now() - think.verbAt > 3500 || think.verbOf !== think.agent) {   // playful verbs / phrases: a new one every 3.5 s
    think.verb = agentWord(think.agent, THINK_VERBS, think.verb); think.verbAt = Date.now(); think.verbOf = think.agent;
  }
  return think.verb + '…';
}
function thinkSet(s) {   // called from renderAgents with the session the row belongs to
  const u = s.usage || {}, start = u.runAt || s.lastPromptAt || 0, target = u.runOut || 0;
  if (think.sid !== s.id) think.shown = target;            // switching sessions: no count-up from zero
  else if (start !== think.start || target < think.shown) think.shown = 0;   // a new turn
  think.sid = s.id; think.start = start; think.target = target; think.agent = agentOf(s);
}
const fmtElapsed = (sec) => sec < 60 ? `${sec}s` : sec < 3600 ? `${Math.floor(sec / 60)}m ${sec % 60}s` : `${Math.floor(sec / 3600)}h ${Math.floor(sec / 60) % 60}m`;
function thinkTick() {
  const li = document.querySelector('#agSteps li[data-key="__thinking"]:not(.leaving)');
  if (!li) return;
  const tx = li.querySelector('.tx'), meta = li.querySelector('.meta');
  const v = thinkVerb();
  if (tx.textContent !== v) {
    tx.textContent = v;
    if (tx.dataset.v) { li.classList.remove('swap'); void li.offsetWidth; li.classList.add('swap'); }   // not on first paint
    tx.dataset.v = v;
  }
  const d = think.target - think.shown;
  think.shown = d <= 0 ? think.target : Math.min(think.target, think.shown + Math.max(1, d * 0.12));
  const sec = think.start ? Math.max(0, Math.floor((Date.now() - think.start) / 1000)) : 0;
  const parts = [];
  if (S.agentStats === false) { /* Settings › Claude Code › Show time and tokens: off */ }
  else if (think.start) parts.push(fmtElapsed(sec));
  if (think.target && S.agentStats !== false) parts.push(`↓ ${tok(Math.round(think.shown))} tokens`);
  const m = parts.length ? `(${parts.join(' · ')})` : '';
  if (meta && meta.textContent !== m) meta.textContent = m;
}
setInterval(() => { if (isOpen && !document.hidden) thinkTick(); }, 80);   // the steps are only seen with the notch open
function renderChips() {
  const mixed = new Set(sessions.map(agentOf)).size > 1;
  const who = (x) => agentOf(x) !== 'claude' ? `${x.project} · ${AGENT_MARKS[agentOf(x)].name}` : x.account ? `${x.project} · ${x.account} account` : x.project;
  $('#agSessions').innerHTML = sessions.map((x) =>
    `<button data-id="${esc(x.id)}" class="chip ${x.id === selected ? 'on' : ''}${x.id === activeId ? ' active' : ''}" title="${esc(who(x) + (x.id === activeId ? ' · where you typed last' : ''))}"><i class="${x.status}"></i>${mixed ? `<span class="ag-mk">${agentMarkSvg(agentOf(x))}</span>` : ''}${esc(x.project)}${x.id === activeId && sessions.length > 1 ? '<small class="here">active</small>' : ''}${agentOf(x) === 'claude' && x.account && claudeAccounts.length > 1 ? `<small class="acct">${esc(x.account)}</small>` : ''}<span class="rm" data-rm="${esc(x.id)}" title="Remove">×</span></button>`).join('') +
    (hiddenCount && !showAll ? `<button class="more" data-more="1">+${hiddenCount}</button>` : '') +
    (showAll ? `<button class="more" data-more="0">Ongoing only</button>` : '');
  $('#agSessions').querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.dataset.rm) { dismissed[e.target.dataset.rm] = Date.now(); saveDismissed(); if (selected === e.target.dataset.rm) selected = null; return pollAgents(); }
    if (b.dataset.more) { showAll = b.dataset.more === '1'; return pollAgents(); }
    selected = b.dataset.id; agPin = b.dataset.id === activeId ? null : { id: b.dataset.id, at: Date.now() }; renderAgents();
  }));
}
/* the ✳ in the collapsed notch while Claude works: Claude Code's own spinner as the terminal shows it. It never
   rotates: the glyph steps · ✢ * ✶ ✻ ✽ and back again, one frame every 120 ms, in Claude orange, drawn in the
   terminal's font (Menlo) so the dot is the small square and * the thin six-point star. style.css › #miniAgent */
/* Claude's logo (Simple Icons 16.38.1, CC0; Anthropic's trademark, shown only to name the tool) for the still mark in
   the collapsed notch and its heads-ups: a drawn shape keeps its size and centre at any notch height, a ✳ character
   doesn't (thin, sitting low, a different glyph in every font) */
const CLAUDE_SVG = '<svg class="cl-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"/></svg>';
document.querySelectorAll('#miniAgent, #miniAgA .claude-mark').forEach((el) => { el.innerHTML = CLAUDE_SVG; });
const CLAUDE_FRAMES = ['·', '✢', '*', '✶', '✻', '✽', '✽', '✻', '✶', '*', '✢', '·'];
let claudeSpinT = 0, claudeFrame = 0;
function claudeSpinner(on) {
  on = on && !notch.classList.contains('agent-ask');   // only a real approval prompt (bridge) stops it, as in Claude Code
  if (on === !!claudeSpinT) return;
  const el = $('#miniAgent');
  clearInterval(claudeSpinT); claudeSpinT = 0;
  el.classList.toggle('spinning', on);
  if (!on) { el.innerHTML = CLAUDE_SVG; return; }
  claudeSpinT = setInterval(() => { if (!document.hidden) el.textContent = CLAUDE_FRAMES[claudeFrame = (claudeFrame + 1) % CLAUDE_FRAMES.length]; }, 120);
}
function renderAgents() {
  const s = sessions.find((x) => x.id === selected);
  const live = sessions.filter((x) => x.status === 'working' || x.status === 'waiting');
  notch.classList.toggle('agent-working', !!live.length);
  // the agent's own mark: on the closed notch (the one that needs you first, else the one working) and in the header
  const runAg = agentOf(live.find((x) => x.status === 'waiting') || live[0]), headAg = agentOf(s || sessions[0]);
  const mini = $('#miniAgent');
  // Claude: the turning ✳ the closed notch always had (text, spun by style.css › spin); other agents: their own mark
  // Claude busy (a long think or a slow tool still counts): Claude Code's own spinner; otherwise the agent's mark
  claudeSpinner(runAg === 'claude' && sessions.some((x) => agBusy(x.status)));
  if (!claudeSpinT && mini.dataset.agent !== runAg) { mini.dataset.agent = runAg; if (runAg === 'claude') mini.textContent = '✳'; else mini.innerHTML = agentMarkSvg(runAg); }
  const hm = $('#agHead > .claude-mark');
  if (hm.dataset.agent !== headAg) { hm.dataset.agent = headAg; hm.innerHTML = agentMarkSvg(headAg); $('#agHead > b').textContent = AGENT_MARKS[headAg].short; }
  // the session's look (renderer/agent-marks.js): its accent colour and its working-line glyph (style.css)
  const tab = $('#tab-agents'), HA = AGENT_MARKS[headAg];
  if (tab.dataset.agent !== headAg) { tab.dataset.agent = headAg; tab.dataset.spin = HA.spin || 'dot'; tab.style.setProperty('--ag-accent', HA.accent || '#d97757'); }
  mini.dataset.spin = AGENT_MARKS[runAg].spin || 'dot';
  $('#agEmpty').style.display = s ? 'none' : '';
  const inAcct = agAcct && claudeAccounts.length > 1 ? ` in ${(claudeAccounts.find((a) => a.dir === agAcct) || {}).name || 'this account'}` : '';
  $('#agEmpty').innerHTML = `<b>${inAcct ? `No Claude Code sessions${esc(inAcct)}` : 'No coding agent sessions'}</b><span>${removedCount
    ? `You removed ${removedCount} recent session${removedCount === 1 ? '' : 's'} from this list. New ones show up here as soon as they start.`
    : 'Nothing in the last 24 hours. Sessions show up here as soon as one starts.'}</span>`;
  // footer: session chips + today's totals (always while viewing one account: its own totals)
  $('#agFoot').style.display = (sessions.length > 1 || hiddenCount || showAll || agAcct) ? '' : 'none';
  // no session: the header stays while the account pill is there (else you could switch to an empty account and
  // lose the way back); only the session's own controls (dot, title, compact, focus, expand) go
  $('#agHead').style.display = s || !$('#agAcct').hidden ? '' : 'none';
  $('#agHead').classList.toggle('empty', !s);
  $('#agSide').style.display = s ? '' : 'none';
  $('#tab-agents').classList.toggle('no-session', !s);
  renderToday();
  renderAgLimits();   // in All: one row per account (renderAcctRows)
  if (!s) { $('#agSteps').innerHTML = ''; stepsFor = null; $('#agStats').hidden = true; renderChips(); return requestAnimationFrame(fitToContent); }
  $('#agDot').className = s.status;
  $('#agTask').textContent = s.title || s.project;
  // not ongoing: say so, and how long ago, so an idle session isn't mistaken for a live one
  const age = $('#agAge'), stale = !isLive(s);
  age.hidden = !stale;
  if (stale) {
    age.textContent = `${s.status === 'interrupted' ? 'stopped' : s.status === 'error' ? 'error' : s.status === 'done' ? 'finished' : 'idle'} · ${ago(s.updatedAt)}`;
    age.title = `Last activity ${new Date(s.updatedAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}${recentOnly ? '. Nothing is running in this account, so its most recent session is shown.' : ''}`;
  }
  // todo list if Claude made one, otherwise the recent tool steps
  const rows = s.todos.length
    ? s.todos.map((t, i) => ({ key: 'todo' + i + t.text, label: t.text, state: t.status === 'completed' ? 'done' : t.status === 'in_progress' ? 'running' : 'pending' }))
    : s.steps.map((t) => ({ key: t.id, label: t.label, full: t.full, state: t.state }));
  if (s.status === 'waiting') {
    const r = [...rows].reverse().find((x) => x.state === 'running');
    if (r) r.state = 'waiting';
    rows.push({ key: '__waiting', label: s.question ? `${AGENT_MARKS[agentOf(s)].short} is asking you a question` : 'Waiting for your approval', state: 'waiting' });
  }
  if (s.status === 'done' || s.status === 'idle') rows.forEach((r) => { if (r.state === 'running') r.state = 'done'; });
  if (s.status === 'interrupted' || s.status === 'error' || s.status === 'stalled') {
    rows.forEach((r) => { if (r.state === 'running') r.state = 'stopped'; });
    rows.push({ key: '__end_' + s.status, state: s.status === 'error' ? 'error' : 'stopped',
      label: s.status === 'interrupted' ? 'Interrupted by you' : s.status === 'error' ? 'Stopped — API error' : 'No activity — session stopped' });
  }
  if (s.status === 'working' && !s.todos.length) {
    const lastRunning = rows.some((r) => r.state === 'running');
    if (!lastRunning) { thinkSet(s); rows.push({ key: '__thinking', label: thinkVerb(), state: 'running thinking' }); }
  }
  renderSteps(s.id, rows);
  const bub = $('#agBubble'), msg = s.lastMessage || '';
  if (bub.dataset.src !== msg) { bub.dataset.src = msg; bub.innerHTML = md(msg); whenShown(bub, 'bubble', () => { bub.scrollTop = 0; }); }
  $('#agBubble').hidden = !s.lastMessage;
  const busy = s.status === 'working' || s.status === 'waiting';
  $('#agCompact').style.display = agentOf(s) === 'claude' ? '' : 'none';   // only Claude Code can be compacted from here (bridge.compact)
  $('#agCompact').classList.toggle('busy', busy);
  $('#agCompact').classList.toggle('hot', !!(s.usage && s.usage.context / s.usage.contextMax > 0.6));
  renderTtl();
  // ---- usage / prompt-cache analytics ----
  const u = s.usage;
  if (u && u.replies) {
    const pct = Math.min(100, (u.context / u.contextMax) * 100);
    $('#stCtx').textContent = `${tok(u.context)}/${tok(u.contextMax)}`;
    $('#stCtxBar').style.width = pct + '%';
    $('#stCtxBar').className = pct > 85 ? 'hot' : pct > 60 ? 'warm' : '';
    $('#stHit').textContent = Math.round(u.cacheHit * 100) + '%';
    $('#stHit').className = u.cacheHit > 0.8 ? 'good' : u.cacheHit < 0.4 ? 'bad' : '';
    $('#stCost').textContent = usd(u.cost);
    $('#stRead').textContent = tok(u.cacheRead);
    $('#stOut').textContent = tok(u.output);
    $('#agStats').title = `${u.model} · ${u.replies} replies\nInput ${tok(u.input)} · Cache write ${tok(u.cacheWrite)} · Cache read ${tok(u.cacheRead)} · Output ${tok(u.output)}\nCost is an estimate from list prices.`;
    $('#agStats').hidden = false;
    $('#agSteps').title = notch.classList.contains('ag-focus') ? $('#agStats').title : '';
  } else $('#agStats').hidden = true;   // `hidden`, not style.display: a CSS `display: grid !important` beat that
  renderChips();
  renderAsk && renderAsk();
  requestAnimationFrame(fitToContent);
}
/* today's totals: the account you're viewing (pill), or all of them */
function renderToday() {
  if (allAccountsView()) {   // the total, then each account's share (cache % on hover)
    const tt = ACCT.todayText(todayUsage, claudeAccounts);
    $('#agToday').textContent = tt.text; $('#agToday').title = tt.title;
    return;
  }
  const t = todayUsage && (agAcct ? todayUsage.byDir && todayUsage.byDir[agAcct] : todayUsage);
  $('#agToday').textContent = t && t.sessions ? `Today ${usd(t.cost)} · ${Math.round(t.cacheHit * 100)}% cached${t.saved >= 0.01 ? ` · saved ${usd(t.saved)}` : ''}` : '';
  if ($('#agToday')) $('#agToday').title = t && t.sessions ? `At API prices. Without the prompt cache today would have cost ${usd(t.full || t.cost)}.` : '';
}
/* every 1.5 s while the notch is open or a session is busy; every 4 s while closed and nothing runs (an approval
   request still arrives at once: the bridge pushes it) */
let agPollN = 0;
setInterval(() => {
  const busy = isOpen || allSessions.some((x) => x.status === 'working' || x.status === 'waiting');
  if (busy || ++agPollN % 3 === 0) { agPollN = 0; pollAgents(); }
}, 1500);
pollAgents();

/* ---------- Claude plan limits (5-hour + weekly), always visible on the Agents tab ----------
   Sources, newest wins per account: Anthropic's usage endpoint every 2 minutes (src/usage.js, every account),
   a terminal session's status line (src/bridge.js, every few seconds), and the Prompter coach's runs. A dot on the Agents tab button shows when one is close, so you notice from any tab. */
let limByDir = {};   // account folder → its newest limits (from the status line or the coach)
const coachDir = () => (claudeAccounts.find((a) => a.coach) || {}).dir || null;
function noteLimits(dir, L) {
  if (!dir || !L || !(L.fiveHour || L.sevenDay)) return;
  const cur = limByDir[dir];
  if (!cur || (L.at || 0) >= (cur.at || 0)) limByDir[dir] = L;
}
/* one account's figures (dir) or a whole { dir: limits } map; coach figures without a folder belong to the coach's account */
function setAgLimits(L, dir = null, byDir = null) {
  if (byDir) for (const [d, x] of Object.entries(byDir)) if (d.startsWith('/')) noteLimits(d, x);
  noteLimits(dir || coachDir(), L);
  renderAgLimits(); renderAcctPill();
}
let limErrors = {};   // account folder → why it has no figures (from src/usage.js)
let limSignedOut = [];   // account folders whose login is gone / expired: their old figures aren't shown as current
let limIssues = {};      // account folder → { kind: billing | blocked | noplan | login, text }: can't use Claude right now (main.js › accountIssues)
api.onLimits && api.onLimits((l) => {
  if (!l) return;
  limErrors = l.errors || {}; limSignedOut = l.signedOut || []; limIssues = l.issues || {};
  setAgLimits(l.limits, l.dir, l.byDir);
  renderAgLimits();   // also when only the login state changed (same figures)
});
const limOut = (dir) => !!dir && limSignedOut.includes(dir);
// levels, a window past its reset starting over, an account's worst window: renderer/acct-limits.js (tested there)
const ACCT = window.NotchAcctLimits;
const { limLevel, freshWin, limWorst } = ACCT;
/* "All accounts" with more than one account: every account's limits at once, not one account's bars that read like a total */
const allAccountsView = () => !agAcct && claudeAccounts.length > 1;
/* the account being viewed; in All, the account of the session on screen (stable: it doesn't flip whenever another
   account's status line refreshes); with no session, the account with the newest figures */
function shownLimits() {
  if (agAcct) return [agAcct, limByDir[agAcct] || null];
  const s = typeof sessions !== 'undefined' && sessions.find((x) => x.id === selected);
  if (s && s.configDir) return [s.configDir, limByDir[s.configDir] || null];
  let best = [null, null];
  for (const [d, L] of Object.entries(limByDir)) if (!best[1] || (L.at || 0) > (best[1].at || 0)) best = [d, L];
  return best;
}
function renderAgLimits() {
  renderPrUsage();
  const box = $('#agLimits'), [dir, L] = shownLimits();
  renderLimDot();
  if (allAccountsView()) return renderAcctRows();
  box.classList.remove('multi'); $('#limAccts').hidden = true;
  const hint = $('#agLimHint');
  const issue = dir && limIssues[dir];
  if (issue && issue.kind !== 'login') {
    // the account itself (a subscription that ended, a seat removed): not something /login fixes
    const a = claudeAccounts.find((x) => x.dir === dir);
    box.hidden = false; hint.hidden = false; box.classList.add('signed-out');
    $('#lim5').hidden = $('#lim7').hidden = true;
    hint.textContent = `${a && claudeAccounts.length > 1 ? a.name + ' · ' : ''}Plan inactive`;
    hint.title = `${issue.text}\nCheck the plan at claude.ai › Settings › Billing, or ask your Team admin.`;
    return;
  }
  if (limOut(dir)) {
    // the login is the problem: say so plainly instead of showing the last figures as if they were current
    const a = claudeAccounts.find((x) => x.dir === dir);
    box.hidden = false; hint.hidden = false; box.classList.add('signed-out');
    $('#lim5').hidden = $('#lim7').hidden = true;
    hint.textContent = `${a && claudeAccounts.length > 1 ? a.name + ': ' : ''}${limErrors[dir] || 'signed out of Claude Code'}. Run claude in Terminal and /login; the notch picks it up within seconds.`;
    return;
  }
  box.classList.remove('signed-out');
  if (!L) {
    // say why there's nothing, for the account in view (only once more than one account makes it ambiguous)
    const a = claudeAccounts.find((x) => x.dir === dir);
    box.hidden = !(a && claudeAccounts.length > 1);
    $('#lim5').hidden = $('#lim7').hidden = true;
    hint.hidden = box.hidden;
    const why = limErrors[dir];
    hint.textContent = a ? `No 5h / 7d figures for ${a.name}${why ? `: ${why}` : ' yet (checked every 2 minutes)'}` : '';
    return;
  }
  hint.hidden = true;
  box.hidden = false;
  const now = Date.now();
  const rejected = L.status === 'rejected';
  [['#lim5', freshWin(L.fiveHour), '5-hour'], ['#lim7', freshWin(L.sevenDay), 'Weekly']].forEach(([id, w, name]) => {
    const el = $(id), lv = limLevel(w, rejected && w && w.used >= 100);
    el.hidden = !w;
    if (!w) return;
    el.dataset.level = lv;
    el.style.setProperty('--used', Math.min(100, w.used) + '%');
    el.querySelector('b').textContent = w.used + '%';
    el.querySelector('.rs').textContent = cvWhen(w.resetsAt);
    el.title = `${name} limit: ${w.used}% used, resets ${cvWhen(w.resetsAt)}`;
  });
  const stale = now - (L.at || now) > 30 * 60e3;
  box.classList.toggle('stale', stale);
  const acct = claudeAccounts.find((a) => a.dir === dir);
  box.title = [acct && claudeAccounts.length > 1 ? `Account: ${acct.name}` : '',
    `As of ${new Date(L.at || now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` +
    (stale ? ' (updates while a Claude Code session is open)' : '')].filter(Boolean).join('\n');
}
setInterval(renderAgLimits, 60e3);   // reset times passing, staleness
/* the Agents tab button's dot: the closest any account is to its limit, so you notice whichever account you're viewing */
function renderLimDot() {
  const btn = document.querySelector('#tabs [data-tab="agents"]');
  const worstAll = Object.values(limByDir).map((L) => limWorst(L));
  // a signed-out account is red too: Claude Code there can't run until you log in again
  const issueDirs = Object.keys(limIssues);
  const dot = limSignedOut.length || issueDirs.length || worstAll.includes('high') ? 'high' : worstAll.includes('warn') ? 'warn' : 'ok';
  if (dot === 'ok') delete btn.dataset.limit; else btn.dataset.limit = dot;
  const nameOf = (d) => (claudeAccounts.find((a) => a.dir === d) || {}).name || d.replace(/^.*\//, '');
  btn.title = issueDirs.length ? `Can't use Claude: ${issueDirs.map(nameOf).join(', ')}`
    : limSignedOut.length ? `Signed out of Claude Code: ${limSignedOut.map(nameOf).join(', ')}` : '';
}
/* All accounts: one row per account (name · 5h · 7d), or why it has no figures; click a row to view only that account.
   More than 4 accounts: the most urgent 4 show, the rest are "+N more" (hover for their names). */
function renderAcctRows() {
  const box = $('#agLimits'), list = $('#limAccts');
  const r = ACCT.accountRows({ accounts: claudeAccounts, limByDir, signedOut: limSignedOut, issues: limIssues, errors: limErrors });
  box.hidden = false; box.classList.add('multi'); box.classList.remove('signed-out', 'stale'); box.title = '';
  $('#lim5').hidden = $('#lim7').hidden = true; $('#agLimHint').hidden = true; list.hidden = false;
  const win = (label, w, full) => (w
    ? `<span class="w" data-level="${w.level}" title="${full}: ${w.used}% used${w.resetsAt ? `, resets ${esc(cvWhen(w.resetsAt))}` : ''}"><label>${label}</label><i class="bar" style="--used:${Math.min(100, w.used)}%"><i></i></i><b>${w.used}%</b></span>`
    : `<span class="w none"><label>${label}</label><i class="bar"><i></i></i><b>–</b></span>`);
  const msg = (x) => (x.state === 'out' ? 'Signed out · run claude, then /login' : x.state === 'inactive' ? 'Plan inactive'
    : x.why ? `No figures: ${x.why}` : 'No figures yet');
  const tip = (x) => [x.name, x.state === 'inactive' ? `${x.why}\nCheck the plan at claude.ai › Settings › Billing, or ask your Team admin.` : '',
    x.stale ? 'Figures are over 30 min old (they update while a Claude Code session is open)' : '', 'Click to show only this account'].filter(Boolean).join('\n');
  list.innerHTML = r.rows.map((x) => `<div class="la${x.stale ? ' stale' : ''}" data-level="${x.level}" data-state="${x.state}" data-dir="${esc(x.dir)}" title="${esc(tip(x))}">`
    + `<b class="nm">${esc(x.name)}</b>${x.state === 'ok' ? win('5h', x.five, '5-hour limit') + win('7d', x.week, 'Weekly limit') : `<span class="msg">${esc(msg(x))}</span>`}</div>`).join('')
    + (r.more.length ? `<div class="la more" title="${esc(r.more.join(', '))}">+${r.more.length} more</div>` : '');
}
$('#limAccts').addEventListener('click', (e) => {
  const row = e.target.closest('.la[data-dir]'); if (!row) return;
  e.stopPropagation(); setAcct(row.dataset.dir);
});

/* Prompter › Script: a small pill with the same plan usage (5h · 7d), the window closest to its limit drawn as the bar;
   amber / red as it gets close, the reset time added once it matters. Hover: both windows, resets, as of when. */
function renderPrUsage() {
  const el = $('#prUsage');
  if (!el) return;
  if (allAccountsView()) return renderPrUsageAll(el);
  const [dir, L] = shownLimits();
  if (limOut(dir)) {   // signed out / expired: the pill says so instead of old figures
    el.hidden = false; el.dataset.level = 'high'; el.style.setProperty('--used', '100%'); el.classList.remove('stale');
    $('#prUsageTxt').textContent = 'Claude signed out';
    el.title = (limErrors[dir] || 'Signed out of Claude Code') + '\nRun claude in Terminal and /login';
    return;
  }
  const f = L && freshWin(L.fiveHour), w = L && freshWin(L.sevenDay);
  if (!f && !w) { el.hidden = true; return; }
  el.hidden = false;
  const level = limWorst(L);
  const worst = f && (!w || f.used >= w.used) ? ['5h', f] : ['7d', w];
  el.dataset.level = level;
  el.style.setProperty('--used', Math.min(100, worst[1].used) + '%');
  $('#prUsageTxt').textContent = [f && `5h ${f.used}%`, w && `7d ${w.used}%`].filter(Boolean).join(' · ')
    + (level !== 'ok' && worst[1].resetsAt ? ` · resets ${cvWhen(worst[1].resetsAt)}` : '');
  const acct = claudeAccounts.find((a) => a.dir === dir);
  const now = Date.now(), stale = now - (L.at || now) > 30 * 60e3;
  el.classList.toggle('stale', stale);
  el.title = [acct && claudeAccounts.length > 1 ? `Account: ${acct.name}` : '',
    f ? `5-hour window: ${f.used}% used, resets ${cvWhen(f.resetsAt)}` : '',
    w ? `Weekly window: ${w.used}% used, resets ${cvWhen(w.resetsAt)}` : '',
    `As of ${new Date(L.at || now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` +
    (stale ? ' (updates while a Claude Code session is open)' : '')].filter(Boolean).join('\n');
}

/* All accounts: the pill can't fit a row per account, so it shows the one closest to its limit, named; hover lists
   every account (renderer/acct-limits.js › pillPick / rowLine) */
function renderPrUsageAll(el) {
  const r = ACCT.accountRows({ accounts: claudeAccounts, limByDir, signedOut: limSignedOut, issues: limIssues, errors: limErrors, max: Infinity });
  const x = ACCT.pillPick(r.rows);
  if (!x || x.state === 'none') { el.hidden = true; return; }
  el.hidden = false; el.dataset.level = x.level;
  el.classList.toggle('stale', !!x.stale);
  const worst = x.state === 'ok' ? [x.five && ['5h', x.five], x.week && ['7d', x.week]].filter(Boolean).sort((a, b) => b[1].used - a[1].used)[0] : null;
  el.style.setProperty('--used', worst ? Math.min(100, worst[1].used) + '%' : '100%');
  $('#prUsageTxt').textContent = x.state === 'out' ? `${x.name} signed out` : x.state === 'inactive' ? `${x.name} plan inactive`
    : `${worst[0]} ${worst[1].used}% · ${x.name}`;   // the toolbar is tight: the fullest window first (… shortens the name), the rest on hover
  const notes = [r.rows.length > 1 ? 'Showing the account closest to its limit' : '', x.state === 'out' ? 'Run claude in Terminal and /login' : ''].filter(Boolean);
  if (worst && worst[1].resetsAt) notes.unshift(`${x.name}'s ${worst[0] === '5h' ? '5-hour' : 'weekly'} window resets ${cvWhen(worst[1].resetsAt)}`);
  el.title = r.rows.map(ACCT.rowLine).join('\n') + (notes.length ? '\n\n' + notes.join('\n') : '');
}

/* ---------- account switch: view one Claude account's sessions + limits at a time ----------
   The pill next to "Claude" cycles All → each account → All. It only changes what the Agents tab shows:
   every session keeps running on its own account. Remembered across restarts. */
let agAcct = ''; try { agAcct = localStorage.getItem('agAccount') || ''; } catch {}
function acctCycle() { return ['', ...claudeAccounts.map((a) => a.dir)]; }
function renderAcctPill() {
  const pill = $('#agAcct');
  if (agAcct && claudeAccounts.length && !claudeAccounts.some((a) => a.dir === agAcct)) setAcct('');   // that account went away
  pill.hidden = claudeAccounts.length < 2;
  if (pill.hidden) return;
  const a = claudeAccounts.find((x) => x.dir === agAcct);
  const counts = {}; for (const x of allSessions) counts[x.configDir] = (counts[x.configDir] || 0) + 1;
  pill.querySelector('span').textContent = a ? a.name : 'All accounts';
  // All: the worst account's colour (signed out / plan inactive count too), so one near its limit shows from here
  pill.dataset.level = a ? limWorst(limByDir[a.dir])
    : ACCT.accountRows({ accounts: claudeAccounts, limByDir, signedOut: limSignedOut, issues: limIssues, errors: limErrors }).level;
  const cyc = acctCycle(), next = cyc[(cyc.indexOf(agAcct) + 1) % cyc.length];
  const nextName = next ? (claudeAccounts.find((x) => x.dir === next) || {}).name : 'all accounts';
  pill.title = claudeAccounts.map((x) => {
    const L = limByDir[x.dir], f = L && freshWin(L.fiveHour), w = L && freshWin(L.sevenDay);
    return `${x.dir === agAcct ? '● ' : '   '}${x.name}${x.email ? ` (${x.email})` : ''}: ${counts[x.dir] || 0} session${counts[x.dir] === 1 ? '' : 's'}` +
      (f || w ? ` · 5h ${f ? f.used + '%' : '–'} · 7d ${w ? w.used + '%' : '–'}` : '');
  }).join('\n') + `\n\nClick to show ${nextName}`;
}
function setAcct(dir) {
  agAcct = dir;
  try { dir ? localStorage.setItem('agAccount', dir) : localStorage.removeItem('agAccount'); } catch {}
  selected = null;
  renderAcctPill(); renderAgLimits(); pollAgents();
}
$('#agAcct').addEventListener('click', (e) => {
  e.stopPropagation();
  if ($('#agAcct').classList.contains('editing')) return;
  const cyc = acctCycle();
  setAcct(cyc[(cyc.indexOf(agAcct) + 1) % cyc.length]);
});
/* right-click the pill: rename the account it shows (also in Settings › Claude Code › Accounts).
   Enter saves, Esc cancels, an empty name goes back to the folder's name. */
$('#agAcct').addEventListener('contextmenu', (e) => {
  e.preventDefault(); e.stopPropagation();
  const pill = $('#agAcct'), a = claudeAccounts.find((x) => x.dir === agAcct);
  if (!a || pill.classList.contains('editing')) { if (!a) note('Pick an account first (click the pill), then right-click to rename it'); return; }
  const span = pill.querySelector('span'), input = document.createElement('input');
  input.value = a.name; input.maxLength = 30; input.placeholder = a.folderName || 'Name'; input.spellcheck = false;
  pill.classList.add('editing'); span.replaceWith(input); input.focus(); input.select();
  let done = false;
  const finish = (save) => {
    if (done) return; done = true;
    const v = input.value.trim(), labels = { ...(S.accountLabels || {}) };
    input.replaceWith(span); pill.classList.remove('editing');
    if (save && v !== a.name) {
      if (v && v !== a.folderName) labels[a.dir] = v; else delete labels[a.dir];
      span.textContent = v || a.folderName || a.name;
      api.settings.set('accountLabels', labels);
    }
  };
  input.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Enter') finish(true); if (k.key === 'Escape') { k.preventDefault(); finish(false); } });
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('click', (k) => k.stopPropagation());
});

/* ---------- mini Claude: approve / deny / choose / reply ---------- */
let bridgeState = { pending: [], queued: [] }, seenPending = new Set();
function describeAsk(p) {
  const i = p.input || {};
  if (p.kind === 'question') {
    const qs = p.questions || [], st = qaFor(p), q = qs[st.idx] || {};
    const where = [q.header, qs.length > 1 ? `${st.idx + 1} of ${qs.length}` : '', q.multi ? 'pick any' : ''].filter(Boolean).join(' · ');
    return { title: q.text || 'Claude has a question', detail: where };
  }
  const detail = i.command || i.file_path || i.url || i.pattern || i.query || JSON.stringify(i).slice(0, 160);
  return { title: `Allow ${p.tool}?`, detail };
}
function renderAsk() {
  const s = sessions.find((x) => x.id === selected);
  const p = bridgeState.pending.find((x) => !s || x.sessionId === s.id) || bridgeState.pending[0];
  const box = $('#agAsk');
  notch.classList.toggle('agent-ask', !!bridgeState.pending.length);
  // the approval / question card on the closed notch: its request was answered (here, or in the terminal): take it down
  try {   // acCur is declared further down (Activity center): not there yet while the page is still loading
    if (acCur && acCur.kind === 'claude' && acCur.data && acCur.data.id && !bridgeState.pending.some((x) => x.id === acCur.data.id)) acHide();
  } catch {}
  claudeSpinner(sessions.some((x) => agBusy(x.status)));   // re-check: a real approval prompt holds it still
  if (!p) { renderSeenQuestion(s); return; }
  if (p.sessionId && p.sessionId !== selected && sessions.find((x) => x.id === p.sessionId)) { selected = p.sessionId; renderAgents(); }
  const d = describeAsk(p);
  box.hidden = false; box.classList.remove('readonly');
  $('#agAskTitle').textContent = d.title;
  $('#agAskDetail').textContent = d.detail;
  $('#agAskDetail').hidden = !d.detail;
  $('#agAskBtns').innerHTML = '';
  const add = (label, cls, fn, tip) => {
    const el = document.createElement('button');
    el.className = cls; el.textContent = label; if (tip) el.title = tip;
    el.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    $('#agAskBtns').appendChild(el);
    return el;
  };
  const terminal = () => add(api.platform === 'darwin' ? '⌘ Terminal' : 'Terminal', 'ghost', () => api.agent.decide(p.id, { type: 'terminal' }),
    'Answer in Claude Code instead');
  if (LIM && !LIM.agentApprovals) {   // Free: see what it asks; answer in Claude Code (or upgrade to answer here)
    $('#agAskDetail').hidden = false;
    $('#agAskDetail').textContent = (d.detail ? d.detail + ' · ' : '') + 'Answering from the notch is part of Pro.';
    terminal();
    add('Upgrade', 'allow', () => api.settings.open('license'), 'Approve and answer Claude Code right from the notch');
  } else if (p.kind !== 'question') {
    add('Deny', 'deny', () => api.agent.decide(p.id, { type: 'deny' }));
    add('Allow', 'allow', () => api.agent.decide(p.id, { type: 'allow' }));
    terminal();
  } else renderQuestion(p, add, terminal);
  requestAnimationFrame(fitToContent);
}
/* a question Claude asked that reached the notch only through the transcript, not the hook: the hook is off, or the
   session started before it was installed (Claude Code reads hooks when a session starts). Show the question and its
   choices anyway, say why they can't be picked here, and offer to turn the hook on. */
let seenQ = { id: null, idx: 0 };
function renderSeenQuestion(s) {
  const box = $('#agAsk'), sq = s && s.status === 'waiting' && s.question;
  if (!sq || !sq.questions.length) { box.hidden = true; box.classList.remove('readonly'); return; }
  if (seenQ.id !== sq.id) seenQ = { id: sq.id, idx: 0 };
  const qs = sq.questions, q = qs[Math.min(seenQ.idx, qs.length - 1)];
  box.hidden = false; box.classList.add('readonly');
  $('#agAskTitle').textContent = q.text;
  const where = [q.header, qs.length > 1 ? `${seenQ.idx + 1} of ${qs.length}` : '', q.multi ? 'pick any' : ''].filter(Boolean).join(' · ');
  $('#agAskDetail').textContent = where; $('#agAskDetail').hidden = !where;
  const btns = $('#agAskBtns'); btns.innerHTML = '';
  const add = (label, cls, fn, tip) => {
    const el = document.createElement('button');
    el.className = cls; el.textContent = label; if (tip) el.title = tip;
    if (fn) el.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); else el.disabled = true;
    btns.appendChild(el); return el;
  };
  for (const o of q.options) add(o.label, 'opt', null, o.description);
  if (qs.length > 1) add(seenQ.idx + 1 < qs.length ? 'Next question' : 'First question', 'ghost',
    () => { seenQ.idx = (seenQ.idx + 1) % qs.length; renderSeenQuestion(s); });
  const why = document.createElement('div');
  why.className = 'qa-why';
  why.textContent = bridgeOn
    ? 'This session started before NotchAll could answer for it: choose in the terminal. New sessions can be answered here.'
    : 'Answering from the notch is off: choose in the terminal, or turn it on for your next sessions.';
  btns.appendChild(why);
  if (!bridgeOn) add('Turn On', 'allow', async () => {
    const r = await api.settings.set('bridge', true);
    if (r && r.ok === false) return note(r.error || 'Could not turn it on');
    bridgeOn = true; renderSeenQuestion(s);
    note('On — restart this Claude Code session (or start a new one) to answer its questions here');
  }, 'Install NotchAll\'s hooks in every Claude Code account');
  requestAnimationFrame(fitToContent);
}
/* Claude's questions (AskUserQuestion): one at a time; a pick moves on (multi-select: toggle, then Done); "Other…"
   types an answer. After the last one every answer goes back to Claude together. */
const qaState = new Map();   // pending id -> { idx, answers: [], picked: Set, typing }
function qaFor(p) { if (!qaState.has(p.id)) qaState.set(p.id, { idx: 0, answers: [], picked: new Set(), typing: false }); return qaState.get(p.id); }
function qaAnswer(p, value) {
  const st = qaFor(p), qs = p.questions || [];
  st.answers[st.idx] = value;
  st.picked = new Set(); st.typing = false;
  if (st.idx + 1 < qs.length) { st.idx++; renderAsk(); return; }
  qaState.delete(p.id);
  api.agent.decide(p.id, { type: 'answer', answers: st.answers });
}
function renderQuestion(p, add, terminal) {
  const st = qaFor(p), q = (p.questions || [])[st.idx] || { options: [] };
  if (st.typing) {   // "Other…": a text field in place of the options
    const box = document.createElement('input');
    box.className = 'qa-other'; box.placeholder = 'Type your answer, then Enter';
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && box.value.trim()) qaAnswer(p, box.value.trim());
      if (e.key === 'Escape') { st.typing = false; renderAsk(); }
    });
    $('#agAskBtns').appendChild(box);
    add('Back', 'ghost', () => { st.typing = false; renderAsk(); });
    requestAnimationFrame(() => box.focus());
    return;
  }
  for (const o of q.options) {
    const el = add(o.label, 'opt' + (st.picked.has(o.label) ? ' on' : ''), () => {
      if (!q.multi) return qaAnswer(p, o.label);
      st.picked.has(o.label) ? st.picked.delete(o.label) : st.picked.add(o.label);
      renderAsk();
    }, o.description);
    if (q.multi) el.setAttribute('aria-pressed', String(st.picked.has(o.label)));
  }
  add('Other…', 'opt ghost-opt', () => { st.typing = true; renderAsk(); }, 'Type your own answer');
  if (q.multi) add('Done', 'allow', () => qaAnswer(p, [...st.picked]), 'Send these choices').disabled = !st.picked.size;
  if (st.idx > 0) add('Back', 'ghost', () => { st.idx--; st.picked = new Set(); renderAsk(); });
  terminal();
}
function onBridge(st) {
  bridgeState = st || { pending: [], queued: [] };
  for (const id of [...qaState.keys()]) if (!bridgeState.pending.some((p) => p.id === id)) qaState.delete(id);
  // a new approval/question → pop the notch open on the Agents tab
  const fresh = bridgeState.pending.find((p) => !seenPending.has(p.id));
  bridgeState.pending.forEach((p) => seenPending.add(p.id));
  // …unless you're mid-read on the teleprompter
  if (fresh && S.agentPopup !== false && !prompterBusy && !coachBusy && showTab('agents') && !isOpen) setOpen(true);
  renderAsk();
  const s = sessions.find((x) => x.id === selected);
  if (s && bridgeState.queued.includes(s.id)) note('Queued — Claude gets it when this turn finishes');
}
api.agent.onState(onBridge);
api.agent.state().then(onBridge);

/* ---------- downloads: closed notch shows a progress ring + 42% (or the size so far when the total is unknown) ---------- */
function fmtBytes(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + ' GB';
  if (n >= 1e6) return Math.round(n / 1e6) + ' MB';
  return Math.max(1, Math.round(n / 1e3)) + ' KB';
}
var dlState = { active: false, done: false, items: [], recent: [] };   // var: setOpen() reads it, even before this line runs
const fmtEta = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.max(1, s)} s`) + ' left';
const fmtAgo = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
function onDownloads(st) {
  st = st || {};
  dlState = { items: [], recent: [], ...st };
  const on = !!(st.active || st.done), known = st.active && st.percent != null;
  notch.classList.toggle('downloading', on);
  notch.classList.toggle('dl-done', !!st.done);
  notch.classList.toggle('dl-unknown', !!st.active && !known);
  // the ring follows a linear 1 s transition, as long as the 1 s updates: it keeps moving instead of stop-and-go
  if (known) $('#miniDl').style.setProperty('--dl', Math.max(2, Math.min(100, st.percent)));
  if (known) dlCountTo(st.percent);
  else { dlCountTo(null); dlText(st.done ? 'Done' : !st.active ? '' : st.bytes ? fmtBytes(st.bytes) : '…'); }
  $('#miniDl').setAttribute('aria-label', st.active ? `Downloading ${st.name || ''}` : '');
  renderDownloads();
}
/* the % counts up with the ring (same 1 s, linear) instead of jumping; "Done" swaps in with a little blur */
let dlShown = null, dlRaf = 0;
function dlText(t) {
  const el = $('#miniDlT');
  if (el.textContent === t) return;
  const swap = t === 'Done' && el.textContent;
  el.textContent = t;
  if (swap) el.animate([{ filter: 'blur(3px)', opacity: 0, translate: '0 5px' }, { filter: 'blur(0)', opacity: 1, translate: '0 0' }],
    { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' });
}
function dlCountTo(v) {
  cancelAnimationFrame(dlRaf);
  if (v == null) { dlShown = null; return; }
  const from = dlShown == null ? v : dlShown, t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 1000);
    dlShown = from + (v - from) * k;
    dlText(Math.round(dlShown) + '%');
    if (k < 1) dlRaf = requestAnimationFrame(step);
  };
  step(t0);
}
const DL_KINDS = [
  [/^(ZIP|RAR|7Z|GZ|TGZ|BZ2|XZ|TAR)$/, '#ff9f0a'], [/^(DMG|PKG|ISO|EXE|MSI|APP|DEB|RPM)$/, '#8e8e93'],
  [/^(PNG|JPG|JPEG|GIF|WEBP|HEIC|SVG|BMP|TIF|TIFF)$/, '#30d158'], [/^(MP4|MOV|MKV|AVI|WEBM|M4V)$/, '#bf5af2'],
  [/^(MP3|WAV|FLAC|AAC|M4A|OGG)$/, '#ff375f'], [/^PDF$/, '#ff453a'], [/^(XLS|XLSX|CSV|NUMB)$/, '#34c759'],
  [/^(PPT|PPTX|KEY)$/, '#ff9500'], [/^(JS|TS|PY|JSON|HTML|CSS|SH|SWIF)$/, '#64d2ff']];
const dlKind = (ext) => (DL_KINDS.find(([re]) => re.test(ext)) || [0, '#0a84ff'])[1];
const DL_ICONS = {
  show: '<svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.25"/><path d="M10.2 10.2l3.3 3.3"/></svg>',
  open: '<svg viewBox="0 0 16 16"><path d="M9.5 2.5h4v4M13.5 2.5l-6 6M12 9.5v2.75c0 .7-.56 1.25-1.25 1.25h-7c-.7 0-1.25-.56-1.25-1.25v-7c0-.7.56-1.25 1.25-1.25H6.5"/></svg>',
  shelf: '<svg viewBox="0 0 16 16"><path d="M2.25 9.25h3l1 1.75h3.5l1-1.75h3M2.25 9.25v3c0 .7.56 1.25 1.25 1.25h9c.7 0 1.25-.56 1.25-1.25v-3L12 3.6a1 1 0 0 0-.95-.7H4.95a1 1 0 0 0-.95.7z"/></svg>' };
const REVEAL = api.platform === 'darwin' ? 'Show in Finder' : api.platform === 'win32' ? 'Show in File Explorer' : 'Show in folder';
const dlRows = new Map();   // path -> row element (kept across updates so the bars animate instead of being rebuilt)
function dlRow(key) {
  let r = dlRows.get(key);
  if (r) return r;
  r = document.createElement('div');
  r.className = 'dl-row';
  r.style.setProperty('--i', dlNew++);   // rows that arrive together cascade in, one after another
  r.innerHTML = '<span class="dl-ic"><i></i><b><svg viewBox="0 0 10 10"><path d="M2.3 5.2l1.8 1.8 3.6-3.9"/></svg></b></span><div class="dl-main"><b class="dl-name"></b><div class="dl-prog"><i></i></div><span class="dl-meta"></span></div><div class="dl-acts"></div>';
  r.addEventListener('click', () => { if (r.dataset.done) { api.shelf.open(r.dataset.done); setOpen(false); } });   // a finished file opens with one click
  dlRows.set(key, r);
  return r;
}
let dlNew = 0;
function dlBtn(icon, title, fn) {
  const b = document.createElement('button');
  b.innerHTML = DL_ICONS[icon]; b.title = title; b.setAttribute('aria-label', title);
  b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  return b;
}
function renderDownloads() {
  dlNew = 0;
  const items = dlState.items || [], recent = (dlState.recent || []).filter((r) => !items.some((i) => i.name === r.name));
  const btn = document.querySelector('#tabs [data-tab="downloads"]');
  const any = items.length + recent.length > 0;
  btn.hidden = !any || !tabOn('downloads');
  $('#dlCount').textContent = items.length ? items.length : '';
  btn.classList.toggle('busy', items.length > 0);
  if (!any && btn.classList.contains('on')) showTab('home');
  const list = $('#dlList'), keep = new Set();
  const rows = [];
  for (const it of items) {
    const key = it.final || it.path;   // the same row becomes the finished one: the bar fills, turns green and folds away
    const r = dlRow(key); keep.add(key);
    r.classList.add('active'); r.classList.toggle('unknown', it.percent == null);
    if (r.dataset.state !== 'active') { r.dataset.state = 'active'; r.querySelector('.dl-acts').replaceChildren(); }
    const ext = extOf(it.name) || 'FILE';
    r.querySelector('.dl-ic i').textContent = ext; r.style.setProperty('--kind', dlKind(ext));
    r.querySelector('.dl-name').textContent = it.name;
    r.querySelector('.dl-name').title = it.name;
    r.querySelector('.dl-prog i').style.width = (it.percent != null ? Math.max(2, it.percent) : 30) + '%';
    r.querySelector('.dl-meta').textContent = [it.total ? `${fmtBytes(it.bytes)} of ${fmtBytes(it.total)}` : fmtBytes(it.bytes || 0),
      it.rate ? fmtRate(it.rate) : '', it.eta != null ? fmtEta(it.eta) : '', it.browser].filter(Boolean).join(' · ');
    const acts = r.querySelector('.dl-acts');
    if (!acts.childElementCount) acts.append(dlBtn('show', REVEAL, () => api.shelf.reveal(it.path)));
    rows.push(r);
  }
  for (const it of recent) {
    const r = dlRow(it.path); keep.add(it.path);
    r.classList.remove('active', 'unknown'); r.classList.add('finished');
    r.dataset.done = it.path;
    if (r.dataset.state !== 'done') { r.dataset.state = 'done'; r.querySelector('.dl-acts').replaceChildren(); }
    const ext = extOf(it.name) || 'FILE';
    r.querySelector('.dl-ic i').textContent = ext; r.style.setProperty('--kind', dlKind(ext));
    r.querySelector('.dl-name').textContent = it.name;
    r.querySelector('.dl-name').title = it.path;
    r.querySelector('.dl-meta').textContent = `${fmtBytes(it.bytes || 0)} · Done ${fmtAgo(it.at)}`;
    const acts = r.querySelector('.dl-acts');
    if (!acts.childElementCount) acts.append(
      dlBtn('open', 'Open the file', () => { api.shelf.open(it.path); setOpen(false); }),
      dlBtn('show', REVEAL, () => { api.shelf.reveal(it.path); setOpen(false); }),
      dlBtn('shelf', 'Put it on the Shelf', () => { addToShelf([it.path]); showTab('shelf'); }));
    rows.push(r);
  }
  for (const [k, r] of dlRows) if (!keep.has(k)) { r.remove(); dlRows.delete(k); }
  rows.forEach((r, i) => { if (list.children[i] !== r) list.insertBefore(r, list.children[i] || null); });
  const totRate = items.reduce((a, x) => a + (x.rate || 0), 0);
  $('#dlSum').textContent = items.length ? `${items.length} downloading${totRate ? ' · ' + fmtRate(totRate) : ''}` : recent.length ? 'All downloads finished' : '';
  if (btn.classList.contains('on')) requestAnimationFrame(fitToContent);
}
$('#dlFolder').addEventListener('click', (e) => { e.stopPropagation(); if (dlState.dir) { api.shelf.open(dlState.dir); setOpen(false); } });
setInterval(() => { if ((dlState.recent || []).length && !dlState.active) renderDownloads(); }, 30000);   // "3 min ago"
if (api.downloads) { api.downloads.onState(onDownloads); api.downloads.state().then(onDownloads); }

/* ---------- charger plugged in: "⚡ Charging · 81% ▭" in the closed notch for 4 s ---------- */
let chargeT = 0;
function onPlugged(b) {
  if (!b || quietNow()) return;
  const lvl = Math.max(0, Math.min(100, +b.level || 0));
  $('#miniChgPct').textContent = lvl + '%';
  $('#miniBatt').style.setProperty('--lvl', Math.max(0.06, lvl / 100));
  notch.classList.remove('charge-alert'); void notch.offsetWidth;   // replay the entrance if it's already showing
  notch.classList.add('charge-alert');
  clearTimeout(chargeT);
  chargeT = setTimeout(() => notch.classList.remove('charge-alert'), 4000);
}
api.onPlugged && api.onPlugged(onPlugged);

let noteTimer;
function note(t) { $('#agNote').textContent = t; clearTimeout(noteTimer); noteTimer = setTimeout(() => ($('#agNote').textContent = ''), 5000); }
$('#agReply').addEventListener('submit', async (e) => {
  e.preventDefault(); e.stopPropagation();
  const text = $('#agInput').value.trim();
  if (!text || !selected) return;
  $('#agInput').value = '';
  const r = await api.agent.reply(selected, text);
  if (r && !r.ok) $('#agInput').value = text;   // keep what was typed so it can be sent again
  note(!r || !r.ok ? (r && r.why) || 'Could not send' : r.mode === 'queued' ? 'Queued — Claude gets it when this turn finishes' : 'Sent — continuing the session…');
});
$('#agReply').addEventListener('click', (e) => e.stopPropagation());

/* expand / collapse the Agents view (full step history + full message, both scrollable) */
$('#agExpand').addEventListener('click', (e) => {
  e.stopPropagation();
  const on = !notch.classList.contains('ag-expanded');
  notch.classList.toggle('ag-expanded', on);
  $('#agExpand').textContent = on ? '⤡' : '⤢';
  $('#agExpand').title = on ? 'Collapse' : 'Expand';
  renderAgents();
  requestAnimationFrame(() => { fitToContent(); const ul = $('#agSteps'); ul.scrollTop = ul.scrollHeight; });
});
/* focus view: hide the command list (keep only the live status line) so the response gets the space */
function setFocus(on) {
  notch.classList.toggle('ag-focus', on);
  $('#agFocus').classList.toggle('on', on);
  $('#agFocus').title = on ? 'Show commands' : 'Focus: hide commands, show only the response';
  try { localStorage.setItem('agFocus', on ? '1' : '0'); } catch {}
  $('#agSteps').title = on ? $('#agStats').title : '';
  requestAnimationFrame(fitToContent);
}
$('#agFocus').addEventListener('click', (e) => { e.stopPropagation(); setFocus(!notch.classList.contains('ag-focus')); });
try { setFocus(localStorage.getItem('agFocus') === '1'); } catch { setFocus(false); }
// double-click the message bubble to expand too
$('#agBubble').addEventListener('dblclick', (e) => { e.stopPropagation(); $('#agExpand').click(); });

/* ---------- prompt-cache countdown (ticks every second) ---------- */
/* urgency relative to the cache's lifetime (5 min or 1 h), so a 1-hour cache warns well before its last minute:
     good  > 20 % left            (1 h: > 12 min · 5 min: > 60 s)   green
     warn  ≤ 20 % left            (1 h: ≤ 12 min · 5 min: ≤ 60 s)   amber
     bad   ≤  5 % left            (1 h: ≤ 3 min  · 5 min: ≤ 15 s)   red, pulsing
     cold  expired: the next message re-reads the whole context at full price                    */
const COLD_SHOW_MS = 120000;
// with music playing the wave owns the right wing: a warm cache only swaps in (style.css) for TTL_FLASH_MS every
// TTL_FLASH_EVERY (55m, 50m, 45m…) and after each reply, then hands the wing back; amber / red / cold stay until handled
const TTL_FLASH_EVERY = 5 * 60000, TTL_FLASH_MS = 4000;
let ttlLastCacheAt = 0, ttlFlashUntil = 0;   // the collapsed notch keeps saying "cold" this long after the cache expired
function ttlLevel(left, ttl) {
  if (left <= 0) return 'cold';
  if (left <= ttl * 0.05) return 'bad';
  if (left <= ttl * 0.2) return 'warn';
  return 'good';
}
const TTL_TIPS = {
  good: 'Prompt cache is warm: the next message re-uses the cached context (cheap and fast)',
  warn: 'Prompt cache expires soon: send the next message before it runs out to keep the discount',
  bad: 'Prompt cache is about to expire: reply now, or the next message re-reads the full context at full price',
  cold: 'Prompt cache expired: the next message re-reads the full context at full price'
};
const fmtLeft = (ms) => ms >= 60000 ? Math.floor(ms / 60000) + 'm' : Math.ceil(ms / 1000) + 's';
function renderTtl() {
  const s = sessions.find((x) => x.id === selected), u = s && s.usage, el = $('#stTtl');
  if (!u || !u.cacheAt) { el.textContent = '–'; el.className = ''; el.parentElement.title = ''; return; }
  const left = u.cacheAt + u.cacheTtl - Date.now(), lvl = ttlLevel(left, u.cacheTtl);
  if (lvl === 'cold') el.textContent = 'expired';
  else { const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000); el.textContent = `${m}:${String(sec).padStart(2, '0')}`; }
  el.className = 'ttl ' + lvl;
  el.parentElement.title = `${TTL_TIPS[lvl]}\n(${u.cacheTtl / 60000}-minute cache, restarted by each reply)`;
}
/* collapsed notch: Claude logo + prompt-cache time left.
   Shown while a session is active (working / waiting / approval pending), while its cache is warm, and for a moment
   after it went cold; otherwise the notch goes straight back to its default (music, or empty). Dismissed sessions
   never count. */
/* a session's cache turning amber, red or cold says so once, by name: "✳ Website   ● 3m left" (click: that session).
   Only idle sessions (a working one refreshes its own cache), only on the way down, never for what was already
   cooling when NotchAll started. */
const ttlSeen = new Map();   // session id -> its last level
function coolingHeadsUp(cand, now, isBusy) {
  const ids = new Set();
  for (const x of cand) {
    const u = x.usage;
    if (!u || !u.cacheAt) continue;
    ids.add(x.id);
    const l = u.cacheAt + u.cacheTtl - now, lv = isBusy(x) ? 'good' : ttlLevel(l, u.cacheTtl), was = ttlSeen.get(x.id);
    ttlSeen.set(x.id, lv);
    if (!was || was === lv || TTL_RANK[lv] <= TTL_RANK[was]) continue;
    if (lv === 'cold' && l <= -COLD_SHOW_MS) continue;
    if (S.agentHeadsUp === false || (isOpen && $('#tab-agents').classList.contains('on'))) continue;
    if (agAlert && agAlert.kind === 'waiting') continue;   // an approval waiting on you matters more
    showAgAlert({ kind: lv === 'cold' ? 'cold' : 'cooling', level: lv, id: x.id, dir: x.configDir, project: x.project,
      text: lv === 'cold' ? 'Cache expired' : `${fmtLeft(l)} left`,
      tip: `${x.title ? x.title + '\n' : ''}${x.account && claudeAccounts.length > 1 ? x.account + ' account\n' : ''}${TTL_TIPS[lv]}` });
  }
  for (const id of ttlSeen.keys()) if (!ids.has(id)) ttlSeen.delete(id);
}
const TTL_RANK = { good: 0, warn: 1, bad: 2, cold: 3 };
function renderMiniTtl() {
  const now = Date.now();
  // every account, not just the one the Agents tab's pill shows: a cache cooling in your other account costs the same
  // a session you /clear'ed is gone, and its cache with it (src/agents.js › markCleared): never counts
  const cand = allSessions.filter((x) => !x.cleared && !(dismissed[x.id] && x.updatedAt <= dismissed[x.id] && !bridgeHas(x.id)));
  const isBusy = (x) => x.status === 'working' || x.status === 'waiting' || bridgeHas(x.id);
  const busy = cand.some(isBusy);
  /* several sessions: the timer follows the MOST ACTIVE one. First a session working or waiting on you right now, then
     the one you typed into last (activeId), then the newest reply; ties: the latest activity. The others still say so
     by name when their cache turns amber, red or cold (coolingHeadsUp), so a quiet session can't cool unnoticed. */
  let pick = null;
  for (const x of cand) {
    const u = x.usage;
    if (!u || !u.cacheAt) continue;
    const l = u.cacheAt + u.cacheTtl - now, lv = ttlLevel(l, u.cacheTtl);
    if (lv === 'cold' && (isBusy(x) || l <= -COLD_SHOW_MS)) continue;     // being refreshed, or cold long ago: not news
    const r = isBusy(x) ? 2 : x.id === activeId ? 1 : 0, at = Math.max(x.updatedAt || 0, u.cacheAt);
    if (!pick || r > pick.r || (r === pick.r && at > pick.at)) pick = { r, at, left: l, ttl: u.cacheTtl, cacheAt: u.cacheAt, lvl: lv, x };
  }
  coolingHeadsUp(cand, now, isBusy);
  const left = pick ? pick.left : -Infinity, cacheAt = pick ? pick.cacheAt : 0;
  const show = pick ? pick.lvl : '';
  notch.classList.toggle('claude-live', busy || !!show);
  // a reply restarted the cache: show the fresh time for a moment
  if (cacheAt && cacheAt !== ttlLastCacheAt) { if (ttlLastCacheAt) ttlFlashUntil = now + TTL_FLASH_MS; ttlLastCacheAt = cacheAt; }
  const flash = now < ttlFlashUntil || (left > 0 && left % TTL_FLASH_EVERY < TTL_FLASH_MS);
  const el = $('#miniTtl');
  const txt = show === 'cold' ? 'cold' : show ? fmtLeft(left) : '';
  if (el.textContent !== txt) el.textContent = txt;
  el.className = show ? 'ttl ' + show : '';
  // more than one session: say which one this is about
  el.title = show ? (cand.length > 1 && pick.x.project ? `${pick.x.project}${pick.x.title ? ' · ' + pick.x.title : ''}\n` : '') + TTL_TIPS[show] : '';
  notch.dataset.ttl = show || '';
  const fit = fitMiniTtl(txt, show);
  // nothing to show (busy, no cache yet) or no room for it: keep the wave
  notch.classList.toggle('ttl-quiet', !show || (show === 'good' && !flash) || fit === 'none');
}
/* the timer must never slide under the camera: the right wing is (notch width − camera width) / 2 minus #mini's
   padding. Measure the text; with music the wing is fixed (--wing / --wing-wide), without music it grows into the free
   menu-bar room (--room-wing → --ttl-wing). Doesn't fit → drop the ● dot (the colour still says it) → hide the text
   and tint the ✳ instead. */
let ttlCtx = null, ttlFont = '';
function fitMiniTtl(txt, lvl) {
  const set = (fit, wing) => {
    notch.classList.toggle('ttl-tight', fit === 'tight'); notch.classList.toggle('ttl-none', fit === 'none');
    if (wing != null) notch.style.setProperty('--ttl-wing', Math.ceil(wing) + 'px'); else notch.style.removeProperty('--ttl-wing');
    return fit;
  };
  if (!txt) return set('full');
  const root = getComputedStyle(document.documentElement), px = (v) => parseFloat(root.getPropertyValue(v)) || 0;
  if (!ttlCtx) ttlCtx = document.createElement('canvas').getContext('2d');
  if (!ttlFont) { const cs = getComputedStyle($('#miniTtl')); ttlFont = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; }
  ttlCtx.font = ttlFont;
  const k = notch.classList.contains('mini-scaled') ? (px('--mini-k') || 1) : 1;
  const text = (ttlCtx.measureText(txt).width + 2) * k, dot = lvl === 'good' ? 0 : 10 * k;   // ● = 6px + 4px gap
  const pad = parseFloat(getComputedStyle($('#mini')).paddingRight) || 12, safe = 4;   // + 4px clear of the camera's edge
  const peek = notch.classList.contains('peek');
  const wing = peek ? px(notch.classList.contains('roomy') ? '--wing-wide' : '--wing') : px('--wing');
  const room = peek ? wing : Math.max(wing, root.getPropertyValue('--room-wing') ? px('--room-wing') : wing);
  const need = (w) => w + pad + safe;
  if (need(text + dot) <= room) return set('full', peek ? null : Math.max(wing, need(text + dot)));
  if (need(text) <= room) return set('tight', peek ? null : Math.max(wing, need(text)));
  return set('none');
}
setInterval(() => { renderTtl(); renderMiniTtl(); }, 1000);

/* ---------- one-click compact ---------- */
$('#agCompact').addEventListener('click', async (e) => {
  e.stopPropagation();
  if (!selected) return;
  const b = $('#agCompact'); b.disabled = true; b.textContent = 'Compacting…';
  const r = await api.agent.compact(selected);
  note(r && r.ok ? 'Compacting — the context will shrink in a moment' : (r && r.why) || 'Could not compact');
  setTimeout(() => { b.disabled = false; b.textContent = 'Compact'; }, 4000);
});

/* ---------- proximity share: iPhone held near the Mac → photos land in the Shelf ----------
   Armed only while the notch is open on the Shelf tab. Main process does the Bluetooth + upload work
   and reports: armed · level (0..1 closeness) · near · hello · progress · file · done · error · far */
const hintEl = $('#shelfHint'), dzT1 = $('#drop .dz-t1'), dzT2 = $('#drop .dz-t2');
const proxIdle = { hint: hintEl.textContent, t1: dzT1.textContent, t2: dzT2.textContent };
// any message in the hint line (iPhone news, text from an image, a conversion) marks the bar, so a narrow bar can make
// room for it (clipboard.css › #shelfBar.msg)
new MutationObserver(() => $('#shelfBar').classList.toggle('msg', hintEl.textContent !== proxIdle.hint))
  .observe(hintEl, { childList: true, characterData: true, subtree: true });
let proxArmed = false, proxLive = false, proxMsgTimer = 0;
function proxMsg(text, sub, clearAfter) {
  clearTimeout(proxMsgTimer);
  // with files on the Shelf the news goes in the bar, where the tools step aside for it (style.css › #shelfBar.prox)
  const full = text ? (sub ? `${text} · ${sub}` : text) : '';
  hintEl.textContent = full || proxIdle.hint; hintEl.title = full;
  $('#shelfBar').classList.toggle('prox', !!text);
  // the drop zone keeps saying "Drop files here": iPhone news is a small tag under it, not the headline
  const tag = $('#dzProx');
  tag.textContent = text ? (sub ? `${text} · ${sub}` : text) : ''; tag.hidden = !text;
  if (text && clearAfter) proxMsgTimer = setTimeout(() => proxMsg(), clearAfter);
}
function proxState(name) { ['near', 'recv', 'done'].forEach((n) => notch.classList.toggle('prox-' + n, n === name)); }
function syncProxArm() {
  // the Shelf being the selected tab is enough: the notch closes when your hand leaves it to pick up the phone
  const on = IS_MAC && shelfTab.classList.contains('on');   // iPhone proximity is macOS only: never armed elsewhere
  if (on === proxArmed) return;
  proxArmed = on;
  if (on) proxSpent = false;
  api.prox.arm(on);
  if (!on && !proxLive) { notch.style.setProperty('--prox', 0); proxState(null); proxMsg(); api.fx.level(0); }
}
new MutationObserver(syncProxArm).observe(notch, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(syncProxArm).observe(shelfTab, { attributes: true, attributeFilter: ['class'] });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const notchRect = () => { const r = notch.getBoundingClientRect(); api.fx.rect && api.fx.rect({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }); };

/* ---------- Notch pet ----------
   A panda hanging from the closed notch's bottom edge (style.css › Notch pet). Two layers:
   - its mood, most important first: party (checks passed, an agent done: 4 s) › panic (a server down,
     checks failed: 8 s) › sleep (no input for 5 min, or 1–6 am) › hot (CPU over 85 % for a minute) › dance (music
     playing) › idle. Its eyes follow the pointer.
   - what it's doing (petAct): crawls hand over hand to a random spot along the edge, rests, looks around, waves, swings,
     yawns, climbs up into the notch for a peek. Picked at random with natural pauses; the mood changes the odds and the
     pace (dancing: quick and bouncy; hot: slow; panic: scrambles back and forth; asleep: stays put).
   The movement loop only runs while the pet shows (closed notch, setting on, window visible). */
const pet = $('#pet');
const petSt = { party: 0, panic: 0, away: false, hot: false, cpu: [] };
const petMv = { x: null, tx: 0, speed: 10, until: 0, last: 0, raf: 0, queue: [], full: 0, fullShown: -1 };
// the pose follows the act: ham-* in the hammock, feet-* upside down by the feet, the rest hanging by the paws
const petPose = (act) => (act.startsWith('ham') ? 'ham' : act.startsWith('feet') ? 'feet' : act.startsWith('crawl') ? 'crawl' : 'hang');
function petMood() {
  const now = Date.now(), h = new Date().getHours();
  if (petSt.party > now) return 'party';
  if (petSt.panic > now) return 'panic';
  if (petSt.away || (h >= 1 && h < 6)) return 'sleep';
  if (petSt.hot) return 'hot';
  if (np && np.title && np.playing) return 'dance';
  return 'idle';
}
/* where along the edge it can hang: the flat part of the notch's bottom (not the rounded corners). Open notch: either
   side of the tab dock (it floats just under the notch); the pet uses the side it's on (petRange) and now and then
   climbs over to the other one. */
function petZones() {
  const w = notch.clientWidth, pw = pet.offsetWidth || 30;
  const r = Math.max(13, parseFloat(getComputedStyle(notch).borderBottomLeftRadius) || 13);
  const lo = r - 2, hi = Math.max(lo, w - r - pw + 2);
  const dock = isOpen ? $('#tabs') : null, dr = dock && dock.getBoundingClientRect();
  if (!dr || !dr.width) return [[lo, hi]];
  const nl = notch.getBoundingClientRect().left;
  const zones = [[lo, Math.min(hi, dr.left - nl - 8 - pw)], [Math.max(lo, dr.right - nl + 8), hi]].filter(([a, b]) => b - a >= 8);
  return zones.length ? zones : [[lo, hi]];
}
function petRange(x = petMv.x) {
  const z = petZones();
  if (x == null || z.length === 1) return z[0];
  const dist = ([a, b]) => (x < a ? a - x : x > b ? x - b : 0);
  return z.reduce((best, zz) => (dist(zz) < dist(best) ? zz : best));
}
const petRnd = (a, b) => a + Math.random() * (b - a);
function petAct(act, ms) {
  petMv.until = performance.now() + ms;
  if (act === 'xcross') {   // up in the notch: come out on the other side of the dock
    const z = petZones(), here = petRange(), other = z.find((zz) => zz !== here && zz[0] !== here[0]) || here;
    petMv.x = petRnd(other[0], other[1]);
  }
  const prev = pet.dataset.act, dir = pet.dataset.face === 'r' ? 1 : -1;
  if (act === 'leap') {   // let go at the top of the swing: sails to petMv.leapTo
    petMv.tx = petMv.leapTo; petMv.speed = Math.abs(petMv.tx - petMv.x) / 0.42;
  } else if (act === 'zip') {   // wheee: to the far end on the bamboo stick, body trailing
    petMv.tx = petMv.zipTo; petMv.speed = 120; petKick(dir * 90);
  } else if (act === 'zip-stop') petKick(-dir * 150);           // stops hard: swings forward past the stick
  else if (act === 'vine-bob') petKick(dir * 45);               // a little sway on the end of the vine
  else if (act === 'swingdown') petKick(-dir * 120);            // let go with its back paws: swings down
  else if (prev === 'leap') petKick(-dir * 170);                // caught the edge: carried on by its momentum
  if (act === 'crawl-corner') petCornerGeo();
  if (pet.dataset.act !== act) pet.dataset.act = act;
  const pose = petPose(act);
  if (pet.dataset.pose !== pose) pet.dataset.pose = pose;
}
/* around the corner and onto the notch's side wall (crawl-corner / crawl-side / crawl-uncorner): the drawing turns 90°
   about the centre of the rounded corner (--cx, --cy, in the pet's own px), so its paws follow the curve and end up on
   the wall; then it climbs --climb up the wall, as far as the wall is tall */
function petCornerGeo() {
  const left = pet.dataset.face !== 'r', w = notch.clientWidth, H = notch.clientHeight;
  const r = Math.max(13, parseFloat(getComputedStyle(notch).borderBottomLeftRadius) || 13), st = pet.style;
  st.setProperty('--cx', ((left ? r : w - r) - petMv.x).toFixed(1) + 'px');
  st.setProperty('--cy', (1.5 - r).toFixed(1) + 'px');
  st.setProperty('--crot', left ? '90deg' : '-90deg');
  st.setProperty('--climb', Math.max(0, Math.min(16, H - r - 6)).toFixed(1));
}
// a little scene: [[act, ms], …] played in order (climb up into the notch, the hammock comes down, a nap…)
function petSeq(steps) { petMv.queue = steps.slice(1); petAct(...steps[0]); }
// weighted pick: [[weight, fn], …]
function petPick(opts) {
  let r = Math.random() * opts.reduce((a, o) => a + o[0], 0);
  for (const [w, fn] of opts) { if ((r -= w) <= 0) return fn(); }
  return opts[opts.length - 1][1]();
}
const PET_UP = ['climbup', 800], PET_DOWN = ['climbdown', 900];
// mid-climb / mid-scene acts a reaction doesn't interrupt and that aren't picked up again after one
const PET_BUSY = ['climbup', 'climbdown', 'ham-in', 'ham-out', 'feet-in', 'feet-out', 'peek', 'hide', 'hidden', 'feet-peek',
  'crawl-in', 'crawl-out', 'crawl-corner', 'crawl-side', 'crawl-uncorner', 'swingdown', 'pump', 'leap', 'catch',
  'zip-grab', 'zip', 'zip-stop', 'zip-stow', 'vine-down', 'vine-bob', 'vine-up'];
// acts that travel along the edge: done when they get there (petMv.tx), not when their time is up
const PET_TRAVEL = ['walk', 'crawl', 'leap', 'zip'];
/* more ways to get around:
   - swing-and-leap: pumps bigger and bigger swings, lets go, sails along and catches the edge (now and then only just:
     one paw, flailing, 'oops')
   - zipline: pulls out a bamboo stick and zips to the far end, legs out front, then wobbles to a stop
   - vine: lowers itself on a vine, bobs there looking around, climbs back up hand over hand
   - ceiling crawl (pose 'crawl'): swings its legs up and crawls belly-up along the edge on all fours like a sloth; from
     there it can nap hugging the edge or crawl round the corner onto the notch's side wall for a look */
function petLeap() {
  const [lo, hi] = petRange(), x = petMv.x;
  let dir = pet.dataset.face === 'r' ? 1 : -1;
  if ((dir > 0 ? hi - x : x - lo) < 34) dir = -dir;
  const room = dir > 0 ? hi - x : x - lo;
  if (room < 34) return petAct('swing', 3000);
  petMv.leapTo = x + dir * petRnd(34, Math.min(70, room));
  pet.dataset.face = dir > 0 ? 'r' : 'l';
  petSeq([['pump', 1600], ['leap', 5000], Math.random() < 0.25 ? ['oops', 1700] : ['catch', 1100]]);
}
function petZip() {
  const [lo, hi] = petRange(), x = petMv.x, to = x - lo > hi - x ? lo : hi;
  if (Math.abs(to - x) < 40) return petLeap();
  petMv.zipTo = to; pet.dataset.face = to > x ? 'r' : 'l';
  petSeq([['zip-grab', 700], ['zip', 20000], ['zip-stop', 1200], ['zip-stow', 500]]);
}
const petVine = () => petSeq([['vine-down', 1500], ['vine-bob', petRnd(3500, 5500)], ['vine-up', 1500]]);
const petCrawlIn = () => petSeq([['crawl-in', 900]]);
const PET_CRAWL_OUT = [['crawl-out', 650], ['swingdown', 1000]];
const petNap = (ms) => petSeq([PET_UP, ['ham-in', 1300], ['ham-sleep', ms], ['ham-out', 1100], PET_DOWN]);
const petHamSnack = () => petSeq([PET_UP, ['ham-in', 1300], ['ham-eat', petRnd(7000, 11000)], ['ham-burp', 1300], ['ham-full', petRnd(3500, 5500)], ['ham-out', 1100], PET_DOWN]);
// a snack while hanging: eat, burp, rub the round tummy
const petMunch = () => petSeq([['munch', petRnd(6000, 9000)], ['burp', 1300], ['rubbelly', petRnd(2400, 3600)]]);
const petPeekaboo = () => petSeq([PET_UP, ['ham-in', 1300], ['ham-peekaboo', 2600], ['ham-peekaboo', 2600], ['ham-chill', 2000], ['ham-out', 1100], PET_DOWN]);
const petHamChill = () => petSeq([PET_UP, ['ham-in', 1300], ['ham-chill', petRnd(6000, 10000)], ['ham-out', 1100], PET_DOWN]);
const petUpside = () => petSeq([PET_UP, ['feet-in', 1000], ['feet', petRnd(4000, 7000)], ['feet-out', 900], PET_DOWN]);
function petNext() {
  const mood = pet.dataset.mood, pose = pet.dataset.pose || 'hang', [lo, hi] = petRange();
  const h = new Date().getHours();
  const walk = (speed, minGap = 18, act = 'walk') => {
    let t = petRnd(lo, hi);
    if (Math.abs(t - petMv.x) < minGap) t = petMv.x + (t < petMv.x ? -1 : 1) * minGap * 2;   // a real trip, not a twitch
    petMv.tx = Math.min(hi, Math.max(lo, t));
    petMv.speed = speed;
    pet.dataset.face = petMv.tx > petMv.x ? 'r' : 'l';
    // the gait follows the pace: slow = long, lazy reaches; quick = short, busy ones (crawling: four paws, shorter steps)
    pet.style.setProperty('--gait', (act === 'crawl' ? Math.max(0.3, Math.min(0.7, 4 / speed)) : Math.max(0.22, Math.min(0.9, 7 / speed))).toFixed(2) + 's');
    petAct(act, 20000);
  };
  // belly-up under the edge: crawl on, rest, nap hugging the edge, go round a corner onto the side wall, or swing down
  if (pose === 'crawl') {
    if (mood === 'sleep') return petAct('crawl-sleep', 15000);
    if (mood === 'panic' || mood === 'party') return petSeq(PET_CRAWL_OUT);
    const z = petZones(), atL = lo === z[0][0], atR = hi === z[z.length - 1][1];
    const corner = () => {   // crawl to the nearer outer end, then round the corner
      const left = atL && (!atR || petMv.x - lo < hi - petMv.x);
      petMv.tx = left ? lo : hi; petMv.speed = petRnd(7, 10);
      pet.dataset.face = left ? 'l' : 'r';
      pet.style.setProperty('--gait', '.45s');
      petMv.queue = [['crawl-corner', 900], ['crawl-side', 4200], ['crawl-uncorner', 900], ['crawl-rest', 1200]];
      petAct('crawl', 20000);
    };
    return petPick([
      [3, () => walk(petRnd(6, 10), 18, 'crawl')],
      [1.2, () => petAct('crawl-rest', petRnd(2500, 5000))],
      [atL || atR ? 1.1 : 0, corner],
      [1.3, () => petSeq(PET_CRAWL_OUT)],
    ]);
  }
  // asleep: into the hammock and stay there; woken up (or bad news) while in the hammock / upside down: climb out first
  if (mood === 'sleep') return pose === 'ham' ? petAct('ham-sleep', 15000) : petSeq([PET_UP, ['ham-in', 1300], ['ham-sleep', 15000]]);
  if (pose === 'ham') return petSeq([['ham-out', 1100], PET_DOWN]);
  if (pose === 'feet') return petSeq([['feet-out', 900], PET_DOWN]);
  if (mood === 'panic') return walk(petRnd(38, 52), 30);
  // the open notch: sometimes climb over the tab dock to its other side
  if (isOpen && petZones().length === 2 && Math.random() < 0.14) return petSeq([PET_UP, ['xcross', 250], PET_DOWN]);
  if (mood === 'party') return petPick([[2, () => petAct('wave', 1600)], [1, () => petAct('pullup', 2800)], [1, () => petAct('rest', 1200)], [1, petLeap]]);
  const full = petMv.full;   // a full tummy: not hungry, lazy, the odd hiccup
  const meal = full > 0.6 ? 0 : ((h >= 11 && h < 14) || (h >= 18 && h < 20) ? 2.5 : 1) * (1 - full);   // more snacking around lunch and dinner
  const late = h >= 22 || h < 1 ? 3 : 1;                                // naps get likelier late in the evening
  if (mood === 'hot') return petPick([
    [3, () => petAct('rest', petRnd(3000, 6000))], [2, () => walk(petRnd(4, 6))], [2, petHamChill],
    [1, () => petAct('look', 3000)], [full > 0.6 ? 0 : 1, petMunch]]);
  if (mood === 'dance') return petPick([
    [5, () => walk(petRnd(12, 17))], [2, () => petAct('rest', petRnd(2000, 4000))], [1.5, () => petAct('swing', petRnd(2500, 3500))],
    [1.2, petUpside], [1, () => petAct('wave', 2000)], [0.6, () => petAct('pullup', 2800)],
    [1.2, petLeap], [1, petZip], [0.6, petVine], [0.6, petCrawlIn]]);
  const lazy = 1 + full * 2;
  return petPick([
    [3.2 / lazy, () => walk(petRnd(7, 12) * (1 - full * 0.45))],
    [1.3, () => petAct('rest', petRnd(2200, 6000))],
    [1, () => petAct('look', 3000)],
    [0.6, () => petAct('swing', petRnd(3000, 4500))],
    [0.6, () => petAct('wave', petRnd(1800, 2600))],
    [0.4, () => petAct('yawn', 1800)],
    [0.4, () => petAct('peek', 3400)],
    [0.6 * meal, petMunch],
    [0.45 * meal, petHamSnack],
    [0.3 * late * lazy, () => petNap(petRnd(12000, 25000))],
    [full > 0.3 ? 0.9 : 0, () => petAct('hiccup', 1300)],
    [full > 0.3 ? 0.7 : 0, () => petAct('rubbelly', petRnd(2200, 3200))],
    [0.35 * lazy, () => petAct('nodoff', 3200)],
    [0.25, () => petAct('oops', 1700)],
    [0.25, () => petAct('sneeze', 1600)],
    [0.4 / lazy, () => petAct('kick', petRnd(1800, 2800))],
    [0.25, petPeekaboo],
    [0.35, petHamChill],
    [0.45, petUpside],
    [0.3, () => petAct('pullup', 2800)],
    [0.4, () => petAct('scratch', 2000)],
    [0.25, () => petAct('stretch', 1800)],
    [1.1 / lazy, petCrawlIn],
    [0.55 / lazy, petLeap],
    [0.4 / lazy, petZip],
    [0.45, petVine],
  ]);
}
function petStep(t) {
  petMv.raf = 0;
  if (!pet || pet.hidden || document.hidden) return;
  const dt = petMv.last ? Math.min(0.05, (t - petMv.last) / 1000) : 0;
  petMv.last = t;
  /* the notch grows / shrinks from its centre (opening, closing, a song widening it): the pet keeps its grip and gets
     dragged along with the side it's hanging from (a corner moving out carries it out, one moving in carries it in) */
  const w = notch.clientWidth, nl = notch.getBoundingClientRect().left, x0 = petMv.x;
  if (petMv.w && petMv.x != null && w !== petMv.w) {
    const shift = petMv.x + (pet.offsetWidth || 30) / 2 > petMv.w / 2 ? w - petMv.w : 0;
    petMv.x += shift; petMv.tx += shift;
    if (petMv.resume && petMv.resume.tx != null) petMv.resume.tx += shift;
    const z = petZones();
    petMv.x = Math.min(z[z.length - 1][1], Math.max(z[0][0], petMv.x));   // the corner sweeps it along, it never lets go
  }
  if (petMv.w !== w && /^crawl-(corner|side|uncorner)$/.test(pet.dataset.act)) petCornerGeo();
  petMv.w = w;
  petDrag(dt, x0 == null || petMv.nl == null ? 0 : nl - petMv.nl + (petMv.x - x0), t);
  petMv.nl = nl;
  /* opening / closing: the tab dock comes down under the edge (or goes away) and the corners move. For the length of
     that animation the edge it can hang from is wherever the zones are right now: the dock's side pushes it along
     instead of leaving it under (behind) the dock or past the edge until it walks out. Not counted as a drag. */
  if (petMv.open !== isOpen) { petMv.open = isOpen; petMv.settle = t + 1500; }
  if (petMv.x != null && t < petMv.settle && pet.dataset.act !== 'xcross') {
    const [a, b] = petRange();
    if (petMv.x < a || petMv.x > b) {
      petMv.x = Math.min(b, Math.max(a, petMv.x));
      if (PET_TRAVEL.includes(pet.dataset.act) || pet.dataset.act === 'chase') petMv.tx = Math.min(b, Math.max(a, petMv.tx));
      if (/^crawl-(corner|side|uncorner)$/.test(pet.dataset.act)) petCornerGeo();
    }
  }
  let [lo, hi] = petRange();
  if (petMv.x == null) { petMv.x = hi - 6; petNext(); }
  const act = pet.dataset.act, pose = pet.dataset.pose || 'hang';
  // the tummy: fills while it eats (about 9 s to full), goes back down over about 2 minutes
  petMv.full = act === 'munch' || act === 'ham-eat' ? Math.min(1, petMv.full + dt * 0.11) : Math.max(0, petMv.full - dt * 0.008);
  if (Math.abs(petMv.full - petMv.fullShown) > 0.01) { petMv.fullShown = petMv.full; pet.style.setProperty('--full', petMv.full.toFixed(3)); }
  if (petGame.on && pose === 'hang') petGameStep(t, lo, hi);
  if (petMv.feed) { if (t > petMv.feed.until) petMv.feed = null; else if (pose === 'hang' && !PET_BUSY.includes(act)) petFeed(petMv.feed.paths); }   // a snack was waiting   // playing: after the bamboo
  // off the edge it can hang from (the dock came down under it, the notch got narrower): scurry over, don't jump
  if (pose === 'hang' && act !== 'xcross' && act !== 'chase' && (petMv.x < lo - 1 || petMv.x > hi + 1)) {
    const to = Math.min(hi, Math.max(lo, petMv.x));
    if (!(act === 'walk' && Math.abs(petMv.tx - to) < 1)) {
      petMv.resume = null; petMv.queue = [];
      petMv.tx = to; petMv.speed = 45; pet.dataset.face = to > petMv.x ? 'r' : 'l';
      pet.style.setProperty('--gait', '.22s');
      petAct('walk', 20000);
    }
  } else if (PET_TRAVEL.includes(act)) petMv.tx = Math.min(hi, Math.max(lo, petMv.tx));   // keep a trip inside its side
  const travel = PET_TRAVEL.includes(pet.dataset.act);
  const moving = travel || pet.dataset.act === 'whoa' || pet.dataset.act === 'chase';
  if (moving && Math.abs(petMv.tx - petMv.x) > 0.5) {
    const d = petMv.tx - petMv.x, step = petMv.speed * dt;
    petMv.x += Math.abs(d) <= step ? d : Math.sign(d) * step;
  } else if (travel || t > petMv.until) petDone();
  // in the hammock / upside down it can't scurry: just keep it on the edge (the hammock's ropes need a little more room)
  if (pose !== 'hang') { [lo, hi] = petRange(); const pad = pose === 'ham' ? 5 : 0; petMv.x = Math.min(hi - pad, Math.max(lo + pad, petMv.x)); }
  pet.style.transform = `translateX(${petMv.x.toFixed(1)}px)`;
  petZoneSync(t);
  petMv.raf = requestAnimationFrame(petStep);
}
/* being dragged: a damped pendulum hanging from its paws. The edge accelerating one way swings the body the other way
   (it trails behind), the edge stopping swings it past and back a few times until it settles. Only the notch's motion
   counts (dx: how far the edge carried it this frame), not its own crawling. */
const petRM = matchMedia('(prefers-reduced-motion: reduce)');
const petSw = { th: 0, om: 0, v: 0, vPrev: 0, until: 0, peak: 0, self: 0 };
// a swing it makes itself (a catch, a zipline stop): same pendulum, but no fright
function petKick(om) { if (petRM.matches) return; petSw.om += om; petSw.self = performance.now() + 1800; }
function petDrag(dt, dx, t) {
  if (!dt || petRM.matches) return;
  const s = petSw, v = dx / dt;
  s.v += (v - s.v) * Math.min(1, dt * 30);                          // smoothed so a single jumpy frame doesn't kick it
  const a = (s.v - s.vPrev) / dt; s.vPrev = s.v;
  s.om += (-60 * s.th - 3 * s.om + 0.26 * a) * dt;                  // spring back to hanging straight, damping, the pull
  s.th = Math.max(-42, Math.min(42, s.th + s.om * dt));
  if (Math.abs(s.th) < 0.05 && Math.abs(s.om) < 0.5) { s.th = 0; s.om = 0; }
  pet.style.setProperty('--drag', s.th.toFixed(2) + 'deg');
  // a real ride (not a hover's little jiggle): it holds on tight, wide-eyed, legs flailing
  if (t > s.self && (Math.abs(s.v) > 90 || Math.abs(s.th) > 12)) s.until = t + 380;
  const on = t < s.until;
  if (on) s.peak = Math.max(s.peak, Math.abs(s.th));
  if (on !== ('drag' in pet.dataset)) {
    if (on) pet.dataset.drag = '';
    else { delete pet.dataset.drag; if (s.peak > 9) petScared(); s.peak = 0; }   // a real ride (not a music widening) spooks it
  }
}
/* that ride was scary: once it stops swinging it scrambles up into the notch and hides, then hangs down by its feet just
   far enough to peek out (head first), checks left and right, ducks back in once, peeks again, and climbs down. Phew. */
function petScared() {
  // a file on its way (the drag opened the notch) or just dropped: that's food, not a scary ride
  if (notch.classList.contains('dragging') || petMv.feed || performance.now() < (petMv.calm || 0)) return;
  if (pet.dataset.pose !== 'hang' || pet.dataset.mood === 'sleep' || PET_BUSY.includes(pet.dataset.act)) return;
  petMv.resume = null; petMv.tx = petMv.x;
  petSeq([['hide', 550], ['hidden', petRnd(900, 1800)], ['feet-peek', 3800], PET_DOWN, ['phew', 1100]]);
}
// what comes after an act: back to what a reaction interrupted, the scene's next step, or something new
function petDone() {
  const r = petMv.resume;
  if (r) {
    petMv.resume = null; petMv.queue = r.queue;
    if (r.act === 'walk') { petMv.tx = r.tx; petMv.speed = r.speed; petAct('walk', 20000); return; }
    if (r.left > 300 && !PET_BUSY.includes(r.act)) { petAct(r.act, r.left); return; }
  }
  if (petMv.queue.length) petAct(...petMv.queue.shift()); else petNext();
}
function petWake() {
  if (petMv.raf || !pet || pet.hidden || document.hidden) return;
  petMv.last = 0; petMv.nl = null;
  Object.assign(petSw, { th: 0, om: 0, v: 0, vPrev: 0, until: 0, peak: 0, self: 0 }); pet.style.setProperty('--drag', '0deg'); delete pet.dataset.drag;
  petMv.raf = requestAnimationFrame(petStep);
}
function petRender() {
  if (!pet) return;
  const off = S.pet === false;
  if (pet.hidden !== off) { pet.hidden = off; reportZone(); }   // Linux: the window shape follows (petShapeBox)
  if (S.petReacts === false && pet.dataset.shades) delete pet.dataset.shades;   // reactions off: no sunglasses either
  const m = petMood();
  if (pet.dataset.mood !== m) {
    pet.dataset.mood = m;
    // drop what it was doing (woke up: climb out) — unless it's mid-move (a leap, the zipline, on the vine, a corner): finish that first
    const busy = PET_BUSY.includes(pet.dataset.act);
    if (petMv.x != null && !busy && (['panic', 'party', 'sleep'].includes(m) || /^(ham|crawl)-sleep$/.test(pet.dataset.act))) { petMv.queue = []; petNext(); }
    if (m === 'party' && !busy && pet.dataset.pose === 'hang' && pet.dataset.act !== 'walk') petAct('rest', 900);
  }
  petWake();
}
/* Linux: the window is cut down to what's drawn (reportZone › src/linuxshape.js), so tell main where the pet is: its
   box plus room for its swings, words and sign, snapped to 8 px so it isn't re-sent for every pixel it crawls.
   (A function declaration: reportZone runs before `pet` above is set up.) */
function petShapeBox() {
  const el = document.getElementById('pet');
  if (!el || el.hidden || isOpen || !el.offsetWidth) return null;
  let r = el.getBoundingClientRect(), x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
  const sign = el.querySelector('.sign');
  if (sign && sign.offsetWidth) { const s = sign.getBoundingClientRect(); x0 = Math.min(x0, s.left); x1 = Math.max(x1, s.right); y1 = Math.max(y1, s.bottom); }
  const P = 16, G = 8;
  x0 = Math.floor((x0 - P) / G) * G; x1 = Math.ceil((x1 + P) / G) * G;
  y0 = Math.floor((y0 - 4) / G) * G; y1 = Math.ceil((y1 + P) / G) * G;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
let petZoneAt = 0;
function petZoneSync(t) { if (api.platform === 'linux' && t - petZoneAt > 120) { petZoneAt = t; reportZone(); } }
function petFeel(kind, ms) {   // 'party' | 'panic' for ms
  petSt[kind] = Date.now() + ms;
  if (kind === 'party') petSt.panic = 0;
  petRender();
  setTimeout(petRender, ms + 50);
}
async function petTick() {
  if (S.pet === false) return;
  try { petSt.away = (await api.idleSecs()) >= 300; } catch {}
  try {
    const st = await api.stats();
    if (st && Number.isFinite(st.cpu)) { petSt.cpu = [...petSt.cpu, st.cpu].slice(-3); petSt.hot = petSt.cpu.length === 3 && petSt.cpu.every((c) => c >= 85); }
  } catch {}
  petRender();
}
setInterval(petTick, 20000); setTimeout(petTick, 3000);
setInterval(petWake, 1000);   // back to moving after the notch closes or the window shows again
document.addEventListener('visibilitychange', petWake);
api.settings.onChanged(() => setTimeout(() => { petRender(); petSign(); petWear(); }, 0));

/* ---- Server sign (Settings › Fun › Pet holds up server news) ----
   While a server is down (and not muted) it holds up a board with its name ("+2" for more); when one comes back, a
   green "✓ name is back" for a few seconds, and it cheers. */
const petSv = { down: [], back: null, backT: 0 };
function petSign() {
  if (!pet) return;
  const el = pet.querySelector('.sign'), on = S.pet !== false && S.petServers !== false;
  let kind = '', text = '';
  if (on && petSv.back && petSv.back.until > Date.now()) { kind = 'up'; text = `${petSv.back.name} is back`; }
  else if (on && petSv.down.length) { kind = 'down'; text = `${petSv.down[0]} is down${petSv.down.length > 1 ? ` +${petSv.down.length - 1}` : ''}`; }
  if (!kind) { if (pet.dataset.sign) delete pet.dataset.sign; return; }
  if (el.textContent !== text) el.textContent = text;
  if (pet.dataset.sign !== kind) pet.dataset.sign = kind;
}
const petSvList = (list) => { petSv.down = (list || []).filter((x) => x.status === 'down' && !x.muted).map((x) => x.name || x.target); petSign(); };
api.servers.list().then(petSvList).catch(() => {});
api.servers.onState(petSvList);
api.servers.onAlert((a) => {
  if (!a || a.status !== 'up') return;
  petSv.back = { name: a.name, until: Date.now() + 6000 };
  clearTimeout(petSv.backT); petSv.backT = setTimeout(petSign, 6100);
  petSign();
  if (S.petServers !== false) petFeel('party', 4000);
});

/* ---- Feeding (Settings › Fun › Feed the pet your files) ----
   Files dropped on the Shelf: it takes the file in its paw, munches it and says what it thought. */
const PET_FOOD = {
  image: { icon: '🖼', say: 'pretty!' },
  doc: { icon: '📄', say: 'so smart' },
  code: { icon: '</>', say: 'tasty code' },
  pile: { icon: '📦', say: 'a feast!' },
  other: { icon: '📦', say: 'nom nom' },
};
function petFoodKind(paths) {
  if (paths.length >= 4) return 'pile';
  const ext = (p) => (String(p).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
  const kinds = paths.map((p) => {
    const e = ext(p);
    if (/^(png|jpe?g|gif|heic|heif|webp|svg|bmp|tiff?|avif)$/.test(e)) return 'image';
    if (/^(pdf|docx?|pages|txt|md|rtf|key|pptx?|xlsx?|numbers|csv|epub)$/.test(e)) return 'doc';
    if (/^(js|mjs|cjs|ts|tsx|jsx|py|swift|go|rs|java|kt|c|cc|cpp|h|hpp|m|rb|php|cs|sh|zsh|json|ya?ml|toml|html|css|scss|sql|lua|dart|vue|svelte)$/.test(e)) return 'code';
    return 'other';
  });
  return kinds.every((k) => k === kinds[0]) ? kinds[0] : 'other';
}
let petFoodT = 0;
/* not hanging by its paws right now (in the hammock, belly-up, upside down, mid-climb, chasing bamboo): the snack
   waits (petMv.feed) while it comes down, and petStep serves it as soon as it's free, up to 20 s later. Asleep: a
   snack wakes it up. */
function petFeed(paths) {
  if (!pet || S.pet === false || S.petFeed === false || !paths || !paths.length) return;
  if (pet.hidden || petMv.x == null) return;
  if (petGame.on) petGameEnd(false);
  const act = pet.dataset.act, pose = pet.dataset.pose;
  petMv.calm = performance.now() + 4000;   // the notch settling after the drop doesn't scare it off
  if (pose !== 'hang' || (PET_BUSY.includes(act) && act !== 'peek')) {
    petMv.feed = { paths, until: performance.now() + 20000 };
    console.log(`[pet] snack waits: ${pose} / ${act}`);
    if (act === 'hide' || act === 'hidden') petSeq([PET_DOWN]);   // hiding in the notch: food! straight back down
    else if (act === 'feet-peek') petSeq([['feet-out', 900], PET_DOWN]);
    else if (!PET_BUSY.includes(act)) {   // settled somewhere else: come down for it
      if (pose === 'ham') petSeq([['ham-out', 1100], PET_DOWN]);
      else if (pose === 'feet') petSeq([['feet-out', 900], PET_DOWN]);
      else if (pose === 'crawl') petSeq(PET_CRAWL_OUT);
    }
    return;
  }
  petMv.feed = null;
  const kind = petFoodKind(paths), f = PET_FOOD[kind];
  pet.querySelector('.food').textContent = f.icon;
  pet.querySelector('.say').dataset.t = f.say;
  pet.dataset.food = kind;
  clearTimeout(petFoodT); petFoodT = setTimeout(() => delete pet.dataset.food, 2500);
  petMv.resume = null; petMv.tx = petMv.x;
  petSeq([['munch', 2400], ['fed', 1800]]);
}

/* ---- Dress for the weather (Settings › Fun › Dress for the weather; main.js › applyWeather, src/weather.js) ---- */
let petWeatherNow = null;
function petWear() {
  if (!pet) return;
  const wear = S.pet !== false && S.petWeather === true && petWeatherNow && petWeatherNow.wear || '';
  if (wear) { if (pet.dataset.wear !== wear) pet.dataset.wear = wear; } else if (pet.dataset.wear) delete pet.dataset.wear;
}
api.petWeather().then((w) => { petWeatherNow = w; petWear(); }).catch(() => {});
api.onPetWeather((w) => { petWeatherNow = w; petWear(); });
// eyes follow the pointer (the window gets moves over its transparent part too)
window.addEventListener('mousemove', (e) => {
  if (!pet || pet.hidden) return;
  const r = pet.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.35);
  const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120);
  pet.style.setProperty('--ex', (dx / d * 0.42 * k).toFixed(2) + 'px');
  pet.style.setProperty('--ey', (dy / d * 0.4 * k).toFixed(2) + 'px');
}, { passive: true });
/* ---- the pet reacts to whatever the notch does ----
   Every state the notch shows is a class on #notch (a song popping in, the volume bar, an alert, a swipe, a file
   dragged over…). Each one that appears gets a short reaction; then the pet goes back to what it was doing.
   Opening the notch: it climbs up into it (and hides); closing: it climbs back down. In the hammock it just looks. */
const PET_REACT = {
  hover: 'greet',
  'song-pop': 'jam', playing: 'jam',
  'sw-l': 'whoa-l', 'sw-r': 'whoa-r', 'sw-p': 'notice',
  // the volume / brightness bar: petHud (it knows which way and how far)
  'act-alert': 'notice', 'act-pill': 'notice', 'ag-alert': 'notice', 'agent-ask': 'notice', 'mtg-ask': 'notice',
  'bt-alert': 'greet', 'bt-card': 'greet', 'rcv-alert': 'excite', 'live-on': 'notice',
  'ocr-alert': 'notice', 'color-alert': 'notice', 'recording': 'notice', 'in-call': 'notice', 'meeting': 'notice',
  'mic-off': 'notice', 'dc-muted': 'notice', 'priv-mic': 'notice', 'priv-cam': 'notice',
  'charge-alert': 'excite', 'downloading': 'notice', 'dl-done': 'excite', 'dragging': 'excite', 'dropped': 'excite',
  'sv-down': 'panic',
};
const PET_REACT_MS = { greet: 1700, jam: 1800, notice: 1300, listen: 1500, excite: 1500, whoa: 1100, ride: 1400,
  loud: 1700, groove: 1500, shush: 1600, squint: 1500, cool: 1500, blinkslow: 1400, drowsy: 1900, yawn: 1800 };
const PET_REACTS = /^(greet|jam|notice|listen|excite|whoa|ride|ham-notice|loud|groove|shush|squint|cool|blinkslow|drowsy)$/;
let petReactAt = 0;
function petReact(kind) {
  if (S.petReacts === false || petGame.on) return;   // reactions off; busy chasing bamboo   // Settings › Alerts › Fun › Pet reacts to the notch
  if (!pet || pet.hidden || petMv.x == null || pet.dataset.mood === 'sleep') return;   // asleep: it sleeps through it
  if (kind === 'panic') { petFeel('panic', 8000); return; }
  const now = performance.now();
  if (pet.dataset.act === kind) { petMv.until = now + (PET_REACT_MS[kind] || 1300); return; }   // more of the same (key held): keep it going
  if (now - petReactAt < 500 && !/^(loud|shush|cool)$/.test(kind)) return;   // a burst of changes: one reaction (big ones still get through)
  petReactAt = now;
  const act = pet.dataset.act || 'rest';
  if (PET_BUSY.includes(act) && act !== 'peek') return;   // mid-climb / hiding: let it finish
  if (pet.dataset.pose === 'crawl') {   // belly-up on all fours: a startled wiggle, and on it goes
    pet.dataset.react = '1'; setTimeout(() => delete pet.dataset.react, 1300);
    return;
  }
  // remember what it was doing, unless it's already reacting
  if (!PET_REACTS.test(act)) {
    petMv.resume = { act, left: petMv.until - now, queue: petMv.queue, tx: petMv.tx, speed: petMv.speed };
  }
  petMv.queue = [];
  if (pet.dataset.pose === 'ham' || pet.dataset.pose === 'feet') {   // in the hammock / upside down: a look and a smile
    petAct(pet.dataset.pose === 'ham' ? 'ham-notice' : act, 1300);
    if (pet.dataset.pose === 'feet') pet.dataset.react = '1', setTimeout(() => delete pet.dataset.react, 1300);
    return;
  }
  if (kind === 'ride') {   // the notch opening / closing under its paws: holds on tight (petDrag swings it)
    petMv.tx = petMv.x; petMv.speed = 0;
    petAct('ride', PET_REACT_MS.ride);
    return;
  }
  if (kind.startsWith('whoa')) {   // swiped: pushed along the edge the way the fingers went
    const [lo, hi] = petRange(), dir = kind === 'whoa-l' ? -1 : 1;
    petMv.tx = Math.min(hi, Math.max(lo, petMv.x + dir * 26)); petMv.speed = 70;
    pet.dataset.face = dir < 0 ? 'l' : 'r';
    petAct('whoa', PET_REACT_MS.whoa);
    return;
  }
  petAct(kind, PET_REACT_MS[kind] || 1300);
}
// inside the open notch: switching tabs startles it, the player's buttons get a head-bob, the volume a head tilt
notch.addEventListener('click', (e) => {
  if (!isOpen || !e.target.closest) return;
  if (e.target.closest('#tabs button')) petReact('notice');
  else if (e.target.closest('#controls button')) petReact('jam');
}, true);
$('#volRange').addEventListener('input', () => petReact('listen'));
/* volume / brightness keys (onHud): how the pet takes it depends on which way and how far.
   Volume: up → grooves, loud (85 %+) → covers its ear and winces, down → leans in to listen, muted → "shh".
   Brightness: up → shades its eyes and squints, 90 %+ → sunglasses (kept on until the screen is dimmed), down → a slow
   blink, very dim (15 % or less) → drowsy. Night Shift on → a yawn, off → perks up. */
function petHud(t, level, off, prev, ev) {
  if (!pet) return;
  if (S.petReacts === false) { delete pet.dataset.shades; return; }
  if (t === 'brightness' && !ev.toggled) {
    const sh = level >= 0.9, had = !!pet.dataset.shades;
    if (sh && !had) { pet.dataset.shades = '1'; petReact('cool'); return; }
    if (!sh && had) delete pet.dataset.shades;
  }
  const up = prev != null && level > prev, down = prev != null && level < prev;
  let kind;
  if (t === 'volume') kind = off ? 'shush' : level >= 0.85 && !down ? 'loud' : down ? 'listen' : 'groove';
  else if (ev.toggled) kind = ev.nightShift ? 'yawn' : 'notice';
  else kind = up || level >= 0.9 ? 'squint' : level <= 0.15 ? 'drowsy' : 'blinkslow';
  petReact(kind);
}
/* ---------- Bamboo game ----------
   Rest your pointer just under the panda (0.7 s) and it turns into bamboo (#petBamboo follows it). The panda scrambles
   along the edge after it. Its paws reach PET_REACH px below the edge, and only along the edge it can hang from: out of
   reach for 2 s → a tantrum ("hmph!"), after three it sulks and gives up. Caught → it grabs the bamboo out of your
   pointer and eats it (your pointer stays where it is). Move the pointer away (or onto the notch) to stop.
   Settings › Alerts › Fun › Play bamboo with the pet. */
const bambooEl = $('#petBamboo');
const PET_REACH = 34;
const petGame = { on: false, armT: 0, cool: 0, x: 0, y: 0, farSince: 0, tantrums: 0 };
const petGameOk = () => S.pet !== false && S.petPlay !== false && pet && !pet.hidden && petMv.x != null && pet.dataset.mood !== 'sleep';
function petGameStart() {
  petGame.armT = 0;
  if (!petGameOk() || petGame.on || pet.dataset.pose !== 'hang' || PET_BUSY.includes(pet.dataset.act)) return;
  Object.assign(petGame, { on: true, farSince: 0, tantrums: 0 });
  bambooEl.style.transform = `translate(${petGame.x + 4}px, ${petGame.y + 8}px)`;
  bambooEl.hidden = false;
  petMv.queue = []; petMv.resume = null;
  petAct('chase', 1e9);
}
function petGameEnd(sulk) {
  clearTimeout(petGame.armT); petGame.armT = 0;
  if (!petGame.on) return;
  petGame.on = false; bambooEl.hidden = true; delete pet.dataset.strain;
  petGame.cool = performance.now() + 5000;
  petMv.tx = petMv.x;
  if (sulk && pet.dataset.pose === 'hang') petSeq([['sulk', 2400]]); else petNext();
}
/* the reaching arm: from its right shoulder toward your pointer, stretching up to ARM_MAX (in the drawing's units, a
   bit more than its own height — cartoon arms stretch). touch: the paw is on the pointer. */
const ARM_SX = 20.8, ARM_SY = 17.5, ARM_MAX = 27;
function petArm(len) {
  const svg = pet.querySelector('svg'), r = svg.getBoundingClientRect();
  if (!r.width) return { touch: false };
  const px = (petGame.x - r.left) * (32 / r.width), py = (petGame.y - r.top) * (36 / r.height);
  const dx = px - ARM_SX, dy = py - ARM_SY, d = Math.hypot(dx, dy) || 1;
  const L = len != null ? len : Math.min(d, ARM_MAX);
  const ex = ARM_SX + dx / d * L, ey = ARM_SY + dy / d * L;
  const g = pet.querySelector('.reacharm');
  g.querySelector('path').setAttribute('d', `M${ARM_SX} ${ARM_SY}L${ex.toFixed(2)} ${ey.toFixed(2)}`);
  const paw = g.querySelector('ellipse'); paw.setAttribute('cx', ex.toFixed(2)); paw.setAttribute('cy', ey.toFixed(2));
  return { touch: d <= ARM_MAX && py > 1, d, ex, ey, r };
}
/* got it: the paw closes on the pointer, the arm pulls back with the bamboo,
   then it eats */
function petGrab() {
  petGame.on = false;
  petGame.cool = performance.now() + 15000;   // let it eat in peace
  petMv.tx = petMv.x; petMv.queue = []; petMv.resume = null;
  petAct('grab', 1e9);
  const from = Math.min(ARM_MAX, petArm().d || ARM_MAX), t0 = performance.now(), MS = 260;
  (function pull(t) {
    const k = Math.min(1, (t - t0) / MS), e = 1 - Math.pow(1 - k, 3);
    const a = petArm(from + (6 - from) * e);   // the arm shortens toward its shoulder
    if (a.r) bambooEl.style.transform = `translate(${(a.r.left + a.ex * a.r.width / 32 - 6).toFixed(1)}px, ${(a.r.top + a.ey * a.r.height / 36 - 4).toFixed(1)}px)`;   // the bamboo stays in its paw
    if (k < 1) { requestAnimationFrame(pull); return; }
    bambooEl.hidden = true;
    petSeq([['munch', petRnd(5000, 7000)], ['burp', 1300], ['rubbelly', 2400]]);
  })(t0);
}
function petGameStep(now, lo, hi) {
  const act = pet.dataset.act;
  if (act === 'grab' || (act === 'tantrum' && now < petMv.until)) return;   // pulling it in / stamping its feet
  const nr = notch.getBoundingClientRect();
  const want = petGame.x - nr.left - pet.offsetWidth * 0.68;   // its reaching shoulder over the bamboo
  const tx = Math.min(hi, Math.max(lo, want));
  // lined up (or as close as the edge lets it): hang by one paw and stretch the other arm after the pointer
  if (Math.abs(petMv.x - tx) < (act === 'reach' ? 12 : 5)) {
    petMv.tx = petMv.x;
    if (act !== 'reach') { petAct('reach', 1e9); petGame.touchAt = 0; }
    const a = petArm();
    if (a.touch) {
      delete pet.dataset.strain; petGame.farSince = 0;
      if (!petGame.touchAt) petGame.touchAt = now;
      else if (now - petGame.touchAt > 200) petGrab();   // a moment's touch, then it closes its paw
      return;
    }
    petGame.touchAt = 0;
    pet.dataset.strain = '';   // stretched all the way and still short: straining
    if (!petGame.farSince) petGame.farSince = now;
    else if (now - petGame.farSince > 2000) {   // can't reach it: tantrum
      petGame.farSince = now + 1800;
      delete pet.dataset.strain;
      if (++petGame.tantrums > 3) { petGameEnd(true); return; }
      petAct('tantrum', 1800);
    }
    return;
  }
  delete pet.dataset.strain; petGame.touchAt = 0;
  petMv.tx = tx; petMv.speed = 42;
  pet.dataset.face = tx > petMv.x ? 'r' : 'l';
  if (act !== 'chase') petAct('chase', 1e9);
}
window.addEventListener('mousemove', (e) => {
  petGame.x = e.clientX; petGame.y = e.clientY;
  if (!petGameOk()) { petGameEnd(false); return; }
  const nr = notch.getBoundingClientRect(), below = e.clientY - nr.bottom;
  if (petGame.on) {
    bambooEl.style.transform = `translate(${e.clientX + 4}px, ${e.clientY + 8}px)`;
    // went away, or up onto the notch: game over (it sulks if it never got it)
    if (below < -4 || below > 240 || e.clientX < nr.left - 200 || e.clientX > nr.right + 200) petGameEnd(true);
    return;
  }
  const pr = pet.getBoundingClientRect();
  const near = below > 0 && below < 70 && Math.abs(e.clientX - (pr.left + pr.width / 2)) < 60;
  if (!near || performance.now() < petGame.cool || pet.dataset.pose !== 'hang' || PET_BUSY.includes(pet.dataset.act)) {
    clearTimeout(petGame.armT); petGame.armT = 0; return;
  }
  if (!petGame.armT) petGame.armT = setTimeout(petGameStart, 700);
}, { passive: true });
document.addEventListener('mouseleave', () => petGameEnd(true));
let petPrevCls = new Set(notch.classList);
new MutationObserver(() => {
  const now = new Set(notch.classList);
  if (pet) {
    if (now.has('open') !== petPrevCls.has('open')) petReact('ride');   // opening / closing: it holds on
    for (const c of now) {
      if (petPrevCls.has(c) || c === 'open') continue;
      const k = PET_REACT[c] || (c.startsWith('sw-') ? PET_REACT[c] : null);
      if (k) { petReact(k); break; }   // one reaction per change
    }
  }
  petPrevCls = now;
}).observe(notch, { attributes: true, attributeFilter: ['class'] });
// good and bad news from the Activity center
api.activity.onShow((ev) => {
  if (!ev) return;
  if (ev.kind === 'ci') { if (ev.tone === 'ok') petFeel('party', 4000); else if (ev.tone === 'bad') petFeel('panic', 8000); }
  else if (ev.kind === 'servers' && ev.tone === 'bad') petFeel('panic', 8000);
});
new ResizeObserver(notchRect).observe(notch);
const FX = { level: (v) => (notchRect(), api.fx.level(v)), pulse: (v) => (notchRect(), api.fx.pulse(v)) };   // drawn by the overlay window (renderer/fx.html)
const proxCalm = () => FX.level(0);
let proxSpent = false;          // after a handshake the light stays off until the phone has moved away again
let airdropT = 0;               // drops the AirDrop gather if a transfer never completes
/* one burst at a time: a new trigger while one is playing (~3.3s with the sound) would restart it half-way */
let proxBurstAt = -1e9;
const proxBurst = () => { const t = performance.now(); if (t - proxBurstAt < 3600) return false; proxBurstAt = t; FX.pulse(1); return true; };
/* the gathering light only starts in the last stretch of the approach (roughly arm's length → touching) */
const proxGather = (level) => Math.min(1, Math.max(0, (level - 0.56) / 0.44));
/* something arrived from a phone while the notch is closed: "[photo] iPhone · Received 2 photos" on the closed notch.
   Opening the notch while it shows goes straight to the Shelf, where the new items are. */
let rcvT = 0, rcvPending = false;
const clearRcv = () => { clearTimeout(rcvT); notch.classList.remove('rcv-alert'); };
async function recvAlert(paths, from, count) {
  const list = (paths || []).filter(Boolean);
  if (!list.length || notch.classList.contains('open')) return;
  const imgs = list.filter((p) => /\.(jpe?g|png|heic|heif|gif|webp|tiff?)$/i.test(p));
  // count: more than 20 arrived as one folder (src/shelfgroup.js); say how many, not "1 item"
  const what = count > list.length ? plural(count, from === 'iPhone' ? 'photo' : 'item') : imgs.length === list.length ? plural(list.length, 'photo') : plural(list.length, 'item');
  $('#miniRcv b').textContent = from;
  $('#miniRcvT').textContent = `Received ${what}`;
  $('#miniRcv').title = list.map(baseName).join('\n');
  const pic = $('#miniRcvImg'); pic.removeAttribute('src'); notch.classList.remove('rcv-pic');
  rcvPending = true;
  notch.classList.remove('rcv-alert'); void notch.offsetWidth;   // replay the entrance if one is already showing
  notch.classList.add('rcv-alert');
  clearTimeout(rcvT); rcvT = setTimeout(clearRcv, 7000);
  const info = await api.shelf.info([list[list.length - 1]]).catch(() => []);
  if (info[0] && info[0].thumb && info[0].icon && notch.classList.contains('rcv-alert')) { pic.src = info[0].icon; notch.classList.add('rcv-pic'); }
}
new MutationObserver(() => {
  if (!notch.classList.contains('open')) return;
  if (rcvPending) { rcvPending = false; const was = notch.classList.contains('rcv-alert'); clearRcv(); if (was && tabOn('shelf')) showTab('shelf'); }
}).observe(notch, { attributes: true, attributeFilter: ['class'] });
api.prox.onEvent((ev) => {
  if (ev.type === 'near') proxLive = proxArmed;            // only the window showing the Shelf takes part
  // always-on touches (ev.always) and AirDrop events are sent only to the notch that should play them, Shelf open or not
  if (!proxArmed && !proxLive && !ev.always && !String(ev.type).startsWith('airdrop')) return;
  switch (ev.type) {
    case 'armed': if (ev.on && ev.ok === false) proxMsg(ev.reason, 'Proximity sharing is unavailable', 6000); break;
    case 'level': notch.style.setProperty('--prox', ev.level); if (!proxLive && !proxSpent && performance.now() - proxBurstAt > 3600) FX.level(proxGather(ev.level)); break;   // light gathers as the phone closes in
    // an iPhone nearby has its AirDrop share sheet open (it is about to send something): only then does the light react
    case 'ready':
      if (!ev.on) proxMsg();
      else if (ev.via === 'clipboard') proxMsg('Photo copied on your iPhone', 'Touch the iPhone to this Mac', 8000);
      else proxMsg('AirDrop is open on an iPhone nearby', 'Touch it to this Mac', 6000);
      break;
    // a picture copied on the iPhone, fetched when it touched the Mac
    case 'clipfile':
      shelfPending(false);
      addToShelf(ev.paths || [ev.path]);
      recvAlert(ev.paths || [ev.path], 'iPhone', ev.count);
      { const n = ev.count || (ev.paths || [ev.path]).length; proxMsg(n > 1 ? `${n} photos received from your iPhone` : 'Photo received from your iPhone', ev.skipped ? 'Some could not be read (Full Disk Access)' : ev.folder ? 'Added to the Shelf as one folder' : 'Added to the Shelf', 4000); }
      break;
    case 'cliperror': shelfPending(false); proxMsg('Could not get the photo', ev.access ? 'NotchAll needs Full Disk Access (System Settings › Privacy & Security)' : ev.message, 8000); break;
    case 'far': proxSpent = false; if (!proxLive) { proxState(null); FX.level(0); } break;
    // AirDrop (no app needed): gather while a file is arriving, burst when the delivery is complete
    case 'airdrop-start':
      clearTimeout(airdropT);
      if (!proxLive) FX.level(0.85);
      airdropT = setTimeout(() => { if (!proxLive) FX.level(0); }, 60000);   // never completed (cancelled / declined)
      break;
    case 'airdrop-ask':                                     // a request arrived: the light plays now, before Accept
      clearTimeout(airdropT);
      proxSpent = true;                                     // a phone still lying close doesn't re-gather the light
      // the touch that started this share already played it: don't play it a second time for the same share
      if (performance.now() - proxBurstAt > 30000) proxBurst();
      proxMsg('AirDrop', 'Accept it to add the files to the Shelf', 5000);
      break;
    case 'airdrop':
      clearTimeout(airdropT);
      addToShelf(ev.paths);
      recvAlert(ev.paths, 'AirDrop', ev.count);
      if (ev.burst !== false) proxBurst();
      proxMsg(`Received ${plural(ev.count || ev.paths.length, 'item')} by AirDrop`, ev.folder ? 'Added to the Shelf as one folder' : 'Added to the Shelf', 4000);
      break;
    case 'near':
      if (ev.any) {
        proxLive = false;
        // touching: the full animation, like before (again once the phone has moved away and comes back)
        proxSpent = true;
        proxBurst();
        // iOS only sends after a tap on the receiver: the Mac can't take the photo by itself
        if (ev.via === 'clipboard') { shelfPending(true, ev.items || 1); proxMsg('iPhone connected', ev.items > 1 ? `Getting the ${ev.items} photos you copied…` : 'Getting the photo you copied…', 10000); }   // it lands by itself ('clipfile')
        else if (!ev.always) proxMsg('iPhone connected', ev.macName ? `Now tap “${ev.macName}” in AirDrop` : 'Now tap this Mac in AirDrop', 10000);
        break;
      }
      proxState('near'); proxMsg('iPhone detected…', 'Keep it close for a moment');
      proxSpent = true; FX.pulse(1);                         // the handshake: the gathered light collapses, flashes and clears (once per touch)
      break;
    case 'hello':
      proxState('recv'); proxMsg(`Receiving ${plural(ev.count, 'item')} from ${ev.name}…`);
      break;
    case 'file':
      addToShelf([ev.path]);
      (recvAlert.got = recvAlert.got || []).push(ev.path);
      proxMsg(ev.expected ? `Received ${ev.count} of ${ev.expected}…` : `Received ${plural(ev.count, 'item')}…`);
      break;
    case 'done': recvAlert(recvAlert.got, ev.name || 'iPhone'); recvAlert.got = []; proxLive = false; proxCalm(); proxState('done');
      proxMsg(`Received ${plural(ev.count, 'item')}`, 'Saved to Downloads › NotchAll', 4000);
      setTimeout(() => notch.classList.remove('prox-done'), 4000); break;
    case 'error': proxLive = false; proxCalm(); proxState(null); proxMsg(ev.message, '', 6000); break;
  }
});

/* ================= Teleprompter =================
   Scroll: text moves past the reading line at a words-per-minute pace (speed × 140 wpm).
   Voice:  same pace, but only while the mic hears you; it eases to a stop when you go quiet.
   While running (or locked) the notch stays open and clicks outside it go to the app below. */
const prTab = $('#tab-prompter'), prStage = $('#prStage'), prText = $('#prText');
const PR_SIZES = [16, 20, 26], PR_WPM = 140, PR_MIN = 0.5, PR_MAX = 3;
const PR_WELCOME = `Welcome to Prompter. Keep your notes right under the camera, so you can read while looking straight at your audience.

Press Start and you get a three-second countdown. Then the text glides past the marker on the left. Just read the line next to it.

[Pause for a breath]

Use minus and plus to change the speed and the text size. Space pauses and resumes, the arrow keys nudge the text, and you can scroll with your trackpad at any time.

Switch to Voice and the script only moves while you're talking. Stop, and it waits for you.

Lock the notch to keep it open while you click around in other apps, and click the pencil to write or paste your own script. Good luck!`;

let pr = { scripts: [], cur: null, mode: 'scroll', speed: 1, size: 1, locked: false };
let prState = 'idle', prPos = 0, prRaf = 0, prLast = 0, prVel = 0, prCountT = 0, prWords = 0, prEditing = false;
let prH = 0, prReadY = 0, prLH = 28, prNoteErr = '', prNoteErrT = 0;
const prCur = () => pr.scripts.find((s) => s.id === pr.cur);
const prBusy = () => prState === 'running' || prState === 'countdown';
holds.prompter = () => pr.locked || prBusy();

function prLoad() {
  try { const d = JSON.parse(localStorage.getItem('prompter') || 'null'); if (d && Array.isArray(d.scripts)) pr = { ...pr, ...d }; } catch {}
  if (!pr.scripts.length) pr.scripts = [{ id: 'welcome', title: 'Welcome to Prompter', body: PR_WELCOME, pos: 0 }];
  if (!prCur()) pr.cur = pr.scripts[0].id;
  pr.speed = Math.min(PR_MAX, Math.max(PR_MIN, +pr.speed || 1));
  pr.size = Math.min(PR_SIZES.length - 1, Math.max(0, pr.size | 0));
}
let prSaveT;
const prSave = () => { clearTimeout(prSaveT); prSaveT = setTimeout(() => { try { localStorage.setItem('prompter', JSON.stringify(pr)); } catch {} }, 150); };
const prSavePos = () => { const s = prCur(); if (s) { s.pos = prState === 'done' ? 0 : Math.round(prPos); prSave(); } };

/* ---- text + geometry ---- */
function prRenderText() {
  const body = (prCur()?.body || '').trim();
  prWords = body ? body.replace(/\[[^\]\n]*\]/g, ' ').split(/\s+/).filter(Boolean).length : 0;
  prText.replaceChildren(...body.split(/\n\s*\n/).filter((t) => t.trim()).map((par) => {
    const p = document.createElement('p');
    par.trim().split(/(\[[^\]\n]*\])/).forEach((part) => {
      if (!part) return;
      if (/^\[.*\]$/.test(part)) p.append(Object.assign(document.createElement('span'), { className: 'cue', textContent: part }));
      else p.append(part);
    });
    return p;
  }));
  prLayout();
}
function prLayout(keepFrac) {
  if (!prStage.clientHeight) return;                       // tab hidden: measure when shown
  const frac = keepFrac && prMax() ? prPos / prMax() : null;
  prH = prStage.clientHeight; prLH = PR_SIZES[pr.size] * 1.4; prReadY = Math.round(prH * 0.3);
  prStage.style.setProperty('--read-y', prReadY + 'px');
  prStage.style.setProperty('--pr-fs', PR_SIZES[pr.size] + 'px');
  prStage.style.setProperty('--pr-lh', prLH + 'px');
  prText.style.paddingTop = prReadY + 'px';
  prText.style.paddingBottom = Math.max(0, prH - prReadY - prLH) + 'px';
  prSetPos(frac != null ? frac * prMax() : prPos);
}
const prMax = () => Math.max(0, prText.offsetHeight - prH);
function prPps() {   // px per second for the current speed, from the real words-per-line of this layout
  const lines = Math.max(1, (prText.offsetHeight - prH + prLH) / prLH);
  return (PR_WPM * pr.speed / 60) / Math.max(1, prWords / lines) * prLH;
}
function prSetPos(v) {
  if (!prH) { prPos = v; return; }
  const m = prMax();
  prPos = Math.max(0, Math.min(m, v));
  prText.style.transform = `translate3d(0, ${-prPos}px, 0)`;
  $('#prProgBar').style.width = (m ? (prPos / m) * 100 : 0) + '%';
  prUpdateNote();
}

/* ---- state machine: idle → countdown → running ⇄ paused → done ---- */
function prSetState(s) {
  const was = prBusy();
  prState = s; prTab.dataset.state = s;
  const busy = prBusy();
  prompterBusy = busy;
  prTab.classList.toggle('busy', busy);
  $('#prStartTxt').textContent = { idle: 'Start', countdown: 'Cancel', running: 'Pause', paused: 'Resume', done: 'Restart' }[s];
  const empty = !prWords;
  $('#prIdleT1').textContent = empty ? 'This script is empty' : s === 'done' ? "That's a wrap" : 'Press Start and read along';
  $('#prIdleT2').textContent = empty ? 'Click the pencil to write or paste your script.'
    : s === 'done' ? 'Press Restart to go again from the top.'
    : pr.mode === 'voice' ? 'It scrolls while you speak and waits when you stop. 3-second countdown first.'
    : 'A 3-second countdown gives you time to get ready.';
  if (was !== busy) holdChanged();
  prUpdateNote();
}
async function prStart() {
  if (prBusy()) return;
  if (!prWords) return prEdit(true);
  if (prState === 'done') prSetPos(0);
  if (LIM && pr.mode === 'voice') { pr.mode = 'scroll'; prSave(); prRenderControls(); proNote('Voice mode is part of Pro: this script scrolls at a steady speed.'); }
  if (pr.mode === 'voice' && !(await voiceStart())) return;
  prSetState('countdown');
  let n = 3;
  const show = () => { const el = $('#prCount span'); el.textContent = n; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; };
  show();
  prCountT = setInterval(() => { if (--n > 0) show(); else { clearInterval(prCountT); prRun(); } }, 1000);
}
function prRun() {
  prSetState('running');
  prVel = 0; prLast = performance.now();
  cancelAnimationFrame(prRaf); prRaf = requestAnimationFrame(prTick);
}
function prTick(t) {
  if (prState !== 'running') return;
  const dt = Math.min(0.1, (t - prLast) / 1000); prLast = t;
  let v = prPps();
  if (pr.mode === 'voice') { const target = voice.speaking ? v : 0; prVel += (target - prVel) * Math.min(1, dt * (target ? 5 : 8)); v = prVel; }
  prSetPos(prPos + v * dt);
  if (prPos >= prMax() - 0.5) return prFinish();
  prRaf = requestAnimationFrame(prTick);
}
function prPause() {
  clearInterval(prCountT); cancelAnimationFrame(prRaf); voiceStop();
  prSetState(prPos > 0 ? 'paused' : 'idle');
  prSavePos();
}
function prFinish() {
  cancelAnimationFrame(prRaf); voiceStop();
  prSetState('done');
  const s = prCur(); if (s) { s.pos = 0; prSave(); }
}
function prToggle() { prBusy() ? prPause() : prStart(); }
function prRewind() {
  prSetPos(0); prSavePos();
  if (!prBusy()) prSetState('idle');
}
function prNudge(dy) {
  prSetPos(prPos + dy);
  if (prState === 'idle' || prState === 'done') prSetState(prPos > 0 ? 'paused' : 'idle');
  if (!prBusy()) prSavePos();
}

/* ---- footer note: time left / errors ---- */
function prUpdateNote() {
  const el = $('#prNote');
  let txt = '';
  if (prNoteErr && Date.now() < prNoteErrT) txt = prNoteErr;
  else if (prWords && (prBusy() || prState === 'paused')) {
    const left = Math.max(0, (prMax() - prPos) / prPps());
    txt = `${Math.floor(left / 60)}:${String(Math.round(left % 60)).padStart(2, '0')} left`;
  } else if (prWords && prState === 'idle') {
    const mins = prWords / (PR_WPM * pr.speed);
    txt = `${prWords} words · ${mins < 1 ? 'under 1 min' : `~${Math.round(mins)} min`}`;
  }
  if (el.textContent !== txt) el.textContent = txt;
  el.classList.toggle('err', !!(prNoteErr && Date.now() < prNoteErrT));
}
function prError(msg) { prNoteErr = msg; prNoteErrT = Date.now() + 5000; prUpdateNote(); setTimeout(prUpdateNote, 5100); }

/* ---- voice mode: mic level → "speaking" (adaptive noise floor + short hangover) ---- */
const voice = { on: false };
async function voiceStart() {
  try {
    if (api.mic && !(await api.mic())) throw new Error('denied');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const ctx = new AudioContext(), an = ctx.createAnalyser();
    an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    Object.assign(voice, { on: true, stream, ctx, an, buf: new Float32Array(an.fftSize), floor: 0.004, lastLoud: -1e9, speaking: false, level: 0 });
    const loop = (t) => { if (!voice.on) return; voiceSample(t); voice.raf = requestAnimationFrame(loop); };
    voice.raf = requestAnimationFrame(loop);
    return true;
  } catch (e) {
    prError(e.message === 'denied' ? 'Microphone blocked: allow it in System Settings › Privacy' : 'No microphone available');
    return false;
  }
}
function voiceSample(t) {
  const { an, buf } = voice;
  an.getFloatTimeDomainData(buf);
  let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  // floor drops fast to quiet levels, creeps up slowly so continuous speech isn't learned as "noise"
  voice.floor = rms < voice.floor ? voice.floor * 0.9 + rms * 0.1 : voice.floor * 0.9995 + rms * 0.0005;
  voice.floor = Math.min(0.05, Math.max(0.002, voice.floor));
  if (rms > Math.max(voice.floor * 3, 0.01)) voice.lastLoud = t;
  const speaking = t - voice.lastLoud < 500;
  voice.level += (Math.min(1, rms / Math.max(voice.floor * 10, 0.04)) - voice.level) * 0.35;
  prStage.style.setProperty('--lvl', voice.level.toFixed(3));
  if (speaking !== voice.speaking) {
    voice.speaking = speaking;
    prTab.classList.toggle('speaking', speaking);
    $('#prVoiceTxt').textContent = speaking ? 'Listening' : 'Speak to scroll';
  }
}
function voiceStop() {
  if (!voice.on) return;
  voice.on = false; voice.speaking = false;
  cancelAnimationFrame(voice.raf);
  voice.stream.getTracks().forEach((t) => t.stop());
  voice.ctx.close().catch(() => {});
  prTab.classList.remove('speaking');
  $('#prVoiceTxt').textContent = 'Speak to scroll';
}

/* ---- controls ---- */
function prRenderControls() {
  $('#prScriptName').textContent = prCur()?.title || 'Untitled script';
  document.querySelectorAll('#prMode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === pr.mode));
  prTab.dataset.mode = pr.mode;
  $('#prLock').classList.toggle('on', pr.locked);
  $('#prLock').title = pr.locked ? 'Unlock: let the notch close again' : 'Lock: keep the notch open while you use other apps';
  $('#prSpeed').textContent = pr.speed.toFixed(1) + '×';
  $('#prSize').textContent = `${pr.size + 1}/${PR_SIZES.length}`;
  $('#prSlower').disabled = pr.speed <= PR_MIN; $('#prFaster').disabled = pr.speed >= PR_MAX;
  $('#prSmaller').disabled = pr.size <= 0; $('#prBigger').disabled = pr.size >= PR_SIZES.length - 1;
}
function prSpeed(d) { pr.speed = Math.round(Math.min(PR_MAX, Math.max(PR_MIN, pr.speed + d)) * 10) / 10; prSave(); prRenderControls(); prUpdateNote(); }
function prSize(d) { pr.size = Math.min(PR_SIZES.length - 1, Math.max(0, pr.size + d)); prSave(); prRenderControls(); prLayout(true); if (typeof cvRender === 'function') cvRender(); }
const prOn = (sel, fn) => $(sel).addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
prOn('#prStart', prToggle);
prOn('#prIdlePlay', prStart);
prOn('#prRewind', prRewind);
prOn('#prSlower', () => prSpeed(-0.1));
prOn('#prFaster', () => prSpeed(0.1));
prOn('#prSmaller', () => prSize(-1));
prOn('#prBigger', () => prSize(1));
prOn('#prLock', () => { pr.locked = !pr.locked; prSave(); prRenderControls(); holdChanged(); });
document.querySelectorAll('#prMode button').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  if (pr.mode === b.dataset.mode) return;
  if (LIM && b.dataset.mode === 'voice') { proNote('Voice mode, where the script follows your voice, is part of Pro.'); return; }
  if (prBusy()) prPause();
  pr.mode = b.dataset.mode; prSave(); prRenderControls(); prSetState(prState);
}));
// trackpad / wheel moves the text any time
prStage.addEventListener('wheel', (e) => { if (prEditing) return; e.preventDefault(); prNudge(e.deltaY); }, { passive: false });
prStage.addEventListener('dblclick', (e) => { if (!prEditing && !e.target.closest('#prIdle')) prEdit(true); });

/* ---- script picker ---- */
function prMenu(open) {
  const m = $('#prMenu');
  if (!open) { m.hidden = true; return; }
  const row = (label, sub, cls, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls;
    b.append(Object.assign(document.createElement('span'), { className: 't', textContent: label }));
    if (sub) b.append(Object.assign(document.createElement('span'), { className: 's', textContent: sub }));
    b.addEventListener('click', (e) => { e.stopPropagation(); prMenu(false); fn(); });
    return b;
  };
  const words = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
  m.replaceChildren(
    ...pr.scripts.map((s) => row(s.title || 'Untitled script', `${words(s.body)} words`, s.id === pr.cur ? 'cur' : '', () => prSelect(s.id))),
    document.createElement('hr'),
    row('New script', '', 'new', prNew)
  );
  m.hidden = false;
}
prOn('#prScriptBtn', () => prMenu($('#prMenu').hidden));
document.addEventListener('mousedown', (e) => { if (!e.target.closest('#prPick')) prMenu(false); });
function prSelect(id) {
  if (prBusy()) prPause(); else prSavePos();
  if (prEditing) prEdit(false);
  pr.cur = id; prSave();
  prPos = prCur()?.pos || 0;
  prRenderControls(); prRenderText();
  prSetState(prPos > 0 ? 'paused' : 'idle');
}
function prNew() {
  if (LIM && pr.scripts.length >= LIM.scripts) { proNote(`Free keeps ${LIM.scripts === 1 ? 'one script' : LIM.scripts + ' scripts'}. Pro keeps as many as you like.`); return; }
  const s = { id: Date.now().toString(36), title: 'Untitled script', body: '', pos: 0 };
  pr.scripts.push(s);
  prSelect(s.id);
  prEdit(true, true);
}

/* ---- editor ---- */
function prEdStats() {
  const n = $('#prBody').value.trim() ? $('#prBody').value.trim().split(/\s+/).length : 0;
  const mins = n / (PR_WPM * pr.speed);
  $('#prWords').textContent = n ? `${n} words · ${mins < 1 ? 'under 1 min' : `~${Math.round(mins)} min`} at ${pr.speed.toFixed(1)}×` : '';
}
function prEdit(on, focusTitle) {
  const s = prCur(); if (!s) return;
  if (on) {
    if (prBusy()) prPause();
    prEditing = true;
    $('#prTitle').value = s.title; $('#prBody').value = s.body;
    $('#prEditor').hidden = false; prTab.classList.add('editing');
    prResetDelete(); prEdStats();
    setTimeout(() => { const el = focusTitle ? $('#prTitle') : $('#prBody'); el.focus(); focusTitle && el.select(); }, 60);
  } else {
    prEditing = false;
    s.title = $('#prTitle').value.trim() || 'Untitled script';
    $('#prEditor').hidden = true; prTab.classList.remove('editing');
    prSave(); prRenderControls(); prRenderText();
    if (!(prPos > 0 && prPos < prMax())) prSetPos(0);
    prSetState(prPos > 0 ? 'paused' : 'idle');
  }
}
$('#prTitle').addEventListener('input', (e) => { prCur().title = e.target.value; $('#prScriptName').textContent = e.target.value || 'Untitled script'; prSave(); });
$('#prBody').addEventListener('input', (e) => { prCur().body = e.target.value; prSave(); prEdStats(); });
$('#prEditor').addEventListener('submit', (e) => { e.preventDefault(); prEdit(false); });
prOn('#prEditBtn', () => prEdit(!prEditing));
let prDelT;
function prResetDelete() { clearTimeout(prDelT); $('#prDelete').classList.remove('confirm'); $('#prDelete').textContent = 'Delete'; }
prOn('#prDelete', (e) => {
  const b = e.currentTarget;
  if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = 'Delete script?'; prDelT = setTimeout(prResetDelete, 2500); return; }
  pr.scripts = pr.scripts.filter((s) => s.id !== pr.cur);
  if (!pr.scripts.length) pr.scripts.push({ id: Date.now().toString(36), title: 'Untitled script', body: '', pos: 0 });
  prEditing = false; $('#prEditor').hidden = true; prTab.classList.remove('editing');
  prSelect(pr.scripts[0].id);
});

/* ---- keyboard (capture phase so Esc pauses before the notch-close handler sees it) ---- */
window.addEventListener('keydown', (e) => {
  if (!isOpen || !prTab.classList.contains('on')) return;
  if (prTab.classList.contains('coach')) return cvKey(e);
  if (prEditing) {
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); prEdit(false); }
    return;
  }
  if (e.target.closest('input, textarea')) return;
  const k = e.key;
  if (k === 'Escape') { if (prBusy()) prPause(); else if (!$('#prMenu').hidden) prMenu(false); else return; }
  else if (k === ' ') prToggle();
  else if (k === 'ArrowDown') prNudge(prLH);
  else if (k === 'ArrowUp') prNudge(-prLH);
  else if (k === '+' || k === '=') prSpeed(0.1);
  else if (k === '-' || k === '_') prSpeed(-0.1);
  else if (k === 'r' || k === 'R' || k === 'Home') prRewind();
  else return;
  e.preventDefault();
}, true);

/* ---- lifecycle ---- */
// measure once the tab is visible; pause if you switch away mid-read
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.tab === 'prompter') requestAnimationFrame(() => prLayout());
  else if (prBusy()) prPause();
}));
new ResizeObserver(() => prLayout(true)).observe(prStage);
// other displays edited the scripts
window.addEventListener('storage', (e) => {
  if (e.key !== 'prompter' || prEditing || prBusy()) return;
  try {
    const d = JSON.parse(e.newValue || 'null'); if (!d || !Array.isArray(d.scripts)) return;
    pr.scripts = d.scripts; if (!prCur()) pr.cur = pr.scripts[0]?.id;
    prRenderControls(); prRenderText(); prSetState(prState);
  } catch {}
});
window.addEventListener('beforeunload', () => { prSavePos(); try { localStorage.setItem('prompter', JSON.stringify(pr)); } catch {} });

/* ================= Prompter coach: Interview / Practice =================
   Interview: the other side of a call is transcribed live; when they finish, Claude writes your answer and it
              streams in here to read aloud (it scrolls while you speak).
   Practice:  Claude interviews you out loud; you answer into the mic; feedback and the next question show here.
   The work happens in the main process (src/interview.js), through your own Claude Code login. */
const CV_KINDS = { script: 'Script', interview: 'Interview', practice: 'Practice' };
const cvText = $('#cvText'), cvView = $('#cvView');
const cv = { kind: 'script', running: false, mode: null, status: 'idle', speaking: false, awaiting: false, error: '', callHeard: false, noCall: false, noCallT: 0,
  lastTalk: 0, shownAt: 0, waiting: -1, asked: {}, turn: 0,
  items: [], idx: -1, profile: null, talkUntil: 0, raf: 0, last: 0 };
try { const k = localStorage.getItem('prKind'); if (CV_KINDS[k]) cv.kind = k; } catch {}
const cvEsc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cvEditing = () => prTab.classList.contains('cv-editing');
holds.coach = () => cv.running || cvEditing();   // keep the notch up while listening or editing (clicks outside go through)

function cvSetKind(k) {
  if (!CV_KINDS[k] || k === cv.kind) return;
  if (cv.running) { cv.error = 'Stop first to switch modes'; cvRender(); return; }
  if (k !== 'script' && prBusy()) prPause();
  cvEdit(false);
  cv.kind = k; cv.error = '';
  try { localStorage.setItem('prKind', k); } catch {}
  cvRender();
  if (k === 'script') requestAnimationFrame(() => prLayout());
}
function cvMenu(open) {
  const m = $('#prKindMenu'); m.hidden = !open;
  if (open) m.querySelectorAll('button').forEach((b) => b.classList.toggle('cur', b.dataset.kind === cv.kind));
}
$('#prKindBtn').addEventListener('click', (e) => { e.stopPropagation(); cvMenu($('#prKindMenu').hidden); });
$('#prKindMenu').addEventListener('click', (e) => { const b = e.target.closest('button[data-kind]'); if (b) { cvMenu(false); cvSetKind(b.dataset.kind); } });
document.addEventListener('click', (e) => { if (!e.target.closest('#prKindPick')) cvMenu(false); });

function cvStatusText() {
  if (cv.error) return cv.error;
  if (cv.limitWarn && (!cv.running || cv.status === 'listening')) return cv.limitWarn;   // near / at the seat's limit
  if (!cv.running) return '';
  if (cv.status === 'starting') return 'Starting…';
  if (cv.mode === 'interview') return cv.status === 'thinking' ? 'Writing your answer…'
    : cv.noCall ? keyLabel('No call sound yet: is the call playing on this Mac?') : 'Listening to the call';
  if (cv.speaking) return 'Asking… (start talking to answer)';
  if (cv.awaiting) return cvVoiceOn() ? 'You\'re speaking…' : cv.youSaid ? 'Pause to send, or keep going' : 'Your turn: answer out loud';
  return 'Interviewer is thinking…';
}
/* practice: is your voice on right now (the mic meter, with a short hangover so it doesn't flicker between words) */
const cvVoiceOn = () => cv.mode === 'practice' && cv.awaiting && performance.now() - (cv.voiceAt || 0) < 450;
let cvVoiceWas = null;
function cvVoiceTick(force) {
  if (!cv.running || cv.mode !== 'practice') return;
  const on = cvVoiceOn(), st = $('#cvStatus');
  st.style.setProperty('--cv-lvl', on ? Math.min(1, (cv.micLevel || 0) * 4).toFixed(2) : 0);
  const key = `${on}|${cv.youSaid}|${cv.awaiting}|${cv.speaking}`;
  if (!force && key === cvVoiceWas) return;
  cvVoiceWas = key;
  st.classList.toggle('voice', on);
  if (!cv.error) { $('#cvStatusTxt').textContent = cvStatusText(); st.title = cvStatusText(); }
}
function cvRender() {
  const coach = cv.kind !== 'script';
  prTab.classList.toggle('coach', coach);
  prTab.classList.toggle('cv-running', cv.running);
  $('#prKindName').textContent = CV_KINDS[cv.kind];
  if (!coach) return;
  $('#cvStage').style.setProperty('--pr-fs', PR_SIZES[pr.size] + 'px');
  $('#cvSmaller').disabled = pr.size <= 0; $('#cvBigger').disabled = pr.size >= PR_SIZES.length - 1;
  const p = cv.profile, empty = !p || !(p.role || p.jd || p.about || (p.files && p.files.length));
  $('#cvProfileName').textContent = empty ? 'Add your profile' : (p.role || 'Your profile');
  $('#cvProfileBtn').disabled = cv.running;
  const interview = cv.kind === 'interview';
  $('#cvIdleT1').textContent = interview ? 'Live interview answers' : 'Practice interview';
  $('#cvIdleT2').textContent = empty ? 'First add your résumé and the job description (the person icon), so the answers are about you.'
    : interview ? 'Start when the call begins. When the interviewer finishes a question, your answer appears here to read aloud.'
    : 'Claude plays the interviewer and asks out loud. Answer into your mic to get feedback and the next question.';
  $('#cvStartTxt').textContent = cv.running ? 'Stop' : 'Start';
  $('#cvStatus').dataset.st = cv.error ? 'error' : cv.limitWarn && (!cv.running || cv.status === 'listening') ? 'warn' : !cv.running ? 'idle' : cv.speaking ? 'asking'
    : cv.status === 'thinking' || (cv.mode === 'practice' && !cv.awaiting) ? 'thinking' : 'listening';
  $('#cvStatusTxt').textContent = cvStatusText();
  $('#cvStatus').title = cvStatusText();   // the full text when it's cut short
  const now = $('#cvNow');
  now.textContent = !cv.running ? '' : cv.mode === 'interview' ? 'Answer now' : cv.speaking ? 'Skip' : cv.awaiting ? 'Done answering' : '';
  now.title = keyLabel(cv.mode === 'interview' ? "Answer what's been said so far (Enter, or ⌃⌥Space from any app)" : cv.speaking ? 'Stop reading the question out' : 'Send your answer now (Enter, or ⌃⌥Space from any app)');
  $('#cvPrev').disabled = cv.idx <= 0; $('#cvNext').disabled = cv.idx >= cv.items.length - 1 && cv.waiting < 0;
  cvRenderItem(true);
}
/* an answer may start with a clarifying question for you to ask: "ASK: …" on its first line */
function cvParts(text) {
  const m = /^\s*ASK:\s*(.*?)(?:\n+|$)([\s\S]*)$/i.exec(text || '');
  return m ? { ask: m[1].trim(), answer: m[2].trim() } : { ask: '', answer: text || '' };
}
let cvDrawn = '';
/* the shown card's text grew: update it in place (no redraw = no blink); redraw only when "Ask first" or the
   question line changes */
function cvGrow(it) {
  const p = cvParts(it.text), a = cvText.querySelector('.cv-a'), ask = cvText.querySelector('.cv-ask span'), q = cvText.querySelector('.cv-q');
  if (a && !!p.ask === !!ask && (!!q === !!it.q)) {
    a.textContent = p.answer; if (ask) ask.textContent = p.ask; if (q && q.textContent !== it.q) q.textContent = it.q;
    cvDrawn = `${cv.idx}|${cv.running}|${cv.mode}|${it.id || ''}${it.text.length}`;
  } else cvRenderItem(true);
}   // what's on screen now: redraw only when it changes (a redraw mid-read looks like a blink)
function cvRenderItem(keepScroll) {
  const it = cv.items[cv.idx];
  const key = `${cv.idx}|${cv.running}|${cv.mode}|${it ? (it.id || '') + (it.text || it.question || '').length : ''}`;
  if (keepScroll && key === cvDrawn) return;
  cvDrawn = key;
  let html = '';
  if (!it) html = cv.running ? `<div class="cv-empty">${cv.mode === 'interview' ? 'Waiting for the first question…' : 'The interviewer is about to start…'}</div>` : '';
  else if (it.kind === 'answer') {
    const p = cvParts(it.text);
    html = (it.q ? `<div class="cv-q">${cvEsc(it.q)}</div>` : '')
      + (p.ask ? `<div class="cv-ask"><b>Ask first</b><span>${cvEsc(p.ask)}</span></div>` : '')
      + `<span class="cv-a">${cvEsc(p.answer)}</span>`;
  }
  else html = (it.feedback ? `<div class="cv-fb">${cvEsc(it.feedback)}</div>` : '') + cvEsc(it.question);
  cvText.innerHTML = html;
  if (!keepScroll) cvView.scrollTop = 0;
}
function cvShow(i) {
  cv.idx = Math.max(0, Math.min(cv.items.length - 1, i));
  if (cv.waiting >= 0 && cv.idx >= cv.waiting) cv.waiting = -1;
  cv.shownAt = performance.now();
  cvRender(); cvRenderItem(false);
  $('#cvNext').classList.toggle('new', cv.waiting >= 0);
}
/* A new answer while you're reading the current one out loud would jump the text under your eyes. If you've spoken
   since the current answer appeared, the new one waits (› glows) until you've been quiet for 3 s or press →. */
const cvReading = () => !!cv.items[cv.idx] && cv.lastTalk > cv.shownAt;
function cvOffer(i) {
  if (!cvReading()) return cvShow(i);
  cv.waiting = i; $('#cvNext').classList.add('new'); $('#cvNext').disabled = false;
}
function cvHeard(who, text) {
  $('#cvHeard').innerHTML = text ? `<bdi><b>${who === 'them' ? 'Interviewer' : 'You'}</b>${cvEsc(text)}</bdi>` : '';
}

/* reading aloud: while your mic hears you, the answer scrolls up gently (about a line every 1.6 s) */
function cvScrollLoop(t) {
  const dt = Math.min(0.1, (t - (cv.last || t)) / 1000); cv.last = t;
  if (cv.running && performance.now() < cv.talkUntil && cv.items[cv.idx] && cv.items[cv.idx].kind === 'answer') {
    // a step is well under a pixel, and scrollTop drops fractions on some displays, so keep the exact position here.
    // Re-read it when it drifts: you scrolled, a new answer reset it, or it hit the bottom.
    if (cv.scrollY == null || Math.abs(cvView.scrollTop - cv.scrollY) > 2) cv.scrollY = cvView.scrollTop;
    cv.scrollY += dt * (PR_SIZES[pr.size] * 1.4) / 1.6;
    cvView.scrollTop = cv.scrollY;
  }
  if (cv.waiting >= 0 && performance.now() - cv.lastTalk > (S.coachHold || 3) * 1000) cvShow(cv.waiting);   // Settings › Prompter coach
  cvVoiceTick();
  cv.raf = cv.running ? requestAnimationFrame(cvScrollLoop) : 0;
}

api.coach.onEvent((ev) => {
  switch (ev.type) {
    case 'state': {
      const was = cv.running;
      cv.running = !!ev.mode; cv.mode = ev.mode; cv.status = ev.status;
      if ('speaking' in ev) cv.speaking = ev.speaking;
      if ('awaiting' in ev) { if (ev.awaiting && !cv.awaiting) cv.youSaid = false; cv.awaiting = ev.awaiting; }
      if (cv.mode === 'practice' && ev.status === 'thinking') cv.awaiting = false;
      if (!cv.running) { cv.speaking = cv.awaiting = false; cvHeard('', ''); }
      coachBusy = cv.running;
      if (cv.running && !was) {
        cv.items = []; cv.idx = -1; cv.waiting = -1; cv.asked = {}; cv.lastTalk = 0; cvHeard('', ''); $('#cvNext').classList.remove('new');
        if (!cv.raf) cv.raf = requestAnimationFrame(cvScrollLoop);
        // the call's sound never arrives when macOS refuses system-audio access (it hands over silence, no error)
        cv.callHeard = false; cv.noCall = false; clearTimeout(cv.noCallT);
        if (cv.mode === 'interview') cv.noCallT = setTimeout(() => { if (cv.running && !cv.callHeard) { cv.noCall = true; cvRender(); } }, 10000);
      }
      if (!cv.running) { clearTimeout(cv.noCallT); cv.noCall = false; }
      if (was !== cv.running) holdChanged();
      cvRender();
      break;
    }
    case 'heard': cvHeard(ev.who, ev.done ? '' : ev.text); if (ev.who === 'you') { cv.youSaid = !ev.done && !!ev.text; cvVoiceTick(true); } break;
    case 'question': {   // the interviewer finished: the answer appears once its first real words arrive
      // the interviewer kept going (same turn): this answer joins the last card as a new paragraph
      const last = cv.items[cv.items.length - 1];
      cv.asked[ev.id] = { q: ev.text, into: ev.cont && last && last.kind === 'answer' && last.turn === cv.turn ? last : null };
      if (!ev.cont) cv.turn++;
      cvHeard('', '');
      break;
    }
    case 'answer': {
      const text = /^[\s—–-]*$/.test(ev.text || '') ? '' : ev.text;
      const asked = cv.asked[ev.id] || {};
      if (asked.into && !ev.skip && text) {        // continuation of the same turn: grow that card
        const it = asked.into;
        if (!it.parts) it.parts = [[it.id, it.text]];
        let part = it.parts.find((p) => p[0] === ev.id);
        if (!part) { it.parts.push(part = [ev.id, '']); it.q = `${it.q} … ${asked.q}`; }
        part[1] = text;
        it.text = it.parts.map((p) => p[1]).filter(Boolean).join('\n\n');
        const i = cv.items.indexOf(it);
        if (i === cv.idx) cvGrow(it); else if (cv.waiting < 0) cvOffer(i);
        if (ev.done) delete cv.asked[ev.id];
        break;
      }
      let i = cv.items.findIndex((x) => x.id === ev.id || (x.parts && x.parts.some((p) => p[0] === ev.id)));
      if (i < 0) {
        if (ev.skip || !text) { if (ev.done) delete cv.asked[ev.id]; break; }   // small talk, or nothing yet: nothing to show
        cv.items.push({ id: ev.id, kind: 'answer', q: asked.q || ev.q || '', text, turn: cv.turn });
        delete cv.asked[ev.id];
        cvOffer(i = cv.items.length - 1);
        break;
      }
      if (cv.items[i].parts) {                      // a part of a merged card (its first answer finishing)
        const part = cv.items[i].parts.find((p) => p[0] === ev.id); if (part && text) part[1] = text;
        cv.items[i].text = cv.items[i].parts.map((p) => p[1]).filter(Boolean).join('\n\n');
        if (i === cv.idx) cvGrow(cv.items[i]);
        break;
      }
      cv.items[i].text = text;
      if (i === cv.idx) cvGrow(cv.items[i]);
      if (ev.done) { $('#cvPrev').disabled = cv.idx <= 0; }
      break;
    }
    case 'turn': cv.items.push({ kind: 'turn', feedback: ev.feedback, question: ev.question }); cvShow(cv.items.length - 1); break;
    case 'level':
      if (ev.mic > 0.05) { cv.talkUntil = performance.now() + 450; cv.lastTalk = performance.now(); }
      if (cv.mode === 'practice') { cv.micLevel = ev.mic || 0; if (ev.mic > 0.05) cv.voiceAt = performance.now(); }
      if (ev.call > 0.01 && !cv.callHeard) { cv.callHeard = true; if (cv.noCall) { cv.noCall = false; cvRender(); } }
      break;
    case 'status': if (cv.running) $('#cvStatusTxt').textContent = ev.text; break;
    case 'usage': cvUsage(ev); break;
    case 'error': cv.error = ev.message; cvRender(); break;
  }
});

async function cvStartStop() {
  cv.error = '';
  if (cv.running) { await api.coach.stop(); return; }
  cvEdit(false);
  $('#cvStatus').dataset.st = 'idle'; $('#cvStatusTxt').textContent = 'Starting…';
  const r = await api.coach.start(cv.kind);
  if (!r || !r.ok) { cv.error = (r && r.error) || 'Could not start'; cvRender(); if (r && r.upgrade) proNote(r.error); }
}
$('#cvStart').addEventListener('click', cvStartStop);
$('#cvIdleStart').addEventListener('click', cvStartStop);
$('#cvNow').addEventListener('click', () => { if (cv.speaking) api.coach.skipSpeech(); else api.coach.now(); });
$('#cvPrev').addEventListener('click', () => cvShow(cv.idx - 1));
// ⌃⌥→ / ⌃⌥← from any app while the coach runs (main registers them)
api.coach.onNav((dir) => { if (!cv.items.length) return; if (dir === 'next') cvShow(cv.waiting >= 0 ? cv.waiting : cv.idx + 1); else cvShow(cv.idx - 1); });
$('#cvNext').addEventListener('click', () => cvShow(cv.waiting >= 0 ? cv.waiting : cv.idx + 1));
$('#cvSmaller').addEventListener('click', () => prSize(-1));
$('#cvBigger').addEventListener('click', () => prSize(1));

/* profile: role, job description, notes, files (résumé…) */
function cvRenderFiles(errors = []) {
  const files = (cv.profile && cv.profile.files) || [];
  $('#cvFiles').innerHTML = files.map((f) => `<span class="cv-file" title="${cvEsc(f.name)}${f.cut ? ' (long: only the first part is used)' : ''}"><span>${cvEsc(f.name)}</span><button type="button" data-rm="${f.id}" title="Remove">×</button></span>`).join('')
    + errors.map((e) => `<span class="cv-file" style="color:#ff8a80" title="${cvEsc(e)}"><span>${cvEsc(e)}</span></span>`).join('');
}
const cvFields = () => ({ role: $('#cvRole').value.trim(), jd: $('#cvJd').value.trim(), about: $('#cvAbout').value.trim() });
function cvEdit(open) {
  if (open && cv.running) return;
  if (open === cvEditing()) return;
  prTab.classList.toggle('cv-editing', open);
  if (open) {
    const p = cv.profile || {};
    $('#cvRole').value = p.role || ''; $('#cvJd').value = p.jd || ''; $('#cvAbout').value = p.about || ''; $('#cvFast').checked = !!S.coachFast;
    cvRenderFiles(); $('#cvRole').focus();
  }
  holdChanged();
}
$('#cvProfileBtn').addEventListener('click', () => (cvEditing() ? $('#cvProfile').requestSubmit() : cvEdit(true)));
$('#cvFast').addEventListener('change', () => api.settings.set('coachFast', $('#cvFast').checked));
/* Preview what Claude sees: save what's typed, then show it in its own window (the open notch would cover it) */
$('#cvPreview').addEventListener('click', async () => {
  cv.profile = await api.coach.save(cvFields());
  cvEdit(false); cvRender(); setOpen(false);
  api.coach.openPreview();
});
$('#cvProfile').addEventListener('submit', async (e) => {
  e.preventDefault();
  cv.profile = await api.coach.save(cvFields());
  cvEdit(false); cvRender();
});
$('#cvAddFile').addEventListener('click', async () => {
  await api.coach.save(cvFields());              // keep what was typed
  const r = await api.coach.addFiles();
  cv.profile = r.profile; cvRenderFiles(r.errors || []);
});
$('#cvFiles').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-rm]'); if (!b) return;
  cv.profile = await api.coach.removeFile(b.dataset.rm); cvRenderFiles();
});

/* keys while the coach shows: ← → history, Enter = answer now / done answering, ↑ ↓ scroll, Esc closes the profile */
function cvKey(e) {
  if (cvEditing()) {
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); $('#cvProfile').requestSubmit(); }
    return;
  }
  if (e.target.closest('input, textarea')) return;
  const k = e.key, lh = PR_SIZES[pr.size] * 1.4;
  if (k === 'ArrowLeft') cvShow(cv.idx - 1);
  else if (k === 'ArrowRight') cvShow(cv.waiting >= 0 ? cv.waiting : cv.idx + 1);
  else if (k === 'ArrowDown') cvView.scrollTop += lh;
  else if (k === 'ArrowUp') cvView.scrollTop -= lh;
  else if (k === 'Enter' && cv.running) $('#cvNow').click();
  else if (k === 'e' || k === 'E') cvExpand();
  else return;
  e.preventDefault();
}
/* ---- expand: a taller answer area for long answers (remembered) ---- */
function cvExpand(on = !prTab.classList.contains('cv-expanded')) {
  prTab.classList.toggle('cv-expanded', on);
  $('#cvExpand').title = on ? 'Show less (E)' : 'Show more of the answer (E)';
  try { localStorage.setItem('cvExpanded', on ? '1' : '0'); } catch {}
}
$('#cvExpand').addEventListener('click', () => cvExpand());
try { if (localStorage.getItem('cvExpanded') === '1') cvExpand(true); } catch {}

/* ---- usage: this session's tokens + your Claude seat's limit windows (as Claude Code reports them) ---- */
const cvK = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n));
const cvWhen = (ms) => {
  if (!ms) return 'soon';
  const d = new Date(ms), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? t : `${d.toLocaleDateString([], { weekday: 'short' })} ${t}`;
};
/* near the limit with another logged-in account that has room: offer it (a click on the pill switches the coach) */
function cvAltAccount() {
  const top = (a) => Math.max(...[a.limits && a.limits.fiveHour, a.limits && a.limits.sevenDay].map((w) => (w && !(w.resetsAt && w.resetsAt < Date.now()) ? w.used : 0)));
  return claudeAccounts.find((a) => a.loggedIn && !a.coach && top(a) < 75) || null;
}
async function cvSwitchAccount(alt) {
  await api.settings.set('coachAccount', alt.dir);
  if (!cv.running) return;
  const mode = cv.mode; await api.coach.stop();                     // a running session restarts with the other account
  const r = await api.coach.start(mode); if (!r || !r.ok) { cv.error = (r && r.error) || 'Could not restart'; cvRender(); }
}
$('#cvUsage').addEventListener('click', () => { const alt = cv.limitWarn && cvAltAccount(); if (alt) cvSwitchAccount(alt); });
function cvUsage(u) {
  cv.lastUsage = u;
  setAgLimits(u && u.limits, u && u.account && u.account.dir, u && u.byDir);
  const el = $('#cvUsage'), L = u && u.limits, R = u && u.run;
  if (!L && !R) { el.hidden = true; cv.limitWarn = ''; return; }
  el.hidden = false;
  const f = L && L.fiveHour, w = L && L.sevenDay;
  const top = Math.max(f ? f.used : 0, w ? w.used : 0);
  const flagged = !!L && [L.status, f && f.status, w && w.status].some((s) => s && s !== 'allowed');
  const level = (L && L.status === 'rejected') || top >= 90 ? 'high' : flagged || top >= 75 ? 'warn' : 'ok';
  el.dataset.level = level;
  el.style.setProperty('--used', Math.min(100, top) + '%');
  $('#cvUsageTxt').textContent = L ? `5h ${f ? f.used : '–'}% · 7d ${w ? w.used : '–'}%` : `${cvK(R.input + R.cacheRead + R.cacheWrite + R.output)} tokens`;
  const lines = [];
  if (f) lines.push(`5-hour window: ${f.used}% used, resets ${cvWhen(f.resetsAt)}`);
  if (w) lines.push(`7-day window: ${w.used}% used, resets ${cvWhen(w.resetsAt)}`);
  if (R) lines.push(`This session: ${R.turns} answer${R.turns === 1 ? '' : 's'}, ${cvK(R.input + R.cacheWrite)} input + ${cvK(R.cacheRead)} cached + ${cvK(R.output)} output tokens`,
    `≈ $${R.cost.toFixed(3)} at API prices (your seat isn't billed per token; this is what counts toward the limits)`);
  if (L) lines.push(`Limits as of ${new Date(L.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
  const acct = claudeAccounts.find((a) => a.coach);
  if (acct && claudeAccounts.length > 1) lines.unshift(`Account: ${acct.name}${acct.email ? ` (${acct.email})` : ''}`);
  // the line under the answer: which window is close, and when it resets
  const worst = f && (!w || f.used >= w.used) ? ['5-hour', f] : w ? ['7-day', w] : null;
  cv.limitWarn = level === 'ok' || !worst ? ''
    : L.status === 'rejected' ? `Claude limit reached · resets ${cvWhen(worst[1].resetsAt)}`
    : `Claude limit ${worst[1].used}% (${worst[0] === '5-hour' ? '5h' : '7d'}) · resets ${cvWhen(worst[1].resetsAt)}`;
  const alt = cv.limitWarn && cvAltAccount();
  if (alt) { cv.limitWarn += ` · click the usage to switch to ${alt.name}`; lines.push('', `Click to answer with ${alt.name} instead${cv.running ? ' (restarts the session)' : ''}`); }
  el.style.cursor = alt ? 'pointer' : '';
  el.title = lines.join('\n');
  cvRender();
}
api.coach.usage().then(cvUsage);

api.coach.profile().then((p) => { cv.profile = p; cvRender(); });
api.coach.state().then((s) => { if (s && s.mode) { cv.running = true; cv.mode = s.mode; cv.status = s.status; coachBusy = true; } cvRender(); });

prLoad();
prPos = prCur()?.pos || 0;
prRenderControls();
prRenderText();
prSetState(prPos > 0 ? 'paused' : 'idle');

/* ================= Notes: record a meeting → live on-device transcript =================
   The recording itself lives in the main process (one at a time, shared by every display);
   this tab shows the list, the live transcript and the controls. */
const ntTab = $('#tab-notes'), ntTextEl = $('#ntText');
let ntState = { recording: false }, ntItems = [], ntDoc = null, ntPartial = {}, ntFollow = true, ntStatusT = 0;
let ntSrc = 'mic';
try { ntSrc = localStorage.getItem('notesSrc') === 'call' ? 'call' : 'mic'; } catch {}
const ntClock = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(x).padStart(2, '0')}`; };

function ntStatus(msg, err, ms = 5000) {
  clearTimeout(ntStatusT);
  const el = $('#ntStatus'); el.textContent = msg || ''; el.classList.toggle('err', !!err);
  ntStatusT = setTimeout(() => { ntStatusT = 0; ntRenderHead(); }, ms);
}

/* ---- header / recording controls ---- */
function ntRenderHead() {
  const st = ntState, rec = !!st.recording;
  ntTab.classList.toggle('rec', rec);
  ntTab.classList.toggle('paused', rec && st.paused);
  notch.classList.toggle('recording', rec);
  notch.classList.toggle('rec-paused', rec && !!st.paused);
  const btn = $('#ntRec');
  btn.disabled = rec && st.phase === 'finishing';
  $('#ntRecTxt').textContent = !rec ? 'Record' : st.phase === 'finishing' ? 'Saving…' : 'Stop';
  btn.title = rec ? 'Stop and save the transcript' : 'Start recording';
  document.querySelectorAll('#ntSrc button').forEach((b) => b.classList.toggle('on', b.dataset.src === (rec ? (st.system ? 'call' : 'mic') : ntSrc)));
  $('#ntPause').title = st.paused ? 'Resume' : 'Pause';
  $('#ntMeters').classList.toggle('both', rec && !!st.system);
  ntTick(st.secs);
  if (ntStatusT) return;                     // a temporary message (error / "copied") is showing
  $('#ntStatus').classList.remove('err');
  $('#ntStatus').textContent = !rec ? (st.starting ? 'Starting Whisper…' : '') : st.phase === 'starting' ? 'Starting…' : st.phase === 'assets' ? 'Downloading speech model…'
    : st.phase === 'finishing' ? 'Finishing transcript…' : st.paused ? 'Paused' : st.live === 'whisper' ? 'Transcribing live · Whisper' : 'Transcribing live';
}
function ntTick(secs) {
  const t = ntClock(secs);
  $('#ntTimer').textContent = t;
  $('#miniRecT').textContent = t;
}
function ntLevels(l) {
  document.querySelectorAll('#ntMeters .m').forEach((m) => m.style.setProperty('--l', Math.min(1, (l && l[m.dataset.src]) || 0).toFixed(2)));
}

$('#ntRec').addEventListener('click', async (e) => {
  e.stopPropagation();
  if (ntState.recording) return api.notes.stop();
  const r = await api.notes.start({ system: ntSrc === 'call' });
  if (!r || !r.ok) { ntStatus((r && r.error) || 'Could not start recording', true, 8000); if (r && r.upgrade) proNote(r.error); }
});
document.querySelectorAll('#ntSrc button').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  if (ntState.recording) return;
  ntSrc = b.dataset.src;
  try { localStorage.setItem('notesSrc', ntSrc); } catch {}
  ntRenderHead();
}));
$('#ntPause').addEventListener('click', (e) => { e.stopPropagation(); ntState.paused ? api.notes.resume() : api.notes.pause(); });

/* ---- list ---- */
async function ntRefreshList() {
  ntItems = await api.notes.list().catch(() => []);
  ntRenderList();
}
function ntRenderList() {
  $('#ntList').replaceChildren(...ntItems.map((n) => {
    const live = ntState.recording && ntState.id === n.id;
    const b = document.createElement('button');
    b.className = 'nt-item' + (ntDoc && ntDoc.id === n.id ? ' sel' : '') + (live ? ' live' : '');
    const t = document.createElement('span'); t.className = 't';
    if (live) t.append(document.createElement('i'));
    t.append(live && ntState.title ? ntState.title : n.title);
    const when = new Date(n.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const s = document.createElement('span'); s.className = 's';
    s.textContent = live ? 'Recording now' : `${when} · ${ntClock(n.secs)}${n.words ? ` · ${n.words} words` : ''}`;
    if (!live && n.job) { s.textContent = `${when} · `; s.append(Object.assign(document.createElement('em'), { className: 'job', textContent: ntJobText(n.job) })); }
    else if (n.status === 'interrupted') s.append(Object.assign(document.createElement('em'), { textContent: ' · cut short' }));
    b.append(t, s);
    b.title = n.preview || 'No speech was transcribed';
    b.addEventListener('click', (e) => { e.stopPropagation(); ntOpen(n.id); });
    return b;
  }));
}

/* ---- transcript view ---- */
async function ntOpen(id) {
  ntDoc = id ? await api.notes.get(id).catch(() => null) : null;
  ntPartial = {}; ntFollow = true;
  ntResetDelete();
  ntRenderView(); ntRenderList();
}
function ntSegRow(seg, live) {
  const row = document.createElement('div');
  row.className = 'nt-seg' + (live ? ' live' : '');
  row.dataset.start = seg.start;
  const ts = Object.assign(document.createElement('span'), { className: 'ts', textContent: ntClock(seg.start) });
  const tx = Object.assign(document.createElement('span'), { className: 'tx', textContent: seg.text });
  if (ntDoc && ntDoc.system) row.append(ts, Object.assign(document.createElement('span'), { className: 'who ' + seg.src, textContent: seg.src === 'call' ? 'Call' : 'You' }), tx);
  else row.append(ts, tx);
  return row;
}
const ntJobText = (j) => j.phase === 'transcribing' ? `Transcribing with Whisper… ${Math.round((j.p || 0) * 100)}%` : 'Saving audio…';
const NT_LANG = { tl: 'Filipino & English', auto: 'any language', en: 'English' };
// "tl" → "Tagalog" (whisper-cli gives codes; older recordings have names)
const ntLangName = (l) => { if (!l) return ''; if (l.length <= 3) { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(l) || l; } catch { return l; } } return l[0].toUpperCase() + l.slice(1); };
// the line under the title: where it's saved (click: Show in Finder), or the job in progress
function ntRenderFile() {
  const el = $('#ntFile'), tx = $('#ntFileTx');
  const recHere = ntState.recording && ntDoc && ntState.id === ntDoc.id;
  el.hidden = !ntDoc;
  if (!ntDoc) return;
  const job = ntDoc.job, f = ntDoc.files;
  el.classList.toggle('busy', !!job || recHere);
  $('#ntFileBar').style.width = job && job.phase === 'transcribing' ? `${Math.round((job.p || 0) * 100)}%` : '0%';
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const folder = f ? f.root.split(/[\\/]/).pop() : 'NotchAll Recordings';
  tx.innerHTML = recHere ? `Recording · saved to ${esc(folder)} when you stop`
    : job ? esc(ntJobText(job))
    : f ? `${esc(folder)} › <b>${esc(f.name)}.m4a</b> + .md${ntDoc.engine === 'whisper' ? ` · Whisper${ntDoc.language ? ' (' + esc(ntLangName(ntDoc.language)) + ')' : ''}` : ''}` : '';
  el.title = recHere || job ? '' : f ? keyLabel(`${f.audio}\n${f.transcript}\n\nClick: Show in Finder`) : '';
  const redo = $('#ntRedo');
  redo.hidden = recHere || S.notesEngine === 'apple';
  redo.classList.toggle('spin', !!job);
  redo.title = ntDoc.whisperPending ? 'Whisper didn\'t finish: transcribe again' : `Transcribe again with Whisper (${NT_LANG[S.notesLang] || NT_LANG.tl})`;
}
function ntRenderView() {
  const view = $('#ntView');
  view.classList.toggle('empty', !ntDoc);
  ntRenderFile();
  if (!ntDoc) { ntTextEl.replaceChildren(); return; }
  if (document.activeElement !== $('#ntTitle')) $('#ntTitle').value = ntDoc.title;
  ntTextEl.classList.toggle('solo', !ntDoc.system);
  const segs = Object.assign(document.createElement('div'), { id: 'ntSegs' });
  segs.append(...ntDoc.segments.map((s) => ntSegRow(s)));
  const live = Object.assign(document.createElement('div'), { id: 'ntLive' });
  ntTextEl.replaceChildren(segs, live);
  ntRenderLive();
  if (!ntDoc.segments.length && !(ntState.recording && ntState.id === ntDoc.id)) {
    segs.append(Object.assign(document.createElement('div'), { className: 'nt-none', textContent: 'No speech was transcribed in this recording.' }));
  }
  ntScroll();
}
function ntRenderLive() {
  const live = $('#ntLive'); if (!live || !ntDoc) return;
  const recHere = ntState.recording && ntState.id === ntDoc.id;
  const rows = Object.entries(ntPartial).filter(([, p]) => p && p.text).map(([src, p]) => ntSegRow({ src, start: p.start, text: p.text }, true));
  if (recHere && !rows.length && !ntDoc.segments.length) {
    rows.push(Object.assign(document.createElement('div'), { className: 'nt-none', textContent: ntState.paused ? 'Paused' : 'Listening… start talking.' }));
  }
  live.replaceChildren(...rows);
  ntScroll();
}
const ntScroll = () => { if (ntFollow) ntTextEl.scrollTop = ntTextEl.scrollHeight; };
ntTextEl.addEventListener('scroll', () => { ntFollow = ntTextEl.scrollTop + ntTextEl.clientHeight >= ntTextEl.scrollHeight - 24; }, { passive: true });
function ntAddSegment(seg) {
  ntDoc.segments.push(seg);
  const segs = $('#ntSegs'); if (!segs) return;
  segs.querySelector('.nt-none')?.remove();
  // two sources finish out of order: insert by start time
  const row = ntSegRow(seg);
  const after = [...segs.children].reverse().find((r) => +r.dataset.start <= seg.start);
  after ? after.after(row) : segs.prepend(row);
  row.classList.add('new');
}

/* ---- rename / copy / reveal / delete ---- */
const ntSaveTitle = async () => {
  const v = $('#ntTitle').value.trim();
  if (!ntDoc || !v || v === ntDoc.title) { if (ntDoc) $('#ntTitle').value = ntDoc.title; return; }
  ntDoc.title = v;
  const r = await api.notes.rename(ntDoc.id, v);
  if (r && r.ok === false) ntStatus(r.error || 'Could not rename', true, 5000);
  else if (r && r.files) { ntDoc.files = r.files; ntRenderFile(); ntStatus(`Renamed to ${r.files.name}.m4a`, false, 3000); }
  ntRefreshList();
};
$('#ntTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } if (e.key === 'Escape') { e.target.value = ntDoc?.title || ''; e.target.blur(); e.preventDefault(); } });
$('#ntTitle').addEventListener('blur', ntSaveTitle);
$('#ntCopy').addEventListener('click', async (e) => {
  e.stopPropagation();
  if (!ntDoc) return;
  const ok = await api.notes.copy(ntDoc.id);
  ntStatus(ok ? 'Transcript copied' : 'Nothing to copy yet', !ok, 2500);
});
$('#ntReveal').addEventListener('click', (e) => { e.stopPropagation(); ntDoc && api.notes.reveal(ntDoc.id); });
$('#ntFile').addEventListener('click', (e) => { e.stopPropagation(); if (ntDoc && !ntDoc.job && !(ntState.recording && ntState.id === ntDoc.id)) api.notes.reveal(ntDoc.id); });
$('#ntRedo').addEventListener('click', async (e) => {
  e.stopPropagation();
  if (!ntDoc) return;
  const r = await api.notes.retranscribe(ntDoc.id);
  if (!r || !r.ok) ntStatus((r && r.error) || 'Could not transcribe again', true, 6000);
});
let ntDelT;
function ntResetDelete() { clearTimeout(ntDelT); $('#ntDelete').classList.remove('confirm'); $('#ntDelete').title = 'Delete recording'; }
$('#ntDelete').addEventListener('click', async (e) => {
  e.stopPropagation();
  if (!ntDoc) return;
  if (ntState.recording && ntState.id === ntDoc.id) return ntStatus('Stop the recording first', true, 2500);
  const b = e.currentTarget;
  if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.title = 'Click again to delete'; ntStatus('Click again to delete the audio and transcript', false, 2500); ntDelT = setTimeout(ntResetDelete, 2500); return; }
  ntResetDelete();
  await api.notes.remove(ntDoc.id);
  await ntRefreshList();
  ntOpen(ntItems[0]?.id || null);
});

/* ---- events from the recorder ---- */
api.notes.onEvent(async (ev) => {
  switch (ev.type) {
    case 'state': {
      const was = ntState;
      ntState = ev.state;
      ntRenderHead();
      if (ntState.recording && was.id !== ntState.id) { await ntRefreshList(); ntOpen(ntState.id); }
      else if (ntState.recording) { ntRenderList(); if (ntDoc && ntDoc.id === ntState.id) ntRenderLive(); }
      break;
    }
    case 'level':
      ntState.secs = ev.secs; ntTick(ev.secs); ntLevels(ev.levels);
      break;
    case 'partial':
      if (ntDoc && ntDoc.id === ev.id) { ntPartial[ev.src] = { start: ev.start, text: ev.text }; ntRenderLive(); }
      break;
    case 'segment':
      if (ntDoc && ntDoc.id === ev.id) { ntPartial[ev.seg.src] = null; ntAddSegment(ev.seg); ntRenderLive(); }
      break;
    case 'done':
      ntLevels(null);
      await ntRefreshList();
      if (!ntDoc || ntDoc.id === ev.id) ntOpen(ntItems.find((n) => n.id === ev.id) ? ev.id : ntItems[0]?.id || null);
      break;
    case 'job': {
      const it = ntItems.find((n) => n.id === ev.id); if (it) it.job = ev.job;
      if (ntDoc && ntDoc.id === ev.id) { ntDoc.job = ev.job; ntRenderFile(); }
      ntRenderList();
      break;
    }
    case 'saved': {
      // the finished transcript (Whisper's replaces the live one) and where the files are
      await ntRefreshList();
      if (ntDoc && ntDoc.id === ev.id) {
        const keep = ntFollow; await ntOpen(ev.id); ntFollow = keep;
        $('#ntFile').classList.remove('saved'); void $('#ntFile').offsetWidth; $('#ntFile').classList.add('saved');
      }
      ntStatus(ev.note || `Saved: ${ev.name}.m4a + transcript`, !!ev.note, 7000);
      break;
    }
    case 'error':
      ntStatus(ev.message, true, ev.fatal ? 10000 : 6000);
      break;
  }
});

document.querySelector('#tabs [data-tab="notes"]').addEventListener('click', () => ntRefreshList());
(async () => {
  ntState = await api.notes.state().catch(() => ({ recording: false }));
  ntRenderHead();
  await ntRefreshList();
  ntOpen(ntState.recording ? ntState.id : ntItems[0]?.id || null);
})();

/* ---------- warm the tabs ----------
   Lay every hidden tab out once while the app is idle after launch, so the first time you open one it reuses that
   cached layout (see "keep inactive tabs warm" in style.css) instead of building it mid-animation. */
function warmTabs() {
  if (isOpen) return setTimeout(warmTabs, 1000);   // never while you're using the notch
  const tabs = [...document.querySelectorAll('#panel > .tab:not(.on)')];
  tabs.forEach((t) => t.setAttribute('data-warm', ''));
  tabs.forEach((t) => void t.offsetHeight);         // forces style + layout of each tab's content
  prLayout();                                       // teleprompter measures its stage now, not on first open
  document.querySelectorAll('#panel img').forEach((img) => img.decode && img.decode().catch(() => {}));
  requestAnimationFrame(() => tabs.forEach((t) => t.removeAttribute('data-warm')));
}
// after the first data (media, agents, notes, shelf) has had a moment to arrive
setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(warmTabs, { timeout: 2000 }) : warmTabs()), 1500);

/* ---------- Next meeting (macOS Calendar): "Standup in 4m" in the closed notch, Join + Record in the open one ----------
   When a meeting starts the wing asks "Record?" instead of popping the notch open (that would take focus from the call);
   clicking it opens the notch on the meeting card. Each meeting is asked about once. */
let mtg = null;                                   // { id, title, start, end, link, app } from main
let mtgCanRecord = false;                         // Notes recorder available (macOS 26+)
const MTG_SOON = 10 * 60e3, MTG_ASK = 5 * 60e3;   // wing shows 10 min before · "Record?" for the first 5 min
const mtgAsked = new Set((() => { try { return JSON.parse(localStorage.getItem('mtgAsked') || '[]'); } catch { return []; } })());
function mtgDismiss(id) {
  mtgAsked.add(id);
  try { localStorage.setItem('mtgAsked', JSON.stringify([...mtgAsked].slice(-50))); } catch {}
  renderMeeting();
}
const mtgIn = (ms) => { const m = Math.round(ms / 60e3); return m < 1 ? 'now' : m < 60 ? `in ${m}m` : `in ${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}`; };
const hm = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function renderMeeting() {
  const now = Date.now();
  const m = mtg && mtg.end > now ? mtg : null;
  const until = m ? m.start - now : 0;
  const live = !!m && until <= 0;
  const recording = !!(ntState && ntState.recording);
  const ask = live && now - m.start < MTG_ASK && !recording && !mtgAsked.has(m.id) && mtgCanRecord;
  const inCall = notch.classList.contains('in-call');   // already on the call: the call pill shows the meeting
  const wing = !!m && (ask || (!inCall && ((until > 0 && until <= MTG_SOON) || (live && now - m.start < 60e3))));
  notch.classList.toggle('meeting', wing);
  notch.classList.toggle('mtg-ask', wing && ask);
  $('#calendar').classList.toggle('has-mtg', !!m);
  $('#mtg').hidden = !m;
  if (!m && calPopFor && calPopFor.startsWith('mtg')) calPopHide();
  if (!m) return;
  $('#miniMtg').textContent = m.title;
  $('#miniMtgT').textContent = ask ? 'Record?' : mtgIn(until);
  $('#mtgTitle').textContent = m.title;
  $('#mtgWhen').textContent = live ? `Now · until ${hm(m.end)}` : `${hm(m.start)} · ${mtgIn(until)}`;
  $('#mtg').classList.toggle('ask', ask);
  $('#mtgJoin').hidden = !m.link;
  $('#mtgJoin').textContent = m.app ? `Join ${m.app}` : 'Join';
  // Record shows from 5 min before until the end, while nothing is being recorded
  $('#mtgRec').hidden = recording || until > MTG_ASK || !mtgCanRecord;
  $('#mtgNo').hidden = !ask;
}
async function mtgRecord() {
  if (!mtg) return;
  const id = mtg.id;
  const r = await api.notes.start({ system: true, title: mtg.title });
  mtgDismiss(id);
  if (!r || !r.ok) { showTab('notes'); ntStatus((r && r.error) || 'Could not start recording', true, 8000); }
}
$('#mtgJoin').addEventListener('click', (e) => { e.stopPropagation(); if (mtg && mtg.link) api.calendar.join(mtg.link); });
$('#mtgRec').addEventListener('click', (e) => { e.stopPropagation(); mtgRecord(); });
$('#mtgNo').addEventListener('click', (e) => { e.stopPropagation(); if (mtg) mtgDismiss(mtg.id); });
// clicking the closed notch while it shows the meeting: open on the meeting card
notch.addEventListener('click', () => {
  const home = document.querySelector('#tabs [data-tab="home"]');
  if (notch.classList.contains('meeting') && home && !home.hidden) showTab('home');
}, true);
if (api.calendar) {
  // macOS: Calendar access is only asked for when you click "Show meetings" (never on launch).
  // Windows / Linux: meetings come from a calendar link pasted in Settings ('link': none yet, 'error': it failed)
  const calAccess = (s) => {
    const a = s && s.access, b = $('#calConnect');
    b.hidden = !(a === 'ask' || a === false || a === 'link' || a === 'error');
    b.textContent = a === 'link' ? 'Add calendar…' : a === 'error' ? 'Fix calendar link…' : a === false ? 'Allow Calendar…' : 'Show meetings';
    b.title = a === 'link' ? "Paste your calendar's private link (Google, Outlook, iCloud) in Settings, and your meetings show here"
      : a === 'error' ? "NotchAll couldn't read your calendar link: check it in Settings"
      : a === false ? 'Calendar access is off: turn on NotchAll in System Settings › Privacy & Security › Calendars'
      : 'NotchAll asks macOS for Calendar access, then shows your next meeting here';
  };
  $('#calConnect').addEventListener('click', async (e) => {
    e.stopPropagation();
    $('#calConnect').disabled = true;
    const r = await api.calendar.connect().catch(() => ({ ok: false }));
    $('#calConnect').disabled = false;
    if (r.needLink) { setOpen(false); return; }   // Settings opened: the state comes back once a link is saved
    calAccess({ access: r.ok ? true : false });
  });
  const calWeekIn = (s) => { calWeek = (s && Array.isArray(s.week)) ? s.week : []; renderCalendar(); if (lastCall) renderCall(lastCall); };
  api.calendar.onNext((s) => { mtg = s && s.next; calWeekIn(s); calAccess(s); renderMeeting(); });
  api.calendar.state().then((s) => { mtg = s && s.next; mtgCanRecord = !!(s && s.canRecord); calWeekIn(s); calAccess(s); renderMeeting(); });
  setInterval(renderMeeting, 5000);
  api.notes.onEvent((ev) => { if (ev.type === 'state') renderMeeting(); });
}

/* ---------- volume / brightness: a slim bar in the notch, in the accent colour, instead of the macOS pop-up ----------
   main's helper catches the keys and sends the new level; shown for 1.6 s after the last press. */
const HUD_SVG = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
/* Apple-style glyphs, drawn once and animated by class / CSS variables (style.css › volume / brightness):
   speaker: filled body, three waves that light up one by one as the level passes each third, a slash that draws in
   on mute; sun: filled core whose rays grow with the level. */
const HUD_GLYPH = {
  volume: HUD_SVG('<path class="spk" d="M3 9.6v4.8c0 .6.4 1 1 1h2.7l4 3.5c.6.5 1.3.1 1.3-.6V5.7c0-.7-.7-1.1-1.3-.6l-4 3.5H4c-.6 0-1 .4-1 1z" fill="currentColor" stroke="none"/>' +
    '<path class="w w1" d="M15.3 9.6a3.4 3.4 0 0 1 0 4.8"/><path class="w w2" d="M17.8 7.2a6.8 6.8 0 0 1 0 9.6"/><path class="w w3" d="M20.3 4.8a10.2 10.2 0 0 1 0 14.4"/>' +
    '<path class="slash" d="M3.5 3.5l17 17" pathLength="1"/>'),
  // sun: filled core, rays that grow with the level; below 15 % it turns into a crescent moon (style.css › .low)
  brightness: HUD_SVG('<circle class="core" cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/>' +
    '<g class="rays"><path d="M12 2.8v1.6M12 19.6v1.6M2.8 12h1.6M19.6 12h1.6M5.5 5.5l1.1 1.1M17.4 17.4l1.1 1.1M5.5 18.5l1.1-1.1M17.4 6.6l1.1-1.1"/></g>' +
    '<path class="moon" d="M19 14.2A7.5 7.5 0 0 1 9.8 5a7.5 7.5 0 1 0 9.2 9.2z" fill="currentColor" stroke="none"/>')
};
// the output's kind → a small glyph next to the speaker (AirPods, headphones, a display…); built-in speakers: none
const HUD_DEV = {
  airpods: '<path d="M7 4a3 3 0 0 0-3 3v1a3 3 0 0 0 3 3v7a1.5 1.5 0 0 0 3 0V7a3 3 0 0 0-3-3zM17 4a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3v7a1.5 1.5 0 0 1-3 0V7a3 3 0 0 1 3-3z"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  bluetooth: '<path d="m7 7 10 10-5 5V2l5 5L7 17"/>',
  display: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  airplay: '<path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1"/><path d="m12 15 5 6H7z"/>',
  usb: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 6h4"/>',
};
let hudT = 0, hudBumpT = 0, hudType = '', hudLast = { t: '', level: -1 };
function onHud(ev) {
  if (ev.t !== 'volume' && ev.t !== 'brightness') return;
  if (ev.quiet) return;   // changed by something else (not a key): main's hearing check only
  const level = Math.max(0, Math.min(1, +ev.level || 0)), off = ev.t === 'volume' && (ev.muted || level <= 0);
  const icons = [$('#miniHud'), $('#hudOpen .ic')];
  if (hudType !== ev.t) { hudType = ev.t; for (const i of icons) { i.innerHTML = HUD_GLYPH[ev.t]; i.dataset.t = ev.t; } }
  // where the sound goes: a glyph + the name when it isn't the built-in speakers; click → the Sound Output menu
  const dev = ev.t === 'volume' && ev.kind && ev.kind !== 'speakers' && ev.kind !== 'other' ? ev : null;
  const devEl = $('#miniHudDev'), devBtn = $('#hudOpen .dev');
  devEl.innerHTML = dev ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${HUD_DEV[dev.kind] || HUD_DEV.bluetooth}</svg><b></b>` : '';
  if (dev) devEl.querySelector('b').textContent = String(dev.device || '').replace(/^.*?'s /, '');   // "Tyrel's AirPods Pro" → "AirPods Pro"
  devEl.title = ev.t === 'volume' ? `Sound output: ${ev.device || 'this Mac'} · click to change` : '';
  notch.classList.toggle('hud-dev', !!dev);
  devBtn.hidden = ev.t !== 'volume'; devBtn.textContent = ev.t === 'volume' ? `${ev.device || 'Output'} ▾` : '';
  if (dev) setTimeout(() => tip('hud-output', `Click ${String(dev.device || 'the device').replace(/^.*?'s /, '')} on the bar to switch where sound goes`), 400);
  if (ev.t === 'brightness' && !ev.toggled) setTimeout(() => tip('night-shift', '⌥ + brightness up / down turns Night Shift on or off'), 400);
  // Night Shift (⌥ + brightness): the fill turns warm amber while it's on
  notch.classList.toggle('hud-ns', ev.t === 'brightness' && !!ev.nightShift);
  for (const i of icons) {
    i.dataset.waves = off ? 0 : level < 0.34 ? 1 : level < 0.67 ? 2 : 3;
    i.classList.toggle('muted', off);
    i.classList.toggle('low', ev.t === 'brightness' && level < 0.15);    // the sun becomes a moon
    i.classList.toggle('full', ev.t === 'brightness' && level >= 1);     // full brightness: the sun glows
    i.style.setProperty('--lvl', level);
    // a little pulse on every press, like the Dynamic Island glyph
    i.classList.remove('tick'); void i.offsetWidth; i.classList.add('tick');
  }
  // first press: the bar fills from empty to the level (it grows in); after that it springs from level to level
  const wasOn = notch.classList.contains('hud-on') && !notch.classList.contains('hud-out');
  const bars = [$('#miniHudBar i'), $('#hudOpen .bar i')];
  if (!wasOn) { for (const bar of bars) { bar.style.transition = 'none'; bar.style.width = '0%'; } void notch.offsetWidth; for (const bar of bars) bar.style.transition = ''; }
  requestAnimationFrame(() => { for (const bar of bars) bar.style.width = (off ? 0 : level * 100) + '%'; });
  $('#hudOpen b').textContent = off ? 'Muted' : Math.round(level * 100) + '%';
  $('#miniHudPct').textContent = ev.toggled ? (ev.nightShift ? 'On' : 'Off') : off ? '' : String(Math.round(level * 100));
  if (ev.toggled) $('#hudOpen b').textContent = `Night Shift ${ev.nightShift ? 'on' : 'off'}`;
  // a trackpad tick per step, a firmer one at 0 % / 100 % (macOS plays them only with a finger on the trackpad)
  if (S.hudHaptics !== false && !ev.switched && api.haptic) api.haptic(level >= 1 || level <= 0 || ev.toggled ? 'level' : 'tick');
  notch.dataset.hud = ev.t;   // volume / brightness: the fill's colour (style.css)
  // each press: the bar's leading edge flashes (not on the first: it's busy growing in)
  if (wasOn) { const b = $('#miniHudBar'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
  // pressing past 0 % or 100 %: the bar stretches and springs back (rubber band)
  const edge = hudLast.t === ev.t && hudLast.level === level && (level >= 1 || level <= 0) && notch.classList.contains('hud-on');
  if (edge) {
    notch.classList.remove('hud-bump-max', 'hud-bump-min'); void notch.offsetWidth;
    notch.classList.add(level >= 1 ? 'hud-bump-max' : 'hud-bump-min');
    clearTimeout(hudBumpT); hudBumpT = setTimeout(() => notch.classList.remove('hud-bump-max', 'hud-bump-min'), 450);
  }
  try { petHud(ev.t, level, off, hudLast.t === ev.t ? hudLast.level : null, ev); } catch {}   // the notch pet reacts
  hudLast = { t: ev.t, level };
  notch.classList.toggle('hud-muted', off);
  notch.classList.remove('hud-out');
  notch.classList.add('hud-on');
  clearTimeout(hudT);
  // leaving: the contents fade and blur out first (.hud-out, 0.18 s), then the notch shrinks back
  hudT = setTimeout(function hide() {
    if (notch.matches(':hover') && notch.classList.contains('hud-dev')) { hudT = setTimeout(hide, 1200); return; }   // about to click the device
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { notch.classList.remove('hud-on'); return; }
    notch.classList.add('hud-out');
    hudT = setTimeout(() => notch.classList.remove('hud-on', 'hud-out'), 180);
  }, ev.switched ? 2600 : 1600);   // a new output (AirPods connected): a little longer, so you can read it
}
api.onHud && api.onHud(onHud);
// the device on the bar (closed notch) or the ▾ button (open notch) → the Sound Output menu
for (const el of [$('#miniHudDev'), $('#hudOpen .dev')]) el.addEventListener('click', (e) => {
  if (!api.hudOutputs) return;
  e.stopPropagation(); e.preventDefault();
  api.hudOutputs().then((r) => { if (r && r.ok === false && r.error) console.log('[hud]', r.error); });
});
/* ⌃⌥M (Settings › Alerts › Mic mute key): a red mic badge beside the closed notch while the microphone is muted,
   and a pill saying so for a moment each time it changes */
api.onMicKey && api.onMicKey((st) => {
  notch.classList.toggle('mic-off', !!st.muted);
  if (typeof acShowPill === 'function') acShowPill({ kind: 'mic', title: '', body: '', data: {} }, { label: 'Microphone', status: st.muted ? 'Muted' : 'On', tone: st.muted ? 'bad' : 'ok' });
});

/* ---------- Bluetooth device connected: "🎧 AirPods" on the left wing, "80% ▭" on the right, for 4 s ----------
   AirPods: the lower of the two buds (both shown when they differ); other devices: their single level if any. */
const BT_SVG = {
  earbuds: '<path d="M7 4a3 3 0 0 0-3 3v1a3 3 0 0 0 3 3h0v7a1.5 1.5 0 0 0 3 0V7a3 3 0 0 0-3-3zM17 4a3 3 0 0 1 3 3v1a3 3 0 0 1-3 3v7a1.5 1.5 0 0 1-3 0V7a3 3 0 0 1 3-3z"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><rect x="2.5" y="14" width="5" height="7" rx="1.5"/><rect x="16.5" y="14" width="5" height="7" rx="1.5"/>',
  speaker: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><circle cx="12" cy="14.5" r="3.5"/><circle cx="12" cy="7" r="1"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  mouse: '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/>',
  gamepad: '<path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><rect x="2" y="6" width="20" height="12" rx="6"/>',
  generic: '<path d="m7 7 10 10-5 5V2l5 5L7 17"/>'
};
let btT = 0;
/* the 3D card (Settings › Bluetooth style: 3D card, the default) unless the notch is busy with something that owns
   it (open, recording, volume bar); the compact pill otherwise, and wherever WebGL isn't available */
async function onBt(d) {
  if (quietNow()) return;
  if (!d) return;
  const busy = isOpen || notch.classList.contains('recording') || notch.classList.contains('hud-on');
  if (S.btStyle !== 'pill' && !busy && (d.art || (d.symbol && d.symbol.url) || window.notchBt3D) && await showBtCard(d)) return;
  showBtPill(d);
}
const btColor = (v) => (v <= 10 ? '#ff453a' : v <= 20 ? '#ffd60a' : '#30d158');
let btCardT = 0;
async function showBtCard(d) {
  const b = d.battery || {}, gauges = [];
  if (b.left != null || b.right != null) {
    if (b.left != null) gauges.push(['Left', b.left]);
    if (b.right != null) gauges.push(['Right', b.right]);
    if (b.case != null) gauges.push(['Case', b.case]);
  } else if (b.main != null) gauges.push(['Battery', b.main]);
  $('#btcName').textContent = d.name || 'Bluetooth device';
  // levels are whole numbers 0–100 (src/bluetooth.js pct) and the labels are ours, so this markup is safe
  $('#btcGauges').innerHTML = gauges.map(([label, v]) => `<span class="g" style="--p:${v};--c:${btColor(v)}"><span class="ring">`
    + `<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="trk" cx="18" cy="18" r="15"/><circle class="arc" cx="18" cy="18" r="15" pathLength="100"/></svg>`
    + `<b>${v}</b></span><i>${label}</i></span>`).join('');
  // Apple's own AirPods: Apple's renders from macOS (realistic setting) or Apple's symbol for that exact model (both
  // drawn in main.js); everything else: our 3D model
  // a 3D model file (renderer/models, found by main.js) wins over both
  const art = !d.model && d.art, sym = !d.model && !art && d.symbol && d.symbol.url;
  notch.classList.toggle('bt-real', !!art);
  if (art) {
    if (window.notchBt3D) window.notchBt3D.stop();
    const box = $('#btcReal');
    for (const part of ['case', 'single']) { const im = box.querySelector('.' + part); im.hidden = !art[part]; if (art[part]) im.src = art[part].url; }
    for (const [cls, part] of [['l', 'left'], ['r', 'right']]) { const im = box.querySelector('.pod.' + cls); im.hidden = !!art.single || !art[part]; if (!im.hidden) im.src = art[part].url; }
    box.classList.toggle('nocase', !art.case && !art.single);
    const main = art.single || art.case;   // the light sweep runs across the case (or AirPods Max)
    box.style.setProperty('--shine-mask', main ? `url("${main.url}")` : 'none');
    box.querySelector('.shine').hidden = !main;
    box.querySelector('.shine').className = 'shine ' + (art.single ? 'on-single' : 'on-case');
  } else if (sym) {
    if (window.notchBt3D) window.notchBt3D.stop();
    $('#btcSym').src = sym;
    $('#btcSymWrap').style.setProperty('--sym', `url("${sym}")`);
  } else if (!window.notchBt3D || !(await window.notchBt3D.show($('#btcCanvas'), d.kind, d.model))) return false;
  notch.classList.toggle('bt-sym', !!sym);
  notch.classList.remove('bt-alert', 'bt-card'); void notch.offsetWidth;   // replay the entrance if one is showing
  notch.classList.add('bt-card');
  armBtCard(5000);
  return true;
}
function armBtCard(ms) { clearTimeout(btCardT); btCardT = setTimeout(hideBtCard, ms); }
function hideBtCard() {
  clearTimeout(btCardT);
  if (!notch.classList.contains('bt-card')) return;
  notch.classList.remove('bt-card');
  // keep the model turning while the card folds away, then stop drawing
  setTimeout(() => { if (!notch.classList.contains('bt-card') && window.notchBt3D) window.notchBt3D.stop(); }, 700);
}
// the pointer on the card keeps it; leaving gives it a moment more. Opening the notch (a click) folds it at once.
notch.addEventListener('mouseenter', () => { if (notch.classList.contains('bt-card')) clearTimeout(btCardT); });
notch.addEventListener('mouseleave', () => { if (notch.classList.contains('bt-card') && !isOpen) armBtCard(1500); });
new MutationObserver(() => { if (isOpen && notch.classList.contains('bt-card')) hideBtCard(); })
  .observe(notch, { attributes: true, attributeFilter: ['class'] });
/* Compact view (Settings › Bluetooth style: Compact, the default): the closed notch widens a little for 5 s.
   Left wing: a small turning 3D model of the device (a model file from renderer/models, or the built-in one), or
   Apple's picture of those AirPods when there's no model file; the flat icon if neither can be shown. No name (it's
   in the tooltip).
   Right wing: one overall charge, "75% ▭" (for earbuds the lower bud, the one that runs out first), coloured by
   level; the wings widen to fit it on any notch size (style.css --bt-wing). Tooltip: each bud and the case in words. */
let btPillSeq = 0;
async function showBtPill(d) {
  const seq = ++btPillSeq;
  const b = d.battery || {}, buds = [b.left, b.right].filter((v) => v != null);
  const lvl = buds.length ? Math.min(...buds) : b.main;
  $('#miniBt i').innerHTML = HUD_SVG(BT_SVG[d.kind] || BT_SVG.generic);
  $('#miniBt b').textContent = d.name || 'Connected';
  const t = $('#miniBtT');
  t.style.removeProperty('--lvl'); t.style.removeProperty('--bt-c');
  if (lvl != null) {
    // one overall charge: the lower bud for earbuds (the one that runs out first); each bud and the case: tooltip
    t.innerHTML = `<b></b><svg class="batt" viewBox="0 0 26 13" aria-hidden="true"><rect class="shell" x="0.75" y="0.75" width="21.5" height="11.5" rx="3.2"/><rect class="lvl" x="2.5" y="2.5" width="18" height="8" rx="1.8"/><path class="cap" d="M24 4.5v4"/></svg>`;
    t.querySelector('b').textContent = `${lvl}%`;
    t.style.setProperty('--lvl', Math.max(0.06, lvl / 100));
    t.style.setProperty('--bt-c', btColor(lvl));
  } else t.textContent = 'Connected';
  notch.title = [d.name, b.left != null && `left ${b.left}%`, b.right != null && `right ${b.right}%`, b.case != null && `case ${b.case}%`,
    b.main != null && `${b.main}%`].filter(Boolean).join(' · ');

  // the picture on the left: a model file > Apple's picture > the built-in 3D model > the flat icon
  const pic = !d.model && ((d.art && (d.art.single || d.art.left)) || (d.symbol && d.symbol.url ? d.symbol : null));
  notch.classList.remove('bt-alert', 'bt-3d', 'bt-img'); void notch.offsetWidth;   // replay the entrance
  if (pic) { $('#miniBtImg').src = pic.url; notch.classList.add('bt-img'); }
  else if (window.notchBt3D) notch.classList.add('bt-3d');   // showing first: the canvas has to have a size to draw at
  notch.classList.add('bt-alert');
  clearTimeout(btT);
  btT = setTimeout(() => {
    notch.classList.remove('bt-alert'); notch.title = '';
    setTimeout(() => { if (!notch.classList.contains('bt-alert')) { notch.classList.remove('bt-3d', 'bt-img'); if (window.notchBt3D) window.notchBt3D.stop(); } }, 400);
  }, 5000);
  if (!pic && window.notchBt3D) {
    // tiny: fill it, straight-on from the front, turning steadily
    const ok = await window.notchBt3D.show($('#miniBtCanvas'), d.kind, d.model, { zoom: 1.3, turntable: true, eye: 0 });
    if (!ok && seq === btPillSeq) notch.classList.remove('bt-3d');   // no WebGL: the flat icon
  }
}
api.onBt && api.onBt(onBt);

/* ---------- System tab: CPU, memory, network, temperature (sampled every 1.5 s only while it's showing) ---------- */
const ST_N = 40, stHist = { Cpu: [], Mem: [], Net: [], Temp: [] };
const fmtRate = (b) => b >= 1e6 ? (b / 1e6).toFixed(b >= 1e7 ? 0 : 1) + ' MB/s' : b >= 1e3 ? Math.round(b / 1e3) + ' KB/s' : Math.round(b) + ' B/s';
const fmtGB = (b) => (b / 1073741824).toFixed(1);
function stLevel(id, v, warn, bad) { $('#st' + id).dataset.lvl = v == null ? '' : v >= bad ? 'bad' : v >= warn ? 'warn' : ''; }
function stSpark(id, v, max) {
  const h = stHist[id]; h.push(v == null ? null : v); if (h.length > ST_N) h.shift();
  const top = max || Math.max(1, ...h.filter((x) => x != null)) * 1.15;
  const pts = h.map((x, i) => [(i + ST_N - h.length) * (100 / (ST_N - 1)), 27 - Math.min(1, (x || 0) / top) * 25]);
  if (pts.length < 2) return;
  const line = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  const card = $('#st' + id);
  card.querySelector('.line').setAttribute('d', line);
  card.querySelector('.area').setAttribute('d', `${line}L100 28L${pts[0][0].toFixed(1)} 28Z`);
}
function stSet(id, v, sub) { const c = $('#st' + id); c.querySelector('.st-v').textContent = v; c.querySelector('.st-sub').textContent = sub || ''; }
async function renderStats() {
  const s = await api.stats().catch(() => null);
  if (!s) return;
  if (s.cpu != null) stSet('Cpu', s.cpu + '%', `${s.cores} cores`);
  stLevel('Cpu', s.cpu, 70, 90); stSpark('Cpu', s.cpu, 100);
  const mp = s.mem ? Math.round(100 * s.mem.used / s.mem.total) : null;
  if (s.mem) stSet('Mem', mp + '%', `${fmtGB(s.mem.used)} of ${Math.round(s.mem.total / 1073741824)} GB`);
  stLevel('Mem', mp, 80, 92); stSpark('Mem', mp, 100);
  if (s.net) stSet('Net', '↓ ' + fmtRate(s.net.rx), '↑ ' + fmtRate(s.net.tx));
  else if (!stHist.Net.length) stSet('Net', '–', api.platform === 'win32' ? '' : 'measuring…');
  stSpark('Net', s.net ? s.net.rx + s.net.tx : null);
  if (s.temp != null) stSet('Temp', Math.round(s.temp) + '°', s.temp >= 90 ? 'Hot' : s.temp >= 75 ? 'Warm' : 'Normal');
  else stSet('Temp', '–', 'Not available');
  stLevel('Temp', s.temp, 75, 90); stSpark('Temp', s.temp, 110);
  if (s.temp != null) { stTempMin = Math.min(stTempMin, s.temp); stTempMax = Math.max(stTempMax, s.temp); }
  stLastSample = s;
  if (sdKind) sdRender();
}
let stTimer = 0, stLastSample = null, stTempMin = Infinity, stTempMax = -Infinity;
function stUpdate() {
  const on = isOpen && $('#tab-system').classList.contains('on');
  if (on && !stTimer) { renderStats(); stTimer = setInterval(renderStats, 1500); }
  else if (!on && stTimer) { clearInterval(stTimer); stTimer = 0; }
  if (!on && sdKind && !isOpen) sdClose();   // notch closed: next time it opens on the overview
}

/* ---------- System tab detail: click CPU / Memory / Network / Temperature for the full stats + top processes ----------
   CPU and Temperature list processes by CPU (the heat comes from there), Memory by resident memory, Network by
   bytes/s (macOS nettop). Your own processes get a Quit button (click twice); one that ignores Quit offers Force quit. */
const SD = {
  Cpu: { kind: 'cpu', title: 'CPU', by: 'cpu', procTitle: 'Using the most CPU' },
  Mem: { kind: 'mem', title: 'Memory', by: 'mem', procTitle: 'Using the most memory' },
  Net: { kind: 'net', title: 'Network', by: 'net', procTitle: 'Using the network' },
  Temp: { kind: 'temp', title: 'Temperature', by: 'cpu', procTitle: 'Heating it up (CPU)' },
};
let sdKind = null, sdBusy = false, sdDetailBusy = false, sdDetail = null;
const sdQuitting = new Map();   // pid → when Quit was sent (still there 3 s later → Force quit)
const fmtMem = (b) => b == null ? '–' : b >= 1073741824 ? (b / 1073741824).toFixed(b >= 10737418240 ? 1 : 2) + ' GB'
  : b >= 1048576 ? Math.round(b / 1048576) + ' MB' : Math.round(b / 1024) + ' KB';
const fmtUptime = (sec) => { const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`; };

function sdOpen(id) {
  sdKind = id; sdDetail = null; sdQuitting.clear();
  const d = $('#stDetail'), cfg = SD[id];
  d.dataset.kind = cfg.kind; d.hidden = false;
  $('#tab-system').classList.add('detail');
  $('#sdTitle').textContent = cfg.title; $('#sdProcTitle').textContent = cfg.procTitle;
  $('#sdIcon').innerHTML = ''; $('#sdIcon').appendChild($('#st' + id + ' .st-h svg').cloneNode(true));
  $('#sdBars').innerHTML = ''; $('#sdStats').innerHTML = ''; $('#sdProcCount').textContent = '';
  $('#sdProcs').innerHTML = '<li class="empty">Loading…</li>';
  if (cfg.kind !== 'temp') api.statsDetail(cfg.kind).catch(() => null);   // primes the CPU per-core deltas
  sdRender(); sdProcs();
}
function sdClose() {
  sdKind = null; $('#stDetail').hidden = true; $('#tab-system').classList.remove('detail');
}
for (const id of Object.keys(SD)) {
  const card = $('#st' + id);
  card.title = `${SD[id].title}: details and top processes`;
  card.addEventListener('click', (e) => { e.stopPropagation(); sdOpen(id); });
}
$('#sdBack').addEventListener('click', (e) => { e.stopPropagation(); sdClose(); });
window.addEventListener('keydown', (e) => {   // Esc: back to the overview first, then (next Esc) close the notch
  if (e.key === 'Escape' && sdKind && isOpen && $('#tab-system').classList.contains('on')) { e.preventDefault(); e.stopPropagation(); sdClose(); }
}, true);

function sdStatsList(rows) {   // [label, value, colour?]
  const dl = $('#sdStats'); dl.innerHTML = '';
  for (const [k, v, c] of rows) {
    if (v == null || v === '') continue;
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    if (c) { const i = document.createElement('i'); i.style.background = c; dt.appendChild(i); }
    dt.appendChild(document.createTextNode(k)); dd.textContent = v;
    dl.append(dt, dd);
  }
}
function sdChart(id, max) {
  const h = stHist[id].filter((x) => x != null);
  const top = max || Math.max(1, ...h) * 1.15;
  const pts = stHist[id].map((x, i) => [(i + ST_N - stHist[id].length) * (100 / (ST_N - 1)), 39 - Math.min(1, (x || 0) / top) * 37]);
  const svg = $('#stDetail .sd-chart');
  if (pts.length < 2) { svg.querySelector('.line').removeAttribute('d'); svg.querySelector('.area').removeAttribute('d'); return; }
  const line = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  svg.querySelector('.line').setAttribute('d', line);
  svg.querySelector('.area').setAttribute('d', `${line}L100 40L${pts[0][0].toFixed(1)} 40Z`);
}

async function sdRender() {
  if (!sdKind) return;
  const id = sdKind, cfg = SD[id], s = stLastSample || {};
  $('#stDetail').dataset.lvl = $('#st' + id).dataset.lvl || '';
  $('#sdVal').textContent = $('#st' + id + ' .st-v').textContent;
  sdChart(id, id === 'Net' ? 0 : id === 'Temp' ? 110 : 100);
  if (cfg.kind !== 'temp' && !sdDetailBusy) {
    sdDetailBusy = true;
    sdDetail = await api.statsDetail(cfg.kind).catch(() => sdDetail);
    sdDetailBusy = false;
    if (sdKind !== id) return;
  }
  const d = sdDetail || {}, bars = $('#sdBars');
  if (id === 'Cpu') {
    $('#sdSub').textContent = d.model ? `${d.model} · ${d.cores} cores` : '';
    bars.innerHTML = d.perCore && d.perCore.length ? '<div class="cores">' + d.perCore.map((v) => `<i style="height:${Math.max(6, v)}%" title="${v}%"></i>`).join('') + '</div>' : '';
    const load = d.load && d.load.some((x) => x > 0) ? d.load.map((x) => x.toFixed(2)).join('  ') : null;
    sdStatsList([['User', d.user != null ? d.user + '%' : '…', '#64d2ff'], ['System', d.system != null ? d.system + '%' : '…', '#ff453a'],
      ['Idle', d.idle != null ? d.idle + '%' : '…'], ['Load (1/5/15 min)', load], ['Up for', d.uptime ? fmtUptime(d.uptime) : null]]);
  } else if (id === 'Mem') {
    const T = d.total || 1, seg = d.wired != null
      ? [['App', d.app, '#bf5af2'], ['Wired', d.wired, '#ff9f0a'], ['Compressed', d.compressed, '#ffd60a'], ['Cached files', d.cached, '#636366']]   // macOS
      : [['Apps', d.app, '#bf5af2'], ['System / kernel', d.kernel, '#ff9f0a'], ['Cached', d.cached, '#636366']];                                 // Linux, Windows
    $('#sdSub').textContent = d.total ? `${fmtMem(d.used)} of ${fmtMem(d.total)}` : '';
    bars.innerHTML = '<div class="stack">' + (d.app != null ? seg : [['Used', d.used, '#bf5af2']])
      .filter((x) => x[1]).map(([k, v, c]) => `<i style="width:${(100 * v / T).toFixed(2)}%;background:${c}" title="${k}"></i>`).join('') + '</div>';
    sdStatsList([...seg.map(([k, v, c]) => [k, v != null ? fmtMem(v) : null, c]), ['Free', d.free != null ? fmtMem(d.free) : null],
      ['Committed', d.committed ? `${fmtMem(d.committed)} of ${fmtMem(d.commitLimit)}` : null],
      [api.platform === 'win32' ? 'Page file used' : 'Swap used', d.swapTotal ? `${fmtMem(d.swapUsed)} of ${fmtMem(d.swapTotal)}` : null],
      ['Pressure', d.pressure != null ? d.pressure + '%' + (d.pressure >= 80 ? ' · high' : d.pressure >= 60 ? ' · elevated' : ' · normal') : null]]);
  } else if (id === 'Net') {
    const peak = Math.max(0, ...stHist.Net.filter((x) => x != null));
    $('#sdSub').textContent = (d.ifaces || []).map((i) => `${i.name} ${i.ip}`).join(' · ');
    bars.innerHTML = '';
    sdStatsList([['Download', s.net ? fmtRate(s.net.rx) : '…', '#30d158'], ['Upload', s.net ? fmtRate(s.net.tx) : '…', '#64d2ff'],
      ['Peak (last minute)', peak ? fmtRate(peak) : null],
      ['Received since boot', d.totalRx != null ? fmtMem(d.totalRx) : null], ['Sent since boot', d.totalTx != null ? fmtMem(d.totalTx) : null]]);
  } else {
    const h = stHist.Temp.filter((x) => x != null), avg = h.length ? h.reduce((a, b) => a + b, 0) / h.length : null;
    const f = fanSt && fanSt.supported && fanSt.fans && fanSt.fans[0];
    $('#sdSub').textContent = s.temp == null ? 'Not available on this computer' : s.temp >= 90 ? 'Hot' : s.temp >= 75 ? 'Warm' : 'Normal';
    bars.innerHTML = '';
    sdStatsList([['Now', s.temp != null ? s.temp.toFixed(1) + '°C' : null, '#ff9f0a'], ['Average (last minute)', avg != null ? avg.toFixed(1) + '°C' : null],
      ['Lowest seen', isFinite(stTempMin) ? stTempMin.toFixed(1) + '°C' : null], ['Highest seen', isFinite(stTempMax) ? stTempMax.toFixed(1) + '°C' : null],
      ['Fan', f ? (f.rpm > 0 ? f.rpm.toLocaleString() + ' rpm' : 'Off') + (f.manual ? ' · custom' : ' · auto') : null],
      ['CPU', s.cpu != null ? s.cpu + '%' : null]]);
  }
  sdProcs();
}

async function sdProcs() {
  if (!sdKind || sdBusy) return;
  const id = sdKind, cfg = SD[id];
  sdBusy = true;
  const r = await api.topProcs(cfg.by, 12).catch(() => null);
  sdBusy = false;
  if (sdKind !== id) return;
  const ul = $('#sdProcs');
  if (ul.querySelector('button.sure')) return;   // don't redraw under a pending "Quit?" click
  ul.innerHTML = '';
  $('#sdProcCount').textContent = r && r.total ? `${r.total} running` : '';
  const empty = (t) => { ul.innerHTML = `<li class="empty">${t}</li>`; };
  if (!r) return empty('Not available');
  if (r.unsupported) return empty('Per-app network use isn\'t available on ' + (api.platform === 'win32' ? 'Windows' : 'Linux'));
  if (r.measuring) return empty('Measuring…');
  if (!r.procs.length) return empty(cfg.by === 'net' ? 'Nothing is using the network' : 'Not available');
  const now = Date.now();
  for (const [pid, at] of sdQuitting) if (now - at > 15000) sdQuitting.delete(pid);
  for (const p of r.procs) {
    const li = document.createElement('li');
    li.className = p.mine ? '' : 'sys';
    li.title = `${p.name} · pid ${p.pid} · ${p.cpu}% CPU · ${fmtMem(p.mem)}` + (p.mine ? '' : ' · owned by the system');
    const n = document.createElement('span'); n.className = 'n'; n.textContent = p.name;
    const v = document.createElement('span'); v.className = 'v';
    if (cfg.by === 'mem') { v.textContent = fmtMem(p.mem); v.classList.toggle('hi', p.mem >= 1073741824); }
    else if (cfg.by === 'net') { v.textContent = `↓${fmtRate(p.rx)} ↑${fmtRate(p.tx)}`; }
    else { v.textContent = p.cpu.toFixed(p.cpu < 10 ? 1 : 0) + '%'; v.classList.toggle('hi', p.cpu >= 50); }
    li.append(n, v);
    if (p.mine) li.appendChild(sdQuitBtn(p, li));
    else { const k = document.createElement('span'); k.className = 'lock'; k.textContent = '—'; k.title = 'System process: can\'t be quit here'; li.appendChild(k); }
    ul.appendChild(li);
  }
}
function sdQuitBtn(p, li) {
  const b = document.createElement('button');
  const stuck = sdQuitting.has(p.pid) && Date.now() - sdQuitting.get(p.pid) > 3000;
  const reset = () => { b.classList.remove('sure'); b.textContent = stuck ? 'Force quit' : '✕'; b.title = stuck ? `${p.name} didn't quit: force it (unsaved work is lost)` : `Quit ${p.name}`; };
  if (stuck) b.classList.add('force');
  reset();
  b.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = stuck ? 'Force?' : 'Quit?'; setTimeout(() => { if (b.isConnected) reset(); }, 3000); return; }
    b.disabled = true;
    const r = await api.quitApp(p.pid, stuck).catch((err) => ({ ok: false, error: err.message }));
    if (r && r.ok) { li.classList.add('gone'); if (!stuck) sdQuitting.set(p.pid, Date.now()); else sdQuitting.delete(p.pid); }
    else if (r && r.needsForce) { sdQuitting.set(p.pid, Date.now() - 3001); li.title = r.error; }   // Windows: no window to close → Force quit
    else { b.disabled = false; b.classList.remove('sure'); b.textContent = '!'; b.title = (r && r.error) || 'Could not quit it'; li.title = b.title; }
    setTimeout(sdProcs, 600);
  });
  return b;
}
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTimeout(stUpdate)));
new MutationObserver(() => stUpdate()).observe(notch, { attributes: true, attributeFilter: ['class'] });

/* ---------- System tab: fan (read; Auto / Custom slider / Max through the root fan service) + top CPU apps ----------
   The slider and buttons are always there. Without the fan service, the first change installs it (admin password),
   then applies what you picked. Errors stay on the card for 10 s instead of being wiped by the next refresh. */
let fanSt = null, fanBusy = false, fanDragging = false, fanErrUntil = 0;
function fanNote(t, err) {
  const n = $('#fanNote'); n.textContent = t || ''; n.classList.toggle('err', !!err); n.title = err ? t : '';
  fanErrUntil = err ? Date.now() + 10000 : 0;
}
function renderFan(st) {
  fanSt = st;
  const card = $('#stFan'), f = st && st.fans && st.fans[0];
  if (!st || !st.supported || !f) {
    $('#fanRpm').textContent = '–'; $('#fanMode').textContent = '';
    card.hidden = !!st;   // no fan (MacBook Air) or not macOS: the top-apps card takes the whole strip
    return;
  }
  card.hidden = false;
  $('#fanRpm').textContent = f.rpm > 0 ? f.rpm.toLocaleString() + ' rpm' : 'Off';
  const max = f.manual && f.target >= f.max - 50;
  const mode = !f.manual ? 'auto' : max ? 'max' : 'manual';
  card.classList.toggle('manual', f.manual);
  $('#fanMode').textContent = f.manual ? (max ? 'Max' : 'Custom') : 'Auto';
  if (!fanBusy) $('#fanSeg').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
  const sl = $('#fanSlider');
  sl.min = f.min; sl.max = f.max; sl.step = 100; sl.hidden = false;
  if (!fanDragging && !fanBusy) sl.value = f.manual ? f.target : Math.max(f.min, f.rpm);
  $('#fanInstall').hidden = true;
  if (!fanBusy && !fanDragging && Date.now() > fanErrUntil) {
    fanNote(f.manual ? `Target ${f.target.toLocaleString()} rpm · Auto again when NotchAll quits`
      : !st.service ? 'First change asks for your admin password (once)' : '');
  }
}
/* make sure the root fan service is there (installing it asks for the password), then run fn */
async function withService(fn) {
  if (!fanSt || !fanSt.service) {
    fanNote('Waiting for your password…');
    const r = await api.fans.service(true).catch((e) => ({ ok: false, error: e.message }));
    if (!r || !r.ok) return r || { ok: false, error: 'Install failed' };
    fanSt = await api.fans.read();
  }
  return fn();
}
async function fanAct(fn, msg) {
  fanBusy = true; fanNote(msg || '');
  const r = await withService(fn).catch((e) => ({ ok: false, error: e.message }));
  fanBusy = false;
  if (r && r.cancelled) fanNote('');
  else if (!r || !r.ok) fanNote((r && r.error ? r.error.replace(/^\d+:\d+: execution error: /, '') : 'Failed'), true);
  renderFan(await api.fans.read());
}
$('#fanSeg').addEventListener('click', (e) => {
  e.stopPropagation();
  const b = e.target.closest('button'); if (!b || fanBusy || !fanSt) return;
  const f = fanSt.fans[0]; if (!f) return;
  $('#fanSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  if (b.dataset.m === 'auto') fanAct(() => api.fans.auto(f.id));
  else if (b.dataset.m === 'max') fanAct(() => api.fans.set(f.id, f.max), 'Spinning up…');
  else fanAct(() => api.fans.set(f.id, +$('#fanSlider').value || Math.round((f.min + f.max) / 2)), 'Spinning up…');
});
$('#fanSlider').addEventListener('input', (e) => {
  e.stopPropagation(); fanDragging = true;
  $('#fanSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.m === 'manual'));
  fanNote(`Target ${(+e.target.value).toLocaleString()} rpm`);
});
$('#fanSlider').addEventListener('change', (e) => {
  e.stopPropagation(); fanDragging = false;
  const f = fanSt && fanSt.fans[0]; if (f) fanAct(() => api.fans.set(f.id, +e.target.value), 'Setting speed…');
});
for (const ev of ['click', 'pointerdown']) $('#fanSlider').addEventListener(ev, (e) => e.stopPropagation());

async function renderTop() {
  const list = await api.topApps().catch(() => []);
  const ul = $('#topList'); ul.innerHTML = '';
  if (!list.length) { ul.innerHTML = '<li class="empty">Not available</li>'; return; }
  for (const p of list) {
    const li = document.createElement('li');
    li.innerHTML = '<span class="n"></span><span class="c"></span>';
    li.querySelector('.n').textContent = p.name; li.title = `${p.name} · pid ${p.pid}`;
    const c = li.querySelector('.c'); c.textContent = p.cpu + '%'; c.classList.toggle('hi', p.cpu >= 50);
    if (p.mine) {
      const b = document.createElement('button'); b.textContent = '✕'; b.title = `Quit ${p.name}`;
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '?'; b.title = 'Click again to quit'; setTimeout(() => { b.dataset.sure = ''; b.textContent = '✕'; }, 2500); return; }
        const r = await api.quitApp(p.pid); if (!r.ok) fanNote(r.error, true); renderTop();
      });
      li.appendChild(b);
    }
    ul.appendChild(li);
  }
}
let st2Timer = 0, st2N = 0;
function st2Update() {
  const on = isOpen && $('#tab-system').classList.contains('on');
  const tick = () => { api.fans.read().then(renderFan); if (st2N++ % 2 === 0 && !sdKind) renderTop(); };
  if (on && !st2Timer) { st2N = 0; tick(); st2Timer = setInterval(tick, 1500); }
  else if (!on && st2Timer) { clearInterval(st2Timer); st2Timer = 0; }
}
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTimeout(st2Update)));
new MutationObserver(() => st2Update()).observe(notch, { attributes: true, attributeFilter: ['class'] });
if (api.platform !== 'darwin') $('#stFan').hidden = true;
$('#fanInstall').textContent = 'Control the fan…';

/* ---------- Dev Ports tab: the local servers listening on this computer (src/ports.js reads them in main) ----------
   Each row: the port · what it is (vite, next, postgres…) and its project · how long it's been up. Hover for Open,
   Copy URL, Show folder and Stop (click twice; still running 3 s later → Force quit). Refreshes every 3 s while the
   tab shows. Other apps that listen (AirPlay, Spotify, editors) are hidden unless you ask for them. */
let ptData = { ports: [], others: 0 }, ptAll = false, ptTimer = 0, ptBusy = false, ptSure = null, ptNoteT = 0;
function ptEsc(t) { return String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const ptUp = (s) => s == null ? '' : s < 60 ? 'just started' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m` : `${Math.floor(s / 86400)}d`;
const PT_ICON = {
  open: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
};
const ptBtn = (act, title, label) => `<button data-act="${act}" title="${title}"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${PT_ICON[act]}</svg>${label ? `<span>${label}</span>` : ''}</button>`;
function ptNote(msg, bad) {
  const n = $('#ptNote'); n.textContent = msg; n.classList.toggle('bad', !!bad);
  clearTimeout(ptNoteT); ptNoteT = setTimeout(() => { n.textContent = ''; n.classList.remove('bad'); }, 3000);
}
function ptRender() {
  const q = $('#ptQuery').value.trim().toLowerCase().replace(/^:/, '');
  const rows = ptData.ports.filter((r) => !q || String(r.port).startsWith(q) || [r.label, r.project, r.proc, r.cmd].some((x) => x && String(x).toLowerCase().includes(q)));
  const dev = ptData.ports.filter((r) => r.dev).length;
  $('#ptSummary').innerHTML = ptData.error ? `<b class="bad">Couldn't read ports</b>`
    : dev ? `<b class="ok">${dev} running</b>` : '<span>Nothing running</span>';
  $('#ptList').innerHTML = rows.map((r) => {
    const sure = ptSure && ptSure.pid === r.pid;
    const sub = [r.project, r.addr !== '127.0.0.1' && r.addr !== '::1' ? 'on your network' : '', ptUp(r.secs)].filter(Boolean).join(' · ');
    return `<li data-key="${ptEsc(r.key)}" data-dev="${r.dev ? 1 : 0}" tabindex="0" title="${ptEsc(r.cmd)}\npid ${r.pid}${r.cwd ? `\n${ptEsc(r.cwd)}` : ''}">
      <b class="pt-port">:${r.port}</b>
      <div class="nm"><b>${ptEsc(r.label)}</b><span>${ptEsc(sub)}</span></div>
      <div class="acts">${r.web ? ptBtn('open', `Open localhost:${r.port}`) + ptBtn('copy', 'Copy URL') : ''}${r.cwd && r.dev ? ptBtn('folder', 'Show the folder') : ''}${r.dev ? ptBtn('stop', sure ? (ptSure.force ? 'Force quit' : 'Click again to stop') : `Stop ${r.label}`, sure ? (ptSure.force ? 'Force quit' : 'Stop?') : '') : ''}</div>
    </li>`;
  }).join('');
  $('#ptList').querySelectorAll('li').forEach((li) => { if (ptSure && li.dataset.key.startsWith(ptSure.pid + ':')) li.classList.add('sure'); });
  const empty = $('#ptEmpty');
  empty.hidden = rows.length > 0;
  empty.innerHTML = q ? `Nothing on <b>${ptEsc(q)}</b>${ptAll ? '' : '. Other apps are hidden: Show them below.'}`
    : 'No dev servers running.<br>Start one (<code>npm run dev</code>, <code>rails s</code>, <code>docker compose up</code>…) and it shows here.';
  $('#ptAll').hidden = !ptAll && !ptData.others;
  $('#ptAll').textContent = ptAll ? 'Hide other apps' : `${ptData.others} other app${ptData.others === 1 ? '' : 's'} listening · Show`;
}
async function ptLoad() {
  if (ptBusy) return; ptBusy = true;
  try { ptData = (await api.ports.list(ptAll)) || { ports: [], others: 0 }; } catch (e) { ptData = { ports: [], others: 0, error: e.message }; }
  ptBusy = false; $('#ptRefresh').classList.remove('spin');
  ptRender();
}
function ptUpdate() {
  const on = isOpen && $('#tab-ports').classList.contains('on');
  if (on && !ptTimer) { ptLoad(); ptTimer = setInterval(ptLoad, 3000); }
  else if (!on && ptTimer) { clearInterval(ptTimer); ptTimer = 0; ptSure = null; }
}
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTimeout(ptUpdate)));
new MutationObserver(() => ptUpdate()).observe(notch, { attributes: true, attributeFilter: ['class'] });
$('#ptRefresh').addEventListener('click', (e) => { e.stopPropagation(); $('#ptRefresh').classList.add('spin'); ptLoad(); });
$('#ptAll').addEventListener('click', (e) => { e.stopPropagation(); ptAll = !ptAll; ptLoad(); });
$('#ptQuery').addEventListener('input', ptRender);
$('#ptQuery').addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; ptRender(); } });
$('#ptList').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]'), li = e.target.closest('li');
  if (!li) return;
  e.stopPropagation();
  const r = ptData.ports.find((x) => x.key === li.dataset.key); if (!r) return;
  const act = b ? b.dataset.act : r.web ? 'open' : null;   // a click on the row opens it
  if (act === 'open') { const res = await api.ports.open(r.port); if (!res.ok) ptNote(res.error, true); }
  else if (act === 'copy') { await api.color.copy(`http://localhost:${r.port}`); ptNote(`Copied http://localhost:${r.port}`); }
  else if (act === 'folder') { const res = await api.ports.reveal(r.cwd); if (!res.ok) ptNote(res.error, true); }
  else if (act === 'stop') {
    if (!ptSure || ptSure.pid !== r.pid) { ptSure = { pid: r.pid, force: false, t: setTimeout(() => { ptSure = null; ptRender(); }, 3000) }; ptRender(); return; }
    clearTimeout(ptSure.t);
    const force = ptSure.force, res = await api.ports.stop(r.pid, force);
    ptSure = null;
    if (!res.ok) { ptNote(res.error, true); ptLoad(); return; }
    ptNote(`${force ? 'Force quit' : 'Stopping'} ${r.label} on :${r.port}`);
    ptData.ports = ptData.ports.filter((x) => x.pid !== r.pid); ptRender();
    // still listening 3 s later (it ignored the polite stop): offer Force quit on its row
    if (!force) setTimeout(async () => {
      await ptLoad();
      if (ptData.ports.some((x) => x.pid === r.pid)) { ptSure = { pid: r.pid, force: true, t: setTimeout(() => { ptSure = null; ptRender(); }, 6000) }; ptNote(`${r.label} is still running`, true); ptRender(); }
    }, 3000);
  }
});

/* ---------- Servers tab: uptime monitor (checks run in main, src/servers.js; this only draws and edits the list) ----------
   Each row: status dot · name + target · up/down history bars · response time · last checked. Hover a row for
   Check now / Pause / Edit / Remove. A server that's down shows its error and a red count on the tab button. */
let svList = [], svEditId = null, svType = 'http', svTick = 0;
const svEsc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svAgo = (ms) => { if (!ms) return '—'; const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`; };
const svEvery = (sec) => sec < 60 ? `${sec}s` : sec < 3600 ? `${Math.round(sec / 60)}m` : `${Math.round(sec / 3600)}h`;
const svShort = (s) => s.type === 'http' ? s.target.replace(/^https?:\/\//, '').replace(/\/$/, '') : s.target;
const SV_ICON = {
  check: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  pause: '<path d="M9 5v14M15 5v14"/>', play: '<polygon points="7 4 19 12 7 20 7 4"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', remove: '<path d="M18 6 6 18M6 6l12 12"/>',
};
const svBtn = (act, title) => `<button data-act="${act}" title="${title}"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${SV_ICON[act]}</svg></button>`;

function svRender() {
  const down = svList.filter((s) => s.status === 'down').length, up = svList.filter((s) => s.status === 'up').length;
  notch.classList.toggle('sv-down', down > 0);   // the glow turns red (style.css › Glow)
  $('#svBadge').textContent = down ? String(down) : '';
  const offline = svList.find((s) => s.offline);   // our own connection is down: checks wait for it to come back
  $('#svSummary').innerHTML = !svList.length ? 'No servers'
    : offline ? `<b>You're offline</b><span>checks resume when you reconnect</span>`
    : down ? `<b class="bad">${down} down</b><span>${up} up</span>`
    : up ? `<b class="ok">${up === svList.length ? (up === 1 ? 'Up' : `All ${up} up`) : `${up} up`}</b>${svList.length - up ? `<span>${svList.length - up} paused or checking</span>` : ''}`
    : `<span>${svList.length} checking</span>`;
  $('#svEmpty').hidden = svList.length > 0 || !$('#svForm').hidden || !!svDetailId;
  const ul = $('#svList');
  ul.hidden = !$('#svForm').hidden || !!svDetailId;
  if (!svDetailId) $('#svDetail').hidden = true;
  // down first, then by name
  const rank = { down: 0, pending: 1, up: 2, paused: 3 };
  const rows = [...svList].sort((a, b) => (rank[a.status] - rank[b.status]) || a.name.localeCompare(b.name));
  ul.innerHTML = rows.map((s) => {
    const hist = (s.history || []).slice(-SV_BARS);
    const okMs = hist.filter((h) => h.up).map((h) => h.ms), top = Math.max(200, ...okMs);
    // one bar per check: height = response time (relative to the slowest), red full-height = failed
    const bars = hist.map((h) => h.up ? `<i class="u${h.ms >= SV_SLOW ? ' slow' : ''}" style="height:${Math.max(18, Math.round(100 * h.ms / top))}%"></i>` : '<i class="d"></i>').join('');
    // uptime over the last 24 h (saved history, survives restarts); before there is any, the recent checks
    const uptime = s.uptime24 != null ? s.uptime24 : hist.length ? Math.round(1000 * hist.filter((h) => h.up).length / hist.length) / 10 : null;
    const main = s.offline && s.status !== 'paused' ? '<b class="wait">Offline</b>' : s.status === 'up' ? `<b class="${s.ms >= SV_SLOW ? 'slow' : ''}">${s.ms} ms</b>` : s.status === 'down' ? '<b class="bad">Down</b>' : s.status === 'unreachable' ? '<b class="wait">No VPN</b>' : s.status === 'paused' ? '<b>Paused</b>' : '<b class="wait">Checking…</b>';
    const sub = s.offline && s.status !== 'paused' ? `<span>Not checked while you're offline</span>` : s.status === 'down' ? `<span class="err">${svEsc(s.error)}</span> · for ${svAgo(s.since).replace(' ago', '')}` : s.status === 'unreachable' ? `<span>Needs the VPN · not counted as down</span>` : svEsc(svShort(s)) + svChips(s);
    const tip = `Every ${svEvery(s.interval)}${uptime != null ? ` · ${uptime}% up over the last ${hist.length} checks` : ''}`;
    const st = s.offline && s.status !== 'paused' ? 'offline' : s.status;
    return `<li data-id="${s.id}" data-st="${st}" tabindex="0" aria-label="${svEsc(s.name)}: ${st}">
      <span class="dot"></span>
      <div class="nm"><b>${svEsc(s.name)}</b><span>${sub}</span></div>
      <div class="hist" title="${tip}">${bars}</div>
      <div class="ms">${main}<span data-at="${s.at || ''}">${svMeta(s, uptime)}</span></div>
      <div class="acts">${svBtn('check', 'Check now')}${svBtn(s.paused ? 'play' : 'pause', s.paused ? 'Resume' : 'Pause')}${svBtn('edit', 'Edit')}${svBtn('remove', 'Remove (click twice)')}</div>
    </li>`;
  }).join('');
  $('#svCheckAll').classList.remove('spin');
  if (svDetailId) svDetailRender(null);
  if (isOpen && svList.length && $('#tab-servers').classList.contains('on')) tip('server-detail', 'Click a server to see its 24-hour history, uptime and expiry dates');   // the detail view follows the live state (the chart refreshes on open / Check now)
}
const SV_BARS = 30, SV_SLOW = 1000;
const svMeta = (s, uptime) => s.paused ? `every ${svEvery(s.interval)}` : s.muted ? `muted ${svLeft(s.muteUntil)}` : `${uptime != null && uptime < 100 ? uptime + '% · ' : ''}${svAgo(s.at)}`;
const svDays = (ms) => (ms ? Math.floor((ms - Date.now()) / 86400e3) : null);
const svLeft = (ms) => { const m = Math.max(1, Math.round((ms - Date.now()) / 60e3)); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`; };
/* small chips after the address: a certificate or domain expiring within 30 days, muted */
function svChips(s) {
  const chip = (txt, cls, tip) => ` <em class="svc ${cls}" title="${svEsc(tip)}">${txt}</em>`;
  let out = '';
  const c = svDays(s.certExpires), d = svDays(s.domainExpires);
  if (c != null && c <= 30) out += chip(c < 0 ? 'Cert expired' : `Cert ${c}d`, c <= 7 ? 'bad' : 'warn', `TLS certificate expires ${new Date(s.certExpires).toLocaleDateString()}`);
  if (d != null && d <= 30) out += chip(d < 0 ? 'Domain expired' : `Domain ${d}d`, d <= 7 ? 'bad' : 'warn', `${s.domain} expires ${new Date(s.domainExpires).toLocaleDateString()}`);
  if (s.health && s.health.status === 'warn') out += chip('Degraded', 'warn', `Health: ${s.health.checks.filter((x) => x.status !== 'pass').map((x) => x.name + (x.output ? ` (${x.output})` : '')).join(', ') || 'warn'}`);
  if (s.muted) out += chip('Muted', 'mute', `Alerts held until ${new Date(s.muteUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
  return out;
}

/* ---------- one server up close: click a row ----------
   The last 24 hours in 15-minute bars (height = average response, red = it was down then, empty = not checked),
   uptime 24 h / 7 d, average response, the certificate and domain expiry, the incidents, and Mute for a deploy. */
let svDetailId = null;
async function svDetail(id) {
  svDetailId = id;
  $('.svd-mute').hidden = true;
  svDetailRender(await api.servers.detail(id).catch(() => null));
}
function svDetailClose() { svDetailId = null; svRender(); }
function svDetailRender(d) {
  const s = svList.find((x) => x.id === svDetailId), box = $('#svDetail');
  if (!s) { svDetailId = null; box.hidden = true; svRender(); return; }   // removed meanwhile: back to the list, not a blank tab
  box.hidden = false; $('#svList').hidden = true; $('#svEmpty').hidden = true;
  const st = s.offline && s.status !== 'paused' ? 'offline' : s.status;
  box.dataset.st = st;
  $('.svd-nm b').textContent = s.name;
  $('.svd-nm span').textContent = `${st === 'up' ? `Up · ${s.ms} ms` : st === 'down' ? `Down · ${s.error}` : st === 'unreachable' ? 'Needs the VPN' : st === 'paused' ? 'Paused' : st === 'offline' ? "You're offline" : 'Checking…'} · ${svShort(s)}`;
  box.querySelector('[data-d="mute"]').textContent = s.muted ? `Unmute (${svLeft(s.muteUntil)})` : 'Mute';
  if (d) {
    const top = Math.max(200, ...d.chart.filter((x) => x.ms).map((x) => x.ms));
    $('.svd-chart').innerHTML = d.chart.map((x) => {
      // red: it was down (an incident); amber: a check failed but passed on retry (a blip); grey: not checked
      const down = x.down != null ? x.down : x.up < x.n, blip = !!x.blip;
      const tip = `${new Date(x.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}: ${!x.n ? 'not checked (NotchAll closed, asleep or offline)' : down ? `down (${x.n - x.up} of ${x.n} checks failed)` : blip ? `${x.n - x.up} failed check${x.n - x.up === 1 ? '' : 's'}, passed on retry · ${x.ms || '—'} ms` : `${x.ms} ms`}`;
      return !x.n ? `<i class="e" title="${tip}"></i>` : down ? `<i class="d" title="${tip}"></i>`
        : blip ? `<i class="b" style="height:${Math.max(12, Math.round(100 * (x.ms || top) / top))}%" title="${tip}"></i>`
        : `<i class="u${x.ms >= SV_SLOW ? ' slow' : ''}" style="height:${Math.max(12, Math.round(100 * x.ms / top))}%" title="${tip}"></i>`;
    }).join('');
    svDetail.last = d;
  }
  const c = svDays(s.certExpires), dm = svDays(s.domainExpires);
  const stat = (k, v, cls = '') => `<div class="${cls}"><span>${k}</span><b>${v}</b></div>`;
  const pct = (v) => (v == null ? '—' : `${v}%`);
  $('.svd-stats').innerHTML =
    stat('Uptime 24h', pct(s.uptime24), s.uptime24 != null && s.uptime24 < 99 ? 'warn' : '') +
    stat('Uptime 7d', pct(s.uptime7), s.uptime7 != null && s.uptime7 < 99 ? 'warn' : '') +
    stat('Avg response', s.avg24 != null ? `${s.avg24} ms` : '—') +
    (s.type === 'http' && /^https:/.test(s.target) ? stat('Certificate', c == null ? '—' : c < 0 ? 'Expired' : `${c} days`, c != null && c <= 7 ? 'bad' : c != null && c <= 30 ? 'warn' : '') : '') +
    (s.domain ? stat('Domain', s.domainUnsupported ? `n/a (.${s.domain.split('.').pop()})` : dm == null ? '…' : dm < 0 ? 'Expired' : `${dm} days`, dm != null && dm <= 7 ? 'bad' : dm != null && dm <= 30 ? 'warn' : '') : '');
  svTimingRender(s);
  svHealthRender(s);
  // incidents cleared a moment ago (Undo still possible): only the open one shows
  const inc = (d || svDetail.last || { incidents: [] }).incidents.filter((x) => !svIncCleared.has(s.id) || x.end == null);
  $('.svd-inc-hd').hidden = !inc.some((x) => x.end != null);
  const fmtT = (t) => { const x = new Date(t), today = x.toDateString() === new Date().toDateString(); return (today ? '' : x.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ') + x.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  $('.svd-inc').innerHTML = inc.length ? inc.slice(0, 8).map((x) => `<li class="${x.end ? '' : 'open'}"><i></i><b>${x.end ? `Down ${svDur(x.end - x.start)}` : 'Down now'}</b><span>${fmtT(x.start)}</span><em>${svEsc(x.error || '')}</em></li>`).join('')
    : '<li class="none">No incidents saved yet</li>';
}
/* the last check, phase by phase: where the time went (the slowest phase is highlighted) */
const SV_PHASES = [['dns', 'DNS'], ['connect', 'Connect'], ['tls', 'TLS'], ['ttfb', 'Server'], ['download', 'Download']];
function svTimingRender(s) {
  const box = $('.svd-timing'), t = s.timing;
  const parts = t ? SV_PHASES.filter(([k]) => t[k] != null).map(([k, label]) => ({ k, label, ms: t[k] })) : [];
  box.hidden = !parts.length;
  if (!parts.length) return;
  const sum = parts.reduce((a, p) => a + p.ms, 0) || 1, top = parts.reduce((a, p) => (p.ms > a.ms ? p : a));
  box.innerHTML = `<div class="svt-bar" title="Last check, ${sum} ms">${parts.map((p) => `<i class="${p.k}" style="flex:${Math.max(p.ms, sum * 0.03)}" title="${p.label}: ${p.ms} ms"></i>`).join('')}</div>`
    + `<div class="svt-leg">${parts.map((p) => `<span class="${p.k}${p === top && parts.length > 1 ? ' top' : ''}"><i></i>${p.label} <b>${p.ms} ms</b></span>`).join('')}</div>`;
}
/* the health JSON's checks: one row each (fail / warn first), with what it said */
function svHealthRender(s) {
  const ul = $('.svd-health'), h = s.health;
  ul.hidden = !h;
  if (!h) return;
  const rank = { fail: 0, warn: 1, pass: 2 };
  const rows = h.checks.length ? [...h.checks].sort((a, b) => rank[a.status] - rank[b.status]) : [{ name: 'Overall', status: h.status }];
  ul.innerHTML = `<li class="hd"><b>Health</b><span>${h.version ? 'v' + svEsc(h.version) : ''}</span></li>`
    + rows.map((c) => `<li class="${c.status}"><i></i><b>${svEsc(c.name)}</b><span>${c.ms != null ? c.ms + ' ms' : ''}</span><em>${svEsc(c.output || (c.status === 'pass' ? 'OK' : c.status))}</em></li>`).join('');
}
const svIncCleared = new Set();   // server ids whose incidents were just cleared (until Undo has passed)
const svDur = (ms) => { const m = Math.round(ms / 60e3); return m < 1 ? `${Math.max(1, Math.round(ms / 1000))}s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
$('#svList').addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  const li = e.target.closest('li[data-id]'); if (!li) return;
  e.stopPropagation(); svDetail(li.dataset.id);
});
$('#svList').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('li[data-id]')) { e.preventDefault(); svDetail(e.target.dataset.id); } });
$('#svdBack').addEventListener('click', (e) => { e.stopPropagation(); svDetailClose(); });
$('#svDetail').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  e.stopPropagation();
  const s = svList.find((x) => x.id === svDetailId); if (!s) return;
  if (b.dataset.d === 'check') { api.servers.check(s.id); setTimeout(() => svDetailId === s.id && svDetail(s.id), 2500); }
  else if (b.dataset.d === 'edit') { const id = s.id; svDetailId = null; $('#svDetail').hidden = true; svOpenForm(svList.find((x) => x.id === id)); }
  else if (b.dataset.d === 'mute') { if (s.muted) api.servers.mute(s.id, 0); else $('.svd-mute').hidden = !$('.svd-mute').hidden; }
  else if (b.dataset.m) { api.servers.mute(s.id, +b.dataset.m); $('.svd-mute').hidden = true; }
  else if (b.dataset.d === 'clear-inc') {
    // hidden at once, cleared for good only once Undo has passed (like removing a server)
    const id = s.id;
    svIncCleared.add(id); svDetailRender(null);
    offerUndo(`Cleared ${s.name}'s incidents`, async () => { await api.servers.clearIncidents(id); svIncCleared.delete(id); if (svDetailId === id) svDetail(id); },
      () => { svIncCleared.delete(id); if (svDetailId === id) svDetailRender(null); });
  }
});
$('#svDetail').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); svDetailClose(); } });
$('#svList').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  e.stopPropagation();
  const id = b.closest('li').dataset.id, s = svList.find((x) => x.id === id); if (!s) return;
  const act = b.dataset.act;
  if (act === 'check') { b.classList.add('spin'); api.servers.check(id); }
  else if (act === 'pause' || act === 'play') api.servers.update(id, { paused: act === 'pause' });
  else if (act === 'edit') svOpenForm(s);
  else if (act === 'remove') {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.classList.add('sure'); b.title = 'Click again to remove'; setTimeout(() => { b.dataset.sure = ''; b.classList.remove('sure'); }, 2500); return; }
    // hidden at once, removed (with its history) only once Undo has passed
    svHidden.add(id); svList = svRaw.filter((x) => !svHidden.has(x.id)); if (svDetailId === id) svDetailId = null; svRender();
    offerUndo(`Removed ${s.name}`, () => { api.servers.remove(id); svHidden.delete(id); },
      () => { svHidden.delete(id); svList = svRaw.filter((x) => !svHidden.has(x.id)); svRender(); });
  }
});

function svSetType(t) {
  svType = t;
  document.querySelectorAll('#svType button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  $('#svTarget').placeholder = t === 'http' ? 'https://example.com/health' : 'db.example.com:5432';
  $('#svExpect').hidden = t !== 'http';   // the content check is for web pages
}
function svOpenForm(s) {
  svEditId = s ? s.id : null;
  svSetType(s ? s.type : 'http');
  $('#svName').value = s ? s.name : '';
  $('#svTarget').value = s ? s.target : '';
  $('#svInterval').value = String(s ? s.interval : 60);
  $('#svExpStatus').value = s && s.expectStatus ? String(s.expectStatus) : '';
  $('#svExpText').value = s ? s.expectText || '' : '';
  $('#svHealth').checked = !!(s && s.health);
  if (!$('#svInterval').value) $('#svInterval').value = '60';
  $('#svErr').textContent = ''; $('#svTarget').removeAttribute('aria-invalid');
  $('#svSave').textContent = s ? 'Save' : 'Add';
  $('#svForm').hidden = false;
  svRender();
  setTimeout(() => $('#svTarget').focus());
}
function svCloseForm() { $('#svForm').hidden = true; svEditId = null; svRender(); }
document.querySelectorAll('#svType button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); svSetType(b.dataset.t); }));
$('#svAdd').addEventListener('click', (e) => { e.stopPropagation(); svOpenForm(null); });
$('#svCancel').addEventListener('click', (e) => { e.stopPropagation(); svCloseForm(); });
$('#svCheckAll').addEventListener('click', (e) => { e.stopPropagation(); if (!svList.some((x) => !x.paused)) return; $('#svCheckAll').classList.add('spin'); api.servers.check(); setTimeout(() => $('#svCheckAll').classList.remove('spin'), 9000); });
$('#svTarget').addEventListener('input', () => { $('#svErr').textContent = ''; $('#svTarget').removeAttribute('aria-invalid'); });
$('#svForm').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); svCloseForm(); } });
$('#svForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = { name: $('#svName').value, type: svType, target: $('#svTarget').value, interval: +$('#svInterval').value,
    expectStatus: $('#svExpStatus').value.trim(), expectText: $('#svExpText').value, health: $('#svHealth').checked };
  if (data.expectStatus && !/^[1-5]\d\d$/.test(data.expectStatus)) { $('#svErr').textContent = 'Expected status: a code like 200'; $('#svExpStatus').focus(); return; }
  const r = svEditId ? await api.servers.update(svEditId, data) : await api.servers.add(data);
  if (!r.ok) { $('#svErr').textContent = r.error || 'Could not save'; $('#svTarget').setAttribute('aria-invalid', 'true'); $('#svTarget').focus(); return; }
  svCloseForm();
});

// svRaw: what main has; svList: minus a server removed a moment ago (still undoable, see offerUndo)
let svRaw = [];
const svHidden = new Set();
api.servers.onState((l) => { svRaw = l; svList = l.filter((x) => !svHidden.has(x.id)); svRender(); });
api.servers.list().then((l) => { svRaw = l; svList = l.filter((x) => !svHidden.has(x.id)); svRender(); });
api.servers.onAlert(() => { const b = $('#svBadge'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); });
// "12s ago" stays current while the tab is showing
function svTickUpdate() {
  const on = isOpen && $('#tab-servers').classList.contains('on');
  if (on && !svTick) svTick = setInterval(() => document.querySelectorAll('#svList .ms span[data-at]').forEach((sp) => { const li = sp.closest('li'), s = svList.find((x) => x.id === li.dataset.id); if (s) { const h = (s.history || []).slice(-SV_BARS); sp.textContent = svMeta(s, h.length ? Math.round(1000 * h.filter((x) => x.up).length / h.length) / 10 : null); } }), 1000);
  else if (!on && svTick) { clearInterval(svTick); svTick = 0; }
}
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTimeout(svTickUpdate)));
new MutationObserver(svTickUpdate).observe(notch, { attributes: true, attributeFilter: ['class'] });


/* ---------- mini Notes on Now Playing (Settings › General › Right side of Now Playing: Notes) ----------
   macOS: Apple Notes · elsewhere: Markdown files in Documents/NotchAll Notes (src/quicknotes.js).
   Small: the latest notes beside the player. Expanded (⤢, a note, or +): the player steps aside for a mini Notes app,
   notes + search on the left, the editor on the right. Saves as you type (first line = title), Esc goes back.
   Apple Notes with formatting, checklists or attachments open read-only here, so editing never loses anything. */
let qnState = { notes: [], ok: true, kind: '', label: '' }, qnBusy = false, qnLoaded = false;
let qnFull = false, qnQuery = '';
let qnCur = null;   // the note in the editor: { id (null = new, not saved yet), editable, dirty, saving, again }
function qnOn() { return S.homeSide === 'notes' && tabOn('home'); }
function qnApply() {
  $('#tab-home').classList.toggle('notes-on', S.homeSide === 'notes');
  $('#tab-home').classList.toggle('camera-on', S.homeSide === 'camera');
  if (S.homeSide !== 'notes' && qnFull) qnSetFull(false);
  document.querySelectorAll('#homeSwitch button').forEach((b) => { const on = b.dataset.side === (S.homeSide || 'calendar'); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  if (qnOn() && isOpen && !qnLoaded) qnRefresh();
  camUpdate();
}
const qnWhen = (ms) => {
  if (!ms) return '';
  const d = new Date(ms), now = new Date(), s = (now - d) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (s < 6 * 86400) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};
const qnEsc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const QN_LOCK = '<svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
function qnMsg(text, kind) { const m = $('#qnMsg'); m.textContent = text || ''; m.title = text || ''; m.className = kind || ''; clearTimeout(qnMsg.t); if (text && kind === 'ok') qnMsg.t = setTimeout(() => qnMsg(''), 2500); }
function qnRender() {
  const apple = qnState.kind === 'apple';
  $('#qnOpen').title = apple ? 'Open Apple Notes' : 'Open the NotchAll Notes folder';
  $('#qnEdOpen').textContent = apple ? 'Open in Notes' : 'Open file';
  $('#qnFull').title = qnFull ? 'Smaller (back to the player)' : 'Bigger: notes list + editor';
  const ul = $('#qnList');
  if (!qnState.ok) {
    qnMsg(qnState.denied ? 'Notes access is off' : 'Could not read notes', 'err');
    ul.innerHTML = `<li class="empty">${qnEsc(qnState.denied ? 'Allow NotchAll in System Settings › Privacy & Security › Automation › Notes.' : (qnState.error || ''))}</li>`;
    return;
  }
  const q = qnQuery.trim().toLowerCase();
  const list = q ? qnState.notes.filter((n) => `${n.title} ${n.snippet}`.toLowerCase().includes(q)) : qnState.notes;
  if (!list.length) { ul.innerHTML = `<li class="empty">${!qnLoaded ? 'Loading…' : q ? 'No notes match.' : 'No notes yet. Press + to write one.'}</li>`; return; }
  ul.innerHTML = list.map((n) => `<li data-id="${qnEsc(n.id)}" tabindex="0" class="${qnCur && qnCur.id === n.id ? 'on' : ''}" title="${qnEsc(n.title)}${n.snippet ? '\n' + qnEsc(n.snippet) : ''}">
    <b>${n.locked ? QN_LOCK : ''}${qnEsc(n.title)}</b><span>${qnEsc(n.snippet)}</span><i>${qnWhen(n.at)}</i></li>`).join('');
}
async function qnRefresh(force) {
  if (qnBusy) return; qnBusy = true;
  try { const r = await api.qnotes.list(!!force); qnState = r; qnLoaded = true; if (r.ok && $('#qnMsg').className === 'err') qnMsg(''); }
  finally { qnBusy = false; qnRender(); }
}
// main answers list() from its disk cache at once and fetches a fresh list in the background; it lands here
api.qnotes.onUpdated((r) => {
  if (!r) return;
  qnState = r; qnLoaded = true;
  if (r.ok && $('#qnMsg').className === 'err') qnMsg('');
  qnRender();
});
function qnSetFull(on) {
  qnFull = !!on;
  $('#tab-home').classList.toggle('notes-full', qnFull);
  if (!qnFull) { qnSave(); $('#qnText').blur(); }
  qnRender();
}
function qnState2(text) { $('#qnEdState').textContent = text || ''; }
function qnShowEditor(note) {
  qnCur = { id: note.id || null, editable: note.editable !== false, dirty: false, saving: false, again: false };
  const t = $('#qnText');
  t.value = note.text || ''; t.readOnly = !qnCur.editable;
  $('#qnRO').hidden = qnCur.editable; $('#qnRO').textContent = note.reason || '';
  $('#qnDel').hidden = !qnCur.id; $('#qnEdOpen').hidden = !qnCur.id;
  qnState2(qnCur.id ? (qnCur.editable ? `Edited ${qnWhen(note.at)}` : 'Read-only') : 'New note');
  qnRender();
}
async function qnOpenNote(id) {
  await qnSave();
  if (!qnFull) qnSetFull(true);
  qnState2('Opening…');
  const r = await api.qnotes.get(id);
  if (!r.ok) { qnMsg(r.denied ? 'Notes access is off' : r.error, 'err'); qnState2(''); return; }
  qnShowEditor(r.note);
  if (qnCur.editable) { const t = $('#qnText'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
}
async function qnNewNote() {
  await qnSave();
  if (!qnFull) qnSetFull(true);
  qnShowEditor({ id: null, text: '', editable: true });
  $('#qnText').focus();
}
/* save the editor if it changed: a new note is created on its first save, then updated; one save at a time */
async function qnSave() {
  const c = qnCur;
  if (!c || !c.dirty || !c.editable) return;
  if (c.saving) { c.again = true; return; }
  const text = $('#qnText').value;
  if (!text.trim()) { if (c.id) qnState2('Empty: not saved'); return; }
  c.dirty = false; c.saving = true; qnState2('Saving…');
  const r = c.id ? await api.qnotes.update(c.id, text) : await api.qnotes.add(text);
  c.saving = false;
  if (!r.ok) { c.dirty = true; qnState2(''); qnMsg(r.denied ? 'Notes access is off' : r.error, 'err'); if (/formatting|attachments|locked/i.test(r.error || '')) { c.editable = false; $('#qnText').readOnly = true; $('#qnRO').hidden = false; $('#qnRO').textContent = r.error; } return; }
  const wasNew = !c.id;
  if (qnCur === c) { c.id = r.note.id; $('#qnDel').hidden = false; $('#qnEdOpen').hidden = false; qnState2(qnState.kind === 'apple' ? 'Saved to Notes' : 'Saved'); }
  qnState = { ...qnState, ok: true, notes: [r.note, ...qnState.notes.filter((n) => n.id !== r.note.id)] };
  qnRender();
  if (wasNew) { const li = $('#qnList li[data-id]'); if (li) li.classList.add('new'); }
  if (c.again || c.dirty) { c.again = false; c.dirty = true; return qnSave(); }
}
let qnSaveT = 0;
$('#qnText').addEventListener('input', () => {
  if (!qnCur || !qnCur.editable) return;
  qnCur.dirty = true; qnState2('Editing…');
  clearTimeout(qnSaveT); qnSaveT = setTimeout(qnSave, 700);
});
$('#qnText').addEventListener('blur', () => { clearTimeout(qnSaveT); qnSave(); });
$('#qnText').addEventListener('keydown', (e) => {
  e.stopPropagation();   // typing never triggers the notch's shortcuts
  if (e.key === 'Escape') { e.preventDefault(); qnSetFull(false); }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); clearTimeout(qnSaveT); qnSave(); }
});
$('#qnSearch').addEventListener('input', () => { qnQuery = $('#qnSearch').value; qnRender(); });
$('#qnSearch').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); if (qnQuery) { $('#qnSearch').value = qnQuery = ''; qnRender(); } else qnSetFull(false); } if (e.key === 'Enter') { const li = $('#qnList li[data-id]'); if (li) qnOpenNote(li.dataset.id); } });
$('#qnList').addEventListener('click', (e) => { const li = e.target.closest('li[data-id]'); if (li) { e.stopPropagation(); qnOpenNote(li.dataset.id); } });
$('#qnList').addEventListener('keydown', (e) => { const li = e.target.closest('li[data-id]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); qnOpenNote(li.dataset.id); } });
$('#qnNew').addEventListener('click', (e) => { e.stopPropagation(); qnNewNote(); });
$('#qnFull').addEventListener('click', (e) => {
  e.stopPropagation();
  if (qnFull) return qnSetFull(false);
  const first = qnState.notes[0];
  if (qnCur && (qnCur.id || $('#qnText').value)) qnSetFull(true); else if (first && !first.locked) qnOpenNote(first.id); else qnNewNote();
});
function qnOpenApp(id) { api.qnotes.open(id).then((r) => { if (!r.ok) qnMsg(r.error, 'err'); else setOpen(false); }); }
$('#qnOpen').addEventListener('click', (e) => { e.stopPropagation(); qnSave().then(() => qnOpenApp('')); });
$('#qnEdOpen').addEventListener('click', (e) => { e.stopPropagation(); if (qnCur && qnCur.id) qnSave().then(() => qnOpenApp(qnCur.id)); });
$('#qnDel').addEventListener('click', async (e) => {
  e.stopPropagation();
  const b = $('#qnDel');
  if (!qnCur || !qnCur.id) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.classList.add('sure'); qnState2(qnState.kind === 'apple' ? 'Click again: moves it to Recently Deleted' : 'Click again: moves it to the Trash'); setTimeout(() => { b.dataset.sure = ''; b.classList.remove('sure'); }, 3000); return; }
  b.dataset.sure = ''; b.classList.remove('sure');
  const id = qnCur.id; clearTimeout(qnSaveT); qnCur.dirty = false;
  const r = await api.qnotes.remove(id);
  if (!r.ok) { qnMsg(r.error, 'err'); return; }
  qnState = { ...qnState, notes: qnState.notes.filter((n) => n.id !== id) };
  qnMsg('Deleted', 'ok');
  const next = qnState.notes.find((n) => !n.locked);
  if (next) qnOpenNote(next.id); else qnShowEditor({ id: null, text: '', editable: true });
});
// fresh list each time the notch opens on Now Playing (cached 15 s in main); closing the notch saves the editor
let qnLast = 0;
new MutationObserver(() => {
  if (!isOpen && qnCur && qnCur.dirty) { clearTimeout(qnSaveT); qnSave(); }
  if (qnOn() && isOpen && $('#tab-home').classList.contains('on') && Date.now() - qnLast > 3000) { qnLast = Date.now(); qnRefresh(); }
}).observe(notch, { attributes: true, attributeFilter: ['class'] });
document.querySelector('#tabs [data-tab="home"]').addEventListener('click', () => setTimeout(() => qnOn() && qnRefresh()));
document.querySelectorAll('#tabs button:not([data-tab="home"])').forEach((b) => b.addEventListener('click', () => { if (qnCur && qnCur.dirty) { clearTimeout(qnSaveT); qnSave(); } }));

/* ---------- Activity center: heads-up on the closed notch + the Activity tab (main: src/activity.js) ----------
   Closed notch: icon + title on the left, the suggested action on the right (Claude approvals: Allow and Deny).
   Hovering keeps it; clicking anywhere else on it opens the Activity tab. */
const AC_ICON = {
  servers: ['#30d158', '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>'],
  ports: ['#ffd60a', '<path d="M4 17l6-5-6-5"/><path d="M12 19h8"/>'],
  notes: ['#30d158', '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/>'],
  stocks: ['#ff9f0a', '<path d="M3 7l6 6 4-4 8 8"/><path d="M14 17h7v-7"/>'],   // falling: these are mostly drops
  downloads: ['#64d2ff', '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>'],
  meeting: ['#ff453a', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>'],
  claude: ['#f0896a', '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'],
  battery: ['#ffd60a', '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4"/>'],
  screenshot: ['#bf5af2', '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>'],
  network: ['#0a84ff', '<path d="M5 12.55a11 11 0 0 1 14 0M8.5 16.4a6 6 0 0 1 7 0M2 8.8a16 16 0 0 1 20 0M12 20h.01"/>'],
  focus: ['#5e5ce6', '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>'],
  ci: ['#8e8e93', '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7M18 15.5V11a3 3 0 0 0-3-3h-4"/>'],
  grab: ['#ffd60a', '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 10h8M8 14h5"/>'],
  mic: ['#ff453a', '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M3 3l18 18"/>'],   // the mic key's pill (not an Activity kind)
  away: ['#0a84ff', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  batch: ['#8e8e93', '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'],
};
const AC_TONE = { ok: '#30d158', warn: '#ffd60a', bad: '#ff453a' };
const acSvg = (kind) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${(AC_ICON[kind] || AC_ICON.batch)[1]}</svg>`;
const acEsc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let acItems = [], acUnread = 0, acRecap = {}, acCur = null, acT = 0;

/* run an action: the ones that need this window (Shelf, open a tab, record) happen here, then main marks it done */
async function acRun(ev, actionId) {
  const d = ev.data || {};
  if (ev.kind === 'batch' || actionId === 'open-tab') { if (!isOpen) setOpen(true); showTab('activity'); acHide(); return { ok: true }; }
  if (actionId === 'shelf') { if (!tabOn('shelf')) return { ok: false, error: 'The Shelf tab is off' }; addToShelf([d.path]); }
  else if (actionId === 'view') { if (!isOpen) setOpen(true); if (!showTab('agents')) return { ok: false, error: 'The Agents tab is off' }; }
  else if (actionId === 'ports') { if (!isOpen) setOpen(true); if (!showTab('ports')) return { ok: false, error: 'The Ports tab is off' }; acHide(); }
  else if (actionId === 'stock') { if (!(window.stocksShow && window.stocksShow(d.symbol))) return { ok: false, error: 'The Stocks tab is off' }; acHide(); }
  else if (actionId === 'joinrec' || actionId === 'record') {
    if (actionId === 'joinrec' && d.link) api.calendar.join(d.link);
    const r = await api.notes.start({ system: true, title: d.title || 'Meeting' });
    if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'Could not start recording' };
  }
  return api.activity.act(ev.id, actionId);
}
function acActBtn(ev, a, cls) {
  const b = document.createElement('button');
  b.textContent = a.label; b.className = cls || ''; b.dataset.act = a.id;
  b.addEventListener('click', async (e) => {
    e.stopPropagation();
    b.disabled = true; const label = b.textContent; b.textContent = '…';
    const r = await acRun(ev, a.id);
    b.disabled = false;
    if (r && r.ok === false) { b.textContent = label; acToast(r.error || 'Could not do that'); return; }
    b.textContent = '✓';
    if (b.closest('#actCard')) setTimeout(acHide, 700);
  });
  return b;
}
function acToast(msg) { $('#actCard .tx span').textContent = msg; notch.style.setProperty('--act-c', AC_TONE.bad); clearTimeout(acT); acT = setTimeout(acHide, 3500); }

/* ---- heads-up on the closed notch ---- */
/* simple on/off status changes (Internet, VPN, Focus) don't need the big drop-down card: they show as a small pill on
   the notch's wings, "[icon] VPN · ● Connected". The body and the settings button are still in the Activity tab. */
function acPill(ev) {
  const d = ev.data || {};
  if (ev.kind === 'network') {
    const vpn = d.net ? d.net === 'vpn' : !!d.vpn || /vpn/i.test(ev.title);
    const up = typeof d.up === 'boolean' ? d.up : ev.tone === 'ok';
    return { label: vpn ? 'VPN' : 'Internet', status: up ? 'Connected' : vpn ? 'Disconnected' : 'Offline', tone: up ? 'ok' : vpn ? 'warn' : 'bad' };
  }
  // an account that can't use Claude (main.js › announceIssues): "✳ MEC Claude   ● Plan inactive", not the big card
  if (ev.kind === 'claude' && d.issue) return { label: d.name || 'Claude', status: d.issue === 'login' ? 'Signed out' : 'Plan inactive', tone: 'bad' };
  if (ev.kind === 'focus') {
    const up = typeof d.up === 'boolean' ? d.up : / is on$/.test(ev.title);
    return { label: d.name || (up ? ev.title.replace(/ is on$/, '') : 'Focus'), status: up ? 'On' : 'Off', tone: up ? 'info' : 'off' };
  }
  return null;
}
const AC_PILL_C = { ...AC_TONE, info: '#5e5ce6', off: '#8e8e93' };
function acShowPill(ev, p) {
  notch.classList.remove('act-alert');
  const c = AC_PILL_C[p.tone] || AC_PILL_C.info;
  notch.style.setProperty('--act-c', c);
  $('#miniAct .ic').innerHTML = acSvg(ev.kind);
  $('#miniAct b').textContent = p.label;
  $('#miniActT b').textContent = p.status;
  $('#miniAct').title = $('#miniActT').title = [ev.title, ev.body].filter(Boolean).join('\n');
  notch.classList.remove('act-pill'); void notch.offsetWidth; notch.classList.add('act-pill');
  // each wing = the wider side's content + its 4px margin + #mini's side padding, so nothing slides under the camera
  const pad = parseFloat(getComputedStyle($('#mini')).paddingLeft) || 12;
  const wing = Math.max($('#miniAct').offsetWidth, $('#miniActT').offsetWidth) + 4 + pad + 6;
  notch.style.setProperty('--act-wing', Math.ceil(wing) + 'px');
  clearTimeout(acT);
  acT = setTimeout(function hide() { if (notch.matches(':hover')) { acT = setTimeout(hide, 1500); return; } acHide(); }, ev.urgent && !/ok|off/.test(p.tone) ? 6000 : 3500);
}
function acShow(ev) {
  if (isOpen) { acRenderList(); return; }   // open notch: the tab's badge and list say it
  acCur = ev;
  const pill = acPill(ev);
  if (pill) { acShowPill(ev, pill); return; }
  notch.classList.remove('act-pill');
  const color = (AC_ICON[ev.kind] || AC_ICON.batch)[0];
  notch.style.setProperty('--act-c', ev.tone && AC_TONE[ev.tone] ? AC_TONE[ev.tone] : color);
  notch.dataset.act = ev.tone || 'info';
  $('#actCard .ic').innerHTML = acSvg(ev.kind);
  $('#actCard .tx b').textContent = ev.title;
  $('#actCard .tx span').textContent = ev.body || '';
  $('#actCard').title = [ev.title, ev.body].filter(Boolean).join('\n');
  stockCard(ev);
  const right = $('#actCard .acts'); right.innerHTML = '';
  const acts = ev.kind === 'claude' && ev.actions.some((a) => a.id === 'allow') ? ev.actions.filter((a) => a.id === 'allow' || a.id === 'deny')
    : ev.kind === 'grab' ? ev.actions.slice(0, 2) : ev.actions.slice(0, 1);   // Grab Text: Translate and Explain side by side
  acts.forEach((a, i) => right.appendChild(acActBtn(ev, a, i === 0 ? 'primary' : '')));
  notch.classList.remove('act-alert'); void notch.offsetWidth; notch.classList.add('act-alert');
  clearTimeout(acT);
  acT = setTimeout(function hide() { if (notch.matches(':hover')) { acT = setTimeout(hide, 1500); return; } acHide(); }, ev.urgent ? 14000 : 6500);
}
/* a stock alert with a live quote: drawn like the Stocks widget (ticker and why on the left, today's chart, price and
   change on the right) instead of icon + sentence + View. The whole card opens that stock. */
function stockCard(ev) {
  const card = $('#actCard'), sym = ev.kind === 'stocks' && ev.data && ev.data.symbol;
  const q = sym && window.stocksQuote ? window.stocksQuote(sym) : null;
  card.classList.toggle('stock', !!q);
  if (!q) return;
  // why it alerted, without the ticker the card already shows: "Dropping fast: −4.2% in 10 min"
  let why = String(ev.title || '').replace(sym, '').replace(q.name || '\u0000', '').replace(/\s*:\s*/, ': ').replace(/^[\s:]+/, '').replace(/\s+/g, ' ').trim();
  const mins = /in (\d+) min/.exec(ev.body || '');
  if (mins && !why.includes(' min')) why += ` in ${mins[1]} min`;
  why = (why.charAt(0).toUpperCase() + why.slice(1)).replace(/-(?=\d)/g, '−');
  let el = card.querySelector('.skq');
  if (!el) { el = document.createElement('div'); el.className = 'skq'; card.appendChild(el); }
  el.innerHTML = `<div class="id"><b>${acEsc(q.symbol)}</b><span>${acEsc(why)}</span></div>`
    + `<div class="ch">${q.spark}</div>`
    + `<div class="px"><b>${acEsc(q.price)}</b><span class="${q.dir}">${acEsc(q.pct)}</span></div>`;
  card.title = [q.name, ev.title, ev.body].filter(Boolean).join('\n');
}
function acHide() { clearTimeout(acT); notch.classList.remove('act-alert', 'act-pill'); acCur = null; }
$('#actCard').addEventListener('click', (e) => {
  if (!acCur || isOpen) return;
  e.stopPropagation();
  if ($('#actCard').classList.contains('stock')) { acRun(acCur, 'stock'); return; }   // straight to that stock
  setOpen(true); showTab('activity'); acHide();
});
const acOpenTab = (e) => {
  if (!acCur || isOpen) return;
  e.stopPropagation();
  if (acCur.kind === 'claude' && acCur.data && acCur.data.issue) { api.activity.act(acCur.id, 'account'); acHide(); return; }   // → Settings › Accounts
  setOpen(true); showTab('activity'); acHide();
};
$('#miniAct').addEventListener('click', acOpenTab);
$('#miniActT').addEventListener('click', acOpenTab);

/* ---- the Activity tab ---- */
const AC_LABEL = { servers: 'server', stocks: 'stock', notes: 'recording', downloads: 'download', meeting: 'meeting', claude: 'Claude', battery: 'battery', screenshot: 'screenshot', network: 'network', focus: 'Focus', ports: 'dev server' };
const acWhen = (ms) => { const s = (Date.now() - ms) / 1000; if (s < 60) return 'now'; if (s < 3600) return `${Math.floor(s / 60)}m`;
  const d = new Date(ms); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { weekday: 'short' }); };
const AC_DONE = { stock: 'Opened', transcript: 'Opened', allow: 'Allowed', deny: 'Denied', shelf: 'On the Shelf', check: 'Checked', copytext: 'Text copied', joinrec: 'Joined', record: 'Recording', view: 'Opened', open: 'Opened', reveal: 'Shown', join: 'Joined', settings: 'Opened' };
function acRenderList() {
  $('#actBadge').textContent = acUnread && !(isOpen && $('#tab-activity').classList.contains('on')) ? String(Math.min(acUnread, 99)) : '';
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const RECAP = { ports: (r) => `${plural(r.count, 'dev server')} stopped`, servers: (r) => r.bad ? `${plural(r.bad, 'server')} down` : `${plural(r.count, 'server')} back`, notes: (r) => plural(r.count, 'recording'), stocks: (r) => r.bad ? `${plural(r.bad, 'stock alert')}` : plural(r.count, 'stock alert'), downloads: (r) => plural(r.count, 'download'),
    meeting: (r) => plural(r.count, 'meeting'), claude: (r) => `${r.count} Claude`, battery: () => 'Low battery', screenshot: (r) => plural(r.count, 'screenshot'),
    network: (r) => r.bad ? `${plural(r.bad, 'drop')}` : 'Network', focus: () => 'Focus' };
  listenRefresh();
  const parts = Object.entries(acRecap).map(([k, r]) => `<span class="${r.bad ? 'bad' : ''}" style="--c:${(AC_ICON[k] || AC_ICON.batch)[0]}">${acSvg(k)}${(RECAP[k] || ((x) => plural(x.count, k)))(r)}</span>`);
  // Claude today, at API prices (src/agents.js › replyCost): "$4.20 · saved $11.30" (what the prompt cache saved)
  const C = todayUsage;
  if (C && C.cost >= 0.01) {
    const tip = `Claude Code today at API prices: ${usd(C.cost)}${C.saved >= 0.01 ? `\nThe prompt cache saved ${usd(C.saved)} (${Math.round(C.cacheHit * 100)}% of the prompt was read from cache)` : ''}`;
    parts.unshift(`<span class="claude-cost" title="${acEsc(tip)}" style="--c:#d97757">${acSvg('claude')}${usd(C.cost)}${C.saved >= 0.01 ? ' · saved ' + usd(C.saved) : ''}</span>`);
  }
  // music listened today goes first (src/listening.js): "2 h 14 m · Poison", the details in its tooltip
  const L = listenToday;
  if (L && L.secs >= 60) {
    const m = Math.round(L.secs / 60), dur = m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} m`;
    const tip = `${plural(L.songs, 'song')} today${L.artists.length ? ' · Top: ' + L.artists.map((a) => a.name).join(', ') : ''}`;
    parts.unshift(`<span class="listen" title="${acEsc(tip)}" style="--c:#fa2d48"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>${dur}${L.artists[0] ? ' · ' + acEsc(L.artists[0].name) : ''}</span>`);
  }
  $('#acRecap').innerHTML = parts.length ? `<b>Today</b>${parts.join('')}` : '<b>Today</b><span class="none">Quiet so far</span>';
  $('#acEmpty').hidden = acItems.length > 0;
  $('#acClear').hidden = !acItems.length;
  const ul = $('#acList'); ul.innerHTML = '';
  for (const ev of acItems) {
    const li = document.createElement('li');
    li.dataset.tone = ev.tone; li.style.setProperty('--c', ev.tone && AC_TONE[ev.tone] ? AC_TONE[ev.tone] : (AC_ICON[ev.kind] || AC_ICON.batch)[0]);
    li.innerHTML = `<span class="ic">${acSvg(ev.kind)}</span><div class="tx"><b>${acEsc(ev.title)}</b><span>${acEsc(ev.body)}${ev.quiet ? '<em> · held while quiet</em>' : ''}</span></div><i>${acWhen(ev.at)}</i>`;
    const acts = document.createElement('div'); acts.className = 'acts';
    // Claude approvals only make sense for a few minutes; after that the request is gone
    const stale = ev.kind === 'claude' && Date.now() - ev.at > 10 * 60e3;
    if (ev.done) acts.innerHTML = `<span class="done">✓ ${AC_DONE[ev.done] || 'Done'}</span>`;
    else if (!stale) ev.actions.slice(0, 2).forEach((a, i) => acts.appendChild(acActBtn(ev, a, i === 0 ? 'primary' : '')));
    if (acts.childNodes.length) li.appendChild(acts);
    ul.appendChild(li);
  }
}
/* listening recap for the Today row: re-read at most every 30 s; the list re-renders only when it changed */
let listenToday = null, listenAt = 0, listenSig = '';
function listenRefresh() {
  if (!api.listening || Date.now() - listenAt < 30e3) return;
  listenAt = Date.now();
  api.listening.today().then((d) => { const k = JSON.stringify(d); if (k !== listenSig) { listenSig = k; listenToday = d; acRenderList(); } }).catch(() => {});
}
setInterval(() => { if (isOpen && $('#tab-activity') && $('#tab-activity').classList.contains('on')) listenRefresh(); }, 30e3);   // keeps counting while you look
function acApply(l) { acItems = l.items || []; acUnread = l.unread || 0; acRecap = l.recap || {}; acRenderList(); }
api.activity.onShow(acShow);
api.activity.onList(acApply);
api.activity.list().then((l) => {
  acApply(l);
  // an urgent event from while this window was still loading (startup): show it now
  const e = (l.items || [])[0];
  if (e && e.urgent && !e.quiet && !e.done && Date.now() - e.at < 20000) acShow(e);
});
$('#acClear').addEventListener('click', (e) => { e.stopPropagation(); api.activity.clear(); });
// viewing the tab marks everything read
function acSeenCheck() { if (isOpen && $('#tab-activity').classList.contains('on') && acUnread) api.activity.seen(); }
document.querySelector('#tabs [data-tab="activity"]').addEventListener('click', () => setTimeout(acSeenCheck));
new MutationObserver(() => { acSeenCheck(); if (isOpen && (notch.classList.contains('act-alert') || notch.classList.contains('act-pill'))) acHide(); }).observe(notch, { attributes: true, attributeFilter: ['class'] });
setInterval(() => { if (isOpen && $('#tab-activity').classList.contains('on')) acRenderList(); }, 30000);   // "5m" stays right


/* ---------- Now Playing › right side switcher (header icons) + camera mirror ----------
   The camera runs only while it's on screen: notch open, on Now Playing, Camera picked, lyrics not covering it.
   Close the notch or switch away and the stream stops (the green camera light goes off). */
document.querySelectorAll('#homeSwitch button').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  if (S.homeSide === b.dataset.side) return;
  S = { ...S, homeSide: b.dataset.side }; qnApply();   // show it at once; main confirms via settings:changed
  api.settings.set('homeSide', b.dataset.side);
}));
let camStream = null, camStarting = false;
function camWanted() {
  return S.homeSide === 'camera' && tabOn('home') && isOpen && $('#tab-home').classList.contains('on') && !$('#tab-home').classList.contains('lyrics-on') && !$('#tab-home').classList.contains('upnext-on');
}
function camMsg(text, fix) { $('#camMsg span').textContent = text || ''; $('#camFix').hidden = !fix; $('#camView').classList.toggle('msg', !!text); }
function camStop() { if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; } $('#camVideo').srcObject = null; }
async function camUpdate() {
  if (!camWanted()) { camStop(); return; }
  if (camStream || camStarting) return;
  camStarting = true;
  try {
    camMsg('Starting camera…');
    if (!(await api.camera())) { camMsg('NotchAll can\'t use the camera.', true); return; }
    const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' }, audio: false });
    if (!camWanted()) { s.getTracks().forEach((t) => t.stop()); return; }   // closed while it was starting
    camStream = s; $('#camVideo').srcObject = s; camMsg('');
    s.getVideoTracks()[0].addEventListener('ended', () => { camStream = null; camMsg('The camera stopped (another app may be using it).'); });
  } catch (e) {
    camMsg(e && e.name === 'NotFoundError' ? 'No camera found.' : e && e.name === 'NotAllowedError' ? 'NotchAll can\'t use the camera.' : 'The camera is busy or unavailable.', e && e.name === 'NotAllowedError');
  } finally { camStarting = false; }
}
$('#camFix').addEventListener('click', (e) => { e.stopPropagation(); api.camera('settings'); setOpen(false); });
new MutationObserver(camUpdate).observe(notch, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(camUpdate).observe($('#tab-home'), { attributes: true, attributeFilter: ['class'] });
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTimeout(camUpdate)));
window.addEventListener('beforeunload', camStop);

