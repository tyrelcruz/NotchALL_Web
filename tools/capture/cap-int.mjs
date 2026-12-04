import { open } from "./harness.mjs";
import * as D from "./data-interview.mjs";
const only = process.argv[2];
const run = async (name, fn, opts = {}) => {
  if (only && only !== name) return;
  const h = await open({ overrides: D.overrides, ...opts });
  await h.wait(500);
  await fn(h);
  console.log(name, await h.done());
};
await run('prompter', async (h) => { await D.showPrompter(h); await h.snap('int-prompter-script'); });
await run('coach', async (h) => { await D.showCoach(h); await h.snap('int-coach-live'); });
await run('practice', async (h) => { await D.showPractice(h); await h.snap('int-practice'); });
await run('notesrec', async (h) => { await D.showNotesRecording(h); await h.snap('int-notes-recording'); });
await run('notessaved', async (h) => { await D.showNotesSaved(h); await h.snap('int-notes-saved'); });
await run('call', async (h) => { await D.showCall(h); await h.snap('int-call'); });
await run('coachx', async (h) => { await D.showCoach(h, { expand: true }); await h.snap('int-coach-live-expanded'); });
await run('callmuted', async (h) => { await D.showCall(h, { holdMs: 9000 }); await D.setMuted(h, true); await h.wait(800); await h.snap('int-call-muted'); });
