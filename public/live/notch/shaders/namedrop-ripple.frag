// NameDrop-style proximity ripple — GLSL ES 1.0 (WebGL1) fragment shader.
//
// A radial shockwave starts at the middle of the right edge (UV 1.0, 0.5) and rolls left across the screen.
// The ring acts like a band of glass: it magnifies what's under it, splits RGB slightly at its peak, and glows.
//
// Uniforms
//   u_tex         background (e.g. a still of the desktop). Upload with UNPACK_FLIP_Y_WEBGL = true so that
//                 UV (0,0) is bottom-left, matching gl_FragCoord.
//   u_resolution  viewport size in pixels
//   u_time        seconds since the wave was triggered (keep it at 0 or below for "no wave")
//
// Draw it with a full-screen quad. Everything is measured in "height units" after aspect correction,
// so on a 16:10 or 16:9 screen the wave stays a true circle.
precision highp float;

uniform sampler2D u_tex;
uniform vec2  u_resolution;
uniform float u_time;

const vec2  ORIGIN    = vec2(1.0, 0.5);  // UV where the wave starts (middle of the right edge)
const float DURATION  = 2.2;             // seconds until the wave has crossed the screen and faded
const float WIDTH     = 0.085;           // half-thickness of the glass ring (height units)
const float REFRACT   = 0.055;           // peak UV bend at the ring (height units): the magnification strength
const float ABERRATE  = 0.005;           // peak RGB split along the wave direction (height units)
const float BLOOM     = 0.55;            // brightness of the glow riding the ring
const vec3  GLOW_TINT = vec3(0.82, 0.90, 1.0);   // cool white, like the NameDrop light

void main() {
  vec2  uv     = gl_FragCoord.xy / u_resolution;          // 0..1, origin bottom-left
  float aspect = u_resolution.x / u_resolution.y;
  vec2  toAsp  = vec2(aspect, 1.0);

  // aspect-corrected offset from the wave origin; r is a true circular distance on any screen
  vec2  p   = (uv - ORIGIN) * toAsp;
  float r   = length(p);
  vec2  dir = r > 1e-5 ? p / r : vec2(-1.0, 0.0);         // outward direction (points left for most pixels)

  float t  = max(u_time, 0.0);
  float k  = clamp(t / DURATION, 0.0, 1.0);

  // ring radius: fast start, easing out, reaching just past the farthest corner (the left corners)
  float reach  = length(vec2(aspect, 0.5)) * 1.08;
  float radius = reach * (1.0 - pow(1.0 - k, 2.4));

  // strength over time: quick rise, long fade; it also thins out as it spreads (energy over a bigger circle)
  float life = smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.55 * DURATION, DURATION, t));
  float amp  = life * mix(1.0, 0.45, radius / reach);

  // signed distance to the ring centre-line, in ring widths: <0 inside (already passed), >0 ahead of it
  float x    = (r - radius) / WIDTH;
  float ring = exp(-x * x);                               // gaussian ring profile, 1 at the peak

  // ---- glass refraction / magnification ----
  // Pull samples toward the ring's centre-line from both sides (x·e^{-x²} is odd): texels ahead of the ring
  // sample slightly behind, texels behind sample slightly ahead → the band under the ring is stretched = magnified.
  float bend = REFRACT * x * exp(-x * x) * amp;
  vec2  q    = p - dir * bend;                             // bent position, aspect space
  vec2  quv  = ORIGIN + q / toAsp;

  // ---- chromatic aberration at the peak ----
  // red and blue are pushed in opposite directions along the wave; zero away from the ring
  vec2  ca   = (dir / toAsp) * ABERRATE * ring * amp;
  vec3  col;
  col.r = texture2D(u_tex, clamp(quv + ca, 0.0, 1.0)).r;
  col.g = texture2D(u_tex, clamp(quv,      0.0, 1.0)).g;
  col.b = texture2D(u_tex, clamp(quv - ca, 0.0, 1.0)).b;

  // glass catches light: the magnified band reads a touch brighter
  col *= 1.0 + 0.18 * ring * amp;

  // ---- soft bloom ----
  float halo  = exp(-x * x / 6.0);                         // wide, soft glow around the ring
  float core  = pow(ring, 4.0);                            // tight highlight on the crest
  float lead  = smoothstep(-0.5, 1.6, x) * ring;          // a little extra light on the leading edge
  float flash = exp(-r * r / 0.012) * (1.0 - smoothstep(0.0, 0.45, t));   // initial burst where the wave is born
  vec3  glow  = GLOW_TINT * (0.35 * halo + 0.45 * core + 0.25 * lead) * BLOOM * amp + vec3(1.0, 0.98, 0.95) * flash * 1.4;

  // screen-blend the glow so highlights never clip harshly
  col = 1.0 - (1.0 - col) * (1.0 - clamp(glow, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
}
