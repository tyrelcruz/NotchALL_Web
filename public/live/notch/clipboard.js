// Shelf tab › Clipboard: everything you copied (text, links, images, files), newest first. Click a row to copy it
// again; images and files drag out like Shelf items, text drags as text. Hover: pin (kept for good) or remove.
// Main side: src/clipboard.js. Loaded after app.js and uses its globals ($, api, draggingOut).
(() => {
  const C = api.clip;
  if (!C) return;
  const pane = $('#clipPane'), list = $('#clipList');
  let st = null, topId = null, copiedId = null, copiedT = 0;

  const ICON = {
    text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 6h14M5 12h14M5 18h9"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
    files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 3l5 5-3 1-4 4 1 5-2 2-4-4-5 5-1-1 5-5-4-4 2-2 5 1 4-4z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };
  const isLink = (t) => /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(t);
  const base = (p) => String(p).split(/[\\/]/).pop();
  const fileUrl = (p) => 'file://' + encodeURI(String(p).replace(/\\/g, '/')).replace(/#/g, '%23').replace(/\?/g, '%3F');
  const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };

  function row(it) {
    const el = document.createElement('div');
    const kind = it.kind === 'text' && isLink(it.text) ? 'link' : it.kind;
    el.className = 'cp-item' + (it.id === copiedId ? ' copied' : '');
    el.dataset.kind = kind;
    const ic = document.createElement('span'); ic.className = 'cp-ic';
    const tx = document.createElement('span'); tx.className = 'cp-tx';
    if (it.kind === 'image') {
      const img = document.createElement('img'); img.src = fileUrl(it.path); img.alt = ''; img.draggable = false; ic.appendChild(img);
      tx.textContent = 'Image';
      if (it.w) { const s = document.createElement('small'); s.textContent = `${it.w}×${it.h}`; tx.appendChild(s); }
    } else if (it.kind === 'files') {
      ic.innerHTML = ICON.files;
      tx.textContent = base(it.paths[0]);
      if (it.paths.length > 1) { const s = document.createElement('small'); s.textContent = `+${it.paths.length - 1}`; tx.appendChild(s); }
    } else {
      ic.innerHTML = ICON[kind];
      tx.textContent = it.text.replace(/\s+/g, ' ').trim();
    }
    const full = it.kind === 'text' ? it.text.slice(0, 400) + (it.text.length > 400 ? '…' : '') : it.kind === 'files' ? it.paths.join('\n') : `Image ${it.w}×${it.h}`;
    el.title = `${full}\n\n${it.app ? it.app + ' · ' : ''}${ago(it.at)} · click to copy`;
    el.append(ic, tx);
    if (it.pinned) { const m = document.createElement('span'); m.className = 'cp-pinmark'; m.innerHTML = ICON.pin; el.appendChild(m); }

    const acts = document.createElement('span'); acts.className = 'cp-acts';
    const pin = document.createElement('button'); pin.className = 'pin' + (it.pinned ? ' on' : ''); pin.innerHTML = ICON.pin;
    pin.title = it.pinned ? 'Unpin' : 'Pin (kept until you remove it)';
    pin.addEventListener('click', (e) => { e.stopPropagation(); C.pin(it.id, !it.pinned); });
    const x = document.createElement('button'); x.className = 'x'; x.innerHTML = ICON.x; x.title = 'Remove';
    x.addEventListener('click', (e) => { e.stopPropagation(); C.remove(it.id); });
    acts.append(pin, x);
    el.appendChild(acts);

    el.addEventListener('click', async (e) => {
      e.stopPropagation();
      const r = await C.copy(it.id);
      if (r && r.ok === false) { el.title = r.error; return; }
      copiedId = it.id; clearTimeout(copiedT);
      copiedT = setTimeout(() => { copiedId = null; render(); }, 1400);
      render();
      list.scrollTop = 0;
    });
    // drag out: images and files as files (like the Shelf), text as text
    el.draggable = true;
    el.addEventListener('dragstart', (e) => {
      const p = it.kind === 'image' ? it.path : it.kind === 'files' ? it.paths[0] : null;
      if (p) { e.preventDefault(); draggingOut = true; api.shelf.drag(p); return; }
      e.dataTransfer.setData('text/plain', it.text);
      e.dataTransfer.effectAllowed = 'copy';
    });
    return el;
  }

  function render() {
    if (!st) return;
    pane.hidden = !st.enabled;
    const items = st.items || [];
    pane.classList.toggle('empty', !items.length);
    const denied = st.access === 'deny';
    pane.classList.toggle('warn', denied && !items.length);
    $('#clipEmptyText').textContent = denied ? 'macOS blocks NotchAll from reading the clipboard: allow it in Privacy & Security › Paste from Other Apps'
      : 'Everything you copy shows up here';
    $('#clipCount').textContent = items.length ? String(items.length) : '';
    const frag = document.createDocumentFragment();
    items.forEach((it, i) => {
      const el = row(it);
      if (i === 0 && topId !== null && it.id !== topId && !copiedId) el.classList.add('fresh');
      frag.appendChild(el);
    });
    list.replaceChildren(frag);
    topId = items.length ? items[0].id : null;
  }

  const apply = (next) => { if (next) { st = next; render(); } };
  $('#clipClear').addEventListener('click', (e) => { e.stopPropagation(); C.clear(); });
  list.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });   // scroll the list, not the Shelf row
  C.onState(apply);
  C.state().then(apply, () => {});
  setInterval(() => { if (st && st.items && st.items.length && isOpen && !pane.hidden) render(); }, 60000);   // "5 min ago"
})();
