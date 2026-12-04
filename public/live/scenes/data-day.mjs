// Sample data + helpers for the "Sharing & everyday tabs" captures. Works with a harness handle from harness.mjs
// (open()) or from share.mjs (openShare()): both have post/ev/openTab/close/wait, and `evalNotch` (or page.evaluate).
// Everything here is data the real main process would send (notchAPI results / pushes); nothing styles the notch.

/* settings on top of harness.mjs › SETTINGS: every one-time tip already seen (they'd pop up mid-shot) */
export const settings = { tipsSeen: ['grab-key', 'hud-output', 'mic-key', 'night-shift', 'screen-glass', 'server-detail', 'shelf-menu'] };

/* ---------- notchAPI overrides (stringified into the page: each must be self-contained) ---------- */
export const overrides = {
  // Shelf: per-file info as main's shelf:info returns it. Photos get a drawn thumbnail; documents a drawn file icon
  // (the real app gets Finder's icon here).
  'shelf.info': (paths) => {
    const W = window.__shelfIcons || (window.__shelfIcons = {});
    const photo = (seed) => {
      const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d');
      const P = [['#2b5fd9', '#ff9a6b', '#ffcf7a', '#1d2a4a', '#fff3c4'], ['#0f6e6a', '#57c4a8', '#e8f5c8', '#123c38', '#ffffff'], ['#5a2bd9', '#ff6b9a', '#ffc27a', '#2a1446', '#ffe0f0']][(seed + 2) % 3];
      const g = x.createLinearGradient(0, 0, 0, 240); g.addColorStop(0, P[0]); g.addColorStop(0.55, P[1]); g.addColorStop(1, P[2]); x.fillStyle = g; x.fillRect(0, 0, 320, 240);
      x.fillStyle = P[4]; x.beginPath(); x.arc(seed % 2 ? 110 : 200, 140, 34, 0, Math.PI * 2); x.fill();
      x.fillStyle = P[3]; x.beginPath(); x.moveTo(0, 240); x.lineTo(0, 170); x.lineTo(90, 120 + seed * 6); x.lineTo(170, 185); x.lineTo(250, 140 - seed * 4); x.lineTo(320, 175); x.lineTo(320, 240); x.fill();
      return c.toDataURL('image/jpeg', 0.88);
    };
    const doc = (label, col) => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.roundRect(26, 10, 78, 108, 8); x.fill();
      x.fillStyle = '#f7f7f9'; x.beginPath(); x.moveTo(30, 8); x.lineTo(82, 8); x.lineTo(102, 28); x.lineTo(102, 116); x.lineTo(30, 116); x.closePath(); x.fill();
      x.fillStyle = '#d8d8de'; x.beginPath(); x.moveTo(82, 8); x.lineTo(82, 28); x.lineTo(102, 28); x.fill();
      x.fillStyle = '#c9c9d0'; for (let i = 0; i < 4; i++) x.fillRect(40, 40 + i * 10, 50 - (i % 2) * 14, 4);
      x.fillStyle = col; x.beginPath(); x.roundRect(36, 84, 60, 22, 5); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 15px -apple-system, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 66, 96);
      return c.toDataURL('image/png');
    };
    const sizes = { pdf: 2.2e6, zip: 1.9e6, key: 2.1e6, fig: 6.8e6, mov: 84e6, txt: 4e3 };
    return (paths || []).map((p) => {
      const name = String(p).split('/').pop(), ext = (name.split('.').pop() || '').toLowerCase();
      const isPic = /^(jpe?g|png|heic)$/.test(ext);
      const key = isPic ? 'p' + (parseInt((name.match(/\d+/) || ['0'])[0], 10) || 0) : ext;
      if (!W[key]) W[key] = isPic ? photo(parseInt(key.slice(1), 10) || 0)
        : doc(ext.toUpperCase(), { pdf: '#e5443b', zip: '#8e8e93', key: '#2f7cf6', fig: '#a259ff', mov: '#ff9f0a' }[ext] || '#636366');
      return { path: p, name, exists: true, thumb: isPic, icon: W[key], size: window.__shelfNoSize ? undefined : isPic ? 2.4e6 + (name.length % 5) * 3e5 : sizes[ext] || 1.2e6 };
    });
  },
  // Clipboard history (src/clipboard.js state)
  'clip.state': () => {
    const now = Date.now();
    return { enabled: true, items: [
      { id: 4, kind: 'text', text: 'Launch moved to Thursday, 10 am', at: now - 60e3, app: 'Slack' },
      { id: 3, kind: 'text', text: 'https://notchall.app/changelog', at: now - 240e3, app: 'Safari' },
      { id: 2, kind: 'files', paths: ['/Users/demo/Desktop/Brand Kit.zip'], at: now - 900e3, app: 'Finder' },
    ] };
  },
  // synced lyrics for the demo song (LRCLIB shape: synced [{ t: seconds, text }])
  'media.lyrics': () => ({ synced: [
    { t: 30, text: 'Woke up to the city humming' }, { t: 35, text: 'Coffee steam and window light' },
    { t: 40, text: 'Every street is gold and running' }, { t: 45, text: 'Toward the edges of the night' },
    { t: 50, text: 'Hold it still, the golden hour' }, { t: 55, text: 'Just a minute, just a breath' },
    { t: 60, text: 'Everything we wanted, ours' }, { t: 65, text: 'Before the sun begins to set' },
    { t: 70, text: '' }, { t: 74, text: 'Turn it up, the windows open' }, { t: 79, text: 'Singing every word we know' },
  ] }),
  // Stocks (src/stocks.js state)
  'stocks.state': () => {
    const now = Date.now(), open0 = new Date(); open0.setHours(9, 30, 0, 0);
    const close = new Date(); close.setHours(16, 0, 0, 0);
    const walk = (base, drift, vol, seed, n = 48) => { let v = base, s = seed; const out = [];
      for (let i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; v += (s / 233280 - 0.5) * vol + drift; out.push([open0.getTime() + i * 5 * 60e3, +v.toFixed(2)]); }
      return out; };
    const q = (symbol, name, prev, drift, vol, seed, extra = {}) => { const spark = walk(prev, drift, vol, seed); const price = spark[spark.length - 1][1];
      return { symbol, name, longName: name, exchange: 'NASDAQ', currency: 'USD', price, prevClose: prev, change: +(price - prev).toFixed(2), changePct: (price - prev) / prev * 100,
        spark, time: now - 20e3, market: 'open', dayLow: Math.min(...spark.map((p) => p[1])), dayHigh: Math.max(...spark.map((p) => p[1])), volume: 4.2e7, w52l: prev * 0.7, w52h: prev * 1.2, ...extra }; };
    const ix = (symbol, name, prev, drift, vol, seed) => ({ ...q(symbol, name, prev, drift, vol, seed), type: 'INDEX', exchange: '' });
    return {
      at: now - 12e3, priority: false, crashing: 0,
      market: { state: 'open', opens: open0.getTime(), closes: close.getTime(), tz: 'America/New_York' },
      indices: [ix('^GSPC', 'S&P 500', 6012.4, 0.9, 6, 7), ix('^IXIC', 'Nasdaq', 19480.2, 3.4, 22, 11), ix('^DJI', 'Dow', 44120.5, -1.1, 30, 5)],
      list: [
        q('AAPL', 'Apple Inc.', 232.1, 0.06, 0.6, 3), q('NVDA', 'NVIDIA Corporation', 138.4, 0.09, 0.9, 17),
        q('TSLA', 'Tesla, Inc.', 351.2, -0.12, 2.2, 23), q('MSFT', 'Microsoft Corporation', 428.9, 0.04, 1.1, 31),
      ],
    };
  },
  // Display (src/display.js state): the built-in screen and a studio display to its left
  'display.state': () => ({
    mirrored: false, shareHide: false, awake: true,
    can: { modes: ['extend', 'mirror'], resolution: true, main: true },
    displays: [
      { id: 1, name: 'Built-in Retina Display', builtin: true, main: true, x: 0, y: 0, w: 1512, h: 982,
        mode: { w: 1512, h: 982, hz: 120, hidpi: true },
        modes: [{ w: 1147, h: 745, hidpi: true, hz: 120 }, { w: 1352, h: 878, hidpi: true, hz: 120 }, { w: 1512, h: 982, hidpi: true, hz: 120 }, { w: 1800, h: 1169, hidpi: true, hz: 120 }] },
      { id: 2, name: 'Studio Display', builtin: false, main: false, x: -2560, y: -460, w: 2560, h: 1440,
        mode: { w: 2560, h: 1440, hz: 60, hidpi: true },
        modes: [{ w: 1920, h: 1080, hidpi: true, hz: 60 }, { w: 2560, h: 1440, hidpi: true, hz: 60 }, { w: 3200, h: 1800, hidpi: true, hz: 60 }] },
    ],
  }),
  // Color picker history (src/color.js), newest first
  'color.history': () => ['#FF6A3D', '#2F4BFF', '#8A3DFF', '#30D158', '#FFD60A', '#0E0C1C'],
};

/* ---------- helpers ---------- */
const evalIn = (h, fn, arg) => (h.evalNotch ? h.evalNotch(fn, arg) : h.page.evaluate(fn, arg));
export const prox = (h, v) => h.ev('prox.onEvent', v);

/** a few files already on the Shelf (as if saved there earlier), shown with the Shelf open */
// short names: without a size line (see noSizes) a long name wraps to two lines and its descenders get clipped
export const SHELF_FILES = ['/Users/demo/Desktop/Roadmap.pdf', '/Users/demo/Downloads/Brand Kit.zip', '/Users/demo/Desktop/Keynote.key'];
export async function seedShelf(h, paths = SHELF_FILES) {
  await evalIn(h, (p) => localStorage.setItem('shelf', JSON.stringify(p)), paths);
  await h.ev('shelf.onReload');
}
// the Shelf's tool row also lists recent picked colours: with the Clipboard pane beside it there's no room for them
export const shelfOverrides = { ...overrides, 'color.history': () => [] };
/* the Shelf's bar (item count + total size, Paste, Text from copied image, Grab text, Pick color, Clear) is ~17 px too
   wide for the Shelf pane while the Clipboard pane is on: Clear spills over the border. Without sizes it fits. */
export const noSizes = (h) => evalIn(h, () => { window.__shelfNoSize = true; });
export async function showShelf(h, { photo = true, sizes = false } = {}) {
  if (!sizes) await noSizes(h);
  await seedShelf(h, photo ? [...SHELF_FILES, '/Users/demo/Downloads/NotchAll/Photo 1.jpg'] : SHELF_FILES);
  await h.openTab('shelf');
  await h.wait(1200);
}

/** the iPhone-tap sequence (onboarding.js › N.airdrop, odd drops): Shelf open, light gathers, burst on the touch,
 *  the photo lands on the Shelf. Returns ms from start to the burst. */
export async function iphoneTap(h, { file = '/Users/demo/Downloads/NotchAll/Photo 1.jpg', closeAfter = false } = {}) {
  await prox(h, { type: 'far' });
  await h.openTab('shelf');
  await h.wait(300);
  await prox(h, { type: 'ready', on: true });
  await h.wait(200);
  for (let i = 0; i <= 12; i++) { await prox(h, { type: 'level', level: 0.3 + i * 0.058 }); await h.wait(110); }
  await h.wait(150);
  await prox(h, { type: 'near', any: true });     // the touch: burst
  await h.wait(2200);
  await prox(h, { type: 'airdrop', paths: [file], burst: false });
  if (closeAfter) { await h.wait(2500); await h.close(); await prox(h, { type: 'far' }); }
}
/** AirDrop arriving with the notch closed (N.airdrop, even drops) */
export async function airdropClosed(h, { file = '/Users/demo/Downloads/Photo 2.jpg' } = {}) {
  await prox(h, { type: 'far' });
  await h.close();
  await prox(h, { type: 'airdrop-start' });
  await h.wait(2200);
  await prox(h, { type: 'airdrop', paths: [file] });
}

/** Now Playing with synced lyrics: song on, Home open, the lyrics button pressed */
export async function showLyrics(h) {
  await h.song();
  await h.openTab('home');
  await h.wait(800);
  await evalIn(h, () => { const b = document.getElementById('lyrBtn'); if (!b.classList.contains('on')) b.click(); });
  await h.wait(1600);
}
/** closed-notch song pop: one song, then the next one starts */
export async function songPop(h, next = { title: 'Midnight Drive', artist: 'The Lumens', album: 'Neon', duration: 198, position: 3 }) {
  await h.close();
  await h.song();
  await h.wait(1500);
  await h.post({ t: 'song', track: { ...h.SONG, ...next } });
  await h.wait(900);
}
export const AIRPODS = { id: 'demo', name: 'AirPods', kind: 'earbuds', model: { url: 'models/airpods-3.glb', opts: { hide: ['xdQKfqHXyzOudAj'] } }, battery: { left: 82, right: 86, case: 64 } };
export async function airpods(h, d = AIRPODS) { await h.close(); await h.ev('onBt', d); }
export async function volume(h, to = 0.62) {
  for (const lv of [0.38, 0.44, 0.5, 0.56, to]) { await h.ev('onHud', { t: 'volume', level: lv }); await h.wait(170); }
}
export async function download(h, { stopAt = 63 } = {}) {
  const file = { name: 'Design Review.pdf', path: '/Users/demo/Downloads/Design Review.pdf', total: 48e6 };
  for (const p of [8, 24, 41, 63, 82, 100]) {
    if (p > stopAt) break;
    await h.ev('downloads.onState', p < 100
      ? { active: true, percent: p, name: file.name, bytes: file.total * p / 100, items: [{ ...file, percent: p, bytes: file.total * p / 100, rate: 9e6 }], recent: [] }
      : { active: false, done: true, name: file.name, items: [], recent: [{ ...file, bytes: file.total, at: Date.now() }] });
    await h.wait(420);
  }
}
export async function quiet(h) {
  await h.ev('privacy.onState', { mic: false, cam: false, call: { on: false } });
  await h.ev('downloads.onState', { active: false, items: [], recent: [] });
}
