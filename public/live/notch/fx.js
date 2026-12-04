/* Proximity-share light effect. It follows the look of a phone-to-phone "handshake":
     gather  the screen dims; a round globe of light brightens at the screen edge the phone is held against
             (the bottom edge by default) while a blurred ring of spectrum colours closes in on it from the
             far side of the screen; faint sparkles appear                                       → level(0..1)
     burst   the light swells into one soft ball of white light that opens into a milky half-globe with a faint
             iridescent rim while a ring of colour drifts outward and fades; the dim lifts        → pulse()
   Drawn with a WebGL shader on a transparent canvas (renderer/fx.html, a click-through overlay covering the
   display). When the app may read the screen, main.js hands over a still of it taken just before the effect: the
   shader then shows that still softened and bent by the wave (like ripples on water). Without it, the desktop
   shows through, dimmed, and a system-blur window underneath softens it. The light is added on top.
   The render loop only runs while something is visible. */
(() => {
  const canvas = document.getElementById('fx');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const noop = { level() {}, pulse() {}, clear() {}, ok: false };
  if (!canvas || reduced) { window.NotchFX = noop; return; }
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { window.NotchFX = noop; return; }

  const LIFE = 1.30;               // seconds the burst lasts (flash → globe → clear)
  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = `
    precision highp float;
    uniform vec2 u_res;            // canvas size in CSS px
    uniform vec4 u_keep;           // the notch (x, y, w, h in CSS px): the screen still is not bent there
    uniform float u_dpr, u_time, u_level;
    uniform vec3 u_burst;          // x = birth time, y = strength (0 = none), z = how gathered the light was (0..1) when it began
    uniform float u_edge, u_at;    // which screen edge the phone is at (0 top, 1 right, 2 left) and where along it (0..1)
    uniform sampler2D u_scene;     // a still of the screen taken just before the effect (BGRA), when screen access is allowed
    uniform float u_sceneMix;      // 0 = no still (desktop shows through, blurred by the window below) … 1 = still in use
    uniform float u_audio;         // loudness of the handshake sound right now (0..1), when the light follows the sound file
    uniform float u_sync;          // 1 = following the sound file, 0 = free-running
    uniform float u_charge;        // 0..1 through the sound's build-up: the gathered light tightens, brightens and pulls the desktop in
    const float LIFE = ${LIFE.toFixed(2)};
    const float DIM = 0.50;        // how dark the screen gets behind the light (0 = none). The desktop is also blurred (main.js)
    const float SOFT_MIN = 0.6, SOFT_MAX = 2.4;   // px radius the background still is softened by (was 1.5 + 13: hid the bend)
    const float BEND_WAVE = 80.0;  // ripple refraction strength (≈65px of bend at the crest; was 36: too subtle under the light)
    const float BEND_LENS = 60.0;  // inward lens pull while the light gathers (px; was 36)

    float hash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 hue(float h) { return 0.5 + 0.5 * cos(6.2831853 * (h + vec3(0.0, 0.33, 0.67))); }
    /* soft prism colours, each melting into the next: 0 = blue … 0.5 = green/yellow … 1 = deep red.
       Clean hues at low brightness (the wash is dim, not muddy). */
    vec3 spectrum(float t) {
      vec3 c = vec3(0.10, 0.22, 0.85);
      c = mix(c, vec3(0.05, 0.62, 0.72), smoothstep(-0.10, 0.30, t));
      c = mix(c, vec3(0.22, 0.74, 0.26), smoothstep(0.12, 0.48, t));
      c = mix(c, vec3(0.86, 0.76, 0.14), smoothstep(0.30, 0.66, t));
      c = mix(c, vec3(0.95, 0.42, 0.08), smoothstep(0.48, 0.82, t));
      c = mix(c, vec3(0.72, 0.10, 0.07), smoothstep(0.66, 1.00, t));
      return mix(c, vec3(dot(c, vec3(0.30, 0.50, 0.20))), 0.38);             // desaturated: colours bleed, never stripe
    }
    /* blurred band profile: brightest in the middle, melting away to nothing on both sides (t = 0..1) */
    float haze(float t) { float u = (t - 0.5) * 2.0; return exp(-1.4 * u * u); }

    /* the handshake wave: ONE soft swell of light rolling outward from the light across the whole screen
       (r = distance from the light, a = seconds since the burst). Returns its height, 0..1. */
    float swell(float r, float a, float M, float reach) {
      float front = reach * (1.0 - pow(1.0 - clamp((a - 0.05) / 1.10, 0.0, 1.0), 2.2));   // fast start, eases out
      float w = (0.10 + 0.12 * clamp(a, 0.0, 1.0)) * M;                           // wide, and widening as it travels
      float x = r - front;
      float life = smoothstep(0.03, 0.18, a) * (1.0 - smoothstep(0.55, 1.25, a));
      return exp(-x * x / (w * w)) * life;
    }
    /* the screen still, softened: 16 taps spread over a disc (rotated per pixel so it never shows a pattern) */
    vec3 sceneAt(vec2 p, float radius, vec2 res, float rot) {
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        float fi = float(i), rr = sqrt((fi + 0.5) / 16.0) * radius, th = fi * 2.39996323 + rot;
        acc += texture2D(u_scene, clamp((p + rr * vec2(cos(th), sin(th))) / res, 0.0, 1.0)).bgr;
      }
      return acc / 16.0;
    }

    void main() {
      vec2 px = vec2(gl_FragCoord.x, u_res.y * u_dpr - gl_FragCoord.y) / u_dpr;   // origin: top-left
      float W = u_res.x, H = u_res.y;
      // work in "edge space": d = distance into the screen from the edge the phone is at, v = position along that edge
      // (measured from the point the light sits at). D = how far the opposite edge is, S = length of the edge.
      float d, v, D, S;
      if (u_edge < 0.5)      { d = px.y;     v = px.x - u_at * W; D = H; S = W; }   // top
      else if (u_edge < 1.5) { d = W - px.x; v = px.y - u_at * H; D = W; S = H; }   // right
      else if (u_edge < 2.5) { d = px.x;     v = px.y - u_at * H; D = W; S = H; }   // left
      else                   { d = H - px.y; v = px.x - u_at * W; D = H; S = W; }   // bottom
      float M = min(W, H);                                                        // size unit: the globe is round on any screen
      vec3 col = vec3(0.0);
      float r = length(vec2(d, v));                                               // distance from the light: everything is circular around it
      float rFar = length(vec2(D, max(u_at, 1.0 - u_at) * S));                    // the farthest corner of the screen

      float age = u_time - u_burst.x, s = u_burst.y;
      bool bursting = s > 0.0 && age >= 0.0 && age < LIFE;
      float a = bursting ? age : 0.0;

      // ---------- gather ----------
      // g = how gathered the light is. Normally it follows the phone's closeness. When the burst begins it carries on
      // smoothly from exactly where it was (u_burst.z) to fully gathered, so nothing snaps at the moment of the handshake.
      float g = bursting ? mix(u_burst.z, 1.0, smoothstep(0.0, 0.22, a)) : u_level;
      float gAmp = bursting ? 1.0 - smoothstep(0.04, 0.34, a) : 1.0;              // the gathered light melts into the flash

      // round globe of light at the edge: brighter and tighter as the phone closes in. Pure soft falloff, no edge.
      float ch = u_charge;
      vec2 q = vec2(d - 0.030 * M, v) / (mix(0.170, 0.125, g) * (1.0 - 0.22 * ch) * M);   // charging: the globe draws itself in
      float qq = dot(q, q);
      float blob = exp(-1.25 * qq);
      vec3 blobCol = mix(vec3(1.0), vec3(0.78, 0.92, 1.0), smoothstep(0.45, 1.0, g) * (1.0 - blob));   // blue-white fringe, white core
      float boost = 1.0 + 0.9 * u_audio * u_sync + 1.3 * ch;                     // the build-up of the sound brightens the gathered light
      // waiting at full closeness for the handshake: a slow breath, so the light never looks frozen
      // (it fades out as the charge builds instead of cutting off when the sound starts, which would jump)
      boost *= 1.0 + 0.12 * sin(u_time * 4.4) * smoothstep(0.6, 1.0, g) * (1.0 - ch) * gAmp;
      col += blobCol * blob * smoothstep(0.0, 0.3, g) * (0.40 + 1.10 * g) * gAmp * boost;
      col += mix(vec3(0.55, 0.58, 0.62), vec3(0.42, 0.62, 0.72), g) * (exp(-0.20 * qq) * 0.30 + exp(-0.045 * qq) * 0.12) * g * gAmp * (1.0 + 0.8 * ch);   // two wide halos

      // colour wash: one very wide, blurred sweep of spectrum that closes in on the light from the far side of the
      // screen. The burst then pushes the same wash back outward, so it never jumps or restarts.
      float push = bursting ? smoothstep(0.10, 1.20, a) : 0.0;
      float hh = mix(mix(0.80, 0.55, g), 0.70, push) * M;                          // half-thickness: very wide, so hues change slowly
      float yc = mix(mix(rFar + 0.45 * M, 0.50 * M, g), 1.25 * M, push);
      if (bursting) {                                                              // the swelling ball pushes the wash ahead of it (smooth max)
        float ahead = mix(0.10, 0.62, 1.0 - exp(-max(a - 0.05, 0.0) / 0.24)) * M + 0.80 * hh;
        yc = 0.5 * (yc + ahead + sqrt((yc - ahead) * (yc - ahead) + 0.004 * M * M));
      }
      float t = (r - (yc - hh)) / (2.0 * hh);                                      // 0 = side facing the light (blue) … 1 = far side (red)
      float warm = 0.5 * smoothstep(0.55, 1.0, g) * (1.0 - smoothstep(0.0, 0.5, push));   // the blue end is partly swallowed by the light
      float washAmp = bursting ? mix(smoothstep(0.02, 0.5, u_burst.z), 1.0, smoothstep(0.0, 0.22, a)) * (1.0 - smoothstep(0.34, 1.18, a))
                               : smoothstep(0.02, 0.5, u_level);
      col += spectrum(mix(t, 0.30 + 0.70 * t, warm)) * haze(t) * washAmp * 0.24;

      // ---------- burst ----------
      float dimB = 0.0, sparkB = 0.0;
      float beat = mix(1.0, 0.45 + 0.85 * u_audio, u_sync);                       // following the sound: the light pulses with it
      if (bursting) {
        // One swelling ball of light. Its size follows a single smooth curve (fast, then easing to rest) and its
        // brightness a single rise-and-decay, so the motion has no steps. It is a soft falloff with no edge at all:
        // white where it is strongest, glowing warm further out.
        float grow = 1.0 - exp(-max(a - 0.05, 0.0) / 0.24);                       // 0 → 1, velocity decays smoothly
        float sig = mix(0.13, 0.78, grow) * M;                                     // size of the ball
        float dd = length(vec2(d + 0.03 * M * grow, v));                          // a true circle, centred just off the edge
        float power = smoothstep(0.0, 0.15, a) * exp(-max(a - 0.15, 0.0) / 0.17); // brightness: quick rise, soft decay (the wave carries the light on)
        float nd = dd / sig;
        float ball = exp(-1.0 * nd * nd);
        col += (vec3(1.0, 0.98, 0.93) * ball * 2.8 + vec3(1.0, 0.50, 0.16) * exp(-0.35 * nd * nd) * 0.30) * power * s * beat;

        // what the flash leaves behind: a milky, translucent globe that keeps drifting outward as it thins away
        float R = mix(0.10, 0.62, grow) * M, blur = (0.075 + 0.090 * grow) * M;
        float inside = 1.0 - smoothstep(R - blur, R + blur * 0.6, dd);
        float milk = smoothstep(0.18, 0.44, a) * (1.0 - smoothstep(0.44, 1.10, a));
        vec3 body = vec3(0.60, 0.58, 0.62) + vec3(0.38, 0.11, 0.04) * exp(-d / (0.11 * M));   // warm where the globe meets the edge
        col += body * inside * milk * 0.52 * (0.55 + 0.45 * smoothstep(0.10 * R, R, dd)) * s * beat;

        // iridescent fringe, like a soap film: a broad, faint blur of colour sitting on the globe's edge
        float rw = (0.050 + 0.070 * grow) * M, x = dd - (R - blur * 0.15);
        float rim = exp(-x * x / (rw * rw));
        vec3 rimCol = mix(hue(0.80 - 0.16 * x / rw), vec3(1.0), 0.62);            // pastel: pink inside → violet → blue outside
        col += rimCol * rim * smoothstep(0.20, 0.44, a) * (1.0 - smoothstep(0.44, 1.10, a)) * 0.13 * s * beat;

        // the wave: white light riding the crests, travelling out across the screen; the leading crest is brightest
        float hw = swell(r, a, M, rFar * 1.10);
        float front = rFar * 1.10 * (1.0 - pow(1.0 - clamp((a - 0.05) / 1.10, 0.0, 1.0), 2.2));
        vec3 tint = mix(vec3(1.0, 0.98, 0.95), vec3(0.80, 0.89, 1.0), smoothstep(-1.0, 1.0, (r - front) / ((0.10 + 0.12 * clamp(a, 0.0, 1.0)) * M)));   // warm-white inside, cool at its leading edge
        col += tint * hw * 0.42 * s * beat;                                       // a soft wash of light, not a line

        dimB = (1.0 - smoothstep(0.55, 1.22, a)) * s;                              // hold the dark, then let the screen back in
        sparkB = (1.0 - smoothstep(0.45, 1.00, a)) * s;
      }

      // ---------- faint sparkles in the dark beyond the light ----------
      vec2 cell = floor(px / 44.0), f = fract(px / 44.0);
      float h3 = hash(cell + 3.1);
      float star = smoothstep(1.7, 0.0, length((f - vec2(hash(cell), hash(cell + 7.3))) * 44.0)) * step(0.70, h3)
                   * (0.5 + 0.5 * sin(u_time * (2.0 + 4.0 * h3) + h3 * 40.0));
      float field = smoothstep(0.14 * M, 0.30 * M, r) * (1.0 - smoothstep(0.70 * M, 1.05 * M, r));
      col += vec3(0.80, 0.86, 0.92) * star * field * 0.85 * (bursting ? sparkB * mix(smoothstep(0.45, 0.9, u_burst.z), 1.0, smoothstep(0.0, 0.22, a)) : smoothstep(0.45, 0.9, u_level));

      // ---------- output ----------
      float dimG = bursting ? mix(smoothstep(0.0, 0.45, u_burst.z), 1.0, smoothstep(0.0, 0.22, a)) * dimB : smoothstep(0.0, 0.45, u_level);
      float dim = DIM * dimG;
      float cov = dimG * u_sceneMix;                                               // how much of the screen still is shown
      vec3 scene = vec3(0.0);
      if (cov > 0.002) {
        // bend the background: the wave refracts it outward and back like ripples on water; while the light gathers,
        // a gentle lens pulls the background in toward it
        vec2 ctr = u_edge < 0.5 ? vec2(u_at * W, 0.0) : (u_edge < 1.5 ? vec2(W, u_at * H) : (u_edge < 2.5 ? vec2(0.0, u_at * H) : vec2(u_at * W, H)));
        vec2 dir = r > 0.5 ? (px - ctr) / r : vec2(0.0);
        float bend = 0.0;
        if (bursting) {                                                            // slope of the swell × its width ≈ up to ~17px of bend
          float ww = (0.10 + 0.12 * clamp(a, 0.0, 1.0)) * M;
          bend += (swell(r + 2.0, a, M, rFar * 1.10) - swell(r - 2.0, a, M, rFar * 1.10)) * 0.25 * ww * BEND_WAVE * s * beat;
        }
        float lensR = 0.42 * M, lr = r / lensR;
        bend -= BEND_LENS * g * gAmp * (1.0 + 2.5 * u_charge) * lr * exp(-lr * lr);   // charging pulls the desktop in harder
        // only a light softening: a heavy blur smears the refraction away and the bend can't be seen
        // no bend over the notch: its copy in the still would slide out from under the real notch
        vec2 kd = max(u_keep.xy - px, px - (u_keep.xy + u_keep.zw));
        bend *= u_keep.z > 0.0 ? smoothstep(0.0, 24.0, max(kd.x, kd.y)) : 1.0;
        scene = sceneAt(px - dir * bend, SOFT_MIN + SOFT_MAX * dimG, u_res, hash(px) * 6.2831853) * (1.0 - dim);
      }
      float A = 1.0 - (1.0 - cov) * (1.0 - dim);                                   // the still covers; the rest of the live screen is dimmed
      float lum = max(col.r, max(col.g, col.b));
      // dither (±1.5 steps, triangular): without it the wide, dim gradients show as visible bands of colour
      float n = (hash(gl_FragCoord.xy + fract(u_time) * 61.0) + hash(gl_FragCoord.yx * 1.31 + 17.0) - 1.0) * 1.5 / 255.0;
      gl_FragColor = vec4(max(scene * cov + col + n, 0.0), clamp(A + lum * 0.55 * (1.0 - A) + n, 0.0, 1.0));
    }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.log('[fx] shader failed: ' + e.message); window.NotchFX = noop; return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['u_res', 'u_dpr', 'u_time', 'u_level', 'u_burst', 'u_edge', 'u_at', 'u_scene', 'u_sceneMix', 'u_audio', 'u_sync', 'u_charge', 'u_keep'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  let target = 0, level = 0, burstAt = 0, burstStrength = 0, burstFrom = 1, raf = 0, last = 0, t0 = performance.now();
  let sceneTex = null, sceneOK = false, sceneMix = 0;              // the screen still (see scene() below)
  /* following the sound file (see pulseSynced): the light is driven by which second of the sound is audible */
  const FLASH_RISE = 0.12;                                         // s (animation time) from burst start to the flash's peak
  let sync = null, audioLevel = 0, charge = 0;
  gl.uniform1i(U.u_scene, 0);
  const now = () => (performance.now() - t0) / 1000;

  function resize() {
    const dpr = Math.min(+canvas.dataset.dpr || 2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.uniform2f(U.u_res, w, h); gl.uniform1f(U.u_dpr, dpr);
    // where the phone is held: <canvas data-edge="right|left|top|bottom" data-at="0.5">
    gl.uniform1f(U.u_edge, { top: 0, right: 1, left: 2, bottom: 3 }[canvas.dataset.edge] ?? 1);
    gl.uniform1f(U.u_at, Math.min(1, Math.max(0, parseFloat(canvas.dataset.at ?? '0.5'))));
  }
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* 0..1: how far the desktop behind the light is blurred and dimmed. Mirrors the shader's dim curve exactly. */
  function veil(t) {
    const age = t - burstAt;
    if (burstStrength > 0 && age >= 0 && age < LIFE) {
      const k = ss(0, 0.22, age);
      return (ss(0, 0.45, burstFrom) * (1 - k) + k) * (1 - ss(0.55, 1.22, age)) * burstStrength;
    }
    return ss(0, 0.45, level);
  }
  /* The burst's wave, for layers outside the shader (fx-warp.js): the same numbers the shader's swell() uses,
     in CSS px — centre at the phone's edge, ring radius (front), thickness, and how strong it is right now. */
  function waveState(t) {
    const age = t - burstAt;
    if (!(burstStrength > 0 && age >= 0 && age < LIFE)) return null;
    const W = canvas.clientWidth, H = canvas.clientHeight, M = Math.min(W, H);
    const edge = { top: 0, right: 1, left: 2, bottom: 3 }[canvas.dataset.edge] ?? 1;
    const at = Math.min(1, Math.max(0, parseFloat(canvas.dataset.at ?? '0.5')));
    const cx = edge === 0 || edge === 3 ? at * W : edge === 1 ? W : 0, cy = edge === 0 ? 0 : edge === 3 ? H : at * H;
    const far = edge === 0 || edge === 3 ? Math.hypot(H, Math.max(at, 1 - at) * W) : Math.hypot(W, Math.max(at, 1 - at) * H);   // shader: rFar
    const k = Math.min(1, Math.max(0, (age - 0.05) / 1.10));
    const front = far * 1.10 * (1 - Math.pow(1 - k, 2.2));
    const width = (0.10 + 0.12 * Math.min(1, Math.max(0, age))) * M;
    const life = ss(0.03, 0.18, age) * (1 - ss(0.55, 1.25, age));
    const beat = sync || audioLevel > 0 ? 0.45 + 0.85 * audioLevel : 1;              // shader: beat
    return { W, H, cx, cy, far, front, width, age, amount: life * burstStrength * beat };
  }
  const alive = (t) => !!sync || target > 0.004 || level > 0.004 || (burstStrength > 0 && t - burstAt < LIFE);
  function draw(t) {
    gl.uniform1f(U.u_time, t); gl.uniform1f(U.u_level, level); gl.uniform3f(U.u_burst, burstAt, burstStrength, burstFrom);
    gl.uniform1f(U.u_sceneMix, sceneOK ? sceneMix : 0);
    gl.uniform1f(U.u_charge, charge); gl.uniform1f(U.u_audio, audioLevel); gl.uniform1f(U.u_sync, sync || audioLevel > 0 ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function frame() {
    const t = now(), gap = t - last, dt = Math.min(0.1, gap); last = t;
    if (gap > 0.045) console.log(`[frame] ${(gap * 1000).toFixed(0)} ms between frames` + (sync ? ` (sound at ${sync.s.clock().toFixed(2)}s${sync.burst ? ', bursting' : ', building'})` : burstStrength > 0 ? ` (burst at ${(t - burstAt).toFixed(2)}s)` : ` (level ${level.toFixed(2)})`));
    level += (target - level) * (1 - Math.exp(-dt * 4.5));          // ease toward the target closeness
    if (sync) followSound(t);
    if (sceneOK) sceneMix += (1 - sceneMix) * (1 - Math.exp(-dt * 6));   // a still that arrives late is faded in
    if (!alive(t)) {
      level = 0; burstStrength = 0; raf = 0; sceneOK = false; sceneMix = 0; audioLevel = 0; charge = 0;   // a still is only used for one run
      gl.clear(gl.COLOR_BUFFER_BIT); canvas.classList.remove('on'); api.onVeil(0); api.onWave(null); api.onIdle(); return;
    }
    draw(t);
    api.onVeil(veil(t) * (1 - (sceneOK ? sceneMix : 0)));         // the system blur below is only needed where no still is shown
    api.onWave(waveState(t));                                      // keep the glass-warp layer on the same wave
    raf = requestAnimationFrame(frame);
  }
  /* One frame of following the sound. pos = second of the sound file being heard right now.
       build  (onset → just before the hit): the gathered light rises to full and brightens with the sound
       burst  starts so the flash peaks exactly on the hit; its animation is stretched or squeezed (scale)
              so it fades out together with the sound's tail; loudness makes the light pulse with each beat */
  function followSound(t) {
    const s = sync.s, pos = s.clock();
    const scale = Math.min(1.25, Math.max(0.55, (LIFE * 0.95) / Math.max(0.2, s.end - s.hit)));
    const burstPos = s.hit - FLASH_RISE / scale;
    audioLevel = s.loudness(pos);
    if (pos < burstPos) {
      const k = Math.min(1, Math.max(0, (pos - s.onset) / Math.max(0.05, burstPos - s.onset)));
      // no easing in or out here: either one makes the light stand still for a moment (at the handshake, and again
      // right before the burst). The light keeps the motion it has (level carries on easing up to full), and the
      // charge starts moving at once and speeds up into the burst.
      target = 1;
      charge = 0.2 * k + 0.8 * k * k;
      return;
    }
    if (!sync.burst) {                                             // the moment of the burst
      sync.burst = true;
      burstFrom = level; burstStrength = sync.strength; target = 0; level = 0;
    }
    const age = (pos - burstPos) * scale;
    burstAt = t - age;
    if (age >= LIFE) { sync = null; audioLevel = 0; charge = 0; }
  }
  function wake() {
    if (raf) return;
    if (!alive(now())) { t0 = performance.now(); burstStrength = 0; }   // idle: restart the clock so float time stays precise
    canvas.classList.add('on'); resize(); last = now(); raf = requestAnimationFrame(frame);
  }

  const api = window.NotchFX = {
    ok: true,
    onVeil() {},                                                   // set by the host page: receives veil(t) every frame
    onWave() {},                                                   // set by fx-warp.js: receives the burst's wave every frame (null = none)
    onIdle() {},                                                   // set by the host page: the light has finished and nothing is drawn
    /* closeness 0..1: 0 = nothing, 1 = touching (the gathered light at full strength) */
    level(v) { target = Math.min(1, Math.max(0, +v || 0)); if (target > 0) wake(); },
    /* the handshake: the gathered light collapses and bursts, then everything clears */
    pulse(strength = 1) {
      wake(); charge = 0;
      burstAt = now(); burstStrength = Math.min(1, Math.max(0, strength));
      burstFrom = level;                                             // start exactly from what is on screen right now (no jump)
      target = 0; level = 0;                                         // the burst takes over from the gathered light
    },
    clear() { target = 0; level = 0; burstStrength = 0; sync = null; audioLevel = 0; charge = 0; },
    /* the handshake, following the sound file: snd = NotchSound.play()'s clock + timeline */
    pulseSynced(strength = 1, snd) {
      if (!snd || !snd.clock) return api.pulse(strength);
      wake();
      sync = { s: snd, strength: Math.min(1, Math.max(0, strength)), from: level, burst: false };
      burstStrength = 0;
    },
    get _sync() { return sync && { pos: sync.s.clock(), burst: sync.burst, level, audio: audioLevel, age: now() - burstAt }; },
    /* a still of the screen { width, height, data: BGRA bytes } taken just before the effect; null = none */
    scene(img) {
      if (!img || !img.data || !img.width) { sceneOK = false; return; }
      const k = img.keep; gl.uniform4f(U.u_keep, k ? k.x : 0, k ? k.y : 0, k ? k.w : 0, k ? k.h : 0);
      if (!sceneTex) sceneTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const bytes = img.data instanceof Uint8Array ? img.data : new Uint8Array(img.data);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, img.width, img.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      sceneOK = true;
      if (!raf) sceneMix = 1;                                        // arrived before the effect started: use it from the first frame
    },
    /* test hook: draw one exact moment without the animation loop (age = seconds after the latest pulse) */
    _renderAt(age, lv) { cancelAnimationFrame(raf); raf = 0; canvas.classList.add('on'); resize(); level = lv; draw(burstAt + age); api.onWave(waveState(burstAt + age)); },
    _set(lv) { level = lv; },
    _sceneMix(v) { sceneMix = v; }
  };
})();
