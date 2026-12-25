// First page sounds, made in the browser (no sound files):
//   cardMusic.start()     fun Jingle Bells instrumental with sleigh bells, loops
//   cardMusic.blizzard()  adds howling blizzard wind on top
//   cardMusic.stop()      fades everything out
(() => {
  const MUSIC_VOLUME = 0.5;
  const WIND_VOLUME = 0.55;
  let MUSIC_NOW = MUSIC_VOLUME;
  const BPM = 150;
  const Q = 60 / BPM; // one beat, in seconds

  let ctx = null, musicOut = null, windOut = null;
  let timer = null, nextNoteTime = 0, noteIndex = 0, playing = false;
  let windNodes = [];

  const N = { C3: 130.8, D3: 146.8, F3: 174.6, G3: 196.0, G2: 98.0, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784.0 };
  // Jingle Bells chorus: [note, beats]
  const half = [
    ["E5",1],["E5",1],["E5",2], ["E5",1],["E5",1],["E5",2],
    ["E5",1],["G5",1],["C5",1.5],["D5",0.5], ["E5",4],
    ["F5",1],["F5",1],["F5",1.5],["F5",0.5], ["F5",1],["E5",1],["E5",1],["E5",0.5],["E5",0.5],
  ];
  const MELODY = [
    ...half, ["E5",1],["D5",1],["D5",1],["E5",1], ["D5",2],["G5",2],
    ...half, ["G5",1],["G5",1],["F5",1],["D5",1], ["C5",4],
  ];
  // bass + chord root for each 4-beat bar (16 bars)
  const BARS = ["C3","C3","C3","C3","F3","C3","G2","G2","C3","C3","C3","C3","F3","C3","G2","C3"];
  const LOOP_BEATS = 64;

  function setup() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    musicOut = ctx.createGain(); musicOut.gain.value = 0; musicOut.connect(ctx.destination);
    windOut = ctx.createGain(); windOut.gain.value = 0; windOut.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    ctx._noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = ctx._noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  // glockenspiel / bell tone
  function bell(t, f, len, vol) {
    [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(([mult, amt]) => {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amt, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len / mult + 0.3);
      o.connect(g).connect(musicOut);
      o.start(t); o.stop(t + len + 0.4);
    });
  }
  // sleigh bells "chhk"
  function sleigh(t, vol) {
    const n = ctx.createBufferSource(); n.buffer = ctx._noise;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 6500;
    const pk = ctx.createBiquadFilter(); pk.type = "peaking"; pk.frequency.value = 9000; pk.gain.value = 8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    n.connect(hp).connect(pk).connect(g).connect(musicOut);
    n.start(t, Math.random(), 0.2);
  }
  // soft plucky bass
  function bass(t, f, len) {
    const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(musicOut);
    o.start(t); o.stop(t + len + 0.05);
  }

  // Celebration song: "Deck the Halls" (fa la la la la!)
  Object.assign(N, { B4: 493.9, A5: 880.0, B5: 987.8, C6: 1046.5, A2: 110.0 });
  const deckLine = [
    ["G5",1.5],["F5",0.5],["E5",1],["D5",1], ["C5",1],["D5",1],["E5",1],["C5",1],
    ["D5",0.5],["E5",0.5],["F5",0.5],["D5",0.5],["E5",1.5],["D5",0.5], ["C5",1],["B4",1],["C5",2],
  ];
  const DECK = [
    ...deckLine, ...deckLine,
    ["D5",1.5],["E5",0.5],["F5",1],["D5",1], ["E5",1.5],["F5",0.5],["G5",1],["D5",1],
    ["E5",0.5],["F5",0.5],["G5",1],["A5",0.5],["B5",0.5],["C6",1], ["B5",1],["A5",1],["G5",2],
    ["G5",1.5],["F5",0.5],["E5",1],["D5",1], ["C5",1],["D5",1],["E5",1],["C5",1],
    ["A5",0.5],["A5",0.5],["A5",0.5],["A5",0.5],["G5",1.5],["F5",0.5], ["E5",1],["D5",1],["C5",2],
  ];
  const DECK_BARS = ["C3","C3","G2","C3","C3","C3","G2","C3","G2","C3","G2","G2","C3","F3","G2","C3"];

  // Build every event of one loop: [beat, fn]
  function makeEvents(melody, bars, beats) {
    const ev = [];
    let beat = 0;
    melody.forEach(([n, len]) => {
      ev.push([beat, (t) => bell(t, N[n], Math.max(0.5, len * Q), 0.16)]);
      beat += len;
    });
    for (let b = 0; b < beats; b++) {
      const root = N[bars[Math.floor(b / 4)]];
      ev.push([b, (t) => sleigh(t, b % 2 ? 0.05 : 0.09)]);        // shake on every beat
      ev.push([b + 0.5, (t) => sleigh(t, 0.035)]);                 // and in between
      if (b % 2 === 0) ev.push([b, (t) => bass(t, root, Q * 0.9)]);
      else ev.push([b, (t) => bass(t, root * 1.5, Q * 0.9)]);       // root, fifth, root, fifth
    }
    return ev.sort((a, b) => a[0] - b[0]);
  }
  const SONGS = {
    jingle: { events: makeEvents(MELODY, BARS, LOOP_BEATS), beats: LOOP_BEATS },
    deck: { events: makeEvents(DECK, DECK_BARS, 64), beats: 64 },
  };
  let song = SONGS.jingle;

  function schedule() {
    const EVENTS = song.events;
    while (nextNoteTime < ctx.currentTime + 0.25) {
      const [beat, fn] = EVENTS[noteIndex];
      fn(loopStart + beat * Q);
      noteIndex += 1;
      if (noteIndex >= EVENTS.length) { noteIndex = 0; loopStart += song.beats * Q; }
      nextNoteTime = loopStart + EVENTS[noteIndex][0] * Q;
    }
  }
  let loopStart = 0;

  function fade(gainNode, to, secs) {
    const t = ctx.currentTime;
    gainNode.gain.cancelScheduledValues(t);
    gainNode.gain.setValueAtTime(gainNode.gain.value, t);
    gainNode.gain.linearRampToValueAtTime(to, t + secs);
  }

  // name: "jingle" (first page) or "deck" (celebration). vol: loudness.
  function start(name = "jingle", vol = MUSIC_VOLUME) {
    setup();
    ctx.resume().catch(() => {});
    if (playing) return;
    playing = true;
    song = SONGS[name] || SONGS.jingle;
    MUSIC_NOW = vol;
    loopStart = ctx.currentTime + 0.1;
    noteIndex = 0;
    nextNoteTime = loopStart;
    schedule();
    timer = setInterval(schedule, 60);
    fade(musicOut, MUSIC_NOW, 0.5);
  }

  // Howling wind: noise through moving filters, with gusts
  function blizzard() {
    setup();
    if (windNodes.length) return;
    [[500, 0.9, 0.07], [1100, 1.6, 0.11], [260, 0.6, 0.05]].forEach(([freq, q, lfoRate]) => {
      const n = ctx.createBufferSource(); n.buffer = ctx._noise; n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = q * 3;
      const lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate;      // the "howl" sweep
      const lg = ctx.createGain(); lg.gain.value = freq * 0.6;
      lfo.connect(lg).connect(bp.frequency);
      const g = ctx.createGain(); g.gain.value = 0.35;
      const gust = ctx.createOscillator(); gust.frequency.value = lfoRate * 2.3; // gusts
      const gg = ctx.createGain(); gg.gain.value = 0.25;
      gust.connect(gg).connect(g.gain);
      n.connect(bp).connect(g).connect(windOut);
      n.start(); lfo.start(); gust.start();
      windNodes.push(n, lfo, gust);
    });
    fade(windOut, WIND_VOLUME, 1.2);
  }

  function stop() {
    if (!ctx) return;
    playing = false;
    clearInterval(timer);
    fade(musicOut, 0, 0.8);
    fade(windOut, 0, 1.0);
    const old = windNodes; windNodes = [];
    setTimeout(() => old.forEach((n) => { try { n.stop(); } catch {} }), 1100);
  }

  // Play a song, switching over if another one is already going
  function play(name, vol = MUSIC_VOLUME) {
    setup();
    if (!playing) return start(name, vol);
    ctx.resume().catch(() => {});
    if (song !== SONGS[name]) {
      song = SONGS[name] || SONGS.jingle;
      loopStart = ctx.currentTime + 0.1;
      noteIndex = 0;
      nextNoteTime = loopStart;
    }
    MUSIC_NOW = vol;
    fade(musicOut, vol, 0.5);
  }
  // celebration music, kept soft so the video can still be heard
  const celebrate = () => play("deck", 0.22);
  window.cardMusic = { start, play, blizzard, stop, celebrate };
})();
