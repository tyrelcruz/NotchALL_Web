import { open, OUT } from "./harness.mjs";
import * as D from "./data-day.mjs";
const only = process.argv[2];
const want = (k) => !only || only.split(',').includes(k);
async function run(name, fn, opts = {}) {
  if (!want(name)) return;
  const h = await open({ overrides: D.overrides, settings: D.settings, ...opts });
  try { await fn(h); } catch (e) { console.log(name, 'FAIL', e.message); }
  const logs = await h.done();
  console.log(name, logs.length ? logs : 'ok');
}
await run('nowplaying', async (h) => { await D.showLyrics(h); await h.wait(1500); await h.snap('day-nowplaying'); });
await run('songpop', async (h) => { await D.songPop(h); await h.snap('day-songpop'); });
await run('airpods', async (h) => { await D.airpods(h); await h.wait(1600); await h.snap('day-airpods'); });
await run('volume', async (h) => { await D.volume(h); await h.wait(250); await h.snap('day-volume'); });
await run('download', async (h) => { await D.download(h); await h.wait(300); await h.snap('day-download'); });
await run('stocks', async (h) => { await h.openTab('stocks'); await h.wait(1500); await h.snap('day-stocks'); });
await run('display', async (h) => { await h.openTab('display'); await h.wait(1500); await h.snap('day-display'); });
await run('color', async (h) => { await h.openTab('color'); await h.wait(1500); await h.snap('day-color'); });
await run('pet', async (h) => { await h.song(); await h.wait(6000); await h.snap('day-pet'); }, { settings: { pet: true } });
await run('shelf', async (h) => { await D.showShelf(h); await h.wait(800); await h.snap('share-shelf'); }, { overrides: D.shelfOverrides });
await run('airpods-card', async (h) => { await D.airpods(h); await h.wait(1800); await h.snap('day-airpods-card'); }, { settings: { ...D.settings, btStyle: 'card' } });
await run('received', async (h) => { await D.seedShelf(h); await h.song(); await h.wait(1200); await D.prox(h, { type: 'airdrop', paths: ['/Users/demo/Downloads/Photo 2.jpg'], burst: false }); await h.wait(900); await h.snap('share-received'); });
