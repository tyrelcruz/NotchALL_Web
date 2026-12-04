/* Demo mode (index.html?demo=1): the setup assistant (onboarding.html) shows the real notch, this page with its real
   app.js and style.css, in a frame. A frame gets no preload, so this stands in for window.notchAPI: nothing reaches the
   system, every call resolves to nothing, and the assistant plays the notch with postMessage:
     { t: 'settings', info }      what settings:get would return (also sent again on every change)
     { t: 'wall', url }           the desktop behind the notch (Glass bends it)
     { t: 'song', track }         the song "playing" ({ title, artist, artwork, duration, position, playing }) or null
     { t: 'open', tab } / { t: 'close' } / { t: 'tab', tab }
     { t: 'event', name, value }  any push from main: 'onBt', 'onHud', 'onPlugged', 'activity.onShow', 'privacy.onState'…
     { t: 'assets', photo, sound }  a picture for files "received" (Shelf, AirDrop) and the share light's sound file
     { t: 'agents', res }         the Agents tab's sessions (what main › agents:list returns)
   The share light (FX.level / FX.pulse) goes up to the assistant as { t: 'fx', cmd }, which plays it in fx.html, also
   in demo mode (this file is loaded there too). In the real windows the preload has already set window.notchAPI, so
   this does nothing there. */
(function () {
  const q = new URLSearchParams(location.search);
  if (window.notchAPI || q.get('demo') !== '1') return;
  document.documentElement.classList.add('demo');
  // drawn smaller in the assistant: zoom keeps the text sharp (a scaled frame would blur it)
  const zoom = +q.get('zoom'); if (zoom > 0 && zoom !== 1) document.documentElement.style.zoom = zoom;
  const listeners = {};
  const listen = (name) => (fn) => { (listeners[name] = listeners[name] || []).push(fn); };
  const emit = (name, v) => (listeners[name] || []).forEach((fn) => { try { fn(v); } catch (e) { console.error('[demo]', name, e); } });
  let info = null, ready = null, track = null, wall = null, photo = null, gotSound = null, agents = { sessions: [], today: null };
  const sound = new Promise((r) => { gotSound = r; setTimeout(() => r(null), 5000); });   // none: the synthesized sound
  const up = (m) => window.parent.postMessage(m, '*');
  const settingsReady = new Promise((r) => { ready = r; });
  const LISTS = /\.(list|recent|known)$/;
  const fixed = {
    platform: q.get('platform') || 'darwin',
    'settings.get': () => settingsReady.then(() => info),
    'media.get': () => Promise.resolve(track ? { ...track, posAt: Date.now() } : null),
    'media.lyrics': () => Promise.resolve({ none: true }),
    'glass.backdrop': () => Promise.resolve(q.get('platform') === 'linux' ? null : wall),   // Linux: a tint, as in main.js › glassBackdrop
    'glass.live': undefined, 'glass.source': undefined,   // no live frames: the still above is enough
    'privacy.discordLogo': undefined, 'privacy.appIcon': undefined,
    'privacy.state': () => Promise.resolve({ mic: false, cam: false, call: { on: false } }),
    'downloads.state': () => Promise.resolve({ active: false, items: [], recent: [] }),
    'shelf.pathOf': () => '',
    'shelf.info': (paths) => Promise.resolve((paths || []).map((p) => ({ path: p, name: String(p).split('/').pop(), exists: true, thumb: !!photo, icon: photo, size: 2.4e6 }))),
    'fx.level': (v) => up({ t: 'fx', cmd: { t: 'level', v } }),
    'fx.pulse': (v) => up({ t: 'fx', cmd: { t: 'pulse', v } }),
    'fx.sound': () => sound,
    'notes.state': () => Promise.resolve({ recording: false }),
    agents: () => Promise.resolve(agents),
    // Dev Ports: a typical afternoon (made up)
    'ports.list': (all) => Promise.resolve({ others: 4, ports: [
      { key: '101:3000', port: 3000, addr: '::1', pid: 101, proc: 'node', cmd: 'node node_modules/.bin/next dev', label: 'next', cwd: '/Users/demo/code/shop', project: 'shop', secs: 5400, web: true, dev: true },
      { key: '102:5173', port: 5173, addr: '::1', pid: 102, proc: 'node', cmd: 'node node_modules/.bin/vite', label: 'vite', cwd: '/Users/demo/code/dashboard', project: 'dashboard', secs: 720, web: true, dev: true },
      { key: '103:8000', port: 8000, addr: '127.0.0.1', pid: 103, proc: 'Python', cmd: 'python manage.py runserver', label: 'django', cwd: '/Users/demo/code/api', project: 'api', secs: 86000, web: true, dev: true },
      { key: '104:5432', port: 5432, addr: '127.0.0.1', pid: 104, proc: 'postgres', cmd: 'postgres -D /opt/homebrew/var/postgresql@16', label: 'postgres', cwd: null, project: null, secs: 400000, web: false, dev: true },
      { key: '105:6379', port: 6379, addr: '0.0.0.0', pid: 105, proc: 'com.docker.backend', cmd: 'com.docker.backend', label: 'docker', cwd: null, project: null, secs: 9000, web: false, dev: true },
      ...(all ? [{ key: '506:7000', port: 7000, addr: '0.0.0.0', pid: 506, proc: 'ControlCenter', cmd: 'ControlCenter', label: 'ControlCenter', cwd: null, project: null, secs: 274883, web: false, dev: false }] : []),
    ] }),
  };
  function node(path) {
    return new Proxy(function () {}, {
      get(_, k) {
        if (typeof k === 'symbol' || k === 'then') return undefined;
        const p = path ? path + '.' + k : String(k);
        if (p in fixed) return fixed[p];
        if (/^on[A-Z]/.test(k)) return listen(p);
        return node(p);
      },
      apply() { return Promise.resolve(LISTS.test(path) ? [] : null); },
    });
  }
  window.notchAPI = node('');

  addEventListener('message', (e) => {
    if (e.source !== window.parent) return;
    const m = e.data || {};
    try {
      if (m.t === 'settings') { info = m.info; ready(); emit('settings.onChanged', info); }
      else if (m.t === 'wall') {
        // a fixed layer behind everything (the page itself has no height: all of it is positioned)
        wall = m.url;
        let w = document.getElementById('demoWall');
        if (!w) { w = document.createElement('div'); w.id = 'demoWall'; w.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;background-size:100% 100%'; document.body.prepend(w); }
        w.style.backgroundImage = `url("${m.url}")`;
      }
      else if (m.t === 'song') { track = m.track || null; pollMedia(); }
      else if (m.t === 'open') { if (!isOpen) setOpen(true); if (m.tab) showTab(m.tab); }
      else if (m.t === 'tab') showTab(m.tab);
      else if (m.t === 'close') { if (isOpen) setOpen(false); }
      else if (m.t === 'event') emit(m.name, m.value);
      else if (m.t === 'agents') { agents = m.res; pollAgents(); }
      else if (m.t === 'assets') { if (m.photo) photo = m.photo; if (m.sound) gotSound(m.sound); }
    } catch (err) { console.error('[demo]', m.t, err); }
  });
})();
