// The website's live notch: plays the real NotchAll notch (notch/index.html?demo=1) with sample data, reacts to what
// visitors click, and runs short scenes the page asks for. Copied to public/live by sync.mjs.
//
// Page → here:   { t: 'scene', name }   name: files · iphone · approval · interview · airpods · download
//                { t: 'voice', start | p | end | stop }   the interviewer's question, played by the page (voiceMsg)
// Here → page:   { t: 'live-ready' }   { t: 'scene', name, running }   { t: 'hint', text }   { t: 'voice-done' }
//
// The scenes reuse the capture tool's own sample data and steps (tools/capture/data-*.mjs): `h` below is a small
// stand-in for its harness handle.
import * as DEV from './scenes/data-dev.mjs';
import * as DAY from './scenes/data-day.mjs';
import * as INT from './scenes/data-interview.mjs';
import { setupShelf } from './shelf.js';

const W = 1080, H = 560;
// ?scene=name plays one scene as soon as the notch is up; ?plain=1 sets the notch on a plain dark stage, no desktop
// (the site's crops of the notch alone, like the plain captures)
const Q = new URLSearchParams(location.search);
const PLAIN = Q.get('plain') === '1', AUTO = Q.get('scene');
const STAGE_BG = '#08070f';
// one Prompter mode, played by its scene: the scene drives the coach, so Start in the notch doesn't run the live one
const PROMPTER_ONLY = ['prompter', 'coach', 'answer', 'practice'].includes(AUTO);
// ?zoom=z: the page drawing this frame at z × 1080 wide sizes it so and passes z on, so the notch zooms instead of
// being scaled (which blurs text). Its layout still sees 1080 × 560.
const ZOOM = +Q.get('zoom') > 0 ? +Q.get('zoom') : 0;
const ISO = Q.get('iso') === '1';
const ZQ = (ZOOM ? '&zoom=' + ZOOM : '') + (ISO ? '&iso=1' : '');
if (PLAIN) document.documentElement.style.setProperty('--stage', STAGE_BG);
const TABS = ['home', 'shelf', 'agents', 'prompter', 'notes', 'system', 'servers', 'ports', 'stocks', 'display', 'color', 'stack', 'activity'];
const SETTINGS = { displays: 'all', openOn: 'click', tabs: Object.fromEntries(TABS.map((t) => [t, true])),
  dockTabs: ['home', 'shelf', 'agents', 'prompter', 'notes', 'ports', 'stocks'], dockMode: 'favorites',
  glass: true, glassTint: 0.5, glassCapture: false, customSize: false, notchStyle: 'notch', closedW: 200, closedH: 32, openW: 560, openH: 220,
  glow: true, songPop: true, pet: true, petReacts: true, petPlay: false, privacyDots: true, discordCall: true, btPopup: true, btStyle: 'pill', hud: true, downloads: true, displayPopup: true,
  homeSide: 'calendar', copyPop: true, agentHeadsUp: true, agentPopup: true, ciWatch: true, airdropFx: true, fxSound: false, fxWarp: false,
  activity: { servers: true, stocks: true, notes: true, downloads: true, meeting: true, claude: true, battery: true, screenshot: true, network: true, focus: true, away: true, ci: true, grab: true, ports: true },
  clipHistory: true, tipsSeen: ['all', ...DAY.settings.tipsSeen], welcomed: true, stockIndices: true };

/* ---------- pictures drawn here (no image files to ship) ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// the desktop: blue and violet light at the top, orange at the bottom, a macOS menu bar (the same as the captures)
function drawWall() {
  const s = 2, [c, x] = canvas(W * s, H * s);
  if (PLAIN) { x.fillStyle = STAGE_BG; x.fillRect(0, 0, W * s, H * s); return c.toDataURL('image/png'); }
  x.scale(s, s);
  x.fillStyle = '#0e0c1c'; x.fillRect(0, 0, W, H);
  const glow = (cx, cy, rx, ry, stops) => {
    x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); stops.forEach(([o, col]) => g.addColorStop(o, col));
    x.fillStyle = g; x.fillRect(-cx, -cy * rx / ry, W, H * rx / ry); x.restore();
  };
  glow(W * 0.5, H * 1.25, W * 0.9, H * 0.6, [[0, '#ff6a3d'], [0.3, '#b8401c'], [0.65, 'rgba(184,64,28,0)']]);
  glow(W * 0.85, H * 0.08, W * 0.65, H * 0.6, [[0, '#8a3dff'], [0.6, 'rgba(138,61,255,0)']]);
  glow(W * 0.18, 0, W * 0.7, H * 0.65, [[0, '#2f4bff'], [0.62, 'rgba(47,75,255,0)']]);
  x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, 0, W, 32);
  x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '600 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
  x.fillText('Code', 20, 16);
  let px = 20 + x.measureText('Code').width + 20;
  x.font = '400 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,.88)';
  for (const m of ['File', 'Edit', 'View']) { x.fillText(m, px, 16); px += x.measureText(m).width + 20; }
  x.font = '600 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif'; x.textAlign = 'right'; x.fillText('Fri 9:41 AM', W - 20, 16);
  return c.toDataURL('image/jpeg', 0.9);
}

// album covers: a sunset, in three colourways
function drawArt([a, b, d, sun, hill]) {
  const [c, x] = canvas(240, 240);
  const g = x.createLinearGradient(0, 0, 240, 240); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, d); x.fillStyle = g; x.fillRect(0, 0, 240, 240);
  x.globalAlpha = 0.85; x.fillStyle = sun; x.beginPath(); x.arc(150, 96, 46, 0, Math.PI * 2); x.fill();
  x.globalAlpha = 0.5; x.fillStyle = hill; x.beginPath(); x.moveTo(0, 240); x.lineTo(0, 170); x.quadraticCurveTo(90, 120, 240, 175); x.lineTo(240, 240); x.fill();
  return c.toDataURL('image/jpeg', 0.9);
}

// the photo that "arrives" from the iPhone (s: scale; 5 makes a 1600 × 1200 photo to convert and resize)
function drawPhoto(s = 1) {
  const [c, x] = canvas(320 * s, 240 * s);
  x.scale(s, s);
  const g = x.createLinearGradient(0, 0, 0, 240); g.addColorStop(0, '#2b5fd9'); g.addColorStop(0.55, '#ff9a6b'); g.addColorStop(1, '#ffcf7a'); x.fillStyle = g; x.fillRect(0, 0, 320, 240);
  x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(200, 150, 34, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#1d2a4a'; x.beginPath(); x.moveTo(0, 240); x.lineTo(0, 170); x.lineTo(90, 120); x.lineTo(170, 185); x.lineTo(250, 140); x.lineTo(320, 175); x.lineTo(320, 240); x.fill();
  return c;
}

const SONGS = [
  { title: 'Golden Hour', artist: 'Nova Lane', album: 'Daylight', duration: 214, position: 52, art: ['#ff9a56', '#ff3d7f', '#6a3df0', '#ffd36b', '#2a1060'] },
  { title: 'Midnight Drive', artist: 'The Lumens', album: 'Neon', duration: 198, position: 0, art: ['#1fd1c1', '#2f6bff', '#1a1446', '#e8fbff', '#0b0a2a'] },
  { title: 'Paper Planes', artist: 'Maya Sol', album: 'Weekend', duration: 187, position: 0, art: ['#ffe36b', '#ff8a3d', '#d6336c', '#fff6d8', '#5a1430'] },
].map((s) => ({ ...s, app: 'Music', artwork: drawArt(s.art) }));

/* ---------- the two frames ---------- */
// every visit starts fresh: the notch keeps its Shelf, Prompter and the rest in localStorage (nothing else on this site uses it)
if (!ISO) try { localStorage.clear(); } catch {}
const notch = document.createElement('iframe');
notch.id = 'notch'; notch.title = 'NotchAll'; notch.src = 'notch/index.html?demo=1&h=32&bar=0&cam=180&notch=1&platform=darwin' + ZQ;
const fx = document.createElement('iframe');
fx.id = 'fx'; fx.title = ''; fx.setAttribute('aria-hidden', 'true'); fx.tabIndex = -1; fx.src = 'notch/fx.html?demo=1' + ZQ;
document.body.append(notch, fx);

const toNotch = (m) => notch.contentWindow.postMessage(m, '*');
const toFx = (m) => fx.contentWindow.postMessage(m, '*');
const toPage = (m) => { if (window.parent !== window) window.parent.postMessage(m, '*'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- the song: keeps time between posts, so pause / next / seek behave ---------- */
let songIdx = 0, songPos = SONGS[0].position, songAt = performance.now(), playing = true;
const songNow = () => Math.min(SONGS[songIdx].duration, songPos + (playing ? (performance.now() - songAt) / 1000 : 0));
function postSong() {
  songPos = songNow(); songAt = performance.now();
  const { art, ...s } = SONGS[songIdx];
  toNotch({ t: 'song', track: { ...s, position: songPos, playing } });
}
function media(cmd) {
  if (cmd === 'playpause') { songPos = songNow(); songAt = performance.now(); playing = !playing; }
  else if (cmd === 'next' || cmd === 'previous') {
    if (cmd === 'previous' && songNow() > 3) songPos = 0;
    else { songIdx = (songIdx + (cmd === 'next' ? 1 : SONGS.length - 1)) % SONGS.length; songPos = 0; }
    songAt = performance.now(); playing = true;
  }
  postSong();
}
// the next song starts by itself when one ends
setInterval(() => { if (playing && songNow() >= SONGS[songIdx].duration - 0.5) media('next'); }, 1000);

/* ---------- `h`: what the capture scenes expect from their harness ---------- */
const doc = () => notch.contentDocument;
// The capture tool ran these inside the notch's page. Here the app's Content Security Policy forbids eval, so they run
// in this page: the ones the scenes use only touch localStorage, which this page shares with the notch (same origin).
// With ?iso=1 the notch's storage is its own (live-api.js), so they run against the notch's window and storage instead.
const inNotch = async (fn, arg) => {
  if (!ISO) return fn(arg);
  const w = notch.contentWindow;
  return new Function('window', 'localStorage', 'StorageEvent', `return (${fn})`)(w, w.localStorage, w.StorageEvent)(arg);
};
const h = {
  post: async (m) => toNotch(m),
  wait: sleep,
  song: async (on = true) => (on ? postSong() : toNotch({ t: 'song', track: null })),
  openTab: async (tab) => toNotch({ t: 'open', tab }),
  tab: async (tab) => toNotch({ t: 'tab', tab }),
  close: async () => toNotch({ t: 'close' }),
  ev: async (name, value) => toNotch({ t: 'event', name, value }),
  agents: async (res) => toNotch({ t: 'agents', res }),
  evalNotch: inNotch,
  get SONG() { const { art, ...s } = SONGS[songIdx]; return { ...s, position: songNow(), playing }; },
  page: {
    evaluate: inNotch,
    // runs on the element directly: it already belongs to the notch's page
    $eval: async (sel, fn, arg) => { const el = doc().querySelector(sel); if (!el) throw new Error('not found: ' + sel); return fn(el, arg); },
    click: async (sel) => { const el = doc().querySelector(sel); if (el) el.click(); },
    hover: async () => {},
    mouse: { move: async () => {}, wheel: async () => {} },
  },
};

/* ---------- the Shelf with real files: drop, right-click, Convert (shelf.js) ---------- */
const shelf = setupShelf({ notch, h, toPage, sleep });
const PHOTO = '/Users/demo/Downloads/NotchAll/Photo 1.jpg';   // the iPhone scene's photo (data-day.mjs › iphoneTap)
const SUNSET = '/Users/you/Pictures/Sunset.jpg';               // a photo to convert, for visitors without one at hand

/* ---------- Claude ---------- */
const answered = () => ({ status: 'working', todos: DEV.sessionWorking().todos.map((t, i) => ({ ...t, status: i < 3 ? 'completed' : i === 3 ? 'in_progress' : 'pending' })) });
let claudeDoneT = 0;
async function claudeDecided(type) {
  if (type === 'allow') { await DEV.approved(h); toPage({ t: 'hint', text: '' }); }
  else if (type === 'deny') {
    await h.ev('agent.onState', { pending: [], queued: [] });
    await h.agents({ sessions: [DEV.sessionWorking({ ...answered(), status: 'waiting', lastMessage: 'Okay, I won\'t run the tests. The debounce change is ready for you to try.' }), ...DEV.otherSessions()], today: DEV.today(), activeId: 's1' });
    toPage({ t: 'hint', text: '' });
    return;
  } else return;   // ⌘ Terminal: nothing to open on a web page
  clearTimeout(claudeDoneT);
  claudeDoneT = setTimeout(() => DEV.finishAgents(h), 7000);   // the tests pass a little later
}

/* ---------- the Prompter's interview coach ---------- */
let coachRun = null, coachQ = 0;
const coachEv = (value) => h.ev('coach.onEvent', value);
const usage = (turns) => ({ type: 'usage', limits: null, account: null, byDir: {}, run: { turns, input: 9200 + 1400 * turns, cacheWrite: 2100, cacheRead: 6400 * turns, output: 380 * turns, cost: 0.041 * turns } });
async function stream(run, text, send, step, ms) {
  const w = text.split(' ');
  for (let i = step; i < w.length + step; i += step) { if (run.stop) return false; await send(w.slice(0, i).join(' ')); await sleep(ms); }
  return !run.stop;
}
async function coachStart(mode) {
  if (coachRun) coachRun.stop = true;
  const run = coachRun = { stop: false };
  if (mode === 'practice') {
    await coachEv({ type: 'state', mode: 'practice', status: 'thinking', answers: 0 });
    await sleep(900); if (run.stop) return;
    await coachEv({ type: 'turn', id: 'p1', feedback: '', question: 'Let\'s begin. Walk me through a project you\'re proud of, and what your role was.' });
    await coachEv({ type: 'state', mode: 'practice', status: 'listening', answers: 1, speaking: false, awaiting: true });
    return;
  }
  const { q, a } = INT.QUESTIONS[coachQ++ % INT.QUESTIONS.length];
  const n = coachQ - 1;
  await coachEv({ type: 'state', mode: 'interview', status: 'listening', answers: n });
  await coachEv({ type: 'level', mic: 0, call: 0.3 });
  await sleep(1200);
  if (!await stream(run, q, (t) => coachEv({ type: 'heard', who: 'them', text: t }), 2, 230)) return;
  await sleep(600); if (run.stop) return;
  await coachEv({ type: 'question', id: 'q' + n, text: q });
  await coachEv({ type: 'state', mode: 'interview', status: 'thinking', answers: n });
  await sleep(1000);
  if (!await stream(run, a, (t) => coachEv({ type: 'answer', id: 'q' + n, q, text: t, done: false }), 3, 110)) return;
  await coachEv({ type: 'answer', id: 'q' + n, q, text: a, done: true });
  await coachEv(usage(n + 1));
  await coachEv({ type: 'state', mode: 'interview', status: 'listening', answers: n + 1 });
}
async function coachStop() {
  if (coachRun) coachRun.stop = true;
  coachRun = null;
  await coachEv({ type: 'state', mode: null, status: 'idle', answers: 0 });
}

/* ---------- the interviewer's voice: the page plays it (sound needs a click there) and sends how far it is ---------- */
// Page → here: { t: 'voice', start: true }  { t: 'voice', p: 0…1 of the question spoken }  { t: 'voice', end: true }
const VOICE_Q = INT.QUESTIONS[0];
let voice = null, voiceN = 0;
// the words heard by fraction p of the speech, each word weighted by its length
function voiceWords(p) {
  const words = VOICE_Q.q.split(' ');
  let at = 0, n = 0;
  for (const w of words) { at += w.length + 1; if (at / (VOICE_Q.q.length + 1) <= p + 0.03) n++; else break; }
  return words.slice(0, n).join(' ');
}
async function voiceMsg(m) {
  if (m.start) {
    if (coachRun) coachRun.stop = true;
    if (voice) { voice.stop = true; clearInterval(voice.level); }
    const v = voice = { stop: false, n: ++voiceN, heard: '' };
    await coachEv({ type: 'state', mode: 'interview', status: 'listening', answers: v.n });
    v.level = setInterval(() => coachEv({ type: 'level', mic: 0, call: 0.2 + Math.random() * 0.45 }), 120);
  } else if (voice && !voice.stop && typeof m.p === 'number') {
    const t = voiceWords(m.p);
    if (t && t !== voice.heard) { voice.heard = t; await coachEv({ type: 'heard', who: 'them', text: t }); }
  } else if (voice && !voice.stop && m.end) {
    const v = voice, id = 'v' + v.n, { q, a } = VOICE_Q;
    clearInterval(v.level);
    await coachEv({ type: 'level', mic: 0, call: 0 });
    await coachEv({ type: 'heard', who: 'them', text: q });
    await sleep(500); if (v.stop) return;
    await coachEv({ type: 'question', id, text: q });
    await coachEv({ type: 'state', mode: 'interview', status: 'thinking', answers: v.n });
    await sleep(900); if (v.stop) return;
    if (!await stream(v, a, (t) => coachEv({ type: 'answer', id, q, text: t, done: false }), 3, 110)) return;
    await coachEv({ type: 'answer', id, q, text: a, done: true });
    await coachEv(usage(v.n + 1));
    await coachEv({ type: 'state', mode: 'interview', status: 'listening', answers: v.n });
    toPage({ t: 'voice-done' });
  } else if (m.stop && voice) { voice.stop = true; clearInterval(voice.level); await coachEv({ type: 'level', mic: 0, call: 0 }); }
}

/* ---------- what the notch asks for ---------- */
addEventListener('message', (e) => {
  const m = e.data || {};
  if (e.source === notch.contentWindow) {
    if (m.t === 'fx') toFx({ t: 'event', name: 'fx.onCmd', value: m.cmd.t === 'pulse' ? { ...m.cmd, sound: 0 } : m.cmd });
    if (m.t !== 'live') return;
    if (m.what === 'decide') claudeDecided(m.type);
    else if (m.what === 'act' && m.action === 'allow') claudeDecided('allow');
    else if (m.what === 'act' && m.action === 'deny') claudeDecided('deny');
    else if (m.what === 'media') media(m.cmd);
    else if (m.what === 'seek') { songPos = Math.max(0, +m.pos || 0); songAt = performance.now(); postSong(); }
    else if (m.what === 'coach-start') { if (!PROMPTER_ONLY) coachStart(m.mode); }
    else if (m.what === 'coach-stop') coachStop();
    else if (m.what === 'menu') shelf.menu(m.path, m.exists);
    else if (m.what === 'open') shelf.open(m.path);
    else if (m.what === 'drag') shelf.drag();
    else if (m.what === 'reply') h.agents({ sessions: [DEV.sessionWorking({ ...answered(), lastMessage: `On it: "${String(m.text).slice(0, 80)}"` }), ...DEV.otherSessions()], today: DEV.today(), activeId: 's1' });
  } else if (e.source === window.parent && m.t === 'scene') runScene(m.name);
  else if (e.source === window.parent && m.t === 'voice' && ready && !scene) voiceMsg(m);
});

/* ---------- scenes the page can ask for ---------- */
const SCENES = {
  // your own files: the Shelf opens, ready for a drop; the sample photo can be converted too
  files: async () => {
    await h.openTab('shelf'); await sleep(350);
    await h.ev('convert.onStatus', { state: 'add', paths: [SUNSET] });   // the notch's own way in (renderer/convert.js)
    return 'Drag a file from your computer onto the notch, or right-click Sunset.jpg and choose Convert';
  },
  // an iPhone held to the Mac: the light gathers, bursts on the touch, and the photo lands on the Shelf
  iphone: () => DAY.iphoneTap(h),
  // Claude asks to run the tests: Allow and Deny are real buttons
  approval: async () => {
    clearTimeout(claudeDoneT);
    await DEV.showAgents(h);
    await h.openTab('agents'); await sleep(900);
    await DEV.askApproval(h);
    return 'Claude is waiting: press Allow or Deny in the notch';
  },
  // the interviewer's question, heard on the call, and an answer written under the camera
  interview: async () => {
    await INT.prepCoach(h);
    await sleep(300);
    await h.page.click('#cvStart');
    return 'Press Stop in the notch to end the interview';
  },
  // the AirPods card (its own stylized earbuds: the 3D model file isn't shipped with the site)
  airpods: async () => { const { model, ...d } = DAY.AIRPODS; await DAY.airpods(h, d); },
  download: () => DAY.download(h, { stopAt: 100 }),
  // the three Prompter modes, for the site's crops (?scene=…): they hold on screen, so no hint
  prompter: async () => { await INT.showPrompter(h, { runMs: 0 }); },
  coach: async () => { await INT.showCoach(h); },
  answer: async () => { await INT.showCoach(h, { fast: true }); },
  practice: async () => { await INT.showPractice(h); },
};
let scene = null;
async function runScene(name) {
  if (scene || !SCENES[name] || !ready) return;
  scene = name; toPage({ t: 'scene', name, running: true }); toPage({ t: 'hint', text: '' });
  try { const hint = await SCENES[name](); if (hint) toPage({ t: 'hint', text: hint }); }
  catch (err) { console.error('[live]', name, err); }
  finally { scene = null; toPage({ t: 'scene', name, running: false }); }
}

/* ---------- start ---------- */
let ready = false;
const loaded = (f) => new Promise((r) => (f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentWindow.location.href !== 'about:blank' ? r() : f.addEventListener('load', r, { once: true })));
await Promise.all([loaded(notch), loaded(fx)]);
toFx({ t: 'assets', sound: null });
toNotch({ t: 'settings', info: { settings: PLAIN ? { ...SETTINGS, pet: false } : SETTINGS, accounts: [], bridge: true, platform: 'darwin' } });
toNotch({ t: 'wall', url: drawWall() });
toNotch({ t: 'assets', photo: drawPhoto().toDataURL('image/jpeg', 0.88) });
const photoBlob = await new Promise((r) => drawPhoto(5).toBlob(r, 'image/jpeg', 0.9));
shelf.keep(PHOTO, photoBlob); shelf.keep(SUNSET, photoBlob);
notch.contentWindow.__shopShot = new URL('shop.jpg', location.href).href;   // Site Stack's preview of the scanned page
await sleep(700);
postSong();
// a crop of one Prompter mode shows it as the captures do: no Agents data (its plan-limit chip would crowd the
// Prompter's toolbar) and nothing on the Shelf
if (!PROMPTER_ONLY) { await DEV.showAgents(h); await DAY.seedShelf(h); }
shelf.attach(doc());
// a click on the desktop closes the notch, as on a Mac
doc().addEventListener('pointerdown', (e) => { if (e.target === doc().body || e.target === doc().documentElement) h.close(); }, true);
// the page drops its "Click the notch" pointer once you have
doc().addEventListener('pointerdown', () => toPage({ t: 'touched' }), { once: true, capture: true });
await sleep(400);
ready = true;
// show it once the scene is on screen (the coach streams in, so it shows from the start)
if (AUTO && SCENES[AUTO]) { const run = runScene(AUTO); await (AUTO === 'coach' ? sleep(800) : run); }
toPage({ t: 'live-ready' });
