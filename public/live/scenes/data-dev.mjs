// Developer-tools sample data for the NotchAll capture harness (harness.mjs). All made up.
// Usage:  const h = await open({ overrides, settings: devSettings });  await showAgents(h); await h.openTab('agents'); …
// Override functions are stringified and run in the page: keep them self-contained (no outer variables).

export const ACCT_DIR = '/Users/demo/.claude';

/* ---------- notchAPI overrides ---------- */
export const overrides = {
  // System tab: wobbling live numbers
  'stats': () => {
    const t = Date.now() / 1000, n = (a) => (Math.random() - 0.5) * a;
    const wave = (f1, f2, f3) => (Math.sin(t * f1) + 0.6 * Math.sin(t * f2 + 1.3) + 0.35 * Math.sin(t * f3 + 2.1)) / 1.95;   // −1…1, irregular
    const burst = Math.pow(Math.max(0, Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.53 + 0.7) * 0.4), 2);   // quiet, then a download
    return { cpu: Math.round(30 + 11 * wave(0.31, 0.83, 1.9) + n(4)), cores: 12,
      mem: { used: (19.2 + 0.5 * wave(0.05, 0.13, 0.4)) * 1073741824, total: 32 * 1073741824 },
      net: { rx: 1.8e5 + 3.6e6 * burst + Math.abs(n(9e4)), tx: 6e4 + 2.4e5 * burst + Math.abs(n(3e4)) },
      temp: 51 + 3 * wave(0.07, 0.19, 0.6) + n(0.4) };
  },
  'fans.read': () => ({ supported: true, service: true, fans: [{ id: 0, rpm: 2310 + Math.round((Math.random() - 0.5) * 60), min: 1200, max: 5800, manual: false, target: 0 }] }),
  'topApps': () => ([
    { name: 'node', pid: 4121, cpu: 38, mine: true }, { name: 'Code Helper (Renderer)', pid: 3990, cpu: 17, mine: true },
    { name: 'Safari', pid: 801, cpu: 9, mine: true }, { name: 'postgres', pid: 104, cpu: 6, mine: true },
    { name: 'WindowServer', pid: 160, cpu: 5, mine: false }, { name: 'Docker', pid: 512, cpu: 4, mine: true } ]),
  'topProcs': (by) => ({ total: 412, procs: [
    { name: 'node', pid: 4121, cpu: 38.2, mem: 1.4e9, mine: true }, { name: 'Code Helper (Renderer)', pid: 3990, cpu: 17.1, mem: 9.1e8, mine: true },
    { name: 'Safari', pid: 801, cpu: 9.4, mem: 1.2e9, mine: true }, { name: 'postgres', pid: 104, cpu: 6.0, mem: 3.0e8, mine: true },
    { name: 'WindowServer', pid: 160, cpu: 5.2, mem: 6.2e8, mine: false } ] }),

  // Servers tab: one site down
  'servers.list': () => {
    const now = Date.now(), hist = (base, jit, downAt) => Array.from({ length: 30 }, (_, i) => {
      const up = downAt == null || i < downAt; return { up, ms: up ? Math.round(base + Math.abs(Math.sin(i * 1.7)) * jit) : 0, at: now - (30 - i) * 60e3 }; });
    return [
      { id: 'sv1', name: 'Shop', type: 'http', target: 'https://shop.example.com', interval: 60, status: 'up', ms: 142, at: now - 12e3, history: hist(120, 60), uptime24: 100 },
      { id: 'sv2', name: 'API', type: 'http', target: 'https://api.example.com/health', interval: 60, status: 'down', ms: 0, error: '502 Bad Gateway', since: now - 4 * 60e3, at: now - 8e3, history: hist(210, 90, 26), uptime24: 98.6 },
      { id: 'sv3', name: 'Dashboard', type: 'http', target: 'https://dashboard.example.com', interval: 60, status: 'up', ms: 236, at: now - 20e3, history: hist(200, 110), uptime24: 100, certExpires: now + 12 * 86400e3 },
      { id: 'sv4', name: 'Postgres', type: 'tcp', target: 'db.example.com:5432', interval: 30, status: 'up', ms: 18, at: now - 5e3, history: hist(14, 10), uptime24: 100 },
    ];
  },

  // Site Stack: the tab picker and one finished scan (the screenshot is filled in at runtime: window.__shopShot)
  'stack.tabs': () => ({ state: 'ok', tabs: [
    { url: 'https://shop.example.com/', title: 'Northwind Supply · Everyday goods, delivered', browser: 'Safari', current: true },
    { url: 'https://dashboard.example.com/', title: 'Dashboard · Overview', browser: 'Safari' },
    { url: 'https://docs.example.com/getting-started', title: 'Getting started · Docs', browser: 'Chrome' },
    { url: 'http://localhost:3000/', title: 'shop (dev)', browser: 'Chrome' } ] }),
  'stack.scan': () => ({ state: 'done', url: 'https://shop.example.com/', host: 'shop.example.com', title: 'Northwind Supply · Everyday goods, delivered',
    browser: 'Safari', shot: window.__shopShot || '', icon: window.__shopIcon || '', techs: [
      { name: 'Next.js', cat: 'Web frameworks', version: '15.1' }, { name: 'React', cat: 'JavaScript frameworks', version: '19.0' },
      { name: 'Tailwind CSS', cat: 'UI frameworks' }, { name: 'Vercel', cat: 'PaaS' }, { name: 'Cloudflare', cat: 'CDN' },
      { name: 'Stripe', cat: 'Payment processors' }, { name: 'Plausible', cat: 'Analytics' }, { name: 'Sentry', cat: 'Monitoring' },
      { name: 'Google Fonts', cat: 'Font scripts' }, { name: 'Node.js', cat: 'Programming languages', implied: true } ] }),

  // Activity tab
  'activity.list': () => {
    const now = Date.now(), a = (id, kind, mins, title, body, tone, actions = [], done = null) => ({ id, kind, at: now - mins * 60e3, title, body, tone, urgent: false, actions, data: null, done });
    return { unread: 0, recap: { servers: { count: 2, bad: 1 } }, items: [
      a('e1', 'servers', 4, 'API is down', '502 Bad Gateway', 'bad', [{ id: 'check', label: 'Check now' }, { id: 'open', label: 'Open' }]),
      a('e2', 'claude', 9, 'notchall-web needs approval', 'Bash: npm run test', 'warn', [], 'allow'),
      a('e3', 'ci', 16, 'shop #128: checks passed', 'Add Apple Pay to checkout', 'ok', [{ id: 'open', label: 'Open' }]),
      a('e4', 'ports', 34, 'vite on :5173 stopped', "dashboard · it wasn't stopped from NotchAll", 'warn', [{ id: 'ports', label: 'View' }]),
      a('e5', 'screenshot', 52, 'Screenshot taken', 'Screenshot 2026-12-04 at 9.02.11.png', 'info', [{ id: 'shelf', label: 'Shelf' }]),
      a('e6', 'servers', 75, 'Docs is back up', 'Down for 2 min', 'ok'),
    ] };
  },
};

export const devSettings = {};

/** the same, with every server up (no red glow): for shots that aren't about servers */
export const calmOverrides = { ...overrides,
  'servers.list': () => {
    const now = Date.now(), hist = (base, jit) => Array.from({ length: 30 }, (_, i) => ({ up: true, ms: Math.round(base + Math.abs(Math.sin(i * 1.7)) * jit), at: now - (30 - i) * 60e3 }));
    return [
      { id: 'sv1', name: 'Shop', type: 'http', target: 'https://shop.example.com', interval: 60, status: 'up', ms: 142, at: now - 12e3, history: hist(120, 60), uptime24: 100 },
      { id: 'sv2', name: 'API', type: 'http', target: 'https://api.example.com/health', interval: 60, status: 'up', ms: 198, at: now - 8e3, history: hist(190, 80), uptime24: 100 },
      { id: 'sv3', name: 'Dashboard', type: 'http', target: 'https://dashboard.example.com', interval: 60, status: 'up', ms: 236, at: now - 20e3, history: hist(200, 110), uptime24: 100 },
      { id: 'sv4', name: 'Postgres', type: 'tcp', target: 'db.example.com:5432', interval: 30, status: 'up', ms: 18, at: now - 5e3, history: hist(14, 10), uptime24: 100 },
    ];
  },
};

/* ---------- Claude Code sessions ---------- */
const mins = (m) => Date.now() - m * 60e3;
export function sessionWorking(extra = {}) {
  return { id: 's1', file: '/x/s1.jsonl', project: 'notchall-web', cwd: '/Users/demo/code/notchall-web', configDir: ACCT_DIR, title: 'Fix hover jitter',
    todos: [
      { text: 'Read the hover code', status: 'completed' },
      { text: 'Find why the ears flicker', status: 'completed' },
      { text: 'Debounce the ear timing', status: 'in_progress' },
      { text: 'Run the test suite', status: 'pending' },
      { text: 'Update the changelog', status: 'pending' } ],
    steps: [{ id: 'a', label: 'Read renderer/app.js', state: 'done' }, { id: 'b', label: 'Edit renderer/style.css', state: 'running' }],
    lastMessage: 'Found it. The jitter comes from `mouseleave` firing while the ears animate, so the hover state flips twice per pass.\n\n**Plan**\n- Debounce the ear timing by 120 ms in `renderer/app.js`\n- Keep the open notch in place until the pointer really leaves\n- Re-run the hover tests\n\nEditing `style.css` now.',
    status: 'working', updatedAt: Date.now(), lastPromptAt: mins(3), question: null, account: 'Work', lastKind: 'tool',
    usage: { model: 'claude-opus-4-5', replies: 37, input: 41200, output: 18600, cacheWrite: 96400, cacheRead: 1840000, cacheHit: 0.93, cost: 2.84,
      runAt: mins(2.2), runOut: 3400, cacheAt: Date.now() - 40e3, cacheTtl: 300000, context: 84300, contextMax: 200000 },
    ...extra };
}
export const otherSessions = () => [
  { id: 's2', file: '/x/s2.jsonl', project: 'api', cwd: '/Users/demo/code/api', configDir: ACCT_DIR, title: 'Add rate limiting to /orders',
    todos: [], steps: [{ id: 'c', label: 'Ran pytest', state: 'done' }], lastMessage: 'Rate limiting is in. All 214 tests pass.', status: 'done',
    updatedAt: mins(4), lastPromptAt: mins(9), question: null, account: 'Work', lastKind: 'text',
    usage: { model: 'claude-sonnet-4-5', replies: 14, input: 9000, output: 6100, cacheWrite: 31000, cacheRead: 410000, cacheHit: 0.9, cost: 0.61, runAt: mins(9), runOut: 900, cacheAt: mins(4), cacheTtl: 300000, context: 41000, contextMax: 200000 } },
  { id: 's3', file: '/x/s3.jsonl', project: 'dashboard', cwd: '/Users/demo/code/dashboard', configDir: ACCT_DIR, title: 'Chart tooltips',
    todos: [], steps: [{ id: 'd', label: 'Edit src/Chart.tsx', state: 'running' }], lastMessage: '', status: 'working',
    updatedAt: Date.now() - 30e3, lastPromptAt: mins(1), question: null, account: 'Work', lastKind: 'tool',
    usage: { model: 'claude-sonnet-4-5', replies: 6, input: 4000, output: 2100, cacheWrite: 22000, cacheRead: 120000, cacheHit: 0.84, cost: 0.29, runAt: mins(1), runOut: 600, cacheAt: Date.now() - 20e3, cacheTtl: 300000, context: 28000, contextMax: 200000 } },
];
export const today = () => ({ sessions: 5, cost: 6.42, cacheHit: 0.91, saved: 18.7, full: 25.12, input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });
export const limits = () => ({ dir: ACCT_DIR, limits: { status: 'allowed', at: Date.now(), source: 'api',
  fiveHour: { used: 42, resetsAt: Date.now() + (2 * 60 + 18) * 60e3, status: 'allowed' },
  sevenDay: { used: 23, resetsAt: Date.now() + 3.4 * 86400e3, status: 'allowed' } } });

/** Agents tab data: one session working (plus two others, so the chips and today's totals show) and plan limits */
export async function showAgents(h, extra = {}) {
  await h.ev('onLimits', limits());
  await h.agents({ sessions: [sessionWorking(extra), ...otherSessions()], today: today(), activeId: 's1' });
}

export const PENDING = { id: 'p1', sessionId: 's1', kind: 'permission', tool: 'Bash', cwd: '/Users/demo/code/notchall-web',
  input: { command: 'npm run test -- --watch=false', description: 'Run the test suite' } };

/** Claude asks for permission (the bridge's pending list): the notch pops open on Agents with Allow / Deny */
export async function askApproval(h) {
  await h.agents({ sessions: [sessionWorking({ status: 'waiting', lastMessage: 'The debounce is in. I\'d like to run the test suite to make sure nothing else moved.',
    todos: sessionWorking().todos.map((t, i) => ({ ...t, status: i < 3 ? 'completed' : i === 3 ? 'in_progress' : 'pending' })) }), ...otherSessions()], today: today(), activeId: 's1' });
  await h.ev('agent.onState', { pending: [PENDING], queued: [] });
}

/** the approval was answered: the request goes away and the session works on */
export async function approved(h) {
  await h.ev('agent.onState', { pending: [], queued: [] });
  await h.agents({ sessions: [sessionWorking({ lastMessage: 'Approved. Running the test suite now.\n\n```\n$ npm run test -- --watch=false\n ✓ hover.test.js (14 tests)\n ✓ notch.test.js (31 tests)\n ✓ ears.test.js (9 tests)\n```',
    todos: sessionWorking().todos.map((t, i) => ({ ...t, status: i < 3 ? 'completed' : i === 3 ? 'in_progress' : 'pending' })) }), ...otherSessions()], today: today(), activeId: 's1' });
}

/** closed-notch Activity card for the same approval (Allow / Deny right on the closed notch) */
export const approvalCard = () => ({ id: 'ac1', kind: 'claude', at: Date.now(), title: 'notchall-web needs approval', body: 'Bash: npm run test -- --watch=false',
  tone: 'warn', urgent: true, data: { id: 'p1' }, actions: [{ id: 'allow', label: 'Allow' }, { id: 'deny', label: 'Deny' }, { id: 'view', label: 'View' }] });

/** pull request checks: the live pill on the closed notch */
export const ciItem = (passed = 3, total = 5) => ({ key: 'ci:shop:128', kind: 'ci', source: 'ci', service: 'shop #128', title: 'Add Apple Pay to checkout',
  url: 'https://github.com/example/shop/pull/128', status: passed >= total ? 'All checks passed' : `${passed} passed · ${total - passed} running`,
  phase: passed >= total ? 'done' : passed / total >= 0.75 ? 'here' : passed ? 'way' : 'prep', eta: passed >= total ? '' : `${passed}/${total}`,
  detail: 'Add Apple Pay to checkout', done: passed >= total, ok: true, doneAt: Date.now(), checks: { passed, failed: 0, running: total - passed, total } });
export async function showCi(h, passed = 3, total = 5) { await h.ev('live.onItems', [ciItem(passed, total)]); }

/** server down: the closed-notch Activity card main.js posts */
export const serverDownCard = () => ({ id: 'sd1', kind: 'servers', at: Date.now(), title: 'API is down', body: '502 Bad Gateway', tone: 'bad', urgent: true,
  data: { id: 'sv2', target: 'https://api.example.com/health', type: 'http' }, actions: [{ id: 'check', label: 'Check now' }, { id: 'open', label: 'Open' }] });

/** a fictional landing page, rendered in a throwaway page, for Site Stack's preview */
export async function prepStackShot(h) {
  const p = await h.ctx.newPage();
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.setContent(`<body style="margin:0;font-family:-apple-system,system-ui;background:#fbf7f1;color:#1d1a16">
    <div style="display:flex;justify-content:space-between;align-items:center;padding:26px 56px"><b style="font-size:24px">northwind</b>
      <span style="display:flex;gap:34px;font-size:17px;color:#5d554b"><span>Shop</span><span>Kitchen</span><span>Outdoors</span><span>Journal</span><span style="color:#1d1a16">Cart (2)</span></span></div>
    <div style="display:flex;gap:40px;padding:50px 56px;align-items:center">
      <div style="flex:1"><div style="font-size:66px;font-weight:700;line-height:1.02;letter-spacing:-2px">Everyday goods,<br>made to last.</div>
        <p style="font-size:20px;color:#6b6257;max-width:460px;line-height:1.5">Thoughtful essentials for the kitchen, the desk and the trail. Free delivery over $50.</p>
        <span style="display:inline-block;margin-top:14px;background:#1d1a16;color:#fff;padding:16px 30px;border-radius:30px;font-size:18px">Shop the collection</span></div>
      <div style="flex:1;height:440px;border-radius:24px;background:linear-gradient(135deg,#e9b77a,#c8643b 55%,#5b2a1d)"></div></div></body>`);
  const shot = 'data:image/jpeg;base64,' + (await p.screenshot({ type: 'jpeg', quality: 80 })).toString('base64');
  await p.close();
  await h.page.evaluate((s) => { window.__shopShot = s; }, shot);
}

/** the approval while the notch stays closed (Settings: don't pop open): the bridge's request plus the Activity card
    main.js posts for it, Allow / Deny right on the closed notch */
export async function askApprovalClosed(h) {
  await askApproval(h);
  await h.ev('activity.onShow', approvalCard());
}

/** the working session finished (Done heads-up on the closed notch: only after a run of 20 s or more, so call this
    at least 20 s after showAgents, with the notch closed or on another tab) */
export async function finishAgents(h) {
  await h.agents({ sessions: [sessionWorking({ status: 'done', updatedAt: Date.now(), lastMessage: 'Done. The hover no longer jitters and all 86 tests pass.',
    todos: sessionWorking().todos.map((t) => ({ ...t, status: 'completed' })) }), ...otherSessions()], today: today(), activeId: 's1' });
}

/** re-send the Activity list (after showAgents) so its Today row picks up Claude's cost */
export async function refreshActivity(h) {
  const l = await h.page.evaluate(() => window.notchAPI.activity.list());
  await h.ev('activity.onList', l);
}

/** ~9 s: Claude working on the Agents tab → asks to run the tests → Allow is clicked → back to work.
    Starts on the closed notch (Claude's spinner + cache timer), then opens on Agents (call right after open()). */
export async function agentsTour(h) {
  await showAgents(h); await h.wait(1600);
  await h.openTab('agents'); await h.wait(2600);
  await askApproval(h); await h.wait(2600);
  await h.page.hover('#agAskBtns button.allow'); await h.wait(500);
  await h.page.click('#agAskBtns button.allow'); await h.wait(250);
  await approved(h); await h.page.mouse.move(5, 540); await h.wait(2800);
}
