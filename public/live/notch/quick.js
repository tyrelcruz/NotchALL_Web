/* ---------- Quick bar: one line in the open notch (⌃⌥Space, or the calculator button in the dock) ----------
   Type, and the best answer shows under the field as you type; ↑ ↓ pick among up to 3, Enter runs it and closes the
   bar, Esc closes it. The answers come from providers that any feature can plug in:

     window.NotchQuick.register({ id, priority, match(text) → null | { title, subtitle?, run } })

   match() is asked on every keystroke: keep it cheap and synchronous (async data: cache it, then call
   NotchQuick.refresh() when it arrives). Higher priority shows first. run() may return a short string ('Copied',
   'Timer set'): the bar flashes it before it closes. Scripts that load before this one wait for 'notchquick:ready'.
   The calculator / converter (renderer/calc.js) is the 'calc' provider below; its run() copies the answer. */
(function () {
  const MAX = 3;
  const providers = [];
  /* every provider's answer for text, best first (a provider that throws is skipped, never breaks the bar) */
  function collect(text) {
    const out = [];
    for (const p of providers) {
      let r = null;
      try { r = p.match(text); } catch (e) { console.warn('[quick]', p.id, e); }
      for (const x of Array.isArray(r) ? r : r ? [r] : []) {
        if (x && typeof x.title === 'string' && x.title) out.push({ ...x, provider: p.id, priority: Number(p.priority) || 0 });
      }
    }
    return out.sort((a, b) => b.priority - a.priority).slice(0, MAX);   // stable: same priority keeps registration order
  }
  function register(p) {
    if (!p || !p.id || typeof p.match !== 'function') throw new TypeError('NotchQuick.register: needs { id, match(text) }');
    const i = providers.findIndex((x) => x.id === p.id);
    if (i >= 0) providers.splice(i, 1, p); else providers.push(p);
    refresh();
    return () => { const k = providers.indexOf(p); if (k >= 0) providers.splice(k, 1); refresh(); };
  }

  /* ---------- the bar (built on first use; nothing here runs without a page, so the tests can load this file) ---------- */
  const doc = typeof document !== 'undefined' ? document : null;
  let bar = null, input = null, list = null, hint = null;
  let shown = false, from = '', results = [], sel = 0, flashT = 0, last = { text: '', at: 0 };
  const notchEl = () => doc && doc.getElementById('notch');
  const ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/></svg>';
  const EXAMPLES = ['12% of 340', '5 km in miles', '100 usd to php', '3pm PST in Manila'];   // + 'Try': fits the 3 answer rows
  function build() {
    if (bar || !doc) return !!bar;
    const panel = doc.getElementById('panel');
    if (!panel) return false;
    bar = doc.createElement('div');
    bar.id = 'quickBar'; bar.hidden = true;
    bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Quick bar');
    bar.innerHTML = `<label class="qb-field">${ICON}<input id="quickInput" type="text" spellcheck="false" autocomplete="off" autocorrect="off"
      placeholder="Calculate, convert, or type a command…" aria-controls="quickList" aria-autocomplete="list" /><kbd>esc</kbd></label>
      <ul id="quickList" role="listbox" aria-label="Answers"></ul><div id="quickHint"></div>`;
    panel.appendChild(bar);
    input = bar.querySelector('#quickInput'); list = bar.querySelector('#quickList'); hint = bar.querySelector('#quickHint');
    hint.textContent = `Try\n${EXAMPLES.join('\n')}`;
    input.addEventListener('input', () => { sel = 0; render(); });
    input.addEventListener('keydown', onKey);
    list.addEventListener('mousemove', (e) => { const li = e.target.closest('li[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; paintSel(); } });
    list.addEventListener('mousedown', (e) => e.preventDefault());   // keep the caret in the field
    list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) { sel = +li.dataset.i; runSel(); } });
    // the notch closed (click outside, another app in front, Esc elsewhere): the bar goes with it
    const n = notchEl();
    if (n && typeof MutationObserver !== 'undefined') new MutationObserver(() => { if (shown && !n.classList.contains('open')) hide(); }).observe(n, { attributes: true, attributeFilter: ['class'] });
    // picking a tab in the dock leaves the bar for that tab
    const tabs = doc.getElementById('tabs');
    if (tabs) tabs.addEventListener('click', (e) => { if (shown && e.target.closest('button[data-tab]')) hide(); }, true);
    dockButton(tabs);
    return true;
  }
  /* the way in with the mouse: a calculator in the dock, left of Settings (a <span>: every <button> in #tabs is a tab) */
  function dockButton(tabs) {
    const gear = doc.getElementById('settingsBtn');
    if (!tabs || !gear || doc.getElementById('quickBtn')) return;
    const b = doc.createElement('span');
    b.id = 'quickBtn'; b.setAttribute('role', 'button'); b.tabIndex = 0;
    b.title = 'Quick bar: calculate and convert (⌃⌥Space)'; b.setAttribute('aria-label', 'Quick bar');
    b.innerHTML = ICON;
    b.addEventListener('click', (e) => { e.stopPropagation(); shown ? hide() : open({ from: 'button' }); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } });
    tabs.insertBefore(b, gear);
  }

  function render() {
    if (!shown) return;
    const text = input.value.trim();
    results = text ? collect(text) : [];
    if (sel >= results.length) sel = 0;
    list.replaceChildren(...results.map((r, i) => {
      const li = doc.createElement('li');
      li.dataset.i = i; li.setAttribute('role', 'option');
      li.classList.toggle('inert', typeof r.run !== 'function');
      const t = doc.createElement('b'); t.className = 'qb-t'; t.textContent = r.title;
      const s = doc.createElement('span'); s.className = 'qb-s'; s.textContent = r.subtitle || '';
      const k = doc.createElement('kbd'); k.textContent = '↵';
      li.append(t, s, k);
      return li;
    }));
    bar.classList.toggle('empty', !results.length);
    hint.hidden = !!text;
    paintSel();
  }
  function paintSel() {
    list.querySelectorAll('li').forEach((li, i) => { li.classList.toggle('on', i === sel); li.setAttribute('aria-selected', String(i === sel)); });
  }
  function onKey(e) {
    e.stopPropagation();   // typing never triggers the notch's own shortcuts (or its Esc-closes-the-notch)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length; paintSel(); }
    } else if (e.key === 'Enter') { e.preventDefault(); if (!e.isComposing) runSel(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }
  async function runSel() {
    const r = results[sel];
    if (!r || typeof r.run !== 'function' || bar.classList.contains('done')) return;
    let said = '';
    try { const out = await r.run(); if (typeof out === 'string') said = out; } catch (e) { console.warn('[quick]', r.provider, e); said = '✕ ' + (e.message || 'Failed'); }
    if (!said) { close({ done: true }); return; }
    const li = list.querySelector('li.on .qb-s');
    if (li) li.textContent = said;
    bar.classList.add('done');
    clearTimeout(flashT);
    flashT = setTimeout(() => { bar.classList.remove('done'); close({ done: true }); }, 450);
  }

  /* open the notch (if needed) with the bar showing and the field focused.
     from: 'key' (the global shortcut: Esc also closes the notch) | 'button' (Esc goes back to the tab) */
  function open(o = {}) {
    if (!build()) return;
    from = o.from || 'button';
    if (typeof setOpen === 'function' && typeof isOpen !== 'undefined' && !isOpen) setOpen(true);
    shown = true;
    bar.hidden = false;
    notchEl().classList.add('quick');
    // reopened within a minute: the last text, selected (type to replace it, → to keep going)
    input.value = o.text != null ? String(o.text) : Date.now() - last.at < 60e3 ? last.text : '';
    sel = 0;
    render();
    pullRates();
    const focus = () => { input.focus(); input.select(); };
    focus(); setTimeout(focus, 60);   // after the window itself takes focus (setOpen → api.focus)
  }
  /* hide the bar; done/Esc after the shortcut also closes the notch and gives the keyboard back */
  function close({ done = false } = {}) {
    const wasKey = from === 'key';
    if (done) last = { text: '', at: 0 };   // used: next time starts empty
    hide(!done);
    if ((done || wasKey) && typeof setOpen === 'function' && typeof isOpen !== 'undefined' && isOpen && !(typeof holdOpen === 'function' && holdOpen())) setOpen(false);
    if (wasKey && quickApi() && quickApi().done) quickApi().done();
  }
  /* keep: remember the text for a minute (closed without using it) */
  function hide(keep = true) {
    if (!bar) return;
    if (keep && shown && input.value.trim()) last = { text: input.value, at: Date.now() };
    shown = false; bar.hidden = true; from = '';
    clearTimeout(flashT); bar.classList.remove('done');
    const n = notchEl(); if (n) n.classList.remove('quick');
    if (doc.activeElement === input) input.blur();
  }
  function refresh() { if (shown) render(); }

  window.NotchQuick = { register, open, close, refresh, isOpen: () => shown, collect, providers: () => providers.map((p) => p.id) };

  /* ---------- the calculator / converter: renderer/calc.js ---------- */
  const quickApi = () => (typeof api !== 'undefined' && api && api.quick) || null;
  const settingOn = (k) => typeof S === 'undefined' || !S || S[k] !== false;
  let fx = { rates: null, pending: false, region: '' };
  function onRates(r) { if (r) { fx = { rates: r.rates || null, pending: !!r.pending, region: r.region || fx.region }; refresh(); } }
  function pullRates() {   // when the bar opens: main answers with what it has and fetches in the background if old
    const q = quickApi();
    if (!q || !q.rates || !settingOn('quickCurrency')) return;
    q.rates().then(onRates, () => {});
  }
  if (quickApi() && quickApi().onRates) quickApi().onRates(onRates);
  if (quickApi() && quickApi().onOpen) quickApi().onOpen((o) => open({ ...o, from: 'key' }));

  register({
    id: 'calc', priority: 50,
    match(text) {
      const C = window.NotchCalc;
      if (!C) return null;
      const lang = typeof navigator !== 'undefined' ? navigator.language : '';
      const r = C.evaluate(text, { now: Date.now(), rates: fx.rates, ratesPending: fx.pending, region: fx.region, locale: lang, currency: settingOn('quickCurrency') });
      if (!r) return null;
      return {
        title: r.text, subtitle: r.detail,
        run: r.copy == null ? null : async () => {
          const q = quickApi();
          if (q && q.copy) await q.copy(r.copy);
          else if (typeof navigator !== 'undefined' && navigator.clipboard) await navigator.clipboard.writeText(r.copy);
          return 'Copied';
        },
      };
    },
  });

  window.dispatchEvent(new Event('notchquick:ready'));
})();
