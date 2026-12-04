// What the live notch does when a visitor clicks something that would reach the system in the real app. Each one tells
// the wrapper (tools/live/live.js), which plays what happens next. They are stringified into public/live/notch/live-api.js
// by sync.mjs and run inside the notch: keep each one self-contained (no outer variables).
export const overrides = {
  // Allow / Deny / Terminal on Claude's permission request (Agents tab)
  'agent.decide': (id, d) => { window.parent.postMessage({ t: 'live', what: 'decide', id, type: d && d.type }, '*'); return { ok: true }; },
  // a reply typed to Claude
  'agent.reply': (sid, text) => { window.parent.postMessage({ t: 'live', what: 'reply', text }, '*'); return { ok: true }; },
  // a button on a closed-notch card (Allow on an approval, Check now on a server…)
  'activity.act': (id, action) => { window.parent.postMessage({ t: 'live', what: 'act', id, action }, '*'); return { ok: true }; },
  // play / pause / next / previous
  'media.cmd': (cmd) => { window.parent.postMessage({ t: 'live', what: 'media', cmd }, '*'); return true; },
  'media.seek': (pos) => { window.parent.postMessage({ t: 'live', what: 'seek', pos }, '*'); return true; },
  // the Prompter's coach: Start plays an interview question and its answer, Stop ends it
  'coach.start': (mode) => { window.parent.postMessage({ t: 'live', what: 'coach-start', mode }, '*'); return { ok: true }; },
  'coach.stop': () => { window.parent.postMessage({ t: 'live', what: 'coach-stop' }, '*'); return true; },
  // links and files open nothing on a web page
  'shell.open': () => true,
  'shell.openPath': () => true,

  // ---- the Shelf with your own files ----
  // A file dropped on the notch: the app asks for its path (Electron's webUtils). A web page has none, so it gets a
  // made-up one on your Desktop, and the file itself is kept under it (window.__liveFiles: live.js reads it too).
  'sync:shelf.pathOf': (file) => {
    const R = window.__liveFiles || (window.__liveFiles = {});
    const p = '/Users/you/Desktop/' + file.name;
    if (R[p] && R[p].url) URL.revokeObjectURL(R[p].url);
    R[p] = { blob: file, name: file.name, url: URL.createObjectURL(file) };
    return p;
  },
  // its name, real size and, for a picture, the picture itself as the thumbnail; sample files keep their drawn icons
  'shelf.info': async (paths) => {
    const R = window.__liveFiles || {};
    const info = await OVR['base:shelf.info'](paths);
    return info.map((i) => {
      const f = R[i.path];
      if (!f) return i;
      const pic = /^image\/(png|jpe?g|gif|webp|bmp)$/.test(f.blob.type);
      return { ...i, exists: true, size: f.blob.size, thumb: pic, icon: pic ? f.url : i.icon };
    });
  },
  // right-click: main shows a native menu; here live.js draws it
  'shelf.menu': (path, exists) => { window.parent.postMessage({ t: 'live', what: 'menu', path, exists }, '*'); },
  // double-click
  'shelf.open': (path) => { window.parent.postMessage({ t: 'live', what: 'open', path }, '*'); return true; },
  // dragging a file out: macOS runs it for the app; here shelf.js › dragStart takes the drag first, so this rarely runs
  'shelf.drag': (path) => { window.parent.postMessage({ t: 'live', what: 'drag', path }, '*'); },
  'shelf.reveal': (path) => { window.parent.postMessage({ t: 'live', what: 'open', path }, '*'); return true; },
};
