// Display tab: the connected displays drawn to scale (click one to pick it), its resolution and "Make main",
// Extend / Mirror, and a few share / present controls (the rest in ⋯). Plugging a display in shows its name on the
// closed notch; clicking that opens this tab with the new display picked. Main side: src/display.js.
// Loaded after app.js and uses its globals ($, api, notch, isOpen, S, showTab, fitToContent).
(() => {
  const D = api.display;
  if (!D) return;
  const tab = $('#tab-display'), map = $('#dpMap'), seg = $('#dpMode'), note = $('#dpNote'), hint = $('#dpHint');
  const mac = api.platform === 'darwin', win = api.platform === 'win32';
  let st = null, selId = null, newId = null, busy = false, noteT = 0, revert = null;

  const MODE_LABEL = { extend: 'Extend', mirror: win ? 'Duplicate' : 'Mirror', internal: 'PC only', external: 'Second only' };
  const MODE_TIP = {
    extend: 'Each display shows its own part of the desktop',
    mirror: 'Every display shows the same picture (projectors, TVs)',
    internal: 'Only this PC\'s screen', external: 'Only the second screen',
  };
  const shown = () => isOpen && tab.classList.contains('on');
  const fit = () => { if (typeof fitToContent === 'function') requestAnimationFrame(fitToContent); };
  const short = (d) => d.builtin ? 'Built-in' : d.name;

  function setNote(text, err, ms = 3500) {
    clearTimeout(noteT);
    note.textContent = text || ''; note.classList.toggle('err', !!err);
    if (text && ms) noteT = setTimeout(() => { note.textContent = ''; }, ms);
  }
  const modeKey = (m) => `${m.w}x${m.h}x${m.hidpi ? 1 : 0}`;

  function renderMap() {
    map.innerHTML = '';
    const list = st.displays;
    if (!list.length) return;
    const W = map.clientWidth || 200, H = map.clientHeight || 70, pad = 3;
    // a mirrored display sits on top of the one it copies: nudge it so both show
    const pos = list.map((d) => {
      const master = d.mirrorOf && list.find((m) => m.id === d.mirrorOf);
      return master ? { d, x: master.x + master.w * 0.1, y: master.y + master.h * 0.14, w: master.w * 0.84, h: master.h * 0.84 } : { d, x: d.x, y: d.y, w: d.w, h: d.h };
    });
    const minX = Math.min(...pos.map((p) => p.x)), minY = Math.min(...pos.map((p) => p.y));
    const maxX = Math.max(...pos.map((p) => p.x + p.w)), maxY = Math.max(...pos.map((p) => p.y + p.h));
    // one display alone would fill the whole box: keep it a sensible size
    const k = Math.min((W - pad * 2) / (maxX - minX || 1), (H - pad * 2) / (maxY - minY || 1)) * (list.length === 1 ? 0.8 : 1);
    const offX = (W - (maxX - minX) * k) / 2, offY = (H - (maxY - minY) * k) / 2;
    for (const p of pos.sort((a, b) => (a.d.mirrorOf ? 1 : 0) - (b.d.mirrorOf ? 1 : 0))) {
      const el = document.createElement('div');
      el.className = 'dp-scr' + (p.d.id === selId ? ' sel' : '') + (p.d.main ? ' main' : '') + (p.d.mirrorOf ? ' mirror' : '') + (p.d.id === newId ? ' new' : '');
      Object.assign(el.style, { left: `${offX + (p.x - minX) * k}px`, top: `${offY + (p.y - minY) * k}px`,
        width: `${Math.max(16, p.w * k - 3)}px`, height: `${Math.max(12, p.h * k - 3)}px` });
      const label = document.createElement('span');
      label.textContent = short(p.d);
      el.appendChild(label);
      el.title = `${p.d.name}${p.d.main && list.length > 1 ? ' · main (menu bar)' : ''}${p.d.mirrorOf ? ' · mirroring' : ''}`;
      el.addEventListener('click', (e) => { e.stopPropagation(); selId = p.d.id; render(); });
      map.appendChild(el);
    }
  }

  function renderBar() {
    seg.innerHTML = '';
    const several = st.displays.length > 1;
    const cur = mac ? (st.mirrored ? 'mirror' : 'extend') : win ? (st.winMode || (several ? 'extend' : null)) : null;
    // macOS: Extend / Mirror only mean something with a second display; Windows can always switch (it may hide one)
    if (win || (mac && several)) for (const m of st.can.modes) {
      const b = document.createElement('button');
      b.textContent = MODE_LABEL[m]; b.title = MODE_TIP[m];
      b.classList.toggle('on', m === cur);
      b.addEventListener('click', (e) => { e.stopPropagation(); if (m !== cur) setMode(m); });
      seg.appendChild(b);
    }
    hint.textContent = several || win ? '' : mac ? 'Plug in a display or use AirPlay to extend or mirror' : '';
    $('#dpShareHide').classList.toggle('on', !!st.shareHide);
    $('#dpShareHide').title = st.shareHide ? 'Hidden from screen shares and recordings (click to show it again)' : 'Hide the notch from screen shares and recordings';
    $('#dpAwake').classList.toggle('on', !!st.awake);
    $('#dpAwake').title = st.awake ? 'Keeping the screen awake (click to let it sleep)' : 'Keep the screen awake while presenting';
  }

  function renderInfo() {
    const d = st.displays.find((x) => x.id === selId);
    if (!d) return;
    const m = d.mode || {}, several = st.displays.length > 1;
    $('#dpName').textContent = d.name;
    $('#dpRes').textContent = m.w ? `${m.w} × ${m.h}` : '–';
    $('#dpSub').textContent = [m.hz ? `${m.hz} Hz` : '', m.hidpi ? 'Retina' : '', several && d.main ? 'Main' : '', d.mirrorOf ? 'Mirroring' : ''].filter(Boolean).join(' · ');

    const sel = $('#dpModes');
    sel.hidden = !st.can.resolution || !(d.modes && d.modes.length);
    sel.innerHTML = '';
    if (!sel.hidden) {
      const curK = modeKey(m);
      let found = false;
      for (const o of d.modes) {
        const opt = document.createElement('option');
        opt.value = JSON.stringify({ w: o.w, h: o.h, hidpi: o.hidpi, hz: o.hz });
        opt.textContent = `${o.w} × ${o.h}${o.hidpi ? ' · Retina' : ''}${o.hz ? ` · ${o.hz} Hz` : ''}`;
        if (modeKey(o) === curK && !found) { opt.selected = true; found = true; }
        sel.appendChild(opt);
      }
      sel.disabled = !!d.mirrorOf;
    }
    const mb = $('#dpMain');
    mb.hidden = !mac || !several || d.main || !st.can.main;   // only when it would do something
  }

  function render() {
    if (!st) return;
    if (!st.displays.some((d) => d.id === selId)) selId = (st.displays.find((d) => d.main) || st.displays[0] || {}).id ?? null;
    renderBar(); renderInfo();
    renderMap();   // last: the map takes whatever room is left
    fit();
  }

  const apply = (next) => {
    if (!next) return;
    if (next.shareHide === undefined && st) next.shareHide = st.shareHide;
    st = next; render();
  };
  const load = () => D.state().then(apply, (e) => setNote(e.message, true));

  async function run(p, okText) {
    if (busy) return null;
    busy = true; seg.classList.add('busy');
    try {
      const r = await p;
      if (r && r.state) apply(r.state);
      if (r && r.ok === false) setNote(r.error || 'That didn\'t work', true, 6000);
      else if (okText) setNote(okText);
      return r;
    } catch (e) { setNote(e.message, true); return null; } finally { busy = false; seg.classList.remove('busy'); }
  }

  const setMode = (m) => run(D.mode(m), m === 'mirror' ? 'Mirroring' : m === 'extend' ? 'Extended' : MODE_LABEL[m]);

  $('#dpMain').addEventListener('click', (e) => { e.stopPropagation(); if (selId != null) run(D.main(selId), 'Menu bar moved here'); });

  // resolution: changed for 15 s unless you keep it, so a mode the display can't show puts itself back
  $('#dpModes').addEventListener('click', (e) => e.stopPropagation());
  $('#dpModes').addEventListener('change', async (e) => {
    const d = st && st.displays.find((x) => x.id === selId);
    if (!d) return;
    let m; try { m = JSON.parse(e.target.value); } catch { return; }
    const prev = d.mode && { w: d.mode.w, h: d.mode.h, hidpi: d.mode.hidpi, hz: d.mode.hz };
    const id = d.id;
    const r = await run(D.resolution(id, m));
    if (!r || r.ok === false || !prev) return;
    if (revert) clearInterval(revert.t);
    let left = 16;
    const keep = () => { clearInterval(revert.t); revert = null; setNote('Resolution kept'); };
    const tick = () => {
      if (--left <= 0) { clearInterval(revert.t); revert = null; run(D.resolution(id, prev), 'Resolution put back'); return; }
      clearTimeout(noteT); note.classList.remove('err');
      note.textContent = `Keep this resolution? Back in ${left} s · `;
      const a = document.createElement('a'); a.href = '#'; a.textContent = 'Keep';
      a.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); keep(); });
      note.appendChild(a);
    };
    revert = { t: setInterval(tick, 1000) }; tick();
  });

  // Linux: Electron can't hide a window from screen capture there, so the button would do nothing
  if (/linux/i.test(navigator.userAgent) && !/android/i.test(navigator.userAgent)) $('#dpShareHide').hidden = true;
  $('#dpShareHide').addEventListener('click', (e) => {
    e.stopPropagation();
    const on = !st.shareHide;
    run(D.shareHide(on).then((r) => ({ ...r, state: { ...st, shareHide: r.shareHide } })),
      on ? 'Hidden from screen shares' : 'Visible in screen shares again');
  });
  $('#dpAwake').addEventListener('click', (e) => {
    e.stopPropagation();
    run(D.awake(!st.awake), !st.awake ? 'The screen stays awake' : 'The screen can sleep again');
  });
  tab.querySelector('[data-act="screenshot"]').addEventListener('click', async (e) => {
    e.stopPropagation();
    const r = await D.action('screenshot').catch((err) => ({ ok: false, error: err.message }));
    if (r && r.ok === false) setNote(r.error || 'Not available', true);
  });
  $('#dpMore').addEventListener('click', (e) => { e.stopPropagation(); D.menu(); });

  D.onState(apply);
  api.settings.onChanged((info) => {
    const v = info && info.settings && info.settings.shareHide;
    if (st && typeof v === 'boolean' && v !== st.shareHide) { st.shareHide = v; renderBar(); }
  });

  /* ---------- a display was plugged in / unplugged: its name on the closed notch ---------- */
  let alert = null, alertT = 0, lastAt = 0, newT = 0;
  const clearAlert = () => { clearTimeout(alertT); notch.classList.remove('dp-alert'); alert = null; };
  const flagNew = (id) => { newId = id; selId = id; clearTimeout(newT); newT = setTimeout(() => { newId = null; if (st) renderMap(); }, 3500); };
  function onEvent(ev) {
    if (!ev || !ev.display || ev.at === lastAt) return;
    lastAt = ev.at;
    if (typeof S !== 'undefined' && S && (S.displayPopup === false || (typeof quietNow === 'function' && quietNow()))) return;
    if (shown()) { if (ev.type === 'added') flagNew(ev.display.id); load(); return; }   // already looking: just point at it
    alert = ev;
    $('#miniDp b').textContent = short(ev.display);
    $('#miniDp').title = ev.display.name;
    $('#miniDpT').textContent = ev.type === 'added' ? 'Connected' : 'Disconnected';
    notch.dataset.dp = ev.type;
    notch.classList.remove('dp-alert'); void notch.offsetWidth;   // replay the entrance if one is already showing
    notch.classList.add('dp-alert');
    clearTimeout(alertT);
    alertT = setTimeout(clearAlert, ev.type === 'added' ? 8000 : 4000);
  }
  D.onEvent(onEvent);
  D.lastEvent().then(onEvent, () => {});   // this window was just rebuilt for the new display: catch up

  // refresh whenever the tab comes into view; opened from the heads-up → straight to the new display
  let wasShown = false, wasOpen = false;
  const check = () => {
    const open = notch.classList.contains('open');
    if (open && !wasOpen && alert) {
      const ev = alert; clearAlert();
      const b = document.querySelector('#tabs [data-tab="display"]');
      if (b && !b.hidden) { if (ev.type === 'added') flagNew(ev.display.id); showTab('display'); }
    }
    wasOpen = open;
    const s = shown(); if (s && !wasShown) load(); wasShown = s;
  };
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTimeout(check)));
  new MutationObserver(check).observe(notch, { attributes: true, attributeFilter: ['class'] });
  new ResizeObserver(() => { if (st && shown()) renderMap(); }).observe(map);
  load();
})();
