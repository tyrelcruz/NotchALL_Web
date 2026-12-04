// Shelf › right-click › Convert: what the notch shows while a conversion runs and when it ends (main: src/convert.js).
// Main sends 'convert:status':
//   { state: 'working', label }               a job slower than ~0.4 s: a spinner pill on the closed notch, a line on the Shelf
//   { state: 'done', title, body, shown }     finished. shown: the Activity heads-up already says it (with Show in Finder),
//                                             so the closed notch only clears its pill; otherwise the pill says it
//   { state: 'error', title, error }          couldn't do it (a red ✕ and the reason)
//   { state: 'add', paths }                   only to the window that asked: put the results on the Shelf
// The pill borrows the text-from-image pill (#miniOcr / #miniOcrT and its CSS), with its own states (data-ocr="conv-…").
// Loaded after app.js and uses its globals ($, api, notch, addToShelf, quietNow).
(() => {
  // app.js's `const api` is a global binding, not a property of window: test the name itself
  if (typeof api === 'undefined' || !api.convert || !api.convert.onStatus) return;
  let hideT = 0, hintT = 0;
  const HOLD = { working: 300000, done: 4500, error: 6000, skip: 4500 };   // ms on the closed notch

  function pill(state, left, right, title) {
    notch.dataset.ocr = `conv-${state}`;
    notch.classList.remove('ocr-text');
    $('#miniOcr b').textContent = left;
    $('#miniOcrT b').textContent = right;
    $('#miniOcr').title = title || '';
    // a new message pops in; a running job's pill just stays
    if (!(state === 'working' && notch.classList.contains('ocr-alert'))) { notch.classList.remove('ocr-alert'); void notch.offsetWidth; notch.classList.add('ocr-alert'); }
    // each wing as wide as its side needs (capped), so nothing runs under the camera in the middle
    requestAnimationFrame(() => {
      const pad = parseFloat(getComputedStyle($('#mini')).paddingLeft) || 12;
      notch.style.setProperty('--ocr-wing', Math.min(260, Math.ceil(Math.max($('#miniOcr').offsetWidth, $('#miniOcrT').offsetWidth) + 4 + pad + 6)) + 'px');
    });
    clearTimeout(hideT);
    hideT = setTimeout(function hide() {
      if (state !== 'working' && notch.matches(':hover')) { hideT = setTimeout(hide, 1500); return; }   // reading it: stay
      clearPill();
    }, HOLD[state]);
  }
  function clearPill() {
    clearTimeout(hideT);
    if (!String(notch.dataset.ocr || '').startsWith('conv-')) return;   // the text-from-image pill took over meanwhile
    notch.classList.remove('ocr-alert');
    notch.style.removeProperty('--ocr-wing');
  }

  /* the open Shelf: its hint line says the same, then goes back to what it said */
  function hint(text, cls) {
    const h = $('#shelfHint');
    if (!h) return;
    if (!h.dataset.text) h.dataset.text = h.textContent;
    h.classList.remove('ocr-ok', 'ocr-warn', 'ocr-err');
    h.textContent = text;
    if (cls) h.classList.add(cls);
    clearTimeout(hintT);
    if (cls) hintT = setTimeout(() => { h.classList.remove('ocr-ok', 'ocr-warn', 'ocr-err'); h.textContent = h.dataset.text; }, 5000);
  }

  api.convert.onStatus((st) => {
    if (!st || !st.state) return;
    if (st.state === 'add') { if (Array.isArray(st.paths) && st.paths.length) addToShelf(st.paths); return; }
    if (st.state === 'working') {
      hint(st.label || 'Converting…', '');
      if (!quietNow()) pill('working', st.label || 'Converting…', '');
      return;
    }
    if (st.state === 'done') {
      hint(`✓ ${st.title}${st.body ? ` · ${st.body}` : ''} · on the Shelf`, 'ocr-ok');
      if (st.shown || quietNow()) clearPill();
      else pill('done', st.title, 'Done', st.body);
      return;
    }
    if (st.state === 'error') {
      const why = st.error || 'It didn\'t work';
      hint(`✕ ${why}`, st.code === 'skip' || st.code === 'nosaving' ? 'ocr-warn' : 'ocr-err');
      pill(st.code === 'skip' || st.code === 'nosaving' ? 'skip' : 'error', why.length > 48 ? why.slice(0, 47) + '…' : why, '', [st.title, why].filter(Boolean).join(': '));
    }
  });
})();
