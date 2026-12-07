// int-coach.webm: during a Zoom call, the Prompter opens in Interview mode, hears the question and writes the answer.
// Recorded with the CDP screencast at device pixels (2160 × 1120), like the share videos, so it stays sharp when the
// site zooms onto the notch.
import { open, OUT } from "./harness.mjs";
import { startScreencast } from "./screencast.mjs";
import * as D from "./data-interview.mjs";
const h = await open({ overrides: D.overrides, hd: true });
await D.prepCoach(h);
const rec = await startScreencast(h.page);
await D.showCall(h, { holdMs: 2500 });
rec.mark("start");                       // the clip starts here: closed notch, in a Zoom call
await h.wait(1000);
await h.openTab("prompter"); await h.wait(900);
await D.showCoach(h);
await h.wait(600); await D.scrollAnswer(h, 84, 1500); await h.wait(1200);
rec.mark("end");
console.log("coach", await rec.stop(`${OUT}/int-coach.webm`, { from: "start", to: "end", fps: 30 }), await h.done());
