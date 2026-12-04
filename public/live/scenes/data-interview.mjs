// Interview & meetings: sample data + scene helpers for the REAL NotchAll notch (renderer/index.html?demo=1).
// Everything here is made up. Overrides are stringified and run in the page, so each one is self-contained.
// Usage:  const h = await open({ overrides });  await showPrompter(h);  …  await h.done();

export const overrides = {
  // ---- Prompter coach (src/interview.js) ----
  'coach.profile': () => ({
    role: 'Senior Product Designer at Lumen Health',
    jd: 'Lead end-to-end design for our patient app: research, flows, prototypes and the design system. Partner with PM and engineering, mentor two designers, and ship weekly.',
    about: 'Six years in product design. Led the redesign of a telehealth booking flow at Harbor (+32% completed bookings). Built a design system used by 4 teams. Ran weekly usability tests.',
    files: [{ id: 'f1', name: 'Alex_Rivera_Resume.pdf', chars: 6120 }],
  }),
  'coach.save': (p) => ({ files: [{ id: 'f1', name: 'Alex_Rivera_Resume.pdf', chars: 6120 }], ...p }),
  'coach.start': () => ({ ok: true }),
  'coach.stop': () => { window.postMessage({ t: 'event', name: 'coach.onEvent', value: { type: 'state', mode: null, status: 'idle', answers: 0 } }, '*'); return true; },
  'coach.state': () => ({ mode: null, status: 'idle', answers: 0 }),
  // no plan-limit figures up front (the Script toolbar stays roomy); a running coach reports its session tokens (see USAGE)
  'coach.usage': () => ({ limits: null, account: null, byDir: {}, run: null }),

  // ---- Notes (src/notes.js) ----
  'notes.start': () => ({ ok: true }),
  'notes.state': () => (window.__ntRec ? window.__ntRec : { recording: false }),
  'notes.list': () => {
    const now = Date.now(), day = 86400e3;
    const saved = [
      { id: 'n-sync', title: 'Weekly product sync', createdAt: now - 2 * 3600e3, secs: 1712, system: true, status: 'done', words: 3184, preview: 'Okay, let\'s start with the onboarding numbers…' },
      { id: 'n-crit', title: 'Design critique: checkout', createdAt: now - 1 * day, secs: 2290, system: true, status: 'done', words: 4021, preview: 'I like where the summary card is going…' },
      { id: 'n-1on1', title: '1:1 with Priya', createdAt: now - 2 * day, secs: 1504, system: true, status: 'done', words: 2650, preview: 'How are you feeling about the launch?' },
      { id: 'n-int', title: 'Customer interview: clinic ops', createdAt: now - 4 * day, secs: 2876, system: true, status: 'done', words: 5112, preview: 'Walk me through a normal Monday morning…' },
      { id: 'n-idea', title: 'Voice memo: Q1 roadmap ideas', createdAt: now - 6 * day, secs: 412, system: false, status: 'done', words: 702, preview: 'Three things for Q1…' },
    ];
    const r = window.__ntRec;
    return r && r.recording ? [{ id: r.id, title: r.title, createdAt: now - r.secs * 1000, secs: r.secs, system: true, status: 'recording', words: 0, preview: '' }, ...saved] : saved;
  },
  'notes.get': (id) => {
    const T = {
      'n-live': ['Sprint planning', 1100, [
        ['call', 2, 'Morning, everyone. Let\'s keep this to twenty minutes: carry-over first, then the new tickets.'],
        ['call', 9, 'Two things rolled over: the insurance card scanner and the empty state for the inbox.'],
        ['mic', 17, 'The empty state is mostly done. I need copy from Sam and then it can go to review today.'],
        ['call', 26, 'Great. The scanner is blocked on the camera permission prompt on Android, right?'],
        ['mic', 33, 'Right. I mocked two versions of the pre-permission screen; I\'ll drop both in the channel after this.'],
        ['call', 42, 'Perfect. New stuff: the appointment reminders. Marketing wants them live before the holidays.'],
        ['mic', 51, 'If we reuse the notification component from settings, I think design is two or three days.'],
      ]],
      'n-sync': ['Weekly product sync', 1712, [
        ['call', 4, 'Okay, let\'s start with the onboarding numbers. Completion went from 61 to 74 percent since the new welcome flow.'],
        ['mic', 15, 'That\'s mostly the shorter sign-up form. We cut it from nine fields to four.'],
        ['call', 24, 'Nice. Any drop-off left on the insurance step?'],
        ['mic', 30, 'Some. People don\'t have their card handy, so we\'re adding "skip for now" and a reminder the next day.'],
        ['call', 41, 'Makes sense. Can we ship that next sprint?'],
        ['mic', 46, 'Yes, the designs are ready. I\'ll hand them off on Monday.'],
        ['call', 55, 'Great. Next up: the clinic dashboard. Dana, where are we with the beta?'],
        ['call', 63, 'Eight clinics are on it. The top request is a printable daily schedule.'],
        ['mic', 74, 'I can mock that up this week. A simple one-page layout should cover it.'],
        ['call', 82, 'Let\'s also review the accessibility audit on Thursday before we wrap.'],
      ]],
    };
    const t = T[id] || T['n-sync'];
    const title = id === 'n-live' && window.__ntRec ? window.__ntRec.title : t[0];
    const segs = t[2].map(([src, start, text]) => ({ src, start, end: start + 6, text }));
    const name = title.replace(/[:\/]/g, ' ').replace(/\s+/g, ' ').trim();
    const root = '/Users/demo/Documents/NotchAll Recordings';
    return { id, title, createdAt: Date.now() - 2 * 3600e3, secs: t[1], system: true, status: id === 'n-live' ? 'recording' : 'done', engine: 'whisper', language: 'en', segments: segs,
      files: { folder: root + '/' + name, audio: root + '/' + name + '/' + name + '.m4a', transcript: root + '/' + name + '/' + name + '.md', root, name }, job: null };
  },
  'notes.copy': () => true,

  // ---- Calendar: the meeting the call belongs to (the call pill shows its title) ----
  'calendar.state': () => {
    const now = Date.now();
    const week = [
      { id: 'e1', ekId: 'e1', title: 'Interview', start: now - 6 * 60e3, end: now + 39 * 60e3, allDay: false, color: '#0a84ff', kind: 'meeting', app: 'Zoom', link: 'https://zoom.us/j/000' },
      { id: 'e2', ekId: 'e2', title: 'Sprint planning', start: now + 3 * 3600e3, end: now + 3.5 * 3600e3, allDay: false, color: '#30d158', kind: 'meeting', app: 'Meet' },
    ];
    return { access: true, canRecord: true, next: null, week };
  },
};

// ------------------------------------------------------------------------------------------------------------------
const PITCH = `Hi, I'm Alex. I'm a product designer, and for the last six years I've been making healthcare apps feel less like paperwork.

[Smile, slow down]

At Harbor I led the redesign of our telehealth booking flow. We watched twenty patients try to book a visit, and most of them gave up at the insurance step. So we rebuilt it around one question per screen.

Completed bookings went up thirty-two percent in the first month, and support tickets about booking dropped by half.

[Pause]

I also built the design system that four teams use today. It took our time from idea to shipped screen from three weeks to about one.

What excites me about Lumen is that you're solving the same problem at a much bigger scale. I'd love to bring that same habit of testing early and often to your patient app.`;

const USAGE = (turns) => ({ type: 'usage', limits: null, account: null, byDir: {}, run: { turns, input: 9200 + 1400 * turns, cacheWrite: 2100, cacheRead: 6400 * turns, output: 380 * turns, cost: 0.041 * turns } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const coachEv = (h, value) => h.ev('coach.onEvent', value);
const click = (h, sel) => h.page.click(sel);

/** Prompter (Script): loads scripts the way another display's edit arrives (localStorage + 'storage' event, the
 *  app's own sync path), presses Start and lets it scroll for `runMs` after the 3-second countdown. */
export async function showPrompter(h, { runMs = 5200 } = {}) {
  await h.openTab('prompter'); await h.wait(900);
  if (await h.page.$eval('#tab-prompter', (t) => t.classList.contains('coach'))) { await click(h, '#prKindBtn'); await click(h, '#prKindMenu [data-kind="script"]'); }
  await h.page.evaluate((body) => {
    const scripts = [
      { id: 'pitch', title: 'Pitch', body, pos: 0 },
      { id: 'why', title: 'Why Lumen', body: 'Three reasons: the mission, the team, and the scale of the problem.', pos: 0 },
      { id: 'qs', title: 'My questions', body: 'What does success look like in the first 90 days?\n\nHow do designers and engineers work together here?', pos: 0 },
    ];
    const d = JSON.parse(localStorage.getItem('prompter') || '{}');
    const v = JSON.stringify({ ...d, scripts, cur: 'pitch' });
    localStorage.setItem('prompter', v);
    window.dispatchEvent(new StorageEvent('storage', { key: 'prompter', newValue: v }));
  }, PITCH);
  await h.wait(400);
  await click(h, '#prStart');            // 3-second countdown, then it scrolls
  await h.wait(3000 + runMs);
}

async function pickKind(h, kind) {
  await h.openTab('prompter'); await h.wait(700);
  const cur = await h.page.$eval('#prKindName', (e) => e.textContent.trim().toLowerCase());
  if (cur === kind) return;
  await click(h, '#prKindBtn'); await h.wait(200);
  await click(h, `#prKindMenu [data-kind="${kind}"]`); await h.wait(400);
}

/** grows `text` word by word through `send(partialText)` */
async function stream(text, send, { step = 2, ms = 70 } = {}) {
  const w = text.split(' ');
  for (let i = step; i < w.length + step; i += step) { await send(w.slice(0, i).join(' ')); await sleep(ms); }
}

export const QUESTIONS = [
  { q: 'Tell me about a time you had to push back on a stakeholder about a design decision.',
    a: `At Harbor, our head of sales wanted a pop-up asking every new patient for a referral code before they could book.\n\nI didn't argue opinions. I ran a quick test with eight patients: five of them stopped at that screen and two closed the app. I showed sales the recordings and suggested moving the code to the confirmation page instead.\n\nWe shipped that version. Bookings stayed flat, referral codes actually went up eleven percent, and that sales lead became one of our biggest research fans.` },
  { q: 'How do you decide what goes into a design system versus staying a one-off?',
    a: 'ASK: Is the system shared across web and mobile here, or separate?\nMy rule is three uses. The first time a pattern shows up I design it in place; the second time I note it; the third time it becomes a component with docs, tokens and an owner.' },
];

/** Interview (live coach): starts it, the call is heard, the question lands, and the answer streams in. */
export async function showCoach(h, { qi = 0, fast = false, expand = false } = {}) {
  const { q, a } = QUESTIONS[qi];
  await pickKind(h, 'interview');
  const ex = await h.page.$eval('#tab-prompter', (t) => t.classList.contains('cv-expanded'));
  if (ex !== expand) await click(h, '#cvExpand');      // the real "show more of the answer" toggle (E)
  await click(h, '#cvStart');
  await coachEv(h, { type: 'state', mode: 'interview', status: 'listening', answers: 0 });
  await coachEv(h, { type: 'level', mic: 0, call: 0.3 });
  await h.wait(fast ? 300 : 900);
  // the interviewer talking (live transcript strip)
  await stream(q, (t) => coachEv(h, { type: 'heard', who: 'them', text: t }), { step: 2, ms: fast ? 60 : 250 });
  await h.wait(fast ? 300 : 700);
  await coachEv(h, { type: 'question', id: 'q' + qi, text: q });
  await coachEv(h, { type: 'state', mode: 'interview', status: 'thinking', answers: qi });
  await h.wait(fast ? 500 : 1000);
  await stream(a, (t) => coachEv(h, { type: 'answer', id: 'q' + qi, q, text: t, done: false }), { step: 3, ms: fast ? 50 : 110 });
  await coachEv(h, { type: 'answer', id: 'q' + qi, q, text: a, done: true });
  await coachEv(h, USAGE(qi + 1));
  await coachEv(h, { type: 'state', mode: 'interview', status: 'listening', answers: qi + 1 });
  await h.wait(600);
}

/** Scroll the answer card with the trackpad, as you'd do while reading a long answer.
 *  (The automatic read-along scroll is not used: see the note at the end of this file.) */
export async function scrollAnswer(h, px = 90, ms = 1400) {
  const b = await h.page.$eval('#cvView', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await h.page.mouse.move(b.x, b.y);
  const steps = Math.round(ms / 40);
  for (let i = 0; i < steps; i++) { await h.page.mouse.wheel(0, px / steps); await h.wait(40); }
}

/** Opens the Prompter in Interview mode (idle), so a later scene can open straight onto it. */
export async function prepCoach(h) { await pickKind(h, 'interview'); }

/** Practice: Claude asks a question with feedback on the last answer, and you're answering out loud. */
export async function showPractice(h) {
  await pickKind(h, 'practice');
  await click(h, '#cvStart');
  await coachEv(h, { type: 'state', mode: 'practice', status: 'listening', answers: 0, speaking: true, awaiting: false });
  await coachEv(h, { type: 'turn', id: 'p1', feedback: '', question: 'Let\'s begin. Walk me through a project you\'re proud of, and what your role was.' });
  await h.wait(500);
  await coachEv(h, { type: 'state', mode: 'practice', status: 'thinking', answers: 1 });
  await coachEv(h, { type: 'turn', id: 'p2',
    feedback: 'Good: the 32% result lands. Say what you did yourself a little sooner.',
    question: 'Clinics say our scheduling screen is confusing, but the data looks fine. How would you find out why?' });
  await coachEv(h, { type: 'state', mode: 'practice', status: 'listening', answers: 2, speaking: false, awaiting: true });
  const mine = 'I would start by sitting with two or three clinics on a Monday morning and watching how';
  await stream(mine, (t) => coachEv(h, { type: 'heard', who: 'you', text: t }), { step: 3, ms: 60 });
  for (let i = 0; i < 6; i++) { await coachEv(h, { type: 'level', mic: 0.18 + 0.1 * Math.sin(i), call: 0 }); await h.wait(70); }
}

/** Notes, recording: a sprint planning call with the live transcript (mic + call). */
export async function showNotesRecording(h) {
  const st = { recording: true, id: 'n-live', title: 'Sprint planning', system: true, paused: false, phase: 'recording', secs: 58, levels: { mic: 0.2, call: 0.5 }, live: 'whisper' };
  await h.page.evaluate((s) => { window.__ntRec = s; }, st);
  await h.openTab('notes'); await h.wait(500);
  await h.ev('notes.onEvent', { type: 'state', state: st });
  await h.wait(700);
  const line = 'Agreed. Let\'s put reminders at the top of the sprint and pair on the copy tomorrow morning.';
  let secs = 58;
  await stream(line, async (t) => {
    secs += 0.25;
    await h.ev('notes.onEvent', { type: 'partial', id: 'n-live', src: 'call', start: 59, text: t });
    await h.ev('notes.onEvent', { type: 'level', secs, levels: { mic: 0.05 + Math.random() * 0.1, call: 0.35 + Math.random() * 0.45 } });
  }, { step: 2, ms: 120 });
}

/** Notes, saved: the list of recordings with a finished transcript open. */
export async function showNotesSaved(h) {
  await h.page.evaluate(() => { window.__ntRec = null; });
  await h.openTab('notes'); await h.wait(400);
  await h.ev('notes.onEvent', { type: 'state', state: { recording: false } });
  await h.ev('notes.onEvent', { type: 'saved', id: 'n-sync', title: 'Weekly product sync', name: 'Weekly product sync', engine: 'whisper', language: 'en' });
  await h.wait(900);
}

/** Closed notch during a Zoom call: the meeting's name, the call timer and the mic switch; camera + mic dots. */
export async function showCall(h, { muted = false, holdMs = 6500 } = {}) {
  await h.close(); await h.wait(500);
  const call = { on: true, app: 'zoom', name: 'Zoom', short: 'Z', color: '#2d8cff', cam: true, muted };
  await h.ev('privacy.onState', { mic: true, cam: true, call });
  await h.wait(holdMs);
}
export async function setMuted(h, muted) {
  await h.ev('privacy.onState', { mic: !muted, cam: true, call: { on: true, app: 'zoom', name: 'Zoom', short: 'Z', color: '#2d8cff', cam: true, muted } });
}

// Note: the coach's read-along auto-scroll (app.js › cvScrollLoop: cvView.scrollTop += ~0.3px per frame while the mic
// hears you) does not move at all in this headless Chromium at 2x: sub-pixel scrollTop increments are rounded away.
