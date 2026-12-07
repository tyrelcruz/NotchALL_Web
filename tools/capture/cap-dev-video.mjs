// dev-agents.webm: Claude Code asks to run the tests, it is allowed from the notch, and Claude keeps working.
// Recorded with the CDP screencast at device pixels (2160 × 1120), so it stays sharp when the site zooms onto the notch.
import { open, OUT } from "./harness.mjs";
import { startScreencast } from "./screencast.mjs";
import * as D from "./data-dev.mjs";
import { execSync } from "node:child_process";
const h = await open({ overrides: D.calmOverrides, hd: true });
const rec = await startScreencast(h.page);
await h.wait(250); rec.mark("start");
await D.agentsTour(h);
rec.mark("end");
console.log("agents", await rec.stop(`${OUT}/dev-agents.webm`, { from: "start", to: "end", fps: 30 }), await h.done());
console.log(execSync(`ffprobe -v error -show_entries format=duration:stream=width,height -of default=nw=1 "${OUT}/dev-agents.webm"`).toString());
