// Smart clipboard actions in the notch (main side: src/smartclip.js). When what you copied is an address, a phone
// number, a date, a flight, a parcel, a link, a colour or a sum, the closed notch's copy pill swaps "Copied" on the
// right wing for one button (Maps, Call, Add Event, Track, Open, Show, = 1,382.08), and the Shelf › Clipboard rows
// get a small button for it plus a right-click menu with every action.
// Loaded after app.js and clipboard.js; uses their globals ($, api, notch, isOpen, setOpen, showTab, hoverOpenT).
//   smartPill(st)               onOcrStatus calls it for every status; true when it put a button on the pill
//   smartClipRow(el, it, acts)  clipboard.js › row() calls it for each history row
(() => {
  const SC = api.smartclip;
  const svg = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`;
  const ICON = {
    map: svg('<path d="M8 14.5s4.5-4.2 4.5-8a4.5 4.5 0 0 0-9 0c0 3.8 4.5 8 4.5 8z"/><circle cx="8" cy="6.5" r="1.6"/>'),
    phone: svg('<path d="M5.6 2.2l1.3 2.9-1.5 1.1a8 8 0 0 0 4.4 4.4l1.1-1.5 2.9 1.3-.5 2.3c-.1.5-.6.8-1.1.8A10.9 10.9 0 0 1 2.5 3.8c0-.5.3-1 .8-1.1z"/>'),
    sms: svg('<path d="M2.5 7.5c0-2.8 2.5-5 5.5-5s5.5 2.2 5.5 5-2.5 5-5.5 5c-.8 0-1.6-.1-2.3-.4L2.8 13.4l.8-2.6A4.7 4.7 0 0 1 2.5 7.5z"/>'),
    mail: svg('<rect x="1.75" y="3.25" width="12.5" height="9.5" rx="2"/><path d="M2.5 4.5L8 8.6l5.5-4.1"/>'),
    cal: svg('<rect x="1.75" y="2.75" width="12.5" height="11.5" rx="2.5"/><path d="M1.75 6.5h12.5M5 1.25v3M11 1.25v3M8 8.5v3.5M6.25 10.25h3.5"/>'),
    plane: svg('<path d="M14.2 2c.4.4.2 1.3-.5 2L11 6.6l1.4 6.2-1.4 1.3-2.6-5L6 11.3l.3 2-1 1-1.3-2.4L1.6 10.6l1-1 2 .3 2.3-2.4-5-2.6L3.3 3.6l6.2 1.4 2.6-2.6c.7-.7 1.6-.9 2.1-.4z"/>'),
    box: svg('<path d="M8 1.75l5.75 3v6.5L8 14.25l-5.75-3v-6.5z"/><path d="M2.4 4.85L8 7.8l5.6-2.95M8 7.8v6.3M5.1 3.3l5.8 3"/>'),
    link: svg('<path d="M6.8 9.2a3 3 0 0 0 4.3.2l2-2a3 3 0 0 0-4.3-4.3l-1 1"/><path d="M9.2 6.8a3 3 0 0 0-4.3-.2l-2 2a3 3 0 0 0 4.3 4.3l1-1"/>'),
    color: svg('<path d="M8 1.75c2.5 3 4.5 5.4 4.5 7.7a4.5 4.5 0 0 1-9 0c0-2.3 2-4.7 4.5-7.7z"/>'),
    calc: svg('<rect x="2.75" y="1.75" width="10.5" height="12.5" rx="2"/><path d="M5.25 4.75h5.5M5.5 8h.01M8 8h.01M10.5 8h.01M5.5 11h.01M8 11h.01M10.5 11h.01"/>'),
    copy: svg('<rect x="5.25" y="5.25" width="8.5" height="8.5" rx="1.8"/><path d="M10.75 5.25V3.8c0-1-.8-1.8-1.8-1.8H4c-1 0-1.8.8-1.8 1.8v5c0 1 .8 1.8 1.8 1.8h1.25"/>'),
  };
  // what the button says once it's done (the pill then closes)
  const DONE = { copy: 'Copied', math: 'Copied', event: 'Added', color: 'Shown' };
  // the result may want this window: a colour opens the Color tab with it
  function after(r) {
    if (r && r.open === 'color') { if (!isOpen) setOpen(true); showTab('color'); }
  }

  /* ---------- the closed notch's copy pill ---------- */
  let btn = null, doneT = 0;
  function ensureBtn() {
    if (btn) return btn;
    btn = document.createElement('span');
    btn.id = 'miniSc'; btn.setAttribute('role', 'button');
    btn.innerHTML = '<i class="sc-ic"></i><span class="sc-t"></span>';
    $('#miniOcrT').appendChild(btn);
    // "Open on: hover" mustn't open the notch under the pointer on its way to the button
    btn.addEventListener('mouseenter', () => { if (typeof hoverOpenT !== 'undefined') clearTimeout(hoverOpenT); });
    btn.addEventListener('click', async (e) => {
      e.stopPropagation(); e.preventDefault();                       // a click here is the action, not "open the notch"
      if (!btn.dataset.id || btn.classList.contains('busy')) return;
      btn.classList.add('busy');
      const r = await SC.run(btn.dataset.id, 0).catch((err) => ({ ok: false, error: err.message }));
      btn.classList.remove('busy');
      if (!r || r.ok === false) {
        btn.classList.add('err'); btn.querySelector('.sc-t').textContent = 'Couldn’t';
        btn.title = (r && r.error) || 'Could not do that';
        return;
      }
      btn.classList.add('done');
      btn.querySelector('.sc-t').textContent = DONE[btn.dataset.type] || 'Opened';
      clearTimeout(doneT);
      doneT = setTimeout(() => { notch.classList.remove('ocr-alert'); after(r); }, r.open ? 0 : 650);
    });
    return btn;
  }
  window.smartPill = function smartPill(st) {
    // Linux: the pill sits inside the top bar, which swallows clicks there; the history rows still offer it
    const on = !!(SC && st && st.state === 'clip' && st.smart && api.platform !== 'linux');
    notch.classList.toggle('sc-on', on);
    if (!on) return false;
    const b = ensureBtn(), s = st.smart;
    clearTimeout(doneT);
    b.classList.remove('busy', 'done', 'err');
    b.dataset.id = s.id; b.dataset.type = s.type;
    b.querySelector('.sc-ic').innerHTML = ICON[s.icon] || ICON.link;
    b.querySelector('.sc-t').textContent = s.short;
    b.title = s.label + (s.more ? `\n${s.more} more: right-click it in Shelf › Clipboard` : '');
    return true;
  };

  /* ---------- Shelf › Clipboard rows ---------- */
  window.smartClipRow = function smartClipRow(el, it, acts) {
    if (!SC || it.kind !== 'text') return;
    // right-click: every action for this text (a native menu, from main)
    el.addEventListener('contextmenu', async (e) => {
      e.preventDefault(); e.stopPropagation();
      after(await SC.menu(it.id).catch(() => null));
    });
    if (!it.smart || !acts) return;
    const b = document.createElement('button');
    b.className = 'sc'; b.innerHTML = ICON[it.smart.icon] || ICON.link; b.title = it.smart.label;
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (b.disabled) return;
      b.disabled = true;
      const r = await SC.runItem(it.id, 0).catch((err) => ({ ok: false, error: err.message }));
      b.disabled = false;
      b.classList.toggle('err', !r || r.ok === false);
      if (!r || r.ok === false) { b.title = (r && r.error) || 'Could not do that'; return; }
      after(r);
    });
    acts.prepend(b);
  };
})();
