// High-quality recorder: CDP screencast frames (JPEG, device pixels) → constant-frame-rate WebM (VP9) with ffmpeg.
// const rec = await startScreencast(page); …; await rec.stop(outPath, { fps: 30 })
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
export async function startScreencast(page, { quality = 92, maxWidth = page.viewportSize()?.width ?? 2160, maxHeight = page.viewportSize()?.height ?? 1120 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  let marks = {};
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data });
    try { await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }); } catch {}
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality, maxWidth, maxHeight, everyNthFrame: 1 });
  const now = () => Date.now() / 1000;
  return {
    frames,
    /** remember "now" under a name: stop() can start / end the clip there */
    mark: (name) => { marks[name] = now(); },
    async stop(out, { fps = 30, from = null, to = null } = {}) {
      await cdp.send("Page.stopScreencast").catch(() => {});
      await new Promise((r) => setTimeout(r, 200));
      const t0 = from != null ? (typeof from === "string" ? marks[from] : from) : frames[0].t;
      const t1 = to != null ? (typeof to === "string" ? marks[to] : to) : now();
      const dir = out + ".frames"; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      // sample the (variable-rate) frames at a constant rate: each output frame = the latest frame at that moment
      let k = 0, n = 0;
      for (let t = t0; t <= t1; t += 1 / fps) {
        while (k + 1 < frames.length && frames[k + 1].t <= t) k++;
        writeFileSync(`${dir}/${String(n++).padStart(5, "0")}.jpg`, Buffer.from(frames[k].data, "base64"));
      }
      execSync(`ffmpeg -loglevel error -y -framerate ${fps} -i "${dir}/%05d.jpg" -c:v libvpx-vp9 -b:v 0 -crf 26 -row-mt 1 -pix_fmt yuv420p "${out}"`);
      rmSync(dir, { recursive: true, force: true });
      return { frames: frames.length, out: n, secs: t1 - t0 };
    },
  };
}
