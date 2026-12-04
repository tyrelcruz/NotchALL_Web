// Timer & Pomodoro: what you type → a duration, and how a duration reads. Pure: no DOM, no Node.
// One copy for both sides, so the quick bar's preview ("10 min timer · tea") and what main starts always agree:
//   main:      src/timer.js requires it (re-exports parseDuration / parseCommand / fmtClock / fmtSpan)
//   the notch: index.html loads it as a plain script → window.NotchTimerText (renderer/timer.js uses it)
// It lives in renderer/ because the packaged app turns src/** into V8 bytecode, which a page can't load; renderer
// files stay JavaScript (obfuscated, same output for Node and the browser), which main can still require.
(function (root) {
  const MIN_MS = 1000;               // 1 s
  const MAX_MS = 24 * 3600e3;        // 24 h: "999h" is a typo, not a timer
  const LABEL_MAX = 40;

  const UNIT = '(hours?|hrs?|h|minutes?|mins?|min|m|seconds?|secs?|sec|s)';
  const unitMs = (u) => { const c = u[0].toLowerCase(); return c === 'h' ? 3600e3 : c === 'm' ? 60e3 : 1e3; };
  const num = (s) => parseFloat(String(s).replace(',', '.'));

  /* a few spoken forms → digits first, so the rest only deals with numbers + units */
  function words(s) {
    return s
      .replace(/\b(?:an?\s+)?hour\s+and\s+a\s+half\b/gi, '90m')
      .replace(/\b(?:half\s+an?|a\s+half)\s+hour\b/gi, '30m')
      .replace(/\bquarter\s+of\s+an\s+hour\b|\ba\s+quarter\s+hour\b/gi, '15m')
      .replace(/\ban?\s+(hour|minute|min|second|sec)\b/gi, '1 $1');
  }

  /* "5:00" = 5 min, "1:30:00" = 1 h 30 min, "0:45" = 45 s. Later fields must be 00–59. */
  function readColon(s, i) {
    const re = /(\d{1,3}):([0-5]\d)(?::([0-5]\d))?(?![\d:])/y;
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m) return null;
    const ms = m[3] != null ? (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1e3 : (+m[1] * 60 + +m[2]) * 1e3;
    return { ms, end: re.lastIndex };
  }

  /* one run of parts: "1h 30m", "1h30", "90 sec", "1.5 hours", "2m30s", "1 hour and 30 minutes". Units go down
     (h → m → s), each once; a bare number right after a unit is the next one down (1h30 = 1 h 30 min, 2m30 = 2 min 30 s)
     and ends the run. A first part without a unit isn't a run (main decides what "timer 10" means). */
  function readRun(s, i) {
    const re = new RegExp(`(\\s*(?:,|and\\b)?\\s*)?(\\d+(?:[.,]\\d+)?)\\s*${UNIT}?(?![a-z])`, 'iy');
    let ms = 0, last = Infinity, n = 0, pos = i;
    for (;;) {
      re.lastIndex = pos;
      const m = re.exec(s);
      if (!m || (m[1] && m[1].trim() && (n === 0 || !m[3]))) break;   // "and" / "," only before a part with a unit
      let u = m[3] ? unitMs(m[3]) : null;
      if (u == null) u = last === 3600e3 ? 60e3 : last === 60e3 ? 1e3 : null;
      if (u == null || u >= last) break;
      ms += num(m[2]) * u; last = u; n++; pos = re.lastIndex;
      if (!m[3]) break;
    }
    return n ? { ms, end: pos } : null;
  }

  /* what's left around the duration is its name: "timer 10m tea" → tea, "10 min for the pasta" → the pasta */
  function cleanLabel(s) {
    let t = s.replace(/\s+/g, ' ').trim(), prev;
    do {
      prev = t;
      t = t.replace(/^(?:for|to|in|timer|a|an|[-–—:,.·])(?:\s+|$)/i, '').replace(/(?:^|\s+)(?:for|timer|[-–—:,.·])$/i, '').trim();
    } while (t !== prev);
    return t.slice(0, LABEL_MAX).trim();
  }

  /* text → { ms, label } | null. Rejects nonsense: no number, zero, negative, over 24 h, numbers left over. */
  function parseDuration(text) {
    if (typeof text !== 'string') return null;
    let s = text.replace(/\s+/g, ' ').trim();
    if (!s || s.length > 120) return null;
    if (/(?:^|[^\w])[-−]\s*\d/.test(s)) return null;                 // "-5m": a timer can't run backwards
    s = words(s);
    // "timer 10m tea", "set a timer for 10 minutes", "start timer 5:00"; then "in 10 minutes", "for 25 min"
    let keyword = false;
    s = s.replace(/^(?:(?:set|start)\s+(?:an?\s+|the\s+)?)?timer\b\s*(?:for\b\s*)?/i, () => { keyword = true; return ''; });
    s = s.replace(/^(?:start|set|in|for)\s+(?=\d)/i, '');
    if (!keyword && /\btimer$/i.test(s)) keyword = true;              // "10 min timer"
    const at = s.search(/\d/);
    if (at < 0) return null;
    let r = readColon(s, at) || readRun(s, at);
    if (!r && keyword) {                                              // "timer 10": minutes
      const re = /(\d+(?:[.,]\d+)?)(?![\d:.,])/y; re.lastIndex = at;
      const x = re.exec(s);
      if (x) r = { ms: num(x[1]) * 60e3, end: re.lastIndex };
    }
    if (!r) return null;
    const before = s.slice(0, at), after = s.slice(r.end);
    if (/\d/.test(before) || /\d/.test(after)) return null;            // "10m 5", "1m1h": not one duration
    if (after && /^[a-z]/i.test(after)) return null;                   // "10mx": the unit ran into a word
    const ms = Math.round(r.ms);
    if (!(ms >= MIN_MS && ms <= MAX_MS)) return null;
    return { ms, label: cleanLabel(`${before} ${after}`) };
  }

  /* everything the quick bar understands:
       { cmd: 'start', ms, label } · { cmd: 'pomodoro' } · { cmd: 'pause' | 'resume', pomo? } · { cmd: 'stop', all?, pomo? }
       { cmd: 'next' } (skip to the next Pomodoro phase) · null */
  function parseCommand(text) {
    if (typeof text !== 'string') return null;
    const s = text.replace(/\s+/g, ' ').trim().toLowerCase();
    if (!s) return null;
    if (/^(?:start\s+(?:a\s+)?)?(?:pomodoro|pomo|tomato)(?:\s+(?:timer|start|session))?$/.test(s)) return { cmd: 'pomodoro' };
    let m = /^(stop|cancel|end|clear|reset)\s+(?:the\s+|my\s+)?(all\s+timers|timers|timer|pomodoro|pomo)$/.exec(s);
    if (m) return { cmd: 'stop', ...(m[2] === 'timers' || m[2] === 'all timers' ? { all: true } : {}), ...(/^pomo/.test(m[2]) ? { pomo: true } : {}) };
    m = /^(pause|hold|resume|continue|unpause)\s+(?:the\s+|my\s+)?(timer|pomodoro|pomo)$/.exec(s);
    if (m) return { cmd: /^(?:pause|hold)$/.test(m[1]) ? 'pause' : 'resume', ...(/^pomo/.test(m[2]) ? { pomo: true } : {}) };
    if (/^(?:skip\s+(?:the\s+)?(?:break|focus|phase)|next\s+(?:pomodoro\s+)?phase)$/.test(s)) return { cmd: 'next' };
    const d = parseDuration(text);
    return d ? { cmd: 'start', ...d } : null;
  }

  /* time left on a clock face: 9:59, 59:00, 1:05:00. Rounded up, so it reads 0:01 until the very end. */
  function fmtClock(ms) {
    const t = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
  }
  /* a length in words: 45 s, 10 min, 2 min 30 s, 1 h, 1 h 30 min */
  function fmtSpan(ms) {
    const t = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    if (t < 60) return `${t} s`;
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    if (h) return m ? `${h} h ${m} min` : `${h} h`;
    return sec ? `${m} min ${sec} s` : `${m} min`;
  }

  const API = { parseDuration, parseCommand, fmtClock, fmtSpan, MIN_MS, MAX_MS, LABEL_MAX };
  if (typeof module === 'object' && module.exports) module.exports = API;
  if (typeof window !== 'undefined') root.NotchTimerText = API;   // the page (also one with Node in it)
})(typeof globalThis !== 'undefined' ? globalThis : this);
