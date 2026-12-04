/* Glass-warp layer for the proximity-share burst.
   A full-screen element (#warp) with backdrop-filter: url(#namedrop-ripple) bends what this page draws behind it,
   i.e. the light animation in #fx. fx.js calls NotchFX.onWave(wave) every frame with the exact numbers its shader
   uses (centre, ring radius, thickness, strength incl. the beat of the sound), so the ring and the light move as one.

   Note: backdrop-filter only sees this page. The desktop and other apps behind the overlay window can't be bent
   from here; that is done by the shader on the screen still (see fx.js / main.js captureDisplay).

   The filter (fx.html):
     dir   = two linear gradients: R = horizontal offset from the centre, G = vertical  (rebuilt only on resize)
     ring  = a radial gradient centred on the phone's edge: a signed ring profile around the wave front, 0.5 elsewhere
     map   = 0.5 + 2·(dir − 0.5)·(ring − 0.5)   → points along the radius, non-zero only on the ring
     feDisplacementMap scale = BEND px at the crest, synced to the wave's strength */
(() => {
  const el = document.getElementById('warp');
  const dirX = document.getElementById('nd-dir-x'), dirY = document.getElementById('nd-dir-y');
  const ring = document.getElementById('nd-ring'), disp = document.getElementById('nd-disp');
  // OFF: a full-screen SVG backdrop-filter is rasterised on the CPU at Retina size every frame (stutters), and it can
  // only bend what this page draws — the soft light — so it adds no visible warp. The desktop is bent by the shader
  // on the screen still instead. Set to true to try it again.
  const ENABLED = false;
  if (!ENABLED) return;
  if (!el || !dirX || !ring || !disp || !window.NotchFX || !window.NotchFX.ok) return;

  const BEND = 45;         // px: how far pixels are pushed at the crest of the wave (feDisplacementMap scale at full strength)
  const MAX_GAIN = 8;      // the direction field is weaker near the centre; boost it at most this much (8-bit maps band beyond)

  const url = (W, H, body) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`);

  // the ring's cross-section: the slope of the shader's swell (x·e^{-x²}, x in ring widths), normalised to ±1.
  // Same sign as the shader's ripple on the desktop still (fx.js "bend"): just ahead of the front pixels are sampled
  // from further out, just behind from further in, so both distortions push the picture the same way at the same place.
  const XS = []; for (let x = -3; x <= 3.0001; x += 0.2) XS.push(+x.toFixed(2));
  const PEAK = Math.SQRT1_2 * Math.exp(-0.5);
  const grey = (x) => Math.round(255 * (0.5 + 0.5 * (x * Math.exp(-x * x) / PEAK)));

  let dirKey = '', on = false;
  function setDirection(w) {
    const key = `${w.W}x${w.H}@${w.cx},${w.cy}`;
    if (key === dirKey) return;
    dirKey = key;
    const D = w.far, rect = `<rect width="${w.W}" height="${w.H}" fill="url(#g)"/>`;
    dirX.setAttribute('href', url(w.W, w.H, `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${w.cx - D}" y1="0" x2="${w.cx + D}" y2="0">` +
      `<stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>${rect}`));
    dirY.setAttribute('href', url(w.W, w.H, `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${w.cy - D}" x2="0" y2="${w.cy + D}">` +
      `<stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#0f0"/></linearGradient>${rect}`));
  }
  function setRing(w) {
    const R = w.front + 3.2 * w.width;                       // gradient radius: just past the ring's outer edge
    const stops = XS.map((x) => {
      const r = w.front + x * w.width;
      if (r < 0) return '';
      const v = grey(x);
      return `<stop offset="${(r / R).toFixed(4)}" stop-color="rgb(${v},${v},${v})"/>`;
    }).join('');
    ring.setAttribute('href', url(w.W, w.H,
      `<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${w.cx}" cy="${w.cy}" r="${R.toFixed(1)}">${stops}</radialGradient>` +
      `<rect width="${w.W}" height="${w.H}" fill="url(#g)"/>`));
  }

  window.NotchFX.onWave = (w) => {
    if (!w || w.amount < 0.004 || w.front < 1) {
      if (on) { on = false; el.classList.remove('on'); disp.setAttribute('scale', '0'); }
      return;
    }
    setDirection(w);
    setRing(w);
    // map − 0.5 at the crest ≈ ±front/(2·far), so scale up by 2·far/front to get BEND px everywhere on the ring
    const gain = Math.min(MAX_GAIN, (2 * w.far) / Math.max(w.front, 1));
    disp.setAttribute('scale', (BEND * w.amount * gain).toFixed(2));
    if (!on) { on = true; el.classList.add('on'); }
  };
})();
