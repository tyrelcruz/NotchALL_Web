// The live notch's Shelf with real files: drop your own onto the notch, right-click one for the app's menu, and
// Convert it, here in the browser. In the app, main does this part: the native menu (main.js › shelf:menu) and the
// conversions (src/convert.js, with sips and its own helper). This plays main's part with the same menu, the same names
// for the results and the same messages to the notch (convert.onStatus), so the notch's own code shows them
// (renderer/convert.js). What a browser can't do (HEIC, Remove Background, PDF pages) stays in the menu, greyed out.
//
// Files: window.__liveFiles in the notch's page, { [path]: { blob, name, url } }: dropped files (live-overrides.mjs ›
// sync:shelf.pathOf) and everything made here.

const EXT_FORMAT = { heic: 'heic', heif: 'heic', png: 'png', jpg: 'jpeg', jpeg: 'jpeg', tif: 'tiff', tiff: 'tiff', webp: 'webp', gif: 'gif', bmp: 'bmp', pdf: 'pdf' };
const MIME_FORMAT = { 'image/png': 'png', 'image/jpeg': 'jpeg', 'image/heic': 'heic', 'image/heif': 'heic', 'image/tiff': 'tiff', 'image/webp': 'webp', 'image/gif': 'gif', 'image/bmp': 'bmp', 'application/pdf': 'pdf' };
const READABLE = new Set(['png', 'jpeg', 'webp', 'gif', 'bmp']);   // what a browser can draw
const LABEL = {
  'to-jpeg': 'Convert to JPG', 'to-png': 'Convert to PNG', 'to-heic': 'Convert to HEIC', 'to-pdf': 'Convert to PDF',
  compress: 'Compress (Smaller File)', 'resize-50': 'Resize to 50%', 'resize-1920': 'Resize to Max 1920 px', 'resize-1080': 'Resize to Max 1080 px',
  'remove-bg': 'Remove Background', 'combine-pdf': 'Combine Images into PDF', 'pdf-pages': 'Export Pages as PNG', 'compress-pdf': 'Compress PDF',
};
const WORKING = {
  'to-jpeg': 'Converting to JPG…', 'to-png': 'Converting to PNG…', 'to-pdf': 'Making a PDF…', compress: 'Compressing…',
  'resize-50': 'Resizing…', 'resize-1920': 'Resizing…', 'resize-1080': 'Resizing…', 'combine-pdf': 'Combining into PDF…',
};
const IN_BROWSER = new Set(Object.keys(WORKING));
const OUT_DIR = '/Users/you/Downloads/NotchAll/';

const nameOf = (p) => String(p).split('/').pop();
const extOf = (p) => { const m = /.\.([^.]+)$/.exec(nameOf(p)); return m ? m[1].toLowerCase() : ''; };
const baseOf = (p) => { const b = nameOf(p), e = extOf(b); return e ? b.slice(0, -(e.length + 1)) : b; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtSize = (n) => (n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export function setupShelf({ notch, h, toPage, sleep }) {
  const win = () => notch.contentWindow;
  const files = () => win().__liveFiles || (win().__liveFiles = {});
  const fileOf = (p) => files()[p];
  const formatOf = (p) => EXT_FORMAT[extOf(p)] || (fileOf(p) && MIME_FORMAT[fileOf(p).blob.type]) || null;
  const shelfNow = () => { try { return JSON.parse(localStorage.getItem('shelf') || '[]'); } catch { return []; } };
  const status = (st) => h.ev('convert.onStatus', st);

  function keep(path, blob) {
    const old = files()[path]; if (old && old.url) URL.revokeObjectURL(old.url);
    files()[path] = { blob, name: nameOf(path), url: URL.createObjectURL(blob) };
  }
  // "photo.jpg", then "photo 2.jpg"…: never over a file already made
  function freePath(name, ext) {
    const dot = ext ? `.${ext}` : '', taken = new Set([...Object.keys(files()), ...shelfNow()]);
    let p = OUT_DIR + name + dot;
    for (let n = 2; taken.has(p); n++) p = `${OUT_DIR}${name} ${n}${dot}`;
    return p;
  }

  /* ---------- the Convert submenu (src/convert.js › menuItems) ---------- */
  function convertItems(file) {
    const fmt = formatOf(file), kind = fmt === 'pdf' ? 'pdf' : fmt ? 'image' : null;
    const one = (id) => ({ id, label: LABEL[id], files: [file] });
    let out = [];
    if (kind === 'pdf') out = [one('pdf-pages'), one('compress-pdf')];
    else if (kind === 'image') {
      for (const to of ['jpeg', 'png', 'heic']) if (fmt !== to) out.push(one(`to-${to}`));
      out.push(one('to-pdf'), { separator: true }, one('compress'), one('resize-50'), one('resize-1920'), one('resize-1080'), { separator: true }, one('remove-bg'));
      const imgs = [...new Set(shelfNow().filter((p) => ['png', 'jpeg', 'webp', 'gif', 'bmp', 'heic', 'tiff'].includes(EXT_FORMAT[extOf(p)])))];
      if (imgs.length >= 2 && imgs.includes(file)) out.push({ separator: true }, { id: 'combine-pdf', label: `Combine ${imgs.length} Shelf Images into PDF`, files: imgs });
    }
    // greyed out: what only the Mac app does, and files this page doesn't hold (the sample ones) or can't draw
    return out.map((it) => {
      if (it.separator) return it;
      const usable = it.files.every((f) => fileOf(f) && READABLE.has(formatOf(f)));
      return { ...it, enabled: IN_BROWSER.has(it.id) && usable, note: IN_BROWSER.has(it.id) ? '' : 'Mac app' };
    });
  }

  /* ---------- the conversions ---------- */
  const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
  function draw(bmp, w, h, white) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (white) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
    x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
    return c;
  }
  async function jpegPage(path) {
    const bmp = await createImageBitmap(fileOf(path).blob);
    const blob = await toBlob(draw(bmp, bmp.width, bmp.height, true), 'image/jpeg', 0.9);
    return { jpeg: new Uint8Array(await blob.arrayBuffer()), w: bmp.width, h: bmp.height };
  }
  // a PDF with one picture per page (JPEG kept as it is: DCTDecode), each page the picture's size at 96 dpi
  function makePdf(pages) {
    const enc = new TextEncoder(), parts = [], at = [];
    let len = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (id, body) => { at[id] = len; put(`${id} 0 obj\n`); body(); put('\nendobj\n'); };
    put('%PDF-1.4\n'); put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>`));
    pages.forEach((p, i) => {
      const id = 3 + 3 * i, W = +(p.w * 0.75).toFixed(2), H = +(p.h * 0.75).toFixed(2), draw = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
      obj(id, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`));
      obj(id + 1, () => { put(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); put(p.jpeg); put('\nendstream'); });
      obj(id + 2, () => put(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
    });
    const xref = len, size = 3 + 3 * pages.length;
    put(`xref\n0 ${size}\n0000000000 65535 f \n${at.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
    put(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  async function convert(id, list) {
    const src = list[0], fmt = formatOf(src), before = fileOf(src).blob.size;
    const keepFmt = fmt === 'jpeg' ? ['image/jpeg', 'jpg'] : ['image/png', 'png'];
    let blob, name = baseOf(src), ext;
    if (id === 'to-pdf' || id === 'combine-pdf') {
      blob = makePdf(await Promise.all(list.map(jpegPage)));
      ext = 'pdf'; if (id === 'combine-pdf' && list.length > 1) name = `${name} and ${list.length - 1} more`;
    } else {
      const bmp = await createImageBitmap(fileOf(src).blob);
      let w = bmp.width, ht = bmp.height, type = keepFmt[0];
      ext = keepFmt[1];
      if (id === 'to-jpeg') { type = 'image/jpeg'; ext = 'jpg'; }
      else if (id === 'to-png') { type = 'image/png'; ext = 'png'; }
      else if (id === 'compress') { type = 'image/jpeg'; ext = 'jpg'; name += ' (compressed)'; }
      else if (id === 'resize-50') { w = Math.max(1, Math.round(w / 2)); ht = Math.max(1, Math.round(ht / 2)); name += ' (50%)'; }
      else {
        const max = id === 'resize-1920' ? 1920 : 1080, big = Math.max(w, ht);
        if (big <= max) return { ok: false, code: 'skip', error: `Already ${max} px or smaller (${w} × ${ht})` };
        w = Math.round(w * max / big); ht = Math.round(ht * max / big); name += ` (${max} px)`;
      }
      blob = await toBlob(draw(bmp, w, ht, type === 'image/jpeg'), type, id === 'compress' ? 0.7 : 0.92);
    }
    const out = freePath(name, ext);
    keep(out, blob);
    const shown = nameOf(out), after = blob.size, file = nameOf(src);
    const to = { 'to-jpeg': 'JPG', 'to-png': 'PNG', 'to-pdf': 'PDF' }[id];
    const said = to ? { title: `${file} → ${to}`, body: `${shown} · ${fmtSize(after)}` }
      : id === 'combine-pdf' ? { title: `${plural(list.length, 'image')} → PDF`, body: `${shown} · ${fmtSize(after)}` }
      : id === 'compress' ? (() => { const pct = Math.round((1 - after / before) * 100); return { title: pct > 0 ? `Compressed ${pct}% smaller` : 'Compressed', body: `${shown} · ${fmtSize(before)} → ${fmtSize(after)}` }; })()
      : { title: `Resized ${file}`, body: shown };
    return { ok: true, out, ...said };
  }

  let busy = false;
  async function run(id, list) {
    if (busy) return;
    busy = true;
    try {
      const t = setTimeout(() => status({ state: 'working', id, label: WORKING[id], files: list }), 400);   // only a slow job shows "working"
      const started = performance.now();
      let r;
      try { r = await convert(id, list); } catch (err) { console.error('[live] convert', err); r = { ok: false, code: 'failed', error: 'Couldn\'t read the picture' }; }
      clearTimeout(t);
      if (performance.now() - started < 400) { status({ state: 'working', id, label: WORKING[id], files: list }); await sleep(700); }   // let it be seen
      if (!r.ok) { status({ state: 'error', title: LABEL[id], error: r.error, code: r.code }); return; }
      status({ state: 'add', paths: [r.out] });
      status({ state: 'done', title: r.title, body: r.body, shown: false });
      toPage({ t: 'hint', text: `${r.body.split(' · ')[0]} is on the Shelf: right-click it to download it` });
    } finally { busy = false; }
  }

  /* ---------- open / download ---------- */
  function download(path) {
    const f = fileOf(path); if (!f) return;
    const a = document.createElement('a'); a.href = f.url; a.download = f.name; document.body.append(a); a.click(); a.remove();
  }
  function open(path) {
    const f = fileOf(path);
    if (!f) { toPage({ t: 'hint', text: 'That one is a sample file. Drop your own onto the notch to open, convert or download it' }); return; }
    if (!window.open(f.url, '_blank', 'noopener')) download(path);
  }

  /* ---------- the menu (main.js › shelf:menu, plus Download and Convert) ---------- */
  const css = document.createElement('style');
  css.textContent = `
    .cm { position: fixed; z-index: 20; min-width: 210px; padding: 5px; border-radius: 10px; font: 13px/1 -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
      color: rgba(255,255,255,.88); background: rgba(38,38,42,.78); backdrop-filter: blur(28px) saturate(1.6); -webkit-backdrop-filter: blur(28px) saturate(1.6);
      box-shadow: 0 0 0 .5px rgba(255,255,255,.14) inset, 0 0 0 .5px rgba(0,0,0,.6), 0 12px 34px rgba(0,0,0,.45); user-select: none; }
    .cm-i { position: relative; display: flex; align-items: center; gap: 18px; height: 22px; padding: 0 9px; border-radius: 5px; white-space: nowrap; cursor: default; }
    .cm-i:not(.off):hover, .cm-i.open { background: #0a64d8; color: #fff; }
    .cm-i.off { color: rgba(255,255,255,.28); }
    .cm-i .note { margin-left: auto; font-size: 11px; color: rgba(255,255,255,.3); }
    .cm-i .more { margin-left: auto; font-size: 15px; line-height: 1; opacity: .7; }
    .cm-s { height: 1px; margin: 5px 9px; background: rgba(255,255,255,.12); }`;
  document.head.append(css);

  let menus = [], lastPoint = { x: 540, y: 120 };
  const closeMenus = () => { menus.forEach((m) => m.remove()); menus = []; };
  // a submenu and the ones it opened
  const closeFrom = (m) => { const i = menus.indexOf(m); if (i < 0) return; menus.slice(i).forEach((x) => x.remove()); menus = menus.slice(0, i); };
  function place(el, x, y, fromRight) {
    document.body.append(el);
    const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (x + r.width > W - 6) x = fromRight != null ? fromRight - r.width : W - r.width - 6;
    if (y + r.height > H - 6) y = Math.max(6, H - r.height - 6);
    el.style.left = `${Math.max(6, x)}px`; el.style.top = `${y}px`;
  }
  function build(items, x, y, fromRight) {
    const el = document.createElement('div'); el.className = 'cm'; el.setAttribute('role', 'menu');
    // like a native menu, it never takes focus: the notch closes when its page loses focus (app.js › onNotchBlur)
    el.addEventListener('mousedown', (e) => e.preventDefault());
    // macOS waits a moment before switching submenus, so you can move diagonally into one across the other rows
    let sub = null, switchT = 0;
    el.addEventListener('mouseleave', () => clearTimeout(switchT));
    for (const it of items) {
      if (it.separator) { const s = document.createElement('div'); s.className = 'cm-s'; el.append(s); continue; }
      const row = document.createElement('div');
      row.className = `cm-i${it.enabled === false ? ' off' : ''}`; row.setAttribute('role', 'menuitem');
      row.textContent = it.label;
      if (it.note) { const n = document.createElement('span'); n.className = 'note'; n.textContent = it.note; row.append(n); }
      if (it.items) { const m = document.createElement('span'); m.className = 'more'; m.textContent = '›'; row.append(m); }
      const enter = () => {
        if (sub && sub.dataset.for === it.label) return;
        if (sub) { closeFrom(sub); sub = null; el.querySelectorAll('.open').forEach((n) => n.classList.remove('open')); }
        if (!it.items || it.enabled === false) return;
        row.classList.add('open');
        const r = row.getBoundingClientRect();
        sub = build(it.items, r.right + 2, r.top - 5, r.left - 2);
        sub.dataset.for = it.label;
        sub.addEventListener('mouseenter', () => clearTimeout(switchT));
      };
      row.addEventListener('mouseenter', () => { clearTimeout(switchT); if (sub) switchT = setTimeout(enter, 260); else enter(); });
      row.addEventListener('click', (e) => { e.stopPropagation(); if (it.enabled === false || it.items) return; closeMenus(); it.click && it.click(); });
      el.append(row);
    }
    menus.push(el);
    place(el, x, y, fromRight);
    return el;
  }
  function showMenu(path, exists) {
    closeMenus();
    const f = fileOf(path), pic = ['png', 'jpeg', 'heic', 'tiff', 'webp', 'gif', 'bmp'].includes(formatOf(path));
    const conv = convertItems(path).map((it) => (it.separator ? it : { ...it, click: () => run(it.id, it.files) }));
    build([
      { label: 'Open', enabled: !!f && exists, click: () => open(path) },
      { label: 'Download', enabled: !!f, click: () => download(path) },
      { label: 'Show in Finder', enabled: false, note: 'Mac app' },
      { label: 'Copy Path', click: () => navigator.clipboard && navigator.clipboard.writeText(path).catch(() => {}) },
      ...(pic ? [{ label: 'Copy Text', enabled: false, note: 'Mac app' }] : []),
      { label: 'Send to iPhone (AirDrop)…', enabled: false, note: 'Mac app' },
      ...(conv.length ? [{ label: 'Convert', items: conv }] : []),
      { separator: true },
      { label: 'Remove from Shelf', click: () => h.ev('shelf.onRemove', path) },
    ], lastPoint.x, lastPoint.y);
  }

  /* ---------- dragging a file out of the notch ----------
     In the app, macOS runs the drag (main › shelf:drag). Here the browser does: Chrome and Edge drop the real file on
     the desktop or in a folder (DownloadURL); Safari and Firefox can't, so letting go outside the browser downloads it. */
  const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
  let dragOut = null, dragTold = false;
  function dragStart(e) {
    const el = e.target && e.target.closest && e.target.closest('#items .item');
    if (!el) return;
    e.stopPropagation();   // capture phase: the app's own handler (preventDefault, then main's native drag) never runs
    const path = el.getAttribute('data-tip') || el.title, f = fileOf(path);
    if (!f) { e.preventDefault(); toPage({ t: 'hint', text: 'That one is a sample file. Drop your own onto the notch, or convert Sunset.jpg, then drag the result out' }); return; }
    const url = new URL(f.url, location.href).href, dt = e.dataTransfer;
    dt.effectAllowed = 'copy';
    dt.setData('DownloadURL', `${f.blob.type || 'application/octet-stream'}:${f.name}:${url}`);
    dt.setData('text/uri-list', url);
    dt.setData('text/plain', f.name);
    const img = el.querySelector('.ico');
    if (img) dt.setDragImage(img, img.offsetWidth / 2, img.offsetHeight / 2);
    dragOut = path;
    if (!dragTold) { dragTold = true; toPage({ t: 'hint', text: chromium ? 'Drop it on your desktop or in any folder' : 'Let go outside the browser and it downloads' }); }
  }
  function dragEnd(e) {
    const path = dragOut; dragOut = null;
    if (!path || chromium || e.dataTransfer.dropEffect !== 'none') return;
    const top = window.top, x = e.screenX, y = e.screenY;
    const inside = x >= top.screenX && x <= top.screenX + top.outerWidth && y >= top.screenY && y <= top.screenY + top.outerHeight;
    if (!inside) download(path);
  }

  // where the right-click was (the menu opens there), and what closes the menu
  function attach(doc) {
    doc.addEventListener('dragstart', dragStart, true);
    doc.addEventListener('dragend', dragEnd, true);
    doc.addEventListener('contextmenu', (e) => { lastPoint = { x: e.clientX, y: e.clientY }; }, true);
    doc.addEventListener('pointerdown', closeMenus, true);
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); }, true);
  }
  addEventListener('pointerdown', (e) => { if (!e.target.closest || !e.target.closest('.cm')) closeMenus(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
  addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus() && !notch.contentDocument.hasFocus()) closeMenus(); }, 0));

  return {
    attach,
    keep,
    menu: showMenu,
    open,
    drag: () => {},   // dragStart above handles it before the app asks main
  };
}
