// All sound is synthesised in the browser with Web Audio: there are no recordings.
// Each effect is modelled on the physical thing:
//  - struck objects (bell, coins, cups, metal) ring at their own inharmonic partials over a short contact click
//  - liquids are noise through a resonance that rises in pitch as the vessel fills
//  - motors are mains-frequency buzzes that sag under load and spin down
//  - textures (purr, thunder, rain on glass, vinyl) are generated sample by sample into buffers
// Everything plays through a small room reverb so it sits in one space.
Cafe.audio = (() => {
  const C = Cafe, rnd = C.rnd;
  const A = { on: true, onchange: null };
  let AC, master, sfx, room, amb = 'rain', ambNodes = null;
  const bufs = {}, inits = [];

  // ---------- building blocks ----------
  const now = () => AC.currentTime + .005;
  const mtof = m => 440 * 2 ** ((m - 69) / 12);
  function buf(sec, fill) { const n = Math.max(1, Math.floor(AC.sampleRate * sec)), b = AC.createBuffer(1, n, AC.sampleRate); fill(b.getChannelData(0), AC.sampleRate); return b; }
  function bq(type, f, Q = .7, g = 0) { const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; if (g) b.gain.value = g; return b; }
  function gain(v = 1) { const g = AC.createGain(); g.gain.value = v; return g; }
  function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
  function env(p, t, a, peak, dur, rel = 0) {
    p.setValueAtTime(.0001, t); p.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a);
    if (rel) p.setValueAtTime(Math.max(.0002, peak), t + Math.max(a, dur - rel));
    p.exponentialRampToValueAtTime(.0001, t + dur);
  }
  function src(b, loop = false) { const s = AC.createBufferSource(); s.buffer = b; s.loop = loop; return s; }
  const offset = (b, dur) => Math.max(0, rnd(0, b.duration - dur - .05));
  // filtered noise burst; filters are [freq, type, Q, gainDb]
  function burst(t, dur, peak, filters, o = {}) {
    const b = o.buf || bufs.white, s = src(b), g = gain(0);
    const fs = filters.map(([f, type, q, gn]) => bq(type, f, q ?? .7, gn || 0));
    chain(s, ...fs, g, o.dest || sfx); env(g.gain, t, o.a ?? .002, peak, dur, o.rel || 0);
    s.start(t, offset(b, dur)); s.stop(t + dur + .05);
    return { s, g, fs };
  }
  // one sine partial, optionally gliding
  function tone(f, t, dur, peak, o = {}) {
    const s = AC.createOscillator(), g = gain(0); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
    chain(s, g, o.dest || sfx); env(g.gain, t, o.a ?? .002, peak, dur, o.rel || 0);
    s.start(t); s.stop(t + dur + .05); return s;
  }
  // a struck object: [freq, decay, amp] partials plus a contact click
  function strike(t, partials, amp = 1, click = .15, dest) {
    partials.forEach(([f, d, a]) => tone(f * rnd(.996, 1.004), t, d, a * amp, { a: .0008, dest }));
    if (click) burst(t, .01, click * amp, [[3500, 'highpass']], { a: .0005, dest });
  }
  function impulse(sec, decay, smooth = .35) {
    return buf(sec, d => { let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * smooth; d[i] = lp * Math.pow(1 - i / d.length, decay); } });
  }
  function satCurve(k) { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } return c; }

  // ---------- set-up ----------
  A.ensure = () => {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return true; }
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
    master = gain(A.on ? 1 : 0);
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .005; comp.release.value = .2;
    chain(master, comp, AC.destination);
    room = AC.createConvolver(); room.buffer = impulse(.8, 3.2); chain(room, gain(.5), master);
    sfx = gain(.9); sfx.connect(master); chain(sfx, gain(.22), room);
    bufs.white = buf(6, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    bufs.pink = buf(6, d => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1;
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; } });
    bufs.brown = buf(6, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    // vinyl: faint surface hiss with pops of different sizes
    bufs.crackle = buf(5, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .006;
      for (let k = 0; k < 110; k++) { const p = Math.random() * d.length | 0, a = rnd(.08, .9) * (Math.random() < .5 ? -1 : 1), len = sr * rnd(.0004, .003) | 0;
        for (let j = 0; j < len && p + j < d.length; j++) d[p + j] += a * Math.exp(-j / (len * .22)) * rnd(.4, 1); } });
    // rain on the window: single drops, each a tiny decaying ping
    bufs.drops = buf(7, (d, sr) => { for (let k = 0; k < 260; k++) { const p = Math.random() * d.length | 0, f = rnd(1800, 5600), a = rnd(.04, .3), len = sr * .02 | 0;
      for (let j = 0; j < len && p + j < d.length; j++) d[p + j] += a * Math.sin(2 * Math.PI * f * j / sr) * Math.exp(-j / (sr * .0022)); } });
    startAmbience();
    inits.forEach(f => f());          // the record player builds its own signal chain on top
    return true;
  };
  const ok = () => A.ensure() && A.on;
  A._master = () => master;   // test hook: lets a check measure output levels
  A.setOn = v => { A.on = v; if (AC) master.gain.setTargetAtTime(v ? 1 : 0, AC.currentTime, .15); A.onchange && A.onchange(); };

  // ---------- ambience: café room tone + murmur, or rain ----------
  function loopTo(b, filters, g0 = 0) { const s = src(b, true), g = gain(g0); chain(s, ...filters, g, master); s.start(0, rnd(0, 4)); return { s, g, base: 0 }; }
  function startAmbience() {
    const n = {};
    n.room = loopTo(bufs.brown, [bq('lowpass', 240)]);
    // murmur: three band-limited voices whose loudness wanders like distant conversation
    n.voices = [380, 640, 1000].map(f => loopTo(bufs.pink, [bq('bandpass', f, 1.6)]));
    n.rain = loopTo(bufs.pink, [bq('highpass', 450), bq('lowpass', 6500)]);
    n.drops = loopTo(bufs.drops, [bq('highpass', 1200)]);
    n.gutter = loopTo(bufs.brown, [bq('bandpass', 180, 1.2)]);
    ambNodes = n;
    setInterval(() => { const t = AC.currentTime; n.voices.forEach(v => v.g.gain.setTargetAtTime(v.base * (Math.random() < .3 ? .1 : rnd(.35, 1)), t, .07)); }, 210);
    A.setAmbience(amb);
  }
  A.setAmbience = k => {
    amb = k; if (!AC || !ambNodes) return; const t = AC.currentTime, n = ambNodes, cafe = k === 'cafe';
    n.room.g.gain.setTargetAtTime(cafe ? .08 : .04, t, .8);
    n.voices.forEach(v => { v.base = cafe ? .03 : .008; });
    n.rain.g.gain.setTargetAtTime(cafe ? 0 : .042, t, .8);
    n.drops.g.gain.setTargetAtTime(cafe ? 0 : .05, t, .8);
    n.gutter.g.gain.setTargetAtTime(cafe ? 0 : .03, t, .8);
  };

  // ---------- machine controls ----------
  A.button = () => { if (!ok()) return; const t = now();
    burst(t, .012, .32, [[3200, 'bandpass', 2]], { a: .0005 }); tone(1650, t, .025, .03);
    burst(t + .09, .01, .16, [[2600, 'bandpass', 2]], { a: .0005 }); };
  A.switch = () => { if (!ok()) return; const t = now();
    strike(t, [[2100, .03, .04], [4300, .02, .025]], .7, .14); strike(t + .045, [[1900, .03, .025]], .45, .08); };
  // portafilter twisting into the group head: metal scraping round, then seating with a clack
  A.lock = () => { if (!ok()) return; const t = now();
    const sc = burst(t, .16, .05, [[2400, 'bandpass', 3]], { a: .02 });
    sc.fs[0].frequency.setValueAtTime(1800, t); sc.fs[0].frequency.linearRampToValueAtTime(3200, t + .15);
    strike(t + .15, [[1850, .14, .045], [2930, .1, .03], [4410, .07, .018], [6020, .05, .01]], .6, .2); };
  A.tamp = () => { if (!ok()) return; const t = now();
    tone(95, t, .14, .2, { to: 65 }); burst(t, .05, .12, [[450, 'lowpass']]); burst(t + .01, .04, .025, [[2200, 'bandpass', 3]]); };
  // portafilter hitting the rubber-wrapped bar of the knock box
  A.knock = (n = 1) => { if (!ok()) return; const t = now();
    for (let i = 0; i < n; i++) { const d = t + i * .2, v = 1 / (i + 1);
      tone(175, d, .13, .24 * v, { to: 105 });
      burst(d, .05, .16 * v, [[950, 'bandpass', 1.1]], { a: .0008 });
      strike(d + .004, [[2550, .16, .014], [3710, .11, .009], [5230, .07, .005]], v, .1); } };

  // ---------- grinder ----------
  A.grind = (dur = 1.8) => { if (!ok()) return; const t = now(), end = t + dur;
    const out = gain(1); out.connect(sfx);
    // induction motor: harmonics of the mains frequency, sagging as beans load the burrs, then spinning down
    const m = AC.createOscillator(); m.type = 'sawtooth';
    m.frequency.setValueAtTime(25, t); m.frequency.exponentialRampToValueAtTime(100, t + .3);
    m.frequency.linearRampToValueAtTime(93, t + .5); m.frequency.setValueAtTime(93, end - .35);
    m.frequency.linearRampToValueAtTime(100, end - .2); m.frequency.exponentialRampToValueAtTime(22, end + .5);
    const mg = gain(0); chain(m, bq('lowpass', 620, .8), bq('highpass', 70), mg, out); env(mg.gain, t, .25, .085, dur + .5, .7);
    // burr chatter: grit pulsing at the burr's speed
    const gr = src(bufs.white, true), am = gain(.5), lfo = AC.createOscillator(); lfo.frequency.value = 26;
    const lg = gain(.45); chain(lfo, lg); lg.connect(am.gain);
    const gg = gain(0); chain(gr, bq('bandpass', 1500, .55), bq('lowpass', 4000), am, gg, out);
    gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(.055, t + .45);
    gg.gain.setValueAtTime(.055, end - .45); gg.gain.exponentialRampToValueAtTime(.0001, end - .05);
    gr.start(t, rnd(0, 3)); gr.stop(end + .1); lfo.start(t); lfo.stop(end + .1); m.start(t); m.stop(end + .6);
    // individual beans cracking, in clumps, thinning out as the last beans go through
    let tt = t + .32;
    while (tt < end - .4) {
      const thin = (tt - t) / dur, n = 2 + (Math.random() * 4 | 0);
      for (let i = 0; i < n; i++) burst(tt + rnd(0, .02), rnd(.003, .008), rnd(.04, .1) * (1 - thin * .6), [[rnd(900, 3200), 'bandpass', rnd(2, 5)]], { a: .0006, dest: out });
      tt += rnd(.02, .05) * (1 + thin * 1.5);
    }
    // beans shaking down the hopper
    for (let i = 0; i < dur * 18; i++) burst(t + .3 + rnd(0, dur - .6), .015, rnd(.02, .045), [[rnd(400, 1000), 'bandpass', 5]], { a: .001, dest: out });
  };
  // pouring fresh beans into the hopper
  A.refill = () => { if (!ok()) return; const t = now();
    for (let i = 0; i < 170; i++) burst(t + Math.pow(Math.random(), .8) * 1.1, .007, rnd(.035, .1), [[rnd(900, 3500), 'bandpass', 4]], { a: .0006 });
    burst(t, 1.1, .02, [[2200, 'bandpass', .6]], { a: .2, rel: .3 }); };

  // ---------- espresso ----------
  function drip(t, v = 1) { tone(rnd(900, 1300), t, .05, .045 * v, { to: rnd(500, 700), a: .001 }); burst(t, .006, .025 * v, [[2500, 'bandpass', 3]], { a: .0005 }); }
  A.brew = (dur = 4.2) => { if (!ok()) return; const t = now(), end = t + dur;
    // vibratory pump: a 50 Hz buzz through the machine body, labouring as pressure builds
    const p = AC.createOscillator(); p.type = 'sawtooth'; p.frequency.value = 50;
    const pf = bq('bandpass', 210, 1.4), pg = gain(0); chain(p, pf, bq('lowpass', 1100), pg, sfx);
    env(pg.gain, t, .05, .15, dur, .2); pg.gain.setTargetAtTime(.11, t + .9, .4); pf.frequency.setTargetAtTime(165, t + .9, .5);
    const r = AC.createOscillator(); r.type = 'square'; r.frequency.value = 100; const rg = gain(0); chain(r, bq('bandpass', 1400, 4), rg, sfx); env(rg.gain, t, .05, .01, dur, .2);
    p.start(t); p.stop(end + .05); r.start(t); r.stop(end + .05);
    // the espresso itself: a thin wavering trickle into the cup
    const s = src(bufs.white, true), sg = gain(0), wob = gain(1);
    chain(s, bq('bandpass', 2600, 1.6), bq('peaking', 5200, 2, 4), wob, sg, sfx);
    wob.gain.setValueCurveAtTime(new Float32Array(64).map(() => rnd(.45, 1)), t + 1, dur - 1.2);
    sg.gain.setValueAtTime(.0001, t + .95); sg.gain.exponentialRampToValueAtTime(.03, t + 1.3); sg.gain.setValueAtTime(.03, end - .5); sg.gain.exponentialRampToValueAtTime(.0001, end);
    s.start(t, rnd(0, 3)); s.stop(end + .1);
    for (let i = 0; i < 5; i++) drip(t + .45 + i * .1 + rnd(0, .04), .5);
    // the three-way valve releases pressure, then the last drips fall
    burst(end, .3, .08, [[1800, 'lowpass']], { a: .005 }); burst(end, .2, .025, [[3000, 'highpass']], { a: .005 });
    for (let i = 0; i < 4; i++) drip(end + .2 + i * rnd(.18, .35), .35 / (i + 1));
  };

  // ---------- liquids ----------
  // a vessel filling: noise through a resonance that rises as the air column above the liquid shortens
  function fill(t, dur, lo, hi, amp, q = 4, bubbles = .5) {
    const s = src(bufs.white, true), f = bq('bandpass', lo, q), w = gain(1), g = gain(0);
    chain(s, f, w, g, sfx); f.frequency.setValueAtTime(lo, t); f.frequency.exponentialRampToValueAtTime(hi, t + dur);
    w.gain.setValueCurveAtTime(new Float32Array(48).map(() => rnd(.5, 1)), t, dur);
    env(g.gain, t, .08, amp, dur + .1, .25); s.start(t, rnd(0, 3)); s.stop(t + dur + .2);
    for (let i = 0; i < dur * 14 * bubbles; i++) { const bt = t + rnd(0, dur); tone(rnd(300, 800) * (1 + (bt - t) / dur * .6), bt, .03, rnd(.005, .015), { to: rnd(900, 1400) }); }
  }
  A.water = (dur = 2.2) => { if (!ok()) return; const t = now();
    burst(t, .18, .05, [[3500, 'highpass']], { a: .01 }); fill(t + .15, dur - .2, 700, 1700, .12, 3.5); };
  A.pourMilk = (dur = 1.6) => { if (!ok()) return; fill(now() + .05, dur, 380, 900, .13, 2.5, .3); };
  // milk carton: glugs as air bubbles back in through the spout, over the stream hitting the steel pitcher
  A.glug = (dur = 1.2) => { if (!ok()) return; const t = now();
    fill(t, dur, 500, 1100, .035, 2, .2);
    for (let g = t + .05; g < t + dur - .05; g += rnd(.11, .16)) { tone(rnd(190, 240), g, .07, .08, { to: rnd(320, 380), a: .004 }); burst(g, .05, .035, [[500, 'bandpass', 4]]); }
    strike(t + .05, [[2050, .4, .008], [3300, .25, .005]], 1, 0); };
  A.watering = (dur = .9) => { if (!ok()) return; const t = now(); fill(t, dur, 1600, 1900, .045, 1);
    for (let i = 0; i < dur * 60; i++) burst(t + rnd(0, dur), .01, rnd(.01, .03), [[rnd(1500, 3500), 'bandpass', 3]], { a: .0008 }); };
  // tipping a drink out into the drip tray
  A.dump = () => { if (!ok()) return; const t = now();
    const sp = burst(t, .45, .11, [[1400, 'bandpass', .9]], { a: .01 });
    sp.fs[0].frequency.setValueAtTime(1600, t); sp.fs[0].frequency.exponentialRampToValueAtTime(450, t + .4);
    for (let i = 0; i < 6; i++) drip(t + .25 + rnd(0, .6), .6);
    strike(t, [[1150, .06, .035], [2650, .04, .018]], 1, .08); };

  // ---------- steam wand (held) ----------
  // valve spit, then a bright hiss; "paper tearing" chirps while air is drawn in; a deeper
  // rolling roar as the milk spins; a faint rising whistle as it nears temperature
  let steamH = null;
  A.steamStart = () => {
    if (!ok() || steamH) return; const t = now(), out = gain(1); out.connect(sfx);
    burst(t, .16, .16, [[3000, 'highpass']], { a: .002, dest: out });
    const hiss = src(bufs.white, true), pk = bq('peaking', 5200, 1.2, 6), hg = gain(.0001);
    chain(hiss, bq('highpass', 1200, .7), pk, bq('lowpass', 11000), hg, out);
    hg.gain.setValueAtTime(.0001, t); hg.gain.exponentialRampToValueAtTime(.1, t + .08);
    const roll = src(bufs.brown, true), rg = gain(.0001); chain(roll, bq('bandpass', 260, .9), rg, out);
    const sc = AC.createOscillator(); sc.frequency.value = 900; const vib = AC.createOscillator(); vib.frequency.value = 6; const vg = gain(12); chain(vib, vg); vg.connect(sc.frequency);
    const sg = gain(0); chain(sc, sg, out);
    let k = 0, next = t + .1;
    const iv = setInterval(() => {
      const n = AC.currentTime;
      while (next < n + .12) {
        if (Math.random() < .65 * (1 - k) + .04) burst(next, rnd(.006, .02), rnd(.02, .06) * (1 - k * .7), [[rnd(1200, 3200), 'bandpass', rnd(3, 8)]], { a: .0008, dest: out });
        next += rnd(.008, .025);
      }
    }, 40);
    hiss.start(t, rnd(0, 3)); roll.start(t, rnd(0, 3)); sc.start(t); vib.start(t);
    steamH = { out, hg, rg, sg, sc, pk, srcs: [hiss, roll, sc, vib], iv, setK: v => { k = v; } };
  };
  A.steamStretch = k => {
    if (!steamH) return; steamH.setK(k); const t = AC.currentTime;
    steamH.rg.gain.setTargetAtTime(.015 + .08 * k, t, .3);
    steamH.hg.gain.setTargetAtTime(.1 - .04 * k, t, .3);
    steamH.pk.frequency.setTargetAtTime(5200 - 1800 * k, t, .3);
    steamH.sg.gain.setTargetAtTime(k > .85 ? .005 * (k - .85) / .15 : 0, t, .2);
    steamH.sc.frequency.setTargetAtTime(900 + 600 * k, t, .3);
  };
  A.steamStop = () => {
    if (!steamH) return; const t = AC.currentTime, h = steamH; steamH = null;
    clearInterval(h.iv);
    h.out.gain.setValueAtTime(1, t); h.out.gain.exponentialRampToValueAtTime(.0001, t + .25);
    h.srcs.forEach(s => s.stop(t + .3));
    burst(t + .02, .35, .05, [[2000, 'highpass']], { a: .005 });
  };

  // ---------- counter odds and ends ----------
  // syrup pump: plastic press, a thick squelch, the spring returning, then plops
  A.pump = () => { if (!ok()) return; const t = now();
    burst(t, .01, .12, [[2800, 'highpass']], { a: .0005 });
    const sq = burst(t + .02, .14, .06, [[800, 'bandpass', 5]], { a: .01 });
    sq.fs[0].frequency.setValueAtTime(900, t + .02); sq.fs[0].frequency.exponentialRampToValueAtTime(300, t + .16);
    burst(t + .26, .008, .07, [[2600, 'highpass']], { a: .0005 });
    tone(420, t + .38, .06, .05, { to: 170 }); tone(380, t + .56, .05, .03, { to: 160 }); };
  // cocoa: lid off, scoop, spoon taps the tin, powder falls
  A.cocoa = () => { if (!ok()) return; const t = now();
    tone(240, t, .08, .045, { to: 170 }); burst(t, .05, .025, [[900, 'bandpass', 2]]);
    burst(t + .2, .16, .07, [[3800, 'bandpass', 1]], { a: .03 });
    strike(t + .38, [[2380, .12, .02], [3550, .08, .012], [5100, .05, .006]], 1, .04);
    burst(t + .85, .3, .025, [[5200, 'bandpass', .8]], { a: .05 }); };
  A.cupDown = (glass = false) => { if (!ok()) return; const t = now();
    tone(210, t, .05, .08, { to: 150 });
    strike(t, glass ? [[2100, .18, .025], [3900, .12, .016], [6100, .08, .008]] : [[1150, .07, .035], [2650, .05, .02], [4300, .04, .01]], 1, .1); };
  // intensity dial detent: a tiny dry click, a touch firmer on each named level
  A.tick = (major = false) => { if (!ok()) return; const t = now();
    burst(t, .006, major ? .05 : .03, [[major ? 3200 : 4200, 'bandpass', 3]], { a: .0003 }); };
  // paper takeaway cup: a dry papery slide as it lifts off a stack, a soft hollow tap as it lands
  A.paperCup = (lift = false) => { if (!ok()) return; const t = now();
    if (lift) { burst(t, .16, .05, [[2600, 'bandpass', .9], [6000, 'lowpass']], { a: .03, rel: .06 }); burst(t + .05, .05, .025, [[4200, 'bandpass', 2]], { a: .005 }); return; }
    tone(260, t, .06, .07, { to: 170 }); burst(t, .03, .06, [[900, 'bandpass', 1.4]], { a: .001 });
    strike(t, [[620, .04, .02], [1450, .03, .01]], 1, .05); };
  // plastic lid pressed onto the rim: two quick snaps round the edge
  A.lidSnap = () => { if (!ok()) return; const t = now();
    [0, .07].forEach((d, i) => { burst(t + d, .012, i ? .07 : .09, [[3200, 'bandpass', 2.5]], { a: .0004 }); strike(t + d, [[1850, .03, .02], [3700, .02, .01]], 1, .04); }); };
  // desk bell: a small dome with beating partials and a long ring
  A.ding = () => { if (!ok()) return; const t = now(), f = 2350;
    [[1, 2.4, .09], [1.004, 2.4, .045], [2.41, 1.3, .04], [4.12, .7, .022], [6.6, .4, .01]].forEach(([r, d, a]) => tone(f * r, t, d, a, { a: .0008 }));
    burst(t, .01, .1, [[5000, 'highpass']], { a: .0005 }); };
  // coins dropping into a glass jar, each with a couple of bounces
  A.coins = (n = 3) => { if (!ok()) return; const t0 = now() + .45;
    for (let i = 0; i < n; i++) { let t = t0 + i * rnd(.07, .14), v = 1;
      for (let b = 0; b < 3; b++) { const k = rnd(.9, 1.12);
        strike(t, [[4100 * k, .14, .036], [6300 * k, .09, .022], [8100 * k, .05, .012], [2650, .3, .009]], v, .07);
        t += rnd(.04, .08) * v; v *= .45; } } };
  // thermal receipt printer: a stepper motor feeding paper line by line, then the cutter
  A.print = (dur = 1.1) => { if (!ok()) return; const t = now();
    const m = AC.createOscillator(); m.type = 'square'; m.frequency.value = 420;
    const ch = gain(.5), lfo = AC.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 32; const lg = gain(.5); chain(lfo, lg); lg.connect(ch.gain);
    const g = gain(0); chain(m, bq('bandpass', 1300, 2.5), ch, g, sfx); env(g.gain, t, .02, .04, dur, .08);
    burst(t, dur, .01, [[5000, 'highpass']], { a: .05, rel: .1 });
    [m, lfo].forEach(o => { o.start(t); o.stop(t + dur + .05); });
    burst(t + dur, .02, .05, [[2500, 'bandpass', 3]], { a: .0008 }); };
  // tearing paper: a rising crackle of tiny fibres giving way
  A.tear = () => { if (!ok()) return; const t = now();
    for (let i = 0; i < 70; i++) { const u = i / 70; burst(t + u * .32 + rnd(0, .01), .006, (.035 + u * .08) * rnd(.6, 1), [[rnd(2500, 6000), 'bandpass', 2]], { a: .0005 }); } };
  A.wrong = () => { if (!ok()) return; const t = now(); tone(330, t, .1, .04, { type: 'triangle' }); tone(262, t + .14, .16, .04, { type: 'triangle' }); };
  A.chalk = () => { if (!ok()) return; const t = now();
    for (let i = 0; i < 3; i++) { burst(t + i * .13, .05, .045, [[2600, 'bandpass', 3]], { a: .005 }); tone(rnd(2600, 3200), t + i * .13, .04, .005); } };
  A.needle = on => { if (!ok()) return; const t = now();
    if (on) { tone(70, t, .12, .1, { to: 45 }); burst(t, .03, .08, [[1200, 'bandpass', 1]]); burst(t + .05, .6, .03, [[2500, 'highpass']], { buf: bufs.crackle, a: .05 }); }
    else { burst(t, .02, .06, [[1500, 'bandpass', 2]], { a: .0008 }); tone(120, t, .06, .05, { to: 80 }); } };
  // coffee beans scattering across the table (table view)
  A.clink = () => { if (!ok()) return; const t = now();
    for (let i = 0; i < 14; i++) { const bt = t + Math.pow(Math.random(), 1.6) * .5; burst(bt, .006, rnd(.05, .13), [[rnd(1800, 4200), 'bandpass', 4]], { a: .0005 }); tone(rnd(1200, 2200), bt, .02, .012); } };

  // ---------- cat ----------
  // a purr is a train of soft pulses (about 25 a second) from the larynx, louder on the out-breath
  function purrBuf(sec) {
    return buf(sec, (d, sr) => {
      let lp = 0, ph = 0; const cycle = 1.6;
      for (let i = 0; i < d.length; i++) {
        const c = (i / sr) % cycle, inh = c < .7;
        const breath = inh ? Math.sin(Math.PI * c / .7) * .75 : c > .78 && c < 1.48 ? Math.sin(Math.PI * (c - .78) / .7) : 0;
        ph += (inh ? 26 : 22) / sr;
        const x = (Math.random() * 2 - 1) * Math.exp(-(ph % 1) * 7) * breath;
        lp += (x - lp) * .06; d[i] = lp * 2.2;
      }
    });
  }
  A.purr = () => { if (!ok()) return; const t = now();
    bufs.purr = bufs.purr || purrBuf(3.2);
    const s = src(bufs.purr); chain(s, bq('lowpass', 380, .6), bq('highpass', 40), gain(.45), sfx); s.start(t); };

  // ---------- thunder ----------
  // many overlapping low rumbles with random onsets: the sound arriving from different parts of the bolt
  function thunderBuf(sec = 6) {
    return buf(sec, (d, sr) => {
      const n = d.length;
      for (let e = 0; e < 12; e++) {
        const start = (e === 0 ? 0 : Math.pow(Math.random(), 1.4) * 2.4) * sr | 0, att = rnd(.02, .35) * sr, dec = rnd(.7, 2.2) * sr, a = rnd(.35, 1), k = rnd(.015, .05);
        let br = 0, l1 = 0, l2 = 0;
        for (let i = start; i < n; i++) {
          const j = i - start, en = j < att ? j / att : Math.exp(-(j - att) / dec);
          if (j > att && en < .002) break;
          br = (br + .02 * (Math.random() * 2 - 1)) / 1.02; l1 += (br * 3.5 - l1) * k; l2 += (l1 - l2) * k; d[i] += l2 * en * a;
        }
      }
      let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] /= mx || 1;
    });
  }
  A.thunder = (vol = 1) => { if (!ok()) return; const t = now();
    bufs.thunder = bufs.thunder || [];
    if (bufs.thunder.length < 2) bufs.thunder.push(thunderBuf());
    const s = src(C.pick(bufs.thunder)); chain(s, bq('lowpass', 300), gain(.3 * vol), sfx); s.start(t + .05);
    burst(t, .25, .06 * vol, [[1100, 'lowpass']], { a: .004 }); };

  // building blocks shared with the record player (music.js)
  A.lib = { get AC() { return AC; }, get master() { return master; }, get sfx() { return sfx; }, bufs, now, mtof, buf, bq, gain, chain, env, src, burst, tone, strike, impulse, satCurve, onInit: f => { inits.push(f); if (AC) f(); } };
  return A;
})();
