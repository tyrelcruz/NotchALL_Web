# Website captures

Every screenshot and video in `public/shots` is the real NotchAll notch, not a drawing. These scripts open the app's own
`renderer/index.html?demo=1` in headless Chromium, feed it sample data (`data-*.mjs`), and screenshot or record it.
`demo-api.js` in the app stubs every system call, so nothing on your Mac is touched.

## Re-capture after the app changes

1. Install once: `cd tools/capture && npm install && npx playwright install chromium`
2. Capture: `npm run all` (or one group: `dev`, `interview`, `day`, `share`). Raw files land in `out/`.
   The feature sections show the notch alone: also run `npm run plain` (same captures on a plain background, into `out-plain/`).
3. Convert into the site: `npm run publish` (needs `cwebp` and `ffmpeg`: `brew install webp ffmpeg`).
   Then `npm run publish-plain`: converts `out-plain/` into `public/shots/notch/` and measures where the notch is in each (`src/lib/focus.json`).
4. If you added or renamed a capture, list it in `src/lib/shots.ts`.

The app checkout is expected at `../NotchALL` next to this repo. Set `NOTCHALL_RENDERER=/path/to/NotchALL/renderer` if it's elsewhere.

## Files

- `harness.mjs`: opens the notch on a 1080×560 screen (@2x) with the site's wallpaper and returns helpers to post events, open tabs and snap.
- `share.mjs`, `share.html`: the notch plus the real share-light overlay (`fx.html`), for the iPhone and AirDrop captures.
- `data-*.mjs`: the sample data (agents, interview profile, shelf files, songs and more).
- `cap-*.mjs`, `vid-coach.mjs`, `day.mjs`, `share-capture.mjs`: what gets captured.
- `publish.sh`: PNG to WebP, WebM to MP4, and each video's poster frame (`poster_at`).
- `screencast.mjs`: records videos at full 2× resolution (2160 × 1120). Use it with `open({ hd: true })`; Playwright's own `recordVideo` only records 1080 × 560, which looks soft once the site zooms onto the notch.
- `focus.mjs`: finds the notch in each plain capture, so the site can zoom onto it.
