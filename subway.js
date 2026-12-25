// Subway train sounds, made in the browser (no sound file needed).
// window.subway.start() fades in; window.subway.stop() fades out.
(() => {
  const VOLUME = 0.6;
  let ctx = null;
  let master = null;
  let running = false;
  let timers = [];
  let nodes = [];

  function noiseBuffer(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w;
    }
    return buf;
  }

  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    ctx._brown = noiseBuffer(3, true);
    ctx._white = noiseBuffer(1, false);
  }

  // Low steady rumble of the train, gently swelling
  function rumble() {
    const src = ctx.createBufferSource();
    src.buffer = ctx._brown; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260;
    const g = ctx.createGain(); g.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.15;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.15;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(lp).connect(g).connect(master);

    // airy hiss of the tunnel
    const hiss = ctx.createBufferSource();
    hiss.buffer = ctx._white; hiss.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1400; bp.Q.value = 0.6;
    const hg = ctx.createGain(); hg.gain.value = 0.035;
    hiss.connect(bp).connect(hg).connect(master);

    src.start(); hiss.start(); lfo.start();
    nodes.push(src, hiss, lfo);
  }

  // One wheel "clack" over a rail joint
  function clack(t, loud = 1) {
    const n = ctx.createBufferSource(); n.buffer = ctx._white;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 700 + Math.random() * 300; bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35 * loud, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    n.connect(bp).connect(g).connect(master);
    n.start(t, Math.random() * 0.5, 0.12);

    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.4 * loud, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(og).connect(master);
    o.start(t); o.stop(t + 0.16);
  }

  // "clack-clack ... clack-clack" as the wheels roll by
  function clacks() {
    let next = ctx.currentTime + 0.3;
    const tick = () => {
      while (next < ctx.currentTime + 0.5) {
        clack(next, 1);
        clack(next + 0.13, 0.8);
        next += 0.62 + Math.random() * 0.06;
      }
    };
    tick();
    timers.push(setInterval(tick, 150));
  }

  // Brakes squealing now and then
  function squeal() {
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = "triangle";
    o.frequency.setValueAtTime(2600, t);
    o.frequency.linearRampToValueAtTime(2350, t + 2.2);
    const vib = ctx.createOscillator(); vib.frequency.value = 7;
    const vg = ctx.createGain(); vg.gain.value = 25;
    vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.03, t + 0.4);
    g.gain.linearRampToValueAtTime(0.02, t + 1.6);
    g.gain.linearRampToValueAtTime(0.0001, t + 2.4);
    o.connect(g).connect(master);
    o.start(t); vib.start(t); o.stop(t + 2.5); vib.stop(t + 2.5);
  }

  // Door beeps: beep beep beep
  function doorBeeps() {
    const t0 = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * 0.32;
      const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = 1180;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.01);
      g.gain.setValueAtTime(0.04, t + 0.17);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.19);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.2);
    }
  }

  function start() {
    if (running) return;
    running = true;
    if (!ctx) setup();
    ctx.resume().catch(() => {});
    rumble();
    clacks();
    timers.push(setTimeout(squeal, 6000));
    timers.push(setInterval(squeal, 19000));
    timers.push(setInterval(doorBeeps, 27000));
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(VOLUME, t + 1.5);
  }

  function stop() {
    if (!running) return;
    running = false;
    timers.forEach((id) => { clearInterval(id); clearTimeout(id); });
    timers = [];
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 0.6);
    const old = nodes; nodes = [];
    setTimeout(() => old.forEach((n) => { try { n.stop(); } catch {} }), 700);
  }

  window.subway = { start, stop };

  // "Duh duh duhhh!" suspense stab: two short hits, then a long low one
  function suspense() {
    if (!ctx) setup();
    ctx.resume().catch(() => {});
    const out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
    const hit = (t, len, notes) => {
      notes.forEach((f) => {
        [-6, 6].forEach((cents) => {   // two slightly detuned saws = brassy
          const o = ctx.createOscillator();
          o.type = "sawtooth";
          o.frequency.value = f;
          o.detune.value = cents;
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(2200, t);
          lp.frequency.exponentialRampToValueAtTime(500, t + len);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
          g.gain.setValueAtTime(0.09, t + len * 0.6);
          g.gain.exponentialRampToValueAtTime(0.0001, t + len);
          o.connect(lp).connect(g).connect(out);
          o.start(t);
          o.stop(t + len + 0.05);
        });
      });
      // timpani boom under each hit
      const b = ctx.createOscillator();
      b.type = "sine";
      b.frequency.setValueAtTime(110, t);
      b.frequency.exponentialRampToValueAtTime(45, t + 0.5);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.6, t + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1.2, len));
      b.connect(bg).connect(out);
      b.start(t);
      b.stop(t + 1.3);
    };
    const t = ctx.currentTime + 0.05;
    hit(t, 0.28, [146.8, 220.0, 293.7]);          // duh  (D minor)
    hit(t + 0.42, 0.28, [155.6, 233.1, 311.1]);   // duh  (E flat)
    hit(t + 0.84, 1.7, [123.5, 185.0, 246.9]);    // duhhh (low B)
  }
  window.sfx = { suspense };
})();
