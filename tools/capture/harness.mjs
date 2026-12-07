// Shared capture harness: runs the REAL NotchAll notch (renderer/index.html?demo=1) in headless Chromium,
// feeds it sample data, and screenshots / records it. Nothing reaches the system: demo-api.js stubs it.
import { chromium } from "playwright";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE_DIR = path.dirname(fileURLToPath(import.meta.url));
// The app checkout sits next to this repo by default; set NOTCHALL_RENDERER to point elsewhere.
export const RENDERER = process.env.NOTCHALL_RENDERER ?? path.resolve(HERE_DIR, "../../../NotchALL/renderer");
// PLAIN=1: the notch alone on the site's dark stage colour, with no wallpaper or menu bar (the feature sections show
// only the notch: src/components/media/Screen.tsx › StageFrame). Those captures go to out-plain/.
export const PLAIN = !!process.env.PLAIN;
export const STAGE_BG = "#08070f";
export const OUT = path.join(HERE_DIR, PLAIN ? "out-plain" : "out");
// Playwright's own Chromium (npx playwright install chromium), or CHROME_PATH.
export const EXE = process.env.CHROME_PATH || undefined;
export const W = 1080, H = 560;   // the website's device screen

export const TABS = ['home','shelf','agents','prompter','notes','system','servers','ports','stocks','display','color','stack','activity'];
export const SETTINGS = { displays:'all', openOn:'click', tabs: Object.fromEntries(TABS.map(t=>[t,true])), dockTabs:['home','shelf','agents','notes','activity'], dockMode:'favorites',
  glass:true, glassTint:0.5, glassCapture:false, customSize:false, notchStyle:'notch', closedW:200, closedH:32, openW:560, openH:220,
  glow:true, songPop:true, pet:false, petReacts:true, petPlay:false, privacyDots:true, discordCall:true, btPopup:true, btStyle:'pill', hud:true, downloads:true, displayPopup:true,
  homeSide:'calendar', copyPop:true, agentHeadsUp:true, agentPopup:true, ciWatch:true, airdropFx:true, fxSound:false, fxWarp:false,
  activity:{ servers:true, stocks:true, notes:true, downloads:true, meeting:true, claude:true, battery:true, screenshot:true, network:true, focus:true, away:true, ci:true, grab:true, ports:true },
  clipHistory:true, tipsSeen:['all'], welcomed:true, stockIndices:true };

// The website's wallpaper (blue + violet top, orange bottom) with a macOS menu bar, as one JPEG.
export async function makeWall(browser, plain = PLAIN) {
  const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  if (plain) await p.setContent(`<body style="margin:0;background:${STAGE_BG}"></body>`);
  else await p.setContent(`<body style="margin:0"><div style="width:${W}px;height:${H}px;position:relative;font:600 12px -apple-system,system-ui;color:rgba(255,255,255,.88);background:
    radial-gradient(70% 65% at 18% 0%, #2f4bff 0%, transparent 62%), radial-gradient(65% 60% at 85% 8%, #8a3dff 0%, transparent 60%),
    radial-gradient(90% 60% at 50% 125%, #ff6a3d 0%, #b8401c 30%, transparent 65%), #0e0c1c">
    <div style="position:absolute;inset:0 0 auto 0;height:32px;background:rgba(0,0,0,.2);display:flex;align-items:center;justify-content:space-between;padding:0 20px">
      <span style="display:flex;gap:20px"><b style="color:#fff">Code</b><span style="font-weight:400">File</span><span style="font-weight:400">Edit</span><span style="font-weight:400">View</span></span>
      <span>Fri 9:41 AM</span></div></div></body>`);
  const buf = await p.screenshot({ type: "jpeg", quality: 90 });
  await p.close();
  return "data:image/jpeg;base64," + buf.toString("base64");
}

/**
 * open({ overrides }) → helpers. overrides: { 'ports.list': (args) => value, ... } — functions are stringified and run
 * in the page; they replace what demo-api.js would return for that notchAPI path (a Promise is fine).
 * video: path stem to record a .webm of the whole session.
 * scale: device pixels per point for screenshots. PLAIN captures default to 3: the site zooms onto the notch about 1.6×,
 * so on a retina screen it needs about 3200 pixels across.
 * hd: record videos sharp. A window HD times the size at 1× with the renderer zoomed ×HD (demo-api.js › ?zoom), so a
 * CDP screencast, which records CSS pixels, comes out at full resolution (screencast.mjs). true means PLAIN ? 3 : 2.
 */
export async function open({ overrides = {}, video = null, settings = {}, scale = PLAIN ? 3 : 2, hd = false } = {}) {
  const Z = hd === true ? (PLAIN ? 3 : 2) : +hd || 0;
  const VW = Z ? W * Z : W, VH = Z ? H * Z : H; if (Z) scale = 1;
  const browser = await chromium.launch({ executablePath: EXE, args: ["--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required"] });
  const wall = await makeWall(browser);
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: scale,
    ...(video ? { recordVideo: { dir: OUT + "/_video", size: { width: W, height: H } } } : {}) });
  const src = Object.entries(overrides).map(([k, f]) => `${JSON.stringify(k)}: ${f.toString()}`).join(",\n");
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
  await page.goto(`file://${RENDERER}/index.html?demo=1&h=32&bar=0&cam=180&notch=1&platform=darwin${Z ? "&zoom=" + Z : ""}`);
  await page.waitForTimeout(700);
  const post = (m) => page.evaluate((m) => window.postMessage(m, "*"), m);
  await post({ t: "settings", info: { settings: { ...SETTINGS, ...settings }, accounts: [], bridge: true, platform: "darwin" } });
  await post({ t: "wall", url: wall });
  await page.waitForTimeout(900);
  const art = await page.evaluate(() => { const c=document.createElement('canvas'); c.width=c.height=240; const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,240,240); g.addColorStop(0,'#ff9a56'); g.addColorStop(.5,'#ff3d7f'); g.addColorStop(1,'#6a3df0'); x.fillStyle=g; x.fillRect(0,0,240,240);
    x.globalAlpha=.85; x.fillStyle='#ffd36b'; x.beginPath(); x.arc(150,96,46,0,Math.PI*2); x.fill();
    x.globalAlpha=.5; x.fillStyle='#2a1060'; x.beginPath(); x.moveTo(0,240); x.lineTo(0,170); x.quadraticCurveTo(90,120,240,175); x.lineTo(240,240); x.fill();
    return c.toDataURL('image/jpeg',.9); });
  const photo = await page.evaluate(() => { const c=document.createElement('canvas'); c.width=320; c.height=240; const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,240); g.addColorStop(0,'#2b5fd9'); g.addColorStop(.55,'#ff9a6b'); g.addColorStop(1,'#ffcf7a'); x.fillStyle=g; x.fillRect(0,0,320,240);
    x.fillStyle='#fff3c4'; x.beginPath(); x.arc(200,150,34,0,Math.PI*2); x.fill();
    x.fillStyle='#1d2a4a'; x.beginPath(); x.moveTo(0,240); x.lineTo(0,170); x.lineTo(90,120); x.lineTo(170,185); x.lineTo(250,140); x.lineTo(320,175); x.lineTo(320,240); x.fill();
    return c.toDataURL('image/jpeg',.88); });
  await post({ t: "assets", photo });
  const SONG = { title:'Golden Hour', artist:'Nova Lane', album:'Daylight', duration:214, position:52, playing:true, app:'Music', artwork: art };
  const h = {
    page, ctx, browser, logs, post, SONG, art, photo,
    wait: (ms) => page.waitForTimeout(ms),
    song: (on = true) => post({ t: "song", track: on ? { ...SONG } : null }),
    openTab: (tab) => post({ t: "open", tab }),
    tab: (tab) => post({ t: "tab", tab }),
    close: () => post({ t: "close" }),
    ev: (name, value) => post({ t: "event", name, value }),
    agents: (res) => post({ t: "agents", res }),
    /** full device screen (1080×560 @2x) */
    snap: (name) => page.screenshot({ path: `${OUT}/${name}.png` }),
    /** just the notch + dock, tightly cropped, background kept */
    snapNotch: async (name, pad = 24) => {
      const r = await page.evaluate(() => {
        const els = ['#notch', '#tabs'].map((s) => document.querySelector(s)).filter(Boolean);
        let x1 = 1e9, y1 = 1e9, x2 = 0, y2 = 0;
        for (const e of els) { const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).opacity === '0') continue; x1 = Math.min(x1, b.left); y1 = Math.min(y1, b.top); x2 = Math.max(x2, b.right); y2 = Math.max(y2, b.bottom); }
        return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
      });
      await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: Math.max(0, r.x - pad - 16), y: 0, width: Math.min(W, r.w + 2 * pad + 32), height: Math.min(H, r.y + r.h + pad) } });
    },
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
