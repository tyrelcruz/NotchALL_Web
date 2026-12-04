// Runs inside the overlay window: applies the commands the notch window sends through the main process,
// plays the handshake sound (the light follows it), and reports the blur strength back so the desktop blur follows the light.
const api = window.notchAPI.fx;
let received = 0;                                    // commands applied so far: lets main tell a finished light from one about to start
// commands run strictly in order; a burst first waits for the sound file to finish loading (see NotchSound.whenReady)
let chain = Promise.resolve();
api.onCmd((cmd) => { chain = chain.then(() => run(cmd)).catch((e) => console.log('[fx] command failed: ' + e.message)); });
async function run(cmd) {
  if (cmd.t === 'pulse' && window.NotchSound.fileState === 'loading') await window.NotchSound.whenReady();
  received++;
  if (cmd.t === 'level') window.NotchFX.level(cmd.v);
  else if (cmd.t === 'pulse') {
    // with the sound file, the light follows the sound (build → burst on the hit → fades with the tail)
    // sound: the volume from Settings (0 = silent: then the light runs on its own timing)
    const vol = cmd.sound == null ? 1 : +cmd.sound;
    const snd = cmd.v >= 0.5 && vol > 0 ? window.NotchSound.play(vol) : null;
    if (snd) window.NotchFX.pulseSynced(cmd.v, snd); else window.NotchFX.pulse(cmd.v);
  }
  else if (cmd.t === 'clear') window.NotchFX.clear();
}
api.onScene((img) => window.NotchFX.scene(img));
// the light is done: main hides the overlay now, so the next run starts hidden and gets a fresh screen still
window.NotchFX.onIdle = () => api.idle(received);
let lastVeil = -1;
window.NotchFX.onVeil = (v) => {
  if (Math.abs(v - lastVeil) < 0.004 && !(v === 0 && lastVeil !== 0)) return;   // only send real changes
  lastVeil = v;
  api.veil(v);
};
