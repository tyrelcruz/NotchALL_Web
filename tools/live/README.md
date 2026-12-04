# Live notch

The hero on desktop runs the real NotchAll notch in the page. It is the app's own `renderer/` in demo mode, so visitors
can click it, switch tabs, press Allow for Claude and play music. Phones get the captures instead (`HeroDevice.tsx`).

## Update it after the app changes

```
node tools/live/sync.mjs
```

The app checkout is expected at `../NotchALL`. If it's somewhere else, set `NOTCHALL_RENDERER=/path/to/NotchALL/renderer`.
Then commit `public/live`. The site deploys without the app checkout.

Note: `public/live` makes the renderer's code (app.js, style.css…) public and readable.

## How it fits together

- `sync.mjs` copies the renderer into `public/live/notch/` (without the 4.7 MB AirPods model and the app's other windows),
  plus three.js for the Bluetooth card. It writes `live-api.js`, which the notch loads before `demo-api.js`: the
  capture tool's sample data (`tools/capture/data-*.mjs`) plus the reactions in `live-overrides.mjs`.
- `index.html` + `live.js` make the wrapper page the site frames at 1080 × 560. It holds the notch and the share light
  (`fx.html`), draws the wallpaper, album art and photo, keeps the song's time, and plays what happens after a click
  (Allow, Deny, play/pause/next, the Prompter's coach).
- `shelf.js` makes the Shelf work with real files. A file dropped on the notch is kept under a made-up path, because a
  web page can't see real paths. Right-click opens the app's menu (main.js › `shelf:menu`) with Download and Convert added.
  Convert runs in the browser: JPG, PNG, PDF, compress, resize, and combine images into one PDF. It sends the app's own
  `convert.onStatus` messages, so `renderer/convert.js` shows them in the notch. HEIC, Remove Background and the PDF
  actions stay greyed out with a "Mac app" note. Dragging a file out works too: in Chrome and Edge it drops the real file
  on the desktop or in a folder (`DownloadURL`). In Safari and Firefox, letting go outside the browser downloads it.
- Scenes the page can start, with `{ t: 'scene', name }`: `files`, `iphone`, `approval`, `interview`, `airpods`, `download`.
  They reuse the capture tool's own steps.
- `shop.jpg` is the made-up web page Site Stack shows as its scan preview.

The app's Content Security Policy forbids eval, so scene steps run in the wrapper page, not inside the notch. Steps that
only touch localStorage work, because both pages share it.
