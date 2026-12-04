import { open } from "./harness.mjs";
import * as D from "./data-dev.mjs";
const only = process.argv[2];
const run = async (name, fn, opts = {}) => {
  if (only && !only.split(',').some((o) => name === o)) return;
  const h = await open({ overrides: D.calmOverrides, ...opts });
  await fn(h);
  const e = await h.done(); if (e.length) console.log(name, e);
};
await run('agents', async (h) => {
  await D.showAgents(h); await h.wait(500);
  await h.openTab('agents'); await h.wait(2000); await h.snap('dev-agents-working');
  await D.askApproval(h); await h.wait(2000); await h.snap('dev-agents-approve');
});
await run('needs-you', async (h) => {
  await h.song(); await D.showAgents(h); await h.wait(2500);
  await D.askApproval(h); await h.wait(1800); await h.snap('dev-needs-you');
}, { settings: { agentPopup: false } });
await run('approve-closed', async (h) => {
  await h.song(); await D.showAgents(h); await h.wait(2500);
  await D.askApprovalClosed(h); await h.wait(1800); await h.snap('dev-approve-closed');
}, { settings: { agentPopup: false } });
await run('done', async (h) => {
  await h.song(); await D.showAgents(h); await h.wait(21500);
  await D.finishAgents(h); await h.wait(1800); await h.snap('dev-done');
});
await run('ci', async (h) => {
  await h.song(); await h.wait(1500);
  await D.showCi(h, 3, 5); await h.wait(1500); await h.snap('dev-ci');
  await D.showCi(h, 5, 5); await h.wait(1500); await h.snap('dev-ci-passed');
});
await run('server-down', async (h) => {
  await h.song(); await h.wait(1500);
  await h.ev('activity.onShow', D.serverDownCard()); await h.wait(1500); await h.snap('dev-server-down');
}, { overrides: D.overrides });
await run('servers', async (h) => { await h.openTab('servers'); await h.wait(1800); await h.snap('dev-servers'); }, { overrides: D.overrides });
await run('ports', async (h) => { await h.openTab('ports'); await h.wait(1800); await h.snap('dev-ports'); });
await run('system', async (h) => { await h.openTab('system'); await h.wait(58000); await h.snap('dev-system'); });
await run('activity', async (h) => { await D.showAgents(h); await D.showCi(h, 3, 5); await h.wait(2000); await D.refreshActivity(h); await h.openTab('activity'); await h.wait(1800); await h.snap('dev-activity'); }, { overrides: D.overrides });
await run('stack', async (h) => {
  await D.prepStackShot(h);
  await h.openTab('stack'); await h.wait(1500); await h.snap('dev-stack-pick');
  await h.page.click('#ssPickList .ssp-row'); await h.page.mouse.move(5, 500); await h.wait(2500); await h.snap('dev-stack');
});
