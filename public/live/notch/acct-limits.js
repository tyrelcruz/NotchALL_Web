// Claude plan limits per account, for the Agents tab. Pure: no DOM, no Node.
// In "All accounts" the tab shows one row per account (accountRows) instead of one account's 5h / 7d bars that read
// like a total; the account pill takes the worst account's colour; today's cost is split per account (todayText).
// The notch loads it as a plain script → window.NotchAcctLimits (renderer/app.js); the tests require() it.
(function (root) {
  const STALE_MS = 30 * 60e3;   // figures older than this: the status line hasn't refreshed them
  const MAX_ROWS = 4;           // rows that fit under the Agents header; the rest are "+N more"
  const RANK = { ok: 0, warn: 1, high: 2 };

  // a window whose reset time has passed starts over: don't keep showing the old figure
  const freshWin = (w, now = Date.now()) => (w && w.resetsAt && w.resetsAt < now ? { ...w, used: 0, status: 'allowed' } : w);
  const limLevel = (w, rejected) => !w ? 'ok' : rejected || w.status === 'rejected' || w.used >= 90 ? 'high'
    : w.used >= 75 || (w.status && w.status !== 'allowed') ? 'warn' : 'ok';
  const worse = (a, b) => (RANK[b] > RANK[a] ? b : a);
  /* the closest an account's two windows are to their limits */
  function limWorst(L, now = Date.now()) {
    if (!L) return 'ok';
    return [freshWin(L.fiveHour, now), freshWin(L.sevenDay, now)]
      .map((w) => limLevel(w, L.status === 'rejected' && w && w.used >= 100)).reduce(worse, 'ok');
  }

  /* every account's limits as rows:
     { rows: [{ dir, name, state: 'ok'|'out'|'inactive'|'none', level, five, week, stale, why }], more: [names], level }
     five / week: { used, resetsAt, level } | null. out = signed out (or a login issue), inactive = the plan itself
     (billing, a removed seat), none = no figures yet. Beyond `max` accounts the most urgent ones are kept (shown in
     the accounts' own order), so an account near its limit is never the one hidden; level = the worst of all. */
  function accountRows({ accounts = [], limByDir = {}, signedOut = [], issues = {}, errors = {}, now = Date.now(), max = MAX_ROWS } = {}) {
    const all = accounts.map((a, i) => {
      const issue = issues[a.dir], L = limByDir[a.dir];
      const base = { dir: a.dir, name: a.name, i };
      if (signedOut.includes(a.dir) || (issue && issue.kind === 'login')) return { ...base, state: 'out', level: 'high', why: errors[a.dir] || '' };
      if (issue) return { ...base, state: 'inactive', level: 'high', why: issue.text || '' };
      if (!L || !(L.fiveHour || L.sevenDay)) return { ...base, state: 'none', level: 'ok', why: errors[a.dir] || '' };
      const rejected = L.status === 'rejected';
      const win = (w0) => { const w = freshWin(w0, now); return w ? { used: w.used, resetsAt: w.resetsAt || null, level: limLevel(w, rejected && w.used >= 100) } : null; };
      const five = win(L.fiveHour), week = win(L.sevenDay);
      return { ...base, state: 'ok', level: [five, week].filter(Boolean).map((w) => w.level).reduce(worse, 'ok'), five, week,
        stale: now - (L.at || now) > STALE_MS };
    });
    const level = all.map((r) => r.level).reduce(worse, 'ok');
    let shown = all;
    if (all.length > max) {
      const keep = new Set([...all].sort((a, b) => RANK[b.level] - RANK[a.level] || a.i - b.i).slice(0, max).map((r) => r.i));
      shown = all.filter((r) => keep.has(r.i));
    }
    const strip = ({ i, ...r }) => r;
    return { rows: shown.map(strip), more: all.filter((r) => !shown.includes(r)).map((r) => r.name), level };
  }

  const usd = (n) => (n >= 100 ? '$' + n.toFixed(0) : '$' + n.toFixed(2));
  /* today's cost in All: the total, then each account that spent something ({ text, title }; empty when nothing) */
  function todayText(today, accounts = []) {
    if (!today || !today.sessions) return { text: '', title: '' };
    const by = today.byDir || {};
    const used = accounts.map((a) => [a, by[a.dir]]).filter(([, t]) => t && t.sessions && t.cost > 0);
    const text = `Today ${usd(today.cost)}` + (used.length === 1 ? ` · all ${used[0][0].name}` : used.map(([a, t]) => ` · ${a.name} ${usd(t.cost)}`).join(''));
    const title = ['At API prices.', ...used.map(([a, t]) => `${a.name}: ${usd(t.cost)} · ${Math.round((t.cacheHit || 0) * 100)}% cached`)].join('\n');
    return { text, title };
  }

  /* the Prompter's small pill in All accounts can show one account: the most urgent (signed out and plan inactive
     count as urgent), then among equals the fullest window; an account without figures only when no other has any */
  function pillPick(rows) {
    if (!rows || !rows.length) return null;
    const fullest = (r) => (r.state === 'ok' ? Math.max(r.five ? r.five.used : 0, r.week ? r.week.used : 0) : r.state === 'none' ? -2 : -1);
    return rows.reduce((best, r) => (RANK[r.level] > RANK[best.level] || (RANK[r.level] === RANK[best.level] && fullest(r) > fullest(best)) ? r : best));
  }
  /* one account in words ("Work: 5h 62% · 7d 31%"), for the pill's hover */
  function rowLine(r) {
    if (r.state === 'out') return `${r.name}: signed out`;
    if (r.state === 'inactive') return `${r.name}: plan inactive`;
    if (r.state === 'none') return `${r.name}: no figures yet`;
    return `${r.name}: 5h ${r.five ? r.five.used + '%' : '–'} · 7d ${r.week ? r.week.used + '%' : '–'}`;
  }

  const API = { accountRows, todayText, pillPick, rowLine, freshWin, limLevel, limWorst, STALE_MS, MAX_ROWS };
  if (typeof module === 'object' && module.exports) module.exports = API;
  if (typeof window !== 'undefined') root.NotchAcctLimits = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
