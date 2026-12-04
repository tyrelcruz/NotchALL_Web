/* Handshake sound for proximity sharing.
   Plays src/assets/Airdrop_sfx.mp3 when the light bursts (fx-host.js → NotchSound.play()).
   The file is preloaded with the overlay page so the first burst isn't late. If it can't be loaded or played,
   the synthesized sound below is used instead. Synthesized fallback, timed to the light burst in fx.js:
     thump   a soft low pulse as the light collapses              (0.00 s)
     whoosh  airy filtered noise sweeping upward as the globe opens (0.02 s)
     chime   a bright, bell-like chord strummed upward              (0.06 s)
   all sent through a short generated reverb so it blooms and fades like the light. */
(() => {
  const ATTACK = 0.004;

  /* a decaying burst of noise used as a reverb impulse response (stereo, slightly different per side) */
  function impulse(ctx, seconds, decay) {
    const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return buf;
  }
  function noise(ctx, seconds) {
    const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  /* gain envelope: silent → peak after `attack` → exponential fall to silence over `decay` */
  function env(ctx, t, peak, attack, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }

  /* schedule the whole sound at time t0 on ctx, into dest */
  function handshake(ctx, dest, t0 = ctx.currentTime + 0.01, volume = 1) {
    const master = ctx.createGain(); master.gain.value = 0.85 * volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.25;
    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 2.4, 3.2);
    const wet = ctx.createGain(); wet.gain.value = 0.34;
    master.connect(comp); master.connect(verb); verb.connect(wet); wet.connect(comp); comp.connect(dest);

    // thump: a sine falling in pitch, felt more than heard
    const th = ctx.createOscillator(); th.type = 'sine';
    th.frequency.setValueAtTime(130, t0); th.frequency.exponentialRampToValueAtTime(46, t0 + 0.32);
    const thG = env(ctx, t0, 0.55, 0.008, 0.42);
    th.connect(thG); thG.connect(master); th.start(t0); th.stop(t0 + 0.6);

    // whoosh: noise through a band-pass whose centre sweeps upward as the globe opens
    const nz = ctx.createBufferSource(); nz.buffer = noise(ctx, 1.2);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(700, t0 + 0.02); bp.frequency.exponentialRampToValueAtTime(5200, t0 + 0.55);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    const nzG = env(ctx, t0 + 0.02, 0.16, 0.05, 0.75);
    nz.connect(bp); bp.connect(hp); hp.connect(nzG); nzG.connect(master); nz.start(t0 + 0.02); nz.stop(t0 + 1.2);

    // chime: E major add9, strummed upward. Each note = two slightly detuned sines + a quiet bell overtone.
    const notes = [1318.5, 1661.2, 1975.5, 2489.0, 2637.0];   // E6 G#6 B6 D#7 E7
    notes.forEach((f, i) => {
      const t = t0 + 0.06 + i * 0.035, peak = 0.085 / (1 + i * 0.22), decay = 1.5 - i * 0.12;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const g = env(ctx, t, peak, ATTACK, decay);
      if (pan) { pan.pan.value = (i - 2) * 0.18; g.connect(pan); pan.connect(master); } else g.connect(master);
      for (const [mult, amt] of [[1, 1], [1.0035, 0.7], [2.76, 0.12]]) {     // fundamental, chorus, bell partial
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mult;
        const og = ctx.createGain(); og.gain.value = amt;
        o.connect(og); og.connect(g); o.start(t); o.stop(t + ATTACK + decay + 0.05);
      }
    });
    return t0 + 3.2;   // when the tail has fully faded (including reverb)
  }

  /* ---- the sound file (src/assets/Airdrop_sfx.mp3), decoded with Web Audio ----
     It is analysed once so the light can follow it:
       onset  first audible moment (the file opens with silence, which is skipped)
       hit    where the build-up reaches full volume: the light bursts here
       end    where the tail has faded out: the burst is stretched to end with it
       env    its loudness every 10 ms, so the light can pulse with the sound */
  const FRAME = 0.01;
  let live = null, file = null, fileState = 'loading', current = null;
  const ctxOf = () => live || (live = new (window.AudioContext || window.webkitAudioContext)());

  function analyse(buf) {
    const hop = Math.round(buf.sampleRate * FRAME), n = Math.floor(buf.length / hop);
    const chans = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (const d of chans) for (let j = i * hop, e = j + hop; j < e; j++) sum += d[j] * d[j];
      raw[i] = Math.sqrt(sum / (hop * chans.length));
    }
    const env = raw.map((_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { s += raw[j]; k++; } return s / k; });
    let max = 0; for (const v of env) max = Math.max(max, v);
    const onsetI = Math.max(0, env.findIndex((v) => v > max * 0.006));    // above -44 dB
    const hitI = Math.max(onsetI + 1, env.findIndex((v) => v >= max * 0.75)); // within ~2.5 dB of the loudest: the build has arrived
    let endI = n - 1; while (endI > hitI && env[endI] < max * 0.01) endI--;  // tail fades below -40 dB
    for (let i = 0; i < n; i++) env[i] /= max || 1;
    return { onset: onsetI * FRAME, hit: hitI * FRAME, end: (endI + 1) * FRAME, env };
  }
  const ready = (async () => {
    try {
      const bytes = window.notchAPI && window.notchAPI.fx && window.notchAPI.fx.sound ? await window.notchAPI.fx.sound() : null;
      if (!bytes || !bytes.byteLength) throw new Error('file not found');
      const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const buf = await ctxOf().decodeAudioData(ab);
      file = { buf, ...analyse(buf) };
      fileState = 'ready';
      console.log(`[fx] sound: starts ${file.onset.toFixed(2)}s, hits ${file.hit.toFixed(2)}s, fades out by ${file.end.toFixed(2)}s`);
    } catch (e) { fileState = 'failed'; console.log('[fx] sound file unavailable (' + e.message + '), using the synthesized sound'); }
  })();   // settles once the file is decoded (or failed)

  /* start the file and return a clock: which second of the file is coming out of the speakers right now */
  function playFile(volume) {
    const ctx = ctxOf();
    if (ctx.state === 'suspended') ctx.resume();
    if (current) { try { current.stop(); } catch {} }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = file.buf; g.gain.value = Math.min(1, Math.max(0, volume));
    src.connect(g); g.connect(ctx.destination);
    const when = ctx.currentTime + 0.03;
    src.start(when, file.onset);
    current = src;
    // when will `when` actually be heard? getOutputTimestamp already includes the output latency
    const ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null;
    const heardAt = ts && ts.contextTime > 0
      ? ts.performanceTime + (when - ts.contextTime) * 1000
      : performance.now() + (when - ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || 0)) * 1000;
    const env = file.env;
    return {
      onset: file.onset, hit: file.hit, end: file.end,
      clock: () => file.onset + (performance.now() - heardAt) / 1000,
      loudness: (pos) => { const i = Math.round(pos / FRAME); return i >= 0 && i < env.length ? env[i] : 0; }
    };
  }
  function synth(volume) {
    try {
      const ctx = ctxOf();
      if (ctx.state === 'suspended') ctx.resume();
      handshake(ctx, ctx.destination, ctx.currentTime + 0.01, volume);
    } catch (e) { console.log('[fx] sound failed: ' + e.message); }
  }
  window.NotchSound = {
    /* play now. With the sound file: returns its clock + timeline so the light can follow it.
       Without it (still loading / failed): plays the synthesized sound, which is timed to an immediate burst, and returns null. */
    play(volume = 1) {
      if (fileState === 'ready') { try { return playFile(volume); } catch (e) { console.log('[fx] sound file failed to play: ' + e.message); } }
      synth(volume);
      return null;
    },
    /* resolves when the file has loaded or failed, or after maxMs: wait on it before play() so the first burst
       uses the file, not the synthesized fallback (the overlay window is made on demand, right before its first burst) */
    whenReady(maxMs = 1500) { return Promise.race([ready, new Promise((r) => setTimeout(r, maxMs))]); },
    get fileState() { return fileState; },
    get timeline() { return file && { onset: file.onset, hit: file.hit, end: file.end }; },
    /* test hook: render the sound offline and return { sampleRate, left, right } */
    async render(seconds = 3.2) {
      const ctx = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100);
      handshake(ctx, ctx.destination, 0.01);
      const buf = await ctx.startRendering();
      return { sampleRate: buf.sampleRate, left: Array.from(buf.getChannelData(0)), right: Array.from(buf.getChannelData(1)) };
    }
  };
})();
