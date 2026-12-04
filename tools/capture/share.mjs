// openShare(): like harness.mjs › open(), but on share.html, which stacks the real notch and the real share-light
// overlay (fx.html). Same helpers (post, song, openTab, close, ev, snap, done…), plus evalNotch / evalFx.
// Run directly (node share.mjs) to capture share-airdrop.webm + share-light.png.
import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { SETTINGS, OUT, W, H, RENDERER, EXE } from "./harness.mjs";
const HERE = new URL(".", import.meta.url).pathname;

async function makeWall(browser) {   // same picture as harness.mjs
  const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0"><div style="width:${W}px;height:${H}px;position:relative;font:600 12px -apple-system,system-ui;color:rgba(255,255,255,.88);background:
    radial-gradient(70% 65% at 18% 0%, #2f4bff 0%, transparent 62%), radial-gradient(65% 60% at 85% 8%, #8a3dff 0%, transparent 60%),
    radial-gradient(90% 60% at 50% 125%, #ff6a3d 0%, #b8401c 30%, transparent 65%), #0e0c1c">
    <div style="position:absolute;inset:0 0 auto 0;height:32px;background:rgba(0,0,0,.2);display:flex;align-items:center;justify-content:space-between;padding:0 20px">
      <span style="display:flex;gap:20px"><b style="color:#fff">Code</b><span style="font-weight:400">File</span><span style="font-weight:400">Edit</span><span style="font-weight:400">View</span></span>
      <span>Fri 9:41 AM</span></div></div></body>`);
  const buf = await p.screenshot({ type: "jpeg", quality: 90 });
  await p.close();
  return "data:image/jpeg;base64," + buf.toString("base64");
}

/** hd: the window is 2160×1120 at 1× and the pages zoom ×2 (as the setup assistant zooms its preview), so a screencast
 *  (which records CSS pixels) comes out at full 2× resolution. fxZoom: zoom the overlay too (its light then has the
 *  geometry of a 1080×560 screen, drawn at half resolution and scaled up). */
export async function openShare({ overrides = {}, video = null, settings = {}, scale = 2, hd = false, fxZoom = true } = {}) {
  const VW = hd ? W * 2 : W, VH = hd ? H * 2 : H; if (hd) scale = 1;
  const browser = await chromium.launch({ executablePath: EXE, args: ["--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const wall = await makeWall(browser);
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: scale,
    ...(video ? { recordVideo: { dir: OUT + "/_video", size: { width: VW, height: VH } } } : {}) });
  const src = Object.entries(overrides).map(([k, f]) => `${JSON.stringify(k)}: ${f.toString()}`).join(",\n");
  // the same notchAPI override hook as harness.mjs (runs in every frame; only the notch frame's demo-api sets notchAPI
  // with these paths in use)
  await ctx.addInitScript(`(() => {
    const OVR = {${src}};
    let real;
    const wrap = (target, path) => new Proxy(target, {
      get(t, k) {
        if (typeof k === 'symbol' || k === 'then') return undefined;
        const p = path ? path + '.' + k : String(k);
        if (p in OVR) return (...a) => Promise.resolve(OVR[p](...a));
        const v = t[k];
        return (typeof v === 'function' || (v && typeof v === 'object')) ? wrap(v, p) : v;
      },
      apply(t, self, args) { return Reflect.apply(t, self, args); },
    });
    Object.defineProperty(window, 'notchAPI', { configurable: true, get() { return real; }, set(v) { real = wrap(v, ''); } });
  })();`);
  const page = await ctx.newPage();
  const logs = [];
  page.on("pageerror", (e) => logs.push("ERR " + e.message));
  page.on("console", (m) => { if (/\[fx\]|error/i.test(m.text())) logs.push("console " + m.text()); });
  await page.goto(`file://${HERE}share.html?r=${encodeURIComponent('file://' + RENDERER + '/')}${hd ? `&zoom=2${fxZoom ? '&fxzoom=2' : ''}` : ''}`);
  await page.waitForFunction(() => window.notchReady && window.fxReady);
  await page.waitForTimeout(500);
  const post = (m) => page.evaluate((m) => window.toNotch(m), m);
  const notchFrame = () => page.frames().find((f) => /index\.html/.test(f.url()));
  const fxFrame = () => page.frames().find((f) => /fx\.html/.test(f.url()));
  await post({ t: "settings", info: { settings: { ...SETTINGS, ...settings }, accounts: [], bridge: true, platform: "darwin" } });
  await post({ t: "wall", url: wall });
  await page.waitForTimeout(900);
  const nf = notchFrame();
  const art = await nf.evaluate(() => { const c=document.createElement('canvas'); c.width=c.height=240; const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,240,240); g.addColorStop(0,'#ff9a56'); g.addColorStop(.5,'#ff3d7f'); g.addColorStop(1,'#6a3df0'); x.fillStyle=g; x.fillRect(0,0,240,240);
    x.globalAlpha=.85; x.fillStyle='#ffd36b'; x.beginPath(); x.arc(150,96,46,0,Math.PI*2); x.fill();
    x.globalAlpha=.5; x.fillStyle='#2a1060'; x.beginPath(); x.moveTo(0,240); x.lineTo(0,170); x.quadraticCurveTo(90,120,240,175); x.lineTo(240,240); x.fill();
    return c.toDataURL('image/jpeg',.9); });
  const SONG = { title:'Golden Hour', artist:'Nova Lane', album:'Daylight', duration:214, position:52, playing:true, app:'Music', artwork: art };
  const h = {
    page, ctx, browser, logs, post, SONG, art,
    evalNotch: (fn, arg) => notchFrame().evaluate(fn, arg),
    evalFx: (fn, arg) => fxFrame().evaluate(fn, arg),
    wait: (ms) => page.waitForTimeout(ms),
    song: (on = true) => post({ t: "song", track: on ? { ...SONG } : null }),
    openTab: (tab) => post({ t: "open", tab }),
    tab: (tab) => post({ t: "tab", tab }),
    close: () => post({ t: "close" }),
    ev: (name, value) => post({ t: "event", name, value }),
    snap: (name) => page.screenshot({ path: `${OUT}/${name}.png` }),
    done: async () => {
      const v = page.video();
      await ctx.close();
      if (v && video) { const p = await v.path(); execSync(`mv "${p}" "${OUT}/${video}.webm"`); }
      await browser.close();
      return logs;
    },
  };
  return h;
}
