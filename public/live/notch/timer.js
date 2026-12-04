// Timer & Pomodoro in the notch. The timers themselves run in main (src/timer.js), so every display shows the same
// ones and they outlive a reload; this file only draws them and sends what you click. Text: renderer/timer-parse.js.
//   Closed notch: the timer ending soonest, in the wings beside the camera: a ring and its name on the left, the time
//     left on the right. A finished one pulses for a minute, also while the notch is tucked away (Hide the notch).
//     It steps aside for short alerts, a recording and calls, and comes back after.
//   Open notch: a clock at the right of the top row (the time left while one runs). It opens a strip under the row:
//     each timer with Pause / Resume, +1 min and Stop, and presets (1, 5, 10, 25 min, Pomodoro) + a box to type in.
//     The strip stays while a timer runs, on every tab, so the time is never more than a glance away.
//   Quick bar (renderer/quick.js, when it's there): "10m tea", "pomodoro", "pause timer", "stop timer"…
// Loaded after app.js and uses its globals ($, api, notch, isOpen, S, fitToContent; acCur / acHide when present).
(() => {
  const TM = api.timer, TX = window.NotchTimerText;
  if (!TM || !TX) return;
  const RING_MS = 60e3;        // a finished timer pulses this long (main keeps rangAt until you act on it)
  const WING_MAX = 150;
  const PRESETS = [[60e3, '1m'], [5 * 60e3, '5m'], [10 * 60e3, '10m'], [25 * 60e3, '25m']];
  /* the pill steps aside for these (they're short, or matter more: a download's progress, a meeting about to start),
     and comes back when they end. It stays over the music, Claude working and a live activity. */
  const YIELD = ['open', 'recording', 'in-call', 'downloading', 'meeting', 'act-pill', 'act-alert', 'ocr-alert', 'color-alert', 'rcv-alert', 'charge-alert',
    'bt-alert', 'bt-card', 'hud-on', 'ag-alert', 'song-pop', 'dp-alert', 'mtg-ask'];
  const ICON = {
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5M19 5.5l1.5 1.5"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.9v14.2a1 1 0 0 0 1.53.85l11.2-7.1a1 1 0 0 0 0-1.7L8.53 4.05A1 1 0 0 0 7 4.9z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 5.6v12.8a1 1 0 0 0 1.5.86l10.1-6.4a1 1 0 0 0 0-1.72L5.5 4.74A1 1 0 0 0 4 5.6z"/><rect x="17.4" y="5" width="2.6" height="14" rx="1"/></svg>',
  };
  const ring = () => '<svg class="tm-ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="trk" cx="10" cy="10" r="8"/><circle class="bar" cx="10" cy="10" r="8" pathLength="100"/></svg>';
  const hm = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const settings = () => (typeof S !== 'undefined' && S) || {};
  const fit = () => { if (typeof fitToContent === 'function') requestAnimationFrame(fitToContent); };

  let st = { timers: [] }, tickT = 0, presetsOpen = false, hintT = 0, pillSig = '', rowSig = '';
  let tight = false;   // the last measure found no room beside the camera even for ring + time

  /* ---- the elements: wings in the closed notch, the clock in the top row, the strip under it ---- */
  const mini = $('#mini'), spacer = mini && mini.querySelector(':scope > .spacer');
  const wingL = document.createElement('span'); wingL.id = 'miniTm'; wingL.innerHTML = `${ring()}<b></b><i class="tm-more"></i>`;
  const wingR = document.createElement('span'); wingR.id = 'miniTmT'; wingR.innerHTML = '<b></b>';
  if (spacer) { mini.insertBefore(wingL, spacer); spacer.after(wingR); }
  const topline = $('#topline');
  const chip = document.createElement('button');
  chip.id = 'tmChip'; chip.type = 'button'; chip.title = 'Timer'; chip.setAttribute('aria-expanded', 'false');
  chip.innerHTML = ICON.clock;
  if (topline) topline.appendChild(chip);
  const strip = document.createElement('div');
  strip.id = 'tmStrip'; strip.hidden = true;
  strip.innerHTML = `<div id="tmRows"></div>
    <div id="tmPresets">${PRESETS.map(([ms, l]) => `<button type="button" data-ms="${ms}" title="${TX.fmtSpan(ms)} timer">${l}</button>`).join('')}<button type="button" class="pomo" data-pomo="1">Pomodoro</button><input id="tmInput" type="text" spellcheck="false" autocomplete="off" placeholder="45m, 1h30 tea, 5:00" aria-label="Start a timer" /><span id="tmHint" aria-live="polite"></span></div>`;
  if (topline) topline.after(strip);
  const rowsEl = strip.querySelector('#tmRows'), input = strip.querySelector('#tmInput'), hint = strip.querySelector('#tmHint');

  /* ---- reading the state ---- */
  const leftOf = (t, now = Date.now()) => (t.status === 'running' ? Math.max(0, t.end - now) : t.status === 'paused' ? t.left : 0);
  const ringing = (t, now = Date.now()) => !!t.rangAt && now - t.rangAt < RING_MS;
  const active = () => st.timers.filter((t) => t.status !== 'done');
  const tone = (t) => (t.status === 'paused' ? 'paused' : t.kind === 'pomo' ? t.phase : 'timer');
  /* what the closed notch shows: one that just finished, else the one ending soonest, else a paused one */
  function pillTimer(now = Date.now()) {
    const ring = st.timers.filter((t) => ringing(t, now)).sort((a, b) => b.rangAt - a.rangAt)[0];
    if (ring) return { t: ring, ring: true };
    const run = st.timers.filter((t) => t.status === 'running').sort((a, b) => a.end - b.end)[0];
    const p = run || st.timers.find((t) => t.status === 'paused');
    return p ? { t: p, ring: false } : null;
  }
  const timeText = (t, now) => (t.status === 'done' ? (t.kind === 'pomo' ? 'Ready' : 'Done') : TX.fmtClock(leftOf(t, now)));
  // the share of the time used up; a finished one is drawn as a whole ring (complete), not an empty one
  const progress = (t, now) => (t.status === 'done' ? 0 : Math.min(1, Math.max(0, 1 - leftOf(t, now) / (t.total || 1))));
  const setRing = (svg, t, now) => { if (svg) svg.style.setProperty('--tm-off', (progress(t, now) * 100).toFixed(2)); };

  /* ---- closed notch ---- */
  function roomWing() {
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--room-wing'));
    return Number.isFinite(v) ? v : Infinity;
  }
  /* each wing = the wider side's content + its 4px margin + #mini's side padding (like the other pills), so nothing
     reaches the camera; no wider than the free menu-bar room. Too little room: ring + time only; less still: no pill
     (a finished one shows anyway, it's over in a minute) */
  function sizeWings(ring) {
    const pad = parseFloat(getComputedStyle(mini).paddingLeft) || 12;
    // each part's own width (the wing may be squeezed right now: a text's scrollWidth is its full length), 6px gaps
    const natural = (el) => [...el.children].reduce((s, c) => {
      const w = c.tagName === 'B' ? c.scrollWidth : c.getBoundingClientRect().width;
      return w ? s + w + 6 : s;
    }, -6);
    const need = () => Math.ceil(Math.max(natural(wingL), natural(wingR)) + 4 + pad + 6);
    const cap = Math.min(roomWing(), WING_MAX);
    const set = (w) => notch.style.setProperty('--tm-wing', Math.ceil(w) + 'px');
    notch.classList.remove('tm-compact');
    const full = need();
    if (full <= cap) return set(full);
    notch.classList.add('tm-compact');
    const bare = need();
    const named = !!(wingL.querySelector('b').textContent || wingL.querySelector('.tm-more').textContent);
    if (named && bare + 48 <= cap) { notch.classList.remove('tm-compact'); return set(cap); }   // the name ends in "…"
    if (bare <= cap || ring) return set(bare);
    tight = true; notch.classList.remove('tm-pill', 'tm-compact');
  }
  function renderPill(now = Date.now()) {
    const p = pillTimer(now);
    const busy = YIELD.some((c) => notch.classList.contains(c));
    const small = notch.classList.contains('slim') || notch.classList.contains('mini-hidden');   // a thin handle: no room for it
    const ringOn = !!p && p.ring && !isOpen;
    if (notch.classList.contains('tm-ringing') !== ringOn) notch.classList.toggle('tm-ringing', ringOn);
    const t = p && p.t, others = t ? active().filter((x) => x.id !== t.id).length : 0;
    const name = !t ? '' : t.kind === 'pomo' ? t.title : t.label || '';
    const time = t ? timeText(t, now) : '';
    const sig = [name, others, time.length, p && p.ring, notch.classList.contains('cramped')].join('|');
    if (sig !== pillSig) tight = false;   // new content: measure again
    const want = !!p && !busy && (p.ring || (!small && !tight));
    if (!want) { if (notch.classList.contains('tm-pill')) notch.classList.remove('tm-pill', 'tm-compact'); if (!tight) pillSig = ''; return; }
    wingL.querySelector('b').textContent = name;
    wingL.querySelector('.tm-more').textContent = others ? `+${others}` : '';
    wingR.querySelector('b').textContent = time;
    wingL.title = wingR.title = [t.title, t.status === 'paused' ? 'Paused' : t.status === 'running' ? `ends ${hm(t.end)}` : ''].filter(Boolean).join(' · ');
    notch.dataset.tm = p.ring && t.status === 'done' ? 'done' : tone(t);
    setRing(wingL.querySelector('.tm-ring'), t, now);
    // measure again only when the text's length changes (digits are tabular: same length, same width)
    if (!notch.classList.contains('tm-pill')) notch.classList.add('tm-pill');
    if (sig !== pillSig) { pillSig = sig; requestAnimationFrame(() => notch.classList.contains('tm-pill') && sizeWings(p.ring)); }
  }

  /* ---- open notch: the clock in the top row and the strip ---- */
  function btn(cls, label, title, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.title = title;
    if (ICON[label]) b.innerHTML = ICON[label]; else b.textContent = label;
    b.addEventListener('click', (e) => { e.stopPropagation(); Promise.resolve(fn()).then((r) => { if (r && r.ok === false) say(r.error, true); }).catch(() => {}); });
    return b;
  }
  function rowButtons(t) {
    const id = t.id;
    if (t.status === 'done' && t.kind === 'pomo') return [
      btn('primary', t.pending && t.pending.phase === 'focus' ? 'Start focus' : 'Start break', 'Start the next part now', () => TM.next(id)),
      btn('ic stop', 'stop', 'Stop the Pomodoro', () => TM.stop(id))];
    if (t.status === 'done') return [
      btn('primary', '+5 min', 'Run it 5 more minutes', () => TM.add(5 * 60e3, id)),
      btn('', 'Dismiss', 'Clear it', () => TM.dismiss(id))];
    const out = [t.status === 'paused' ? btn('ic', 'play', 'Resume', () => TM.resume(id)) : btn('ic', 'pause', 'Pause', () => TM.pause(id)),
      btn('', '+1', 'Add 1 minute', () => TM.add(60e3, id))];
    if (t.kind === 'pomo') out.push(btn('ic', 'skip', t.phase === 'focus' ? 'Skip to the break' : 'Skip to focus', () => TM.next(id)));
    out.push(btn('ic stop', 'stop', t.kind === 'pomo' ? 'Stop the Pomodoro' : 'Stop', () => TM.stop(id)));
    return out;
  }
  function rowSub(t, now) {
    if (t.status === 'paused') return 'Paused';
    if (t.status === 'running') return `ends ${hm(t.end)}`;
    if (t.kind === 'pomo' && t.pending) return t.pending.phase === 'focus' ? `next: focus ${t.pending.round}/${t.every}` : `next: ${t.pending.phase === 'long' ? 'long break' : 'break'}`;
    const mins = Math.round((now - t.doneAt) / 60e3);
    return t.late ? `finished at ${hm(t.doneAt - t.late)}` : mins > 0 ? `finished ${mins} min ago` : 'finished just now';
  }
  function renderRows(now = Date.now()) {
    // rebuilt only when the timers or their status change; the seconds just update the text and ring
    const sig = st.timers.map((t) => [t.id, t.status, t.phase, t.round, t.label].join(':')).join('|');
    if (sig !== rowSig) {
      rowSig = sig;
      rowsEl.replaceChildren(...st.timers.map((t) => {
        const r = document.createElement('div');
        r.className = 'tm-row'; r.dataset.id = t.id; r.dataset.tone = t.status === 'done' ? 'done' : tone(t);
        r.innerHTML = `${ring()}<div class="tm-tx"><b></b><span></span></div><span class="tm-time"></span><div class="tm-btns"></div>`;
        r.querySelector('.tm-btns').append(...rowButtons(t));
        return r;
      }));
    }
    for (const r of rowsEl.children) {
      const t = st.timers.find((x) => x.id === r.dataset.id); if (!t) continue;
      r.querySelector('.tm-tx b').textContent = t.title;
      r.querySelector('.tm-tx span').textContent = rowSub(t, now);
      r.querySelector('.tm-time').textContent = timeText(t, now);
      r.classList.toggle('ringing', ringing(t, now));
      setRing(r.querySelector('.tm-ring'), t, now);
    }
  }
  function renderOpen(now = Date.now()) {
    const any = st.timers.length > 0;
    const p = pillTimer(now);
    // the strip under the row already shows the time: the clock is only tinted while one runs
    chip.dataset.tone = p ? (p.ring && p.t.status === 'done' ? 'done' : tone(p.t)) : '';
    chip.classList.toggle('on', presetsOpen);
    chip.setAttribute('aria-expanded', String(presetsOpen));
    chip.title = presetsOpen ? 'Hide timer presets' : any ? 'Timers · new timer' : 'Timer';
    const show = any || presetsOpen;
    strip.querySelector('#tmPresets').hidden = !presetsOpen;
    if (strip.hidden === show) { strip.hidden = !show; fit(); }
    renderRows(now);
  }
  function say(text, err) {
    clearTimeout(hintT);
    hint.textContent = text || ''; hint.classList.toggle('err', !!err);
    if (err && !presetsOpen) { presetsOpen = true; renderOpen(); }
    if (text) hintT = setTimeout(() => { hint.textContent = ''; hint.classList.remove('err'); }, err ? 4000 : 2500);
  }
  function setPresets(on) { presetsOpen = on; renderOpen(); fit(); if (on && isOpen) setTimeout(() => input.focus(), 30); }

  chip.addEventListener('click', (e) => { e.stopPropagation(); setPresets(!presetsOpen); });
  strip.querySelector('#tmPresets').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    const go = b.dataset.pomo ? TM.pomodoro() : TM.start({ ms: +b.dataset.ms, label: '' });
    Promise.resolve(go).then((r) => { if (r && r.ok === false) say(r.error, true); else setPresets(false); }).catch(() => {});
  });
  // live preview of what you type: "10 min · tea", "Pomodoro"; Enter starts it, Esc closes the presets
  input.addEventListener('input', () => {
    const c = TX.parseCommand(input.value);
    clearTimeout(hintT); hint.classList.remove('err');
    hint.textContent = !input.value.trim() ? '' : !c ? '' : c.cmd === 'start' ? [TX.fmtSpan(c.ms), c.label].filter(Boolean).join(' · ') : c.cmd === 'pomodoro' ? 'Pomodoro' : '';
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); input.value = ''; hint.textContent = ''; setPresets(false); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const text = input.value.trim(); if (!text) return;
    Promise.resolve(TM.start(text)).then((r) => {
      if (r && r.ok === false) { say(r.error || 'Try 10m, 1h30, 5:00 or pomodoro', true); return; }
      input.value = ''; hint.textContent = ''; setPresets(false);
    }).catch(() => {});
  });

  /* ---- the clock: once a second, on the second of the timer shown, only while something counts down or pulses ---- */
  function render() {
    const now = Date.now();
    renderPill(now); renderOpen(now);
    clearTimeout(tickT);
    const run = st.timers.filter((t) => t.status === 'running').sort((a, b) => a.end - b.end)[0];
    const ringEnd = Math.min(...st.timers.filter((t) => ringing(t, now)).map((t) => t.rangAt + RING_MS));
    let wait = Infinity;
    if (run) wait = ((run.end - now) % 1000 || 1000) + 15;
    if (Number.isFinite(ringEnd)) wait = Math.min(wait, ringEnd - now + 15);
    if (st.timers.some((t) => t.status === 'done')) wait = Math.min(wait, 60e3);   // "finished 3 min ago"
    if (Number.isFinite(wait)) tickT = setTimeout(render, Math.max(50, wait));
  }
  function apply(next) {
    st = next && Array.isArray(next.timers) ? next : { timers: [] };
    // the done alert is still up but that timer was handled here (or on another display): take it down
    try {
      if (typeof acCur !== 'undefined' && acCur && acCur.kind === 'timer' && acCur.data && typeof acHide === 'function') {
        const t = st.timers.find((x) => x.id === acCur.data.id);
        if (!t || (acCur.data.pomo ? !t.rangAt : t.status !== 'done')) acHide();
      }
    } catch {}
    render();
  }
  TM.onState(apply);
  Promise.resolve(TM.state()).then(apply).catch(() => {});

  // the pill gives way to alerts and comes back after; opening the notch while it pulses counts as seen
  let wasOpen = false;
  new MutationObserver(() => {
    renderPill();
    if (isOpen && !wasOpen && st.timers.some((t) => ringing(t))) TM.ack();
    if (!isOpen && wasOpen && presetsOpen && !input.value) { presetsOpen = false; renderOpen(); }
    wasOpen = isOpen;
  }).observe(notch, { attributes: true, attributeFilter: ['class'] });
  // the menu bar's free room changed (another app in front): the wings may need to shrink
  if (api.onMenubarSpace) api.onMenubarSpace(() => { pillSig = ''; tight = false; requestAnimationFrame(() => renderPill()); });

  /* ---- quick bar (renderer/quick.js): it may load before or after this file ----
     The bar reads `priority` right after each match(), so it follows what was typed: a clear timer ("10m tea",
     "pomodoro", "pause timer") ranks above the calculator (50); a bare "25 min" just above it (a timer is the likelier
     wish in the notch, the conversion stays one ↓ away); "5:00" alone (maybe a time of day) below it. run() resolves
     to a word the bar flashes ("Timer set"), or throws to show why not. */
  const startTitle = (c) => `Start ${TX.fmtSpan(c.ms)} timer${c.label ? ` · ${c.label}` : ''}`;
  const pomoSub = () => { const s = settings(); return `${s.pomoFocus || 25} min focus, ${s.pomoShort || 5} min breaks, a ${s.pomoLong || 15} min break after every ${s.pomoEvery || 4}th`; };
  const report = (p, said) => Promise.resolve(p).then((r) => { if (r && r.ok === false) throw new Error(r.error || 'Could not do that'); return said; });
  let quickPriority = 55;
  function quickMatch(text) {
    const c = TX.parseCommand(text);
    if (!c) return null;
    const pomo = st.timers.find((t) => t.kind === 'pomo');
    const run = st.timers.filter((t) => t.status === 'running').sort((a, b) => a.end - b.end)[0];
    const target = c.pomo ? pomo : null;
    quickPriority = 60;
    switch (c.cmd) {
      case 'start':
        if (/^\s*\d{1,3}:\d{2}(?::\d{2})?\s*$/.test(text)) quickPriority = 30;
        else if (!c.label && !/timer/i.test(text)) quickPriority = 55;
        return { title: startTitle(c), subtitle: `Ends at ${hm(Date.now() + c.ms)}`, run: () => report(TM.start({ ms: c.ms, label: c.label }), 'Timer set') };
      case 'pomodoro':
        if (pomo && pomo.status !== 'done') return { title: `Pomodoro: ${pomo.title}`, subtitle: `${TX.fmtClock(leftOf(pomo))} left`, run: () => 'Running' };
        return { title: pomo ? `Pomodoro: start ${pomo.pending && pomo.pending.phase === 'focus' ? 'focus' : 'the break'}` : 'Start Pomodoro', subtitle: pomoSub(), run: () => report(TM.pomodoro(), 'Focus!') };
      case 'pause': {
        const t = target || run;
        if (!t || t.status !== 'running') return null;
        return { title: `Pause ${t.kind === 'pomo' ? 'Pomodoro' : 'timer'}`, subtitle: `${t.title} · ${TX.fmtClock(leftOf(t))} left`, run: () => report(TM.pause(t.id), 'Paused') };
      }
      case 'resume': {
        const t = target || st.timers.find((x) => x.status === 'paused');
        if (!t || t.status !== 'paused') return null;
        return { title: `Resume ${t.kind === 'pomo' ? 'Pomodoro' : 'timer'}`, subtitle: `${t.title} · ${TX.fmtClock(t.left)} left`, run: () => report(TM.resume(t.id), 'Resumed') };
      }
      case 'stop': {
        if (c.all) return st.timers.length ? { title: `Stop all timers (${st.timers.length})`, run: () => report(TM.stopAll(), 'Stopped') } : null;
        const t = target || run || st.timers[0];
        if (!t) return null;
        return { title: `Stop ${t.kind === 'pomo' ? 'Pomodoro' : 'timer'}`, subtitle: `${t.title}${t.status === 'done' ? '' : ` · ${TX.fmtClock(leftOf(t))} left`}`, run: () => report(TM.stop(t.id), 'Stopped') };
      }
      case 'next':
        if (!pomo) return null;
        return { title: pomo.status === 'done' || pomo.phase !== 'focus' ? 'Start the next focus' : 'Skip to the break', subtitle: pomo.title, run: () => report(TM.next(pomo.id), 'Next') };
      default: return null;
    }
  }
  const provider = { id: 'timer', get priority() { return quickPriority; }, match: quickMatch };
  let registered = false;
  function register() {
    const Q = window.NotchQuick;
    if (registered || !Q || typeof Q.register !== 'function') return;
    try { Q.register(provider); registered = true; } catch (e) { console.log('[timer] quick bar:', e.message); }
  }
  register();
  window.addEventListener('notchquick:ready', register);
})();
