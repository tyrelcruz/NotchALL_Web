// Stocks tab: market status, the index strip, your watchlist (drag to reorder, hover to remove) and a detail view
// (chart with ranges, stats, your own price alerts). Crashes come from main (src/stocks.js): the row turns red, the tab
// button shows a red count, and the closed notch gets a heads-up through the Activity center (click: this tab).
// Loaded after app.js and uses its globals ($, api, notch, isOpen, showTab, setOpen, fitToContent).
(() => {
  const K = api.stocks;
  if (!K) return;
  const tab = $('#tab-stocks'), listEl = $('#skList'), idxEl = $('#skIdx'), form = $('#skForm'), input = $('#skInput'), sugg = $('#skSugg');
  let st = null, detail = null, range = '1d', hist = null, histAt = 0, histKey = '', lastPx = new Map(), dragSym = null;
  let suggItems = [], suggSel = -1, searchT = 0, searchSeq = 0;

  const shown = () => isOpen && tab.classList.contains('on');
  const fit = () => { if (typeof fitToContent === 'function') requestAnimationFrame(fitToContent); };
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isIdx = (q) => q && (q.type === 'INDEX' || /^\^/.test(q.symbol || ''));
  const digits = (n) => Math.abs(n) >= 1000 ? 2 : Math.abs(n) < 1 ? 4 : 2;
  function money(n, q) {
    if (!Number.isFinite(n)) return '—';
    if (isIdx(q)) return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: (q && q.currency) || 'USD', minimumFractionDigits: 2, maximumFractionDigits: digits(n) }).format(n); }
    catch { return n.toFixed(digits(n)); }
  }
  const pct = (p) => !Number.isFinite(p) ? '—' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(2)}%`;
  const dir = (p) => !Number.isFinite(p) || Math.abs(p) < 0.005 ? 'flat' : p > 0 ? 'up' : 'dn';
  const big = (n) => !Number.isFinite(n) ? '—' : n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}K` : String(n);
  const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const ago = (ms) => { const s = Math.round((Date.now() - ms) / 1000); return s < 10 ? 'just now' : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`; };
  const alertText = (a) => !a ? '' : a.type === 'surge' ? `▲ Jumping fast +${Math.abs(a.pct)}%` : a.type === 'sudden' ? `▼ Dropping fast ${pct(a.pct)}` : `▼ ${a.pct <= -10 ? 'Crashing' : 'Down'} ${pct(a.pct)} today`;
  const BELL = '<svg class="bell" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/></svg>';
  const X = '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  /* a small line chart: points [[ms, price]], base = yesterday's close (dashed) */
  function spark(points, base, w, h, cls = 'spark') {
    if (!points || points.length < 2) return `<svg class="${cls}" viewBox="0 0 ${w} ${h}"></svg>`;
    const ps = points.map((p) => p[1]), lo = Math.min(...ps, base ?? Infinity), hi = Math.max(...ps, base ?? -Infinity), span = hi - lo || 1;
    const x = (i) => (i / (points.length - 1)) * w, y = (v) => h - 1 - ((v - lo) / span) * (h - 2);
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const col = base != null && ps[ps.length - 1] < base ? 'var(--sk-dn)' : 'var(--sk-up)';
    const bl = Number.isFinite(base) ? `<line x1="0" x2="${w}" y1="${y(base).toFixed(1)}" y2="${y(base).toFixed(1)}" stroke="rgba(255,255,255,.18)" stroke-width="1" stroke-dasharray="2 2"/>` : '';
    return `<svg class="${cls}" viewBox="0 0 ${w} ${h}">${bl}<path d="${d}" fill="none" stroke="${col}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  /* ---------- header ---------- */
  function renderHead() {
    const m = st.market, el = $('#skMarket');
    let label = 'Market', s = 'closed';
    if (m) {
      s = m.state;
      const day = (ms) => new Date(ms).toDateString() === new Date().toDateString() ? '' : new Date(ms).toLocaleDateString([], { weekday: 'short' }) + ' ';
      label = s === 'open' ? `Market open · closes ${clock(m.closes)}` : s === 'pre' ? `Pre-market · opens ${clock(m.opens)}`
        : s === 'post' ? 'After hours' : m.opens && m.opens > Date.now() ? `Market closed · opens ${day(m.opens)}${clock(m.opens)}` : 'Market closed';
    }
    el.dataset.st = s; el.querySelector('span').textContent = label;
    el.title = m ? `US market (${m.tz}). Prices refresh every 30 s while a market is open, every 5 min otherwise.` : '';
    const items = st.list.filter((q) => Number.isFinite(q.changePct));
    const up = items.filter((q) => q.changePct > 0).length, dn = items.filter((q) => q.changePct < 0).length;
    const stale = st.list.concat(st.indices).some((q) => q.stale);
    $('#skSummary').innerHTML = st.crashing ? `<b>${st.crashing} dropping sharply</b> · ${ago(st.at)}`
      : stale && st.error ? `<span class="err">${esc(st.error === 'Offline' ? 'Offline · last known prices' : st.error)}</span>`
      : items.length > 1 ? `${up} up · ${dn} down${st.priority ? ` · ★ ${st.list.filter((q) => q.pri).length} tracked` : ''} · ${ago(st.at)}` : st.at ? `Updated ${ago(st.at)}` : 'Loading…';
    $('#skBadge').textContent = st.crashing ? String(st.crashing) : '';
  }

  /* ---------- index strip + list ---------- */
  function renderIdx() {
    idxEl.hidden = !st.indices.length;
    idxEl.innerHTML = st.indices.map((q) => `<div class="sk-ix${q.alert ? ' crash' : ''}" data-sym="${esc(q.symbol)}" title="${esc(q.name)}${q.alert ? ' · ' + alertText(q.alert) : ''}">
      <div class="t"><span class="n">${esc(q.name)}</span><span class="c ${dir(q.changePct)}">${q.loading ? '' : pct(q.changePct)}</span></div>
      <div class="b"><span class="v">${q.loading ? '…' : money(q.price, q)}</span>${spark(q.spark, q.prevClose, 40, 14, 'ix')}</div></div>`).join('');
  }
  function renderList() {
    $('#skEmpty').hidden = st.list.length > 0 || !form.hidden;
    listEl.hidden = !st.list.length;
    const prev = lastPx; lastPx = new Map();
    listEl.innerHTML = st.list.map((q) => {
      lastPx.set(q.symbol, q.price);
      const was = prev.get(q.symbol), moved = Number.isFinite(was) && Number.isFinite(q.price) && was !== q.price ? (q.price > was ? ' fresh-up' : ' fresh-dn') : '';
      const sub = q.loading ? 'Loading…' : q.stale && q.error && !Number.isFinite(q.price) ? `<span class="err">${esc(q.error)}</span>` : esc(q.name || '');
      const up = q.alert && q.alert.type === 'surge';
      const tag = q.alert ? `<span class="tag${up ? ' up' : ''}">${up ? 'Jumping' : q.alert.type === 'sudden' ? 'Falling' : q.alert.pct <= -10 ? 'Crash' : 'Drop'}</span>` : '';
      const star = `<button class="star${q.pri ? ' on' : ''}" data-act="star" title="${q.pri ? 'Priority: alerts on sudden moves. Click to unstar' : st.priority ? 'Not tracked for sudden moves. Click to star' : 'Star to track only your priority stocks'}">${q.pri ? '★' : '☆'}</button>`;
      const lines = q.below || q.above ? BELL : '';
      const tip = [q.name, q.exchange, q.tracked === false ? 'Not a priority: no sudden-move alerts' : '', q.alert ? alertText(q.alert) : '', q.below ? `Alert below ${money(q.below, q)}` : '', q.above ? `Alert above ${money(q.above, q)}` : '',
        q.stale && q.error ? `Not updating: ${q.error}` : ''].filter(Boolean).join('\n');
      return `<li data-sym="${esc(q.symbol)}" class="${q.alert ? (up ? 'surge' : 'crash') : ''}${q.stale ? ' stale' : ''}${q.tracked === false ? ' untracked' : ''}${moved}" tabindex="0" draggable="true" title="${esc(tip)}">
        <div class="id"><b>${star}${esc(q.symbol)}${tag}${lines}</b><span>${sub}</span></div>
        ${spark(q.spark, q.prevClose, 82, 26)}
        <div class="px"><b>${q.loading ? '…' : money(q.price, q)}</b><span class="chg ${dir(q.changePct)}">${q.loading ? '' : pct(q.changePct)}</span></div>
        <div class="acts"><button data-act="remove" title="Remove (click twice)">${X}</button></div>
      </li>`;
    }).join('');
  }
  function render() {
    if (!st) return;
    renderHead();
    if (detail) renderDetail(); else { renderIdx(); renderList(); }
    fit();
  }

  /* ---------- add ---------- */
  function openForm(on) {
    form.hidden = !on;
    $('#skAdd').hidden = on;
    $('#skErr').textContent = ''; sugg.innerHTML = ''; suggItems = []; suggSel = -1;
    if (on) { input.value = ''; requestAnimationFrame(() => input.focus()); }
    render();
  }
  function drawSugg() {
    sugg.innerHTML = suggItems.map((r, i) => `<li role="option" data-i="${i}" class="${i === suggSel ? 'sel' : ''}"><b>${esc(r.symbol)}</b><span>${esc(r.name)}</span><small>${esc(r.exchange)} · ${esc(r.type)}</small></li>`).join('');
    fit();
  }
  async function add(sym) {
    sym = String(sym || '').trim();
    if (!sym) return;
    $('#skErr').textContent = `Adding ${sym.toUpperCase()}…`;
    const r = await K.add(sym);
    if (!r || !r.ok) { $('#skErr').textContent = (r && r.error) || 'Could not add it'; input.setAttribute('aria-invalid', 'true'); return; }
    input.removeAttribute('aria-invalid');
    openForm(false);
  }
  input.addEventListener('input', () => {
    clearTimeout(searchT); input.removeAttribute('aria-invalid'); $('#skErr').textContent = '';
    const q = input.value.trim();
    if (!q) { suggItems = []; suggSel = -1; return drawSugg(); }
    searchT = setTimeout(async () => {
      const seq = ++searchSeq, r = await K.search(q);
      if (seq !== searchSeq) return;
      suggItems = (r && r.results) || []; suggSel = suggItems.length ? 0 : -1;
      if (r && !r.ok) $('#skErr').textContent = r.error;
      drawSugg();
    }, 250);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!suggItems.length) return; suggSel = (suggSel + (e.key === 'ArrowDown' ? 1 : -1) + suggItems.length) % suggItems.length; drawSugg(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); openForm(false); }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); add(suggSel >= 0 && suggItems[suggSel] ? suggItems[suggSel].symbol : input.value); });
  sugg.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (!li) return; e.preventDefault(); add(suggItems[+li.dataset.i].symbol); });
  $('#skAdd').addEventListener('click', (e) => { e.stopPropagation(); openForm(true); });
  $('#skCancel').addEventListener('click', (e) => { e.stopPropagation(); openForm(false); });
  $('#skRefresh').addEventListener('click', async (e) => {
    e.stopPropagation(); const b = e.currentTarget; b.classList.add('spin');
    try { const s = await K.refresh(); if (s) { st = s; render(); } } finally { b.classList.remove('spin'); }
  });
  $('#skQuick').innerHTML = ['AAPL', 'NVDA', 'TSLA', 'SPY', 'BTC-USD'].map((s) => `<button type="button" data-sym="${s}">+ ${s}</button>`).join('');
  $('#skQuick').addEventListener('click', (e) => { const b = e.target.closest('button[data-sym]'); if (!b) return; e.stopPropagation(); K.add(b.dataset.sym); });

  /* ---------- list: open, remove, reorder ---------- */
  listEl.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-sym]'); if (!li) return;
    e.stopPropagation();
    const b = e.target.closest('button[data-act]');
    if (b && b.dataset.act === 'star') return K.priority(li.dataset.sym, !b.classList.contains('on'));
    if (b && b.dataset.act === 'remove') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.classList.add('sure'); b.title = 'Click again to remove'; setTimeout(() => { b.dataset.sure = ''; b.classList.remove('sure'); }, 2500); return; }
      return K.remove(li.dataset.sym);
    }
    openDetail(li.dataset.sym);
  });
  listEl.addEventListener('keydown', (e) => { const li = e.target.closest('li[data-sym]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); openDetail(li.dataset.sym); } });
  idxEl.addEventListener('click', (e) => { const c = e.target.closest('[data-sym]'); if (c) { e.stopPropagation(); openDetail(c.dataset.sym); } });
  listEl.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  listEl.addEventListener('dragstart', (e) => {
    const li = e.target.closest('li[data-sym]'); if (!li) return;
    dragSym = li.dataset.sym; li.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragSym);
  });
  listEl.addEventListener('dragover', (e) => {
    if (!dragSym) return; e.preventDefault(); e.stopPropagation();
    listEl.querySelectorAll('.over').forEach((x) => x.classList.remove('over'));
    const li = e.target.closest('li[data-sym]'); if (li && li.dataset.sym !== dragSym) li.classList.add('over');
  });
  listEl.addEventListener('drop', (e) => {
    if (!dragSym) return; e.preventDefault(); e.stopPropagation();
    const li = e.target.closest('li[data-sym]');
    if (li && li.dataset.sym !== dragSym) K.move(dragSym, st.list.findIndex((q) => q.symbol === li.dataset.sym));
  });
  listEl.addEventListener('dragend', () => { dragSym = null; listEl.querySelectorAll('.dragging, .over').forEach((x) => x.classList.remove('dragging', 'over')); });

  /* ---------- detail ---------- */
  const findQ = (sym) => st && (st.list.find((q) => q.symbol === sym) || st.indices.find((q) => q.symbol === sym));
  function openDetail(sym) {
    detail = sym; range = '1d'; hist = null; histKey = '';
    $('#skMain').hidden = true; $('#skDetail').hidden = false;
    $('#skRange').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.r === range));
    const q = findQ(sym) || {};
    $('#skBelow').value = q.below || ''; $('#skAbove').value = q.above || '';
    $('#skLinesNote').textContent = ''; $('#skLinesNote').className = '';
    render(); loadHist();
  }
  function closeDetail() { detail = null; hist = null; $('#skDetail').hidden = true; $('#skMain').hidden = false; render(); }
  async function loadHist(force) {
    const key = `${detail}|${range}`;
    if (!force && key === histKey && Date.now() - histAt < 60e3) return;
    histKey = key; histAt = Date.now();
    if (!hist || hist.key !== key) $('#skChartMsg').textContent = 'Loading…';
    const r = await K.history(detail, range);
    if (`${detail}|${range}` !== key) return;
    if (!r || !r.ok) { $('#skChartMsg').textContent = (r && r.error) || 'No chart'; hist = null; drawChart(); return; }
    hist = { ...r, key };
    $('#skChartMsg').textContent = r.points.length < 2 ? 'No trades in this range yet' : '';
    drawChart();
  }
  // CoinGecko-style: price axis on the right with gridlines, gradient fill, an end dot and a live price pill
  const GUT = 48, PT = 10, PB = 22;   // right label gutter, top padding, bottom padding incl. the time axis (px)
  function axisFmt(ticks, q) {
    for (let d = 0; d <= 4; d++) {
      let f;
      try { f = new Intl.NumberFormat(undefined, isIdx(q) ? { notation: 'compact', maximumFractionDigits: d, minimumFractionDigits: d }
        : { style: 'currency', currency: (q && q.currency) || 'USD', notation: 'compact', maximumFractionDigits: d, minimumFractionDigits: d }); }
      catch { f = { format: (n) => n.toFixed(d) }; }
      const out = ticks.map((v) => f.format(v));
      if (new Set(out).size === out.length || d === 4) return out;
    }
  }
  function niceStep(span, n) {
    const raw = span / n, mag = 10 ** Math.floor(Math.log10(raw)), r = raw / mag;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
  }
  function drawChart() {
    const svg = $('#skSvg'), pill = $('#skLast');
    if (!hist || hist.points.length < 2) { svg.innerHTML = ''; pill.style.display = 'none'; svg._pts = null; return; }
    const q = findQ(detail) || {};
    const pts = hist.points.slice();
    if (range === '1d' && Number.isFinite(q.price) && q.time > pts[pts.length - 1][0]) pts.push([q.time, q.price]);   // the newest price
    const W = svg.clientWidth || 448, H = svg.clientHeight || 150, PW = W - GUT;
    const base = Number.isFinite(hist.base) ? hist.base : pts[0][1];
    const ps = pts.map((p) => p[1]);
    let lo = Math.min(...ps), hi = Math.max(...ps);
    if (hi === lo) { hi += Math.abs(hi) * 0.01 || 1; lo -= Math.abs(lo) * 0.01 || 1; }
    const step = niceStep(hi - lo, 4);
    const t0 = Math.ceil(lo / step) * step, ticks = [];
    for (let v = t0; v <= hi + step * 1e-6; v += step) ticks.push(+v.toPrecision(12));
    const y = (v) => PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB), x = (i) => (i / (pts.length - 1)) * PW;
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const up = ps[ps.length - 1] >= base, col = up ? 'var(--sk-up)' : 'var(--sk-dn)';
    const labels = axisFmt(ticks, q);
    const grid = ticks.map((v, k) => `<line class="grid" x1="0" x2="${PW}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>
      <text class="ax" x="${W - 2}" y="${(y(v) + 3).toFixed(1)}">${esc(labels[k])}</text>`).join('');
    const baseLine = base > lo && base < hi ? `<line class="base" x1="0" x2="${PW}" y1="${y(base).toFixed(1)}" y2="${y(base).toFixed(1)}"/>` : '';
    const lx = x(pts.length - 1), ly = y(ps[ps.length - 1]), PB0 = H - PB;
    // time axis: 5 evenly spaced labels, format by range; repeats (e.g. two "Nov 3") are dropped
    const tfmt = (t) => { const dt = new Date(t);
      return range === '1d' ? dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : range === '5d' ? dt.toLocaleDateString([], { weekday: 'short' })
        : range === '1mo' || range === '6mo' ? dt.toLocaleDateString([], { month: 'short', day: 'numeric' })
        : range === '1y' ? dt.toLocaleDateString([], { month: 'short', year: '2-digit' })
        : String(dt.getFullYear()); };
    let prevLbl = '', xax = '';
    for (let k = 0; k < 5; k++) {
      const i = Math.round(((k + 0.5) / 5) * (pts.length - 1)), lbl = tfmt(pts[i][0]);
      if (lbl === prevLbl) continue; prevLbl = lbl;
      xax += `<text class="ax tx" x="${x(i).toFixed(1)}" y="${H - 4}">${esc(lbl)}</text>`;
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<defs><linearGradient id="skGrad" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" style="stop-color:${col};stop-opacity:.32"/><stop offset="1" style="stop-color:${col};stop-opacity:0"/></linearGradient></defs>
      ${grid}${baseLine}
      <path class="area" d="${d}L${PW},${PB0}L0,${PB0}Z" fill="url(#skGrad)"/><path class="line" d="${d}" style="stroke:${col}"/>
      <line class="cross" x1="0" x2="0" y1="0" y2="${PB0}" visibility="hidden"/>${xax}
      <circle class="hdot" r="3.5" style="fill:${col}" visibility="hidden"/>
      <circle class="end" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.5" style="fill:${col}"/>`;
    pill.textContent = axisFmt([ps[ps.length - 1], ps[ps.length - 1] + step / 10], q)[0];
    pill.style.background = col; pill.style.display = 'block';
    pill.style.top = `${Math.max(8, Math.min(PB0, ly)) + 8}px`;   // 8 = #skSvg top inset
    svg._pts = pts; svg._x = x; svg._y = y; svg._pw = PW;
  }
  $('#skChart').addEventListener('mousemove', (e) => {
    const svg = $('#skSvg'), pts = svg._pts; if (!pts) return;
    const r = svg.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / svg._pw));
    const i = Math.round(f * (pts.length - 1)), [t, p] = pts[i], q = findQ(detail) || {};
    const cx = svg._x(i), cross = svg.querySelector('.cross'), dot = svg.querySelector('.hdot');
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', cx); dot.setAttribute('cy', svg._y(p)); dot.setAttribute('visibility', 'visible');
    const when = range === '1d' ? clock(t) : range === '5d' ? new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', year: range === '5y' || range === '1y' ? '2-digit' : undefined });
    const chg = Number.isFinite(hist.base) ? ` · ${pct((p - hist.base) / hist.base * 100)}` : '';
    const tip = $('#skTip'); tip.style.display = 'block'; tip.textContent = `${money(p, q)}${chg} · ${when}`;
    const cr = $('#skChart').getBoundingClientRect(), px = cx + (r.left - cr.left), half = tip.offsetWidth / 2 + 4;
    tip.style.left = `${Math.max(half, Math.min(cr.width - half, px))}px`;
  });
  $('#skChart').addEventListener('mouseleave', () => { $('#skTip').style.display = 'none'; const c = $('#skSvg').querySelector('.cross'); if (c) c.setAttribute('visibility', 'hidden'); const h = $('#skSvg').querySelector('.hdot'); if (h) h.setAttribute('visibility', 'hidden'); });
  function renderDetail() {
    const q = findQ(detail);
    if (!q) return closeDetail();
    $('#skdSym').textContent = isIdx(q) ? q.name : q.symbol;
    $('#skdName').textContent = [isIdx(q) ? q.symbol : q.longName || q.name, q.exchange, q.market === 'open' ? 'open' : q.market === 'closed' ? 'closed' : q.market].filter(Boolean).join(' · ');
    $('#skdPrice').textContent = money(q.price, q);
    const c = $('#skdChg'); c.className = dir(q.changePct); c.textContent = Number.isFinite(q.change) ? `${q.change > 0 ? '+' : q.change < 0 ? '−' : ''}${money(Math.abs(q.change), q)} (${pct(q.changePct)}) today` : '';
    $('#skdAlert').textContent = alertText(q.alert);
    const row = (l, v) => `<div><label>${l}</label><b title="${esc(v)}">${esc(v)}</b></div>`;
    const plain = (n) => !Number.isFinite(n) ? '—' : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: digits(n) });
    const span = (lo, hi) => `${money(lo, q)}–${plain(hi)}`;   // "$124.50–143.20": one currency sign, so it fits
    $('#skStats').innerHTML = row('Prev close', money(q.prevClose, q)) + row('Day range', span(q.dayLow, q.dayHigh))
      + row('52-wk range', span(q.w52l, q.w52h)) + row(isIdx(q) ? 'Updated' : 'Volume', isIdx(q) ? (q.time ? clock(q.time) : '—') : big(q.volume));
    $('#skLines').hidden = !st.list.some((x) => x.symbol === detail);   // indices strip: no price lines
    if (range === '1d' && hist) drawChart();
    if (range === '1d') loadHist();
  }
  $('#skBack').addEventListener('click', (e) => { e.stopPropagation(); closeDetail(); });
  $('#skRange').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-r]'); if (!b) return; e.stopPropagation();
    range = b.dataset.r; $('#skRange').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    loadHist(true);
  });
  $('#skYahoo').addEventListener('click', (e) => { e.stopPropagation(); K.open(detail); });
  async function saveLines() {
    const note = $('#skLinesNote'), bi = $('#skBelow'), ai = $('#skAbove');
    const v = (el) => { const t = el.value.trim().replace(/[^0-9.]/g, ''); return t === '' ? '' : +t; };
    const below = v(bi), above = v(ai);
    bi.toggleAttribute('aria-invalid', below !== '' && !(below > 0)); ai.toggleAttribute('aria-invalid', above !== '' && !(above > 0));
    if ((below !== '' && !(below > 0)) || (above !== '' && !(above > 0))) { note.className = ''; note.textContent = 'Enter a price'; return; }
    const r = await K.target(detail, { below, above });
    note.className = r && r.ok ? 'ok' : ''; note.textContent = r && r.ok ? (below || above ? 'Alert set ✓' : 'No price alerts') : (r && r.error) || 'Not saved';
  }
  for (const id of ['#skBelow', '#skAbove']) {
    $(id).addEventListener('change', saveLines);
    $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  }
  $('#skLines').addEventListener('submit', (e) => e.preventDefault());

  /* ---------- live ---------- */
  K.onState((s) => { st = s; if (st) render(); });
  K.onAlert(() => { const b = $('#skBadge'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); });
  K.state().then((s) => { if (s) { st = s; render(); } }, () => {});
  // opening the tab: a fresh quote if the last one is older than 20 s
  new MutationObserver(() => { if (shown() && st && Date.now() - (st.at || 0) > 20e3) K.refresh(); }).observe(tab, { attributes: true, attributeFilter: ['class'] });
  setInterval(() => { if (shown() && st) renderHead(); }, 5000);   // "12s ago"
  /* the stock heads-up on the closed notch (app.js › acShow): this symbol as the Stocks widget shows it, or null when
     there's no live quote (then the plain Activity card shows) */
  function sparkArea(points, base, w, h, down) {
    if (!points || points.length < 2) return '';
    const ps = points.map((p) => p[1]), lo = Math.min(...ps, base ?? Infinity), hi = Math.max(...ps, base ?? -Infinity), span = hi - lo || 1;
    const x = (i) => (i / (points.length - 1)) * w, y = (v) => h - 1.5 - ((v - lo) / span) * (h - 3);
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const col = down ? 'var(--sk-dn)' : 'var(--sk-up)';   // same colour as the change pill beside it
    const bl = Number.isFinite(base) ? `<line class="base" x1="0" x2="${w}" y1="${y(base).toFixed(1)}" y2="${y(base).toFixed(1)}"/>` : '';
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="--c:${col}"><defs><linearGradient id="skqFill" x1="0" y1="0" x2="0" y2="1">`
      + `<stop offset="0" stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>`
      + `${bl}<path class="area" d="${line}L${w},${h}L0,${h}Z" fill="url(#skqFill)"/><path class="line" d="${line}"/></svg>`;
  }
  window.stocksQuote = (sym) => {
    const q = findQ(sym);
    if (!q || !Number.isFinite(q.price)) return null;
    return { symbol: isIdx(q) ? q.name || q.symbol : q.symbol, name: q.name || '', price: money(q.price, q), pct: pct(q.changePct), dir: dir(q.changePct), spark: sparkArea(q.spark, q.prevClose, 92, 30, dir(q.changePct) === 'dn') };
  };
  // the Activity heads-up's View (and clicking a crash alert): open this tab on that symbol
  window.stocksShow = (sym) => {
    if (!isOpen && typeof setOpen === 'function') setOpen(true);
    if (!showTab('stocks')) return false;
    if (sym && findQ(sym)) openDetail(sym); else if (detail) closeDetail();
    return true;
  };
})();
