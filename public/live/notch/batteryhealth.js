// Battery card in the System tab (a strip under the fan / top apps): charge and state (time to full / left),
// health (maximum capacity vs new + Apple's condition), cycle count, battery temperature and the charger.
// Data: main.js › battery:health (src/batteryhealth.js). Read every 30 s, only while the System tab is showing; the
// card stays hidden on a desktop (no battery). Loaded after app.js and uses its globals ($, api, notch, isOpen).
// The text helpers are pure and exposed as window.notchBatteryView (test/batteryhealth.test.js loads them in a vm).
(() => {
  const hm = (m) => { if (m == null) return ''; const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h}h ${r}m` : `${r}m`; };

  /* the header's right side: what the battery is doing now */
  function stateText(r) {
    switch (r && r.state) {
      case 'charging': return r.minutesToFull != null ? `Charging · ${hm(r.minutesToFull)} to full` : 'Charging';
      case 'discharging': return r.minutesLeft != null ? `On battery · ${hm(r.minutesLeft)} left` : 'On battery';
      case 'full': return 'Fully charged';
      case 'held': return 'Not charging';
      default: return '';
    }
  }
  /* the level colour (.st-card[data-lvl] in style.css): only worth a colour when it's running low on battery */
  const levelTone = (r) => !r || r.state !== 'discharging' || r.level == null ? '' : r.level <= 10 ? 'bad' : r.level <= 20 ? 'warn' : '';

  /* the facts row: [{ k, label, value, note, tone }] — only what the system really reported */
  function facts(r) {
    const out = [];
    if (!r || !r.present) return out;
    if (r.healthPct != null) out.push({ k: 'health', label: 'Health', value: `${r.healthPct}%`, note: r.condition || '', tone: r.tone || '' });
    if (r.cycles != null) out.push({ k: 'cycles', label: 'Cycles', value: String(r.cycles), note: r.designCycles ? `of ${r.designCycles}` : '',
      tone: r.designCycles && r.cycles >= r.designCycles ? 'fair' : '' });
    if (r.tempC != null) out.push({ k: 'temp', label: 'Temp', value: `${Math.round(r.tempC)}°`, note: '', tone: r.tempC >= 42 ? 'bad' : r.tempC >= 38 ? 'fair' : '' });
    if (r.plugged && r.adapterW != null) out.push({ k: 'charger', label: 'Charger', value: `${r.adapterW} W`, note: '', tone: '' });
    return out;
  }

  /* the hover text: everything, in words */
  function tooltip(r) {
    if (!r || !r.present) return '';
    const n = (v) => Number(v).toLocaleString('en-US');
    const what = { charging: 'charging', discharging: 'on battery', full: 'fully charged',
      held: 'plugged in, not charging (macOS Optimized Charging or a charge limit is holding it to slow battery aging)' }[r.state] || '';
    const lines = [`Battery ${r.level != null ? r.level + '%' : ''}${what ? ': ' + what : ''}`];
    if (r.minutesToFull != null) lines.push(`Full in ${hm(r.minutesToFull)}`);
    if (r.minutesLeft != null) lines.push(`About ${hm(r.minutesLeft)} left`);
    if (r.healthPct != null) {
      const caps = r.maxCapacity && r.designCapacity ? ` (holds ${n(r.maxCapacity)} ${r.unit || 'mAh'}; ${n(r.designCapacity)} when new)` : '';
      lines.push(`Maximum capacity: ${r.healthPct}% of new${caps}${r.condition ? ' · ' + r.condition : ''}`);
    }
    if (r.cycles != null) lines.push(`Cycle count: ${r.cycles}${r.designCycles ? ` of the ${r.designCycles} it's rated for` : ''}`);
    if (r.tempC != null) lines.push(`Temperature: ${r.tempC.toFixed(1)} °C`);
    if (r.plugged && (r.adapterName || r.adapterW != null)) lines.push(`Charger: ${[r.adapterName, r.adapterW != null ? `${r.adapterW} W` : ''].filter(Boolean).join(', ')}`);
    if (r.powerW) lines.push(r.powerW > 0 ? `Charging at ${r.powerW} W` : `Using ${Math.abs(r.powerW)} W`);
    return lines.join('\n');
  }
  window.notchBatteryView = { hm, stateText, levelTone, facts, tooltip };

  /* ---------- the card ---------- */
  if (typeof document === 'undefined' || typeof api === 'undefined' || !api.batteryHealth) return;
  const tab = $('#tab-system');
  if (!tab) return;
  const icon = (plug) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2"/>' + (plug ? '<path d="M11.5 9 9 12h3.5L11 15"/>' : '') + '</svg>';
  const card = document.createElement('div');
  card.className = 'st-card'; card.id = 'stBatt'; card.hidden = true;
  card.innerHTML = `<div class="st-h"><span class="bh-ic"></span>Battery<b id="bhLvl">–</b><span id="bhState"></span></div>
    <div class="bh-bar"><i></i></div><div class="bh-facts"></div>`;
  tab.insertBefore(card, $('#stDetail'));   // under the fan / top apps strip; the detail view hides it (batteryhealth.css)
  const lvlEl = card.querySelector('#bhLvl'), stateEl = card.querySelector('#bhState'), factsEl = card.querySelector('.bh-facts');
  const iconEl = card.querySelector('.bh-ic'), bar = card.querySelector('.bh-bar');
  let lastIcon = null;

  function render(r) {
    if (r == null) return;   // couldn't read this time: keep what's showing
    if (!r.present) { card.hidden = true; return; }   // a desktop: no card at all
    card.hidden = false;
    card.dataset.state = r.state || '';
    card.dataset.lvl = levelTone(r);
    const plug = r.state !== 'discharging';
    if (plug !== lastIcon) { iconEl.innerHTML = icon(plug); lastIcon = plug; }
    lvlEl.textContent = r.level != null ? `${r.level}%` : '–';
    stateEl.textContent = stateText(r);
    bar.style.setProperty('--lvl', r.level != null ? Math.max(0.02, r.level / 100) : 0);
    factsEl.replaceChildren(...facts(r).map((f) => {
      const s = document.createElement('span');
      s.className = 'bh-f'; s.dataset.k = f.k;
      if (f.tone) s.dataset.tone = f.tone;
      const b = document.createElement('b'); b.textContent = f.value;
      s.append(f.label + ' ', b);
      if (f.note) { const e = document.createElement('em'); e.textContent = f.note; s.append(' ', e); }
      return s;
    }));
    // too long for the strip (a long condition like "Service Recommended", a narrow notch): drop facts from the end
    // (charger, then temperature) rather than cutting one in half; the tooltip still has everything
    const shownFacts = [...factsEl.children];
    for (let i = shownFacts.length - 1; i > 0 && factsEl.scrollWidth > factsEl.clientWidth; i--) shownFacts[i].hidden = true;
    card.title = tooltip(r);
    if (typeof fitToContent === 'function') requestAnimationFrame(fitToContent);
  }

  let timer = 0, seq = 0;
  const shown = () => isOpen && tab.classList.contains('on');
  async function refresh() {
    const s = ++seq;
    const r = await api.batteryHealth.read().catch(() => null);
    if (s === seq) render(r);
  }
  function update() {
    const on = shown();
    if (on && !timer) { refresh(); timer = setInterval(refresh, 30e3); }
    else if (!on && timer) { clearInterval(timer); timer = 0; }
  }
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTimeout(update)));
  new MutationObserver(update).observe(notch, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(update).observe(tab, { attributes: true, attributeFilter: ['class'] });
  // plugged in / out while the tab is showing: the state changes now, not in up to 30 s
  if (api.onPlugged) api.onPlugged(() => { if (timer) setTimeout(refresh, 1500); });
  update();
})();
