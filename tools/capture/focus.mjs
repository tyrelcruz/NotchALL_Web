// Finds where the notch is in each plain capture (public/shots/notch, made with PLAIN=1), so the site can zoom onto it.
// Compares each picture (and each video, frame by frame) with the empty background and keeps the box of what differs.
// Writes src/lib/focus.json: { name: [left, top, right, bottom] } in the 1080 × 560 screen's points.
// npm run publish-plain runs it (needs ffmpeg for the videos).
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXE, W, H, makeWall } from "./harness.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.resolve(HERE, "../../public/shots/notch");
const DEST = path.resolve(HERE, "../../src/lib/focus.json");

const dataUrl = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString("base64")}`;

// a video's frames, two a second
function frames(mp4) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "focus-"));
  execFileSync("ffmpeg", ["-loglevel", "error", "-i", mp4, "-vf", "fps=2", path.join(dir, "f%03d.png")]);
  return fs.readdirSync(dir).sort().map((f) => path.join(dir, f));
}

const browser = await chromium.launch({ executablePath: EXE });
const wall = await makeWall(browser, true);
const page = await browser.newPage();
await page.setContent("<body></body>");

// the box (in screen points) where a picture differs from the empty background
const box = (url) =>
  page.evaluate(
    async ([url, wall, W, H]) => {
      const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
      const [a, b] = await Promise.all([load(url), load(wall)]);
      const S = 2, w = W * S, h = H * S;
      const px = (img) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
      const p = px(a), q = px(b);
      const cols = new Uint32Array(w), rows = new Uint32Array(h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const k = (y * w + x) * 4;
          if (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) > 40) { cols[x]++; rows[y]++; }
        }
      const first = (arr) => arr.findIndex((n) => n >= 6), last = (arr) => arr.length - 1 - [...arr].reverse().findIndex((n) => n >= 6);
      if (first(cols) < 0) return null;
      return [first(cols), first(rows), last(cols) + 1, last(rows) + 1].map((v) => Math.round(v / S));
    },
    [url, wall, W, H],
  );

const union = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);

const out = {};
for (const f of fs.readdirSync(SHOTS).sort()) {
  const name = f.replace(/\.(webp|mp4)$/, "");
  if (f.endsWith(".webp") && !fs.existsSync(path.join(SHOTS, name + ".mp4"))) out[name] = await box(dataUrl(path.join(SHOTS, f), "image/webp"));
  else if (f.endsWith(".mp4")) {
    let b = null;
    for (const fr of frames(path.join(SHOTS, f))) b = union(b, await box(dataUrl(fr, "image/png")));
    out[name] = b;
  }
}
await browser.close();
fs.writeFileSync(DEST, JSON.stringify(out, null, 1) + "\n");
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(28), v && `${v.join(" ")}  (${v[2] - v[0]} × ${v[3] - v[1]})`);
