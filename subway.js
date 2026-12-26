// Subway train sounds + horror "duh duh duhhh", made in the browser (no sound files).
//   window.subway.start({ calm })  fade the train in (calm = gentle, no build-up)
//   window.subway.stop()           fade it out
//   window.sfx.suspense()          horror sting; returns how long it lasts (ms)
// The train gets more chaotic the longer it has played in total (CHAOS_SECONDS).
(() => {
  const VOLUME = 0.6;
  // train-only mute (other sound effects don't go through this)
  let muted = localStorage.getItem("trainMuted") === "1";
  const trainVolume = () => (muted ? 0 : calm ? VOLUME * 0.5 : VOLUME);
  const CHAOS_SECONDS = 180; // train time until it's at full chaos
  let ctx = null;
  let master = null;
  let running = false;
  let calm = false;
  let timers = [];
  let nodes = [];
  let played = 0;      // seconds of train so far (adds up across pages)
  let lastTick = 0;
  let rumbleFilter = null, rumbleGain = null, hissGain = null;

  const rand = (a, b) => a + Math.random() * (b - a);
  // 0 = calm train ... 1 = total chaos
  const chaos = () => (calm ? 0 : Math.min(1, played / CHAOS_SECONDS));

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

  // simple fake reverb: noise that fades out
  function reverbBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    return buf;
  }

  function setup() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    ctx._brown = noiseBuffer(3, true);
    ctx._white = noiseBuffer(1, false);
    ctx._verb = reverbBuffer(3.5);
  }

  // ----- Train -----
  function rumble() {
    const src = ctx.createBufferSource();
    src.buffer = ctx._brown; src.loop = true;
    rumbleFilter = ctx.createBiquadFilter(); rumbleFilter.type = "lowpass"; rumbleFilter.frequency.value = 260;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.15;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.15;
    lfo.connect(lfoGain).connect(rumbleGain.gain);
    src.connect(rumbleFilter).connect(rumbleGain).connect(master);

    const hiss = ctx.createBufferSource();
    hiss.buffer = ctx._white; hiss.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1400; bp.Q.value = 0.6;
    hissGain = ctx.createGain(); hissGain.gain.value = 0.035;
    hiss.connect(bp).connect(hissGain).connect(master);

    src.start(); hiss.start(); lfo.start();
    nodes.push(src, hiss, lfo);
  }

  // One wheel "clack" over a rail joint
  function clack(t, loud = 1) {
    const n = ctx.createBufferSource(); n.buffer = ctx._white;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = rand(700, 1000) + chaos() * 600; bp.Q.value = 1.2;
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

  // "clack-clack" ... gets faster and sloppier with chaos
  function clacks() {
    let next = ctx.currentTime + 0.3;
    const tick = () => {
      while (next < ctx.currentTime + 0.5) {
        const c = chaos();
        const loud = 1 + c * 0.6;
        clack(next, loud);
        clack(next + 0.13 - c * 0.04, 0.8 * loud);
        if (c > 0.5 && Math.random() < c - 0.4) clack(next + rand(0.2, 0.3), 0.6 * loud); // extra rattles
        next += 0.62 - c * 0.32 + rand(0, 0.06 + c * 0.15);
      }
    };
    tick();
    timers.push(setInterval(tick, 120));
  }

  function squeal() {
    const c = chaos();
    const t = ctx.currentTime;
    const len = 2.2 + c * 1.5;
    const o = ctx.createOscillator(); o.type = c > 0.5 ? "sawtooth" : "triangle";
    const f = rand(2300, 2700) + c * 900;
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(f - rand(150, 400 + c * 800), t + len);
    const vib = ctx.createOscillator(); vib.frequency.value = 7 + c * 9;
    const vg = ctx.createGain(); vg.gain.value = 25 + c * 120;
    vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    const peak = 0.03 + c * 0.04;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.4);
    g.gain.linearRampToValueAtTime(peak * 0.7, t + len - 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(master);
    o.start(t); vib.start(t); o.stop(t + len + 0.1); vib.stop(t + len + 0.1);
  }

  function doorBeeps() {
    const c = chaos();
    const t0 = ctx.currentTime;
    const count = 3 + Math.round(c * 5);
    for (let i = 0; i < count; i++) {
      const t = t0 + i * (0.32 - c * 0.16);
      const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = 1180;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.01);
      g.gain.setValueAtTime(0.04, t + 0.12);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.15);
    }
  }

  // Train horn, only once things get wild
  function horn() {
    const c = chaos();
    const t = ctx.currentTime;
    const len = rand(0.6, 1.4);
    [311, 370, 466].forEach((f) => {
      const o = ctx.createOscillator(); o.type = "sawtooth";
      o.frequency.setValueAtTime(f * rand(0.97, 1.0), t);
      o.frequency.linearRampToValueAtTime(f * rand(0.9, 0.97), t + len); // passing-by drop
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.03 + c * 0.03, t + 0.05);
      g.gain.setValueAtTime(0.03 + c * 0.03, t + len - 0.1);
      g.gain.linearRampToValueAtTime(0.0001, t + len);
      o.connect(lp).connect(g).connect(master);
      o.start(t); o.stop(t + len + 0.05);
    });
  }

  // Each sound reschedules itself; waits get shorter as chaos grows
  function every(fn, calmWait, wildWait, firstWait, minChaos = 0) {
    const run = (wait) => {
      timers.push(setTimeout(() => {
        if (!running) return;
        if (chaos() >= minChaos) fn();
        const c = chaos();
        run((calmWait + (wildWait - calmWait) * c) * rand(0.7, 1.3));
      }, wait));
    };
    run(firstWait);
  }

  // Grow the chaos: count time, open up the rumble
  function growth() {
    lastTick = performance.now();
    timers.push(setInterval(() => {
      const now = performance.now();
      if (!calm) played += (now - lastTick) / 1000;
      lastTick = now;
      const c = chaos();
      const t = ctx.currentTime;
      rumbleFilter.frequency.setTargetAtTime(260 + c * 500, t, 0.5);
      rumbleGain.gain.setTargetAtTime(0.5 + c * 0.35, t, 0.5);
      hissGain.gain.setTargetAtTime(0.035 + c * 0.06, t, 0.5);
    }, 500));
  }

  function start(opts = {}) {
    calm = !!opts.calm;
    if (running) { // already going: just ease to the right loudness
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(trainVolume(), t + 1.5);
      return;
    }
    running = true;
    setup();
    ctx.resume().catch(() => {});
    rumble();
    clacks();
    growth();
    every(horn, 20000, 6000, 9000, 0.35);
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(trainVolume(), t + 1.5);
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

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem("trainMuted", muted ? "1" : "0"); } catch {}
    if (ctx && running) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(trainVolume(), t + 0.3);
    }
  }
  window.subway = { start, stop, setMuted, get muted() { return muted; }, get running() { return running; } };

  // ----- Horror sting: rising dread, DUH ... DUH ... DUHHHH, then a shriek -----
  function suspense() {
    setup();
    ctx.resume().catch(() => {});
    const out = ctx.createGain();
    out.gain.value = 0.7;
    const verb = ctx.createConvolver();
    verb.buffer = ctx._verb;
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    out.connect(ctx.destination);
    out.connect(verb).connect(wet).connect(ctx.destination);

    const t0 = ctx.currentTime + 0.05;

    // 1) dread: low dissonant drone + trembling strings swelling up
    [55, 58.27, 82.4].forEach((f) => { // A, B-flat (clash), E
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
      lp.frequency.setValueAtTime(150, t0); lp.frequency.linearRampToValueAtTime(900, t0 + 4.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.07, t0 + 1.2);
      g.gain.setValueAtTime(0.07, t0 + 4.0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.6);
      o.connect(lp).connect(g).connect(out);
      o.start(t0); o.stop(t0 + 5.7);
    });
    [440, 466.2].forEach((f) => { // tremolo strings, a half step apart
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
      const trem = ctx.createOscillator(); trem.frequency.value = 13;
      const tg = ctx.createGain(); tg.gain.value = 0.5;
      const g = ctx.createGain(); g.gain.value = 0;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(0.025, t0 + 1.0);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.8);
      trem.connect(tg).connect(g.gain);
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2500;
      o.connect(g).connect(lp).connect(env).connect(out);
      o.start(t0); trem.start(t0); o.stop(t0 + 4.9); trem.stop(t0 + 4.9);
    });

    // 2) the three hits: huge low boom + dissonant brass stab
    const hit = (t, len, notes, power) => {
      const b = ctx.createOscillator(); b.type = "sine";
      b.frequency.setValueAtTime(70, t); b.frequency.exponentialRampToValueAtTime(30, t + 1.2);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.9 * power, t + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(1.3, len));
      b.connect(bg).connect(out);
      b.start(t); b.stop(t + Math.max(1.4, len + 0.1));

      const n = ctx.createBufferSource(); n.buffer = ctx._white; // impact crack
      const nlp = ctx.createBiquadFilter(); nlp.type = "lowpass"; nlp.frequency.value = 1800;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.25 * power, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      n.connect(nlp).connect(ng).connect(out);
      n.start(t, 0, 0.3);

      notes.forEach((f) => {
        [-12, 0, 9].forEach((cents) => {
          const o = ctx.createOscillator(); o.type = "sawtooth";
          o.frequency.value = f; o.detune.value = cents;
          const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
          lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(350, t + len);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.05 * power, t + 0.015);
          g.gain.setValueAtTime(0.05 * power, t + len * 0.5);
          g.gain.exponentialRampToValueAtTime(0.0001, t + len);
          o.connect(lp).connect(g).connect(out);
          o.start(t); o.stop(t + len + 0.05);
        });
      });
    };
    const h = t0 + 1.4;
    hit(h,        0.45, [73.4, 77.8, 110],  0.9);   // DUH   (D + E-flat clash)
    hit(h + 0.75, 0.45, [69.3, 73.4, 103.8], 1.0);  // DUH   (lower)
    hit(h + 1.6,  2.6,  [55, 58.3, 77.8, 82.4], 1.2); // DUHHHH (deepest, longest)

    // 3) violin shriek sliding up at the end
    const s = ctx.createOscillator(); s.type = "sawtooth";
    s.frequency.setValueAtTime(1300, h + 1.7);
    s.frequency.exponentialRampToValueAtTime(3400, h + 3.4);
    const sv = ctx.createOscillator(); sv.frequency.value = 9;
    const svg = ctx.createGain(); svg.gain.value = 40;
    sv.connect(svg).connect(s.frequency);
    const sbp = ctx.createBiquadFilter(); sbp.type = "bandpass"; sbp.frequency.value = 2600; sbp.Q.value = 1.5;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, h + 1.7);
    sg.gain.exponentialRampToValueAtTime(0.05, h + 2.3);
    sg.gain.exponentialRampToValueAtTime(0.0001, h + 3.6);
    s.connect(sbp).connect(sg).connect(out);
    s.start(h + 1.7); sv.start(h + 1.7); s.stop(h + 3.7); sv.stop(h + 3.7);

    return 5200; // ms until the sting has mostly died away
  }
  // One brassy note for the jingles. bend = semitones to slide by the end.
  function note(out, t, freq, len, { type = "square", vol = 0.12, bend = 0, wah = false, vibrato = 0 } = {}) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (bend) o.frequency.exponentialRampToValueAtTime(freq * Math.pow(2, bend / 12), t + len);
    if (vibrato) {
      const v = ctx.createOscillator(); v.frequency.value = 5.5;
      const vg = ctx.createGain(); vg.gain.setValueAtTime(0, t);
      vg.gain.linearRampToValueAtTime(freq * vibrato, t + len);
      v.connect(vg).connect(o.frequency);
      v.start(t); v.stop(t + len + 0.05);
    }
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
    if (wah) { // trombone "wah": opens then closes
      lp.frequency.setValueAtTime(300, t);
      lp.frequency.linearRampToValueAtTime(1400, t + 0.12);
      lp.frequency.linearRampToValueAtTime(350, t + len);
      lp.Q.value = 6;
    } else lp.frequency.value = 3500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.setValueAtTime(vol, t + len * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.05);
  }
  function jingleOut() {
    setup();
    ctx.resume().catch(() => {});
    const out = ctx.createGain(); out.gain.value = 0.8;
    out.connect(ctx.destination);
    return out;
  }

  // Victory: "doo da doo doooo!" (returns length in ms)
  function victory() {
    const out = jingleOut();
    const t = ctx.currentTime + 0.05;
    const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5;
    [[0, C5, 0.18], [0.2, E5, 0.12], [0.34, G5, 0.18], [0.56, C6, 0.75]].forEach(([at, f, len]) => {
      note(out, t + at, f, len, { vol: 0.09 });
      note(out, t + at, f / 2, len, { type: "triangle", vol: 0.12 }); // fuller bottom
    });
    // little sparkle on the last note
    note(out, t + 0.56, C6 * 2, 0.5, { type: "sine", vol: 0.04 });
    return 1400;
  }

  // Sad trombone: "womp... wommmp"
  function womp() {
    const out = jingleOut();
    const t = ctx.currentTime + 0.05;
    const opts = { type: "sawtooth", vol: 0.13, wah: true };
    note(out, t, 233.1, 0.5, { ...opts, bend: -0.5 });                    // womp
    note(out, t + 0.6, 220.0, 1.3, { ...opts, bend: -1.5, vibrato: 0.03 }); // wommmp
    return 2000;
  }

  // iMessage-style "swoosh" when you send a text
  function sent() {
    const out = jingleOut(); out.gain.value = 0.5;
    const t = ctx.currentTime + 0.01;
    const n = ctx.createBufferSource(); n.buffer = ctx._white;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2;
    bp.frequency.setValueAtTime(600, t);
    bp.frequency.exponentialRampToValueAtTime(4500, t + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    n.connect(bp).connect(g).connect(out);
    n.start(t, 0, 0.3);
  }
  // soft two-note "ding-ding" when a text arrives
  function received() {
    const out = jingleOut(); out.gain.value = 0.5;
    const t = ctx.currentTime + 0.01;
    [[0, 1318.5], [0.11, 1760]].forEach(([at, f]) => {
      [[1, 0.12], [3, 0.02]].forEach(([mult, vol]) => {
        const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * mult;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + at);
        g.gain.exponentialRampToValueAtTime(vol, t + at + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.35);
        o.connect(g).connect(out);
        o.start(t + at); o.stop(t + at + 0.4);
      });
    });
  }

  // "We gotta go!": a clock ticking faster and faster, under a rising whoosh
  function rush() {
    const out = jingleOut(); out.gain.value = 0.6;
    const t0 = ctx.currentTime + 0.02;
    const LEN = 2.2;
    // ticks: gap shrinks from 0.22 s to 0.05 s
    let t = t0, gap = 0.22, hi = true;
    while (t < t0 + LEN) {
      const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = hi ? 2200 : 1700;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2000; bp.Q.value = 4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      o.connect(bp).connect(g).connect(out);
      o.start(t); o.stop(t + 0.04);
      hi = !hi;
      t += gap;
      gap = Math.max(0.05, gap * 0.88);
    }
    // whoosh: noise swelling up and rising in pitch
    const n = ctx.createBufferSource(); n.buffer = ctx._white; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t0);
    bp.frequency.exponentialRampToValueAtTime(3500, t0 + LEN);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.35, t0 + LEN - 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + LEN + 0.25);
    n.connect(bp).connect(g).connect(out);
    n.start(t0); n.stop(t0 + LEN + 0.3);
    // rising tone so it feels urgent
    const o = ctx.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(220, t0);
    o.frequency.exponentialRampToValueAtTime(880, t0 + LEN);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1200;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.05, t0 + LEN - 0.1);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + LEN + 0.15);
    o.connect(lp).connect(og).connect(out);
    o.start(t0); o.stop(t0 + LEN + 0.2);
  }

  window.sfx = { suspense, victory, womp, sent, received, rush };
})();
