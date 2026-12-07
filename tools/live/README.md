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

## Voice

The Live coach crops play the interviewer's question when they scroll into view and stop when they leave
(`Screen.tsx` › `LiveScene`). A browser only allows sound once the visitor has clicked or pressed a key on the page, so
until then it plays silently, and the sound starts with the first click. "Sound off" keeps it quiet for the visit. The
page plays `public/live/voice/interviewer-q1.mp3` and sends `{ t: 'voice', start | p | end | stop }` to the live notch, whose transcript
follows the words, then the answer streams in (`live.js` › `voiceMsg`). The words must match `QUESTIONS[0].q` in
`tools/capture/data-interview.mjs`. The voice is Kokoro (open source, Apache-2.0; voice `af_heart`), run on the Mac with
kokoro-onnx, then filtered to sound like a call:

```
python3 -m venv venv && ./venv/bin/pip install kokoro-onnx soundfile
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
./venv/bin/python -c "import soundfile as sf; from kokoro_onnx import Kokoro; s, r = Kokoro('kokoro-v1.0.onnx', 'voices-v1.0.bin').create('Tell me about a time you had to push back on a stakeholder about a design decision.', voice='af_heart', lang='en-us'); sf.write('q.wav', s, r)"
ffmpeg -i q.wav -af "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,highpass=f=120,lowpass=f=8000,acompressor=threshold=-20dB:ratio=2,loudnorm=I=-18:TP=-2,aresample=44100,adelay=250,apad=pad_dur=0.3" -ac 1 call.wav
ffmpeg -i call.wav -c:a libmp3lame -b:a 80k public/live/voice/interviewer-q1.mp3
```

In `Screen.tsx` › `VOICES`, `dur` is the file's length (4.7 s) and `lead` and `tail` the silence added before and after
(0.25 s, 0.3 s). Update them with a new recording.
