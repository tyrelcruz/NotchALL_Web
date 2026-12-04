// share-airdrop.webm (HD screencast) + share-light.png: an iPhone tapped to the Mac while the Shelf is open.
// Real notch + real share-light overlay (share.html), choreography from onboarding.js › N.airdrop.
import { openShare } from "./share.mjs";
import { startScreencast } from "./screencast.mjs";
import { OUT } from "./harness.mjs";
import * as D from "./data-day.mjs";
const what = process.argv[2] || 'video,stills';

if (what.includes('video')) {
  const h = await openShare({ overrides: D.shelfOverrides, settings: D.settings, hd: true });
  await D.noSizes(h);
  await h.openTab('shelf');               // empty Shelf: its drop zone shows the iPhone's status as it happens
  await h.wait(1200);
  const rec = await startScreencast(h.page);
  await h.wait(300); rec.mark('start');
  await h.wait(600);
  await D.iphoneTap(h);
  await h.wait(2000);
  rec.mark('end');
  console.log('video', await rec.stop(`${OUT}/share-airdrop.webm`, { from: 'start', to: 'end', fps: 30 }), await h.done());
}
if (what.includes('stills')) {
  const h = await openShare({ overrides: D.shelfOverrides, settings: D.settings });
  await D.noSizes(h);
  await h.openTab('shelf'); await h.wait(1200);
  // the same steps as D.iphoneTap
  const P = (v) => D.prox(h, v);
  await P({ type: 'far' }); await h.wait(300); await P({ type: 'ready', on: true }); await h.wait(200);
  for (let i = 0; i <= 12; i++) { await P({ type: 'level', level: 0.3 + i * 0.058 }); await h.wait(110); }
  await h.wait(300); await h.snap('share-light-gather');          // the light gathered at the edge, just before the touch
  await P({ type: 'near', any: true });
  await h.wait(120);
  // the burst's brightest open moment: fx.js's own renderer drawing that exact frame (NotchFX._renderAt, its test hook:
  // a screenshot takes longer than the moment lasts)
  await h.evalFx(() => window.NotchFX._renderAt(0.33, 0));
  await h.wait(80); await h.snap('share-light');
  console.log('stills', await h.done());
}
if (what.includes('closed')) {
  // bonus: an AirDrop arriving while the notch is closed (N.airdrop, even drops): the light gathers while it's on its
  // way and bursts as it lands, "AirDrop · Received 1 photo" on the closed notch, then the Shelf
  const h = await openShare({ overrides: D.shelfOverrides, settings: D.settings, hd: true });
  await D.noSizes(h); await D.seedShelf(h); await h.song(); await h.wait(1500);
  const rec = await startScreencast(h.page);
  await h.wait(300); rec.mark('start'); await h.wait(700);
  await D.airdropClosed(h, { file: '/Users/demo/Downloads/Photo 2.jpg' });
  await h.wait(2600); await h.openTab('shelf'); await h.wait(2200);
  rec.mark('end');
  console.log('closed', await rec.stop(`${OUT}/share-airdrop-closed.webm`, { from: 'start', to: 'end', fps: 30 }), await h.done());
}
