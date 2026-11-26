// The record player: a crate of synthesised records and a turntable that behaves like one.
// - Each side is composed from a seed in song form (intro, A, A, B, A, breakdown, B, A, outro) with a tune
//   built from returning motifs, so a record sounds the same every time it goes on.
// - The whole music bus is read out of a variable delay line, the way a stylus reads a groove:
//   when the platter slows, speeds up, wobbles or is scratched, everything already playing bends with it.
// - The deck runs a small state machine: cue (arm swings over), lower, on (needle in the groove),
//   lift, return, idle; swapping or flipping a record happens with the arm at rest.
// - One record in the crate is Spotify (spotify.js); the deck drives it instead of the synth.
Cafe.music = (() => {
  const C = Cafe, A = C.audio, L = A.lib, clamp = C.clamp, rnd = C.rnd;
  const NOM = 2 * Math.PI * (100 / 3) / 60;   // platter speed at 33⅓ rpm, rad/s
  const D0 = .35, DMAX = 9, LOOK = .15;        // resting delay of the groove reader, its limit, scheduler look-ahead
  const NOSP = { connected: () => false, openPanel() {}, activate() {}, play() {}, pause() {}, next() {}, setVolume() {}, playing: false, track: null, progress: () => 0 };
  const S = () => C.spotify || NOSP;

  // ---------- the crate ----------
  // Each record: a key, two chord progressions (A and B, written as chord symbols), side B transposed,
  // which instruments comp, play bass and sing the tune in the A and B sections.
  const RECS = [
    { id: 'rain', title: 'Rainy Window', artist: 'The Night Baristas', style: 'lofi', bpm: 74, swing: .16, beats: 4, spb: 4, key: 5, mode: 'major',
      A: ['Fmaj9', 'Em7', 'Dm9', 'Cmaj7'], B: ['Bbmaj9', 'Am7', 'Gm9', 'C7sus4'], sideB: -3,
      compI: 'keys', bassI: 'ebass', comp: [52, 74], lead: ['piano', 'vibes'], mel: [67, 86], dens: .22, tone: 4200, gain: .9,
      label: '#e8784f', sleeve: '#3d6a78', artc: '#f4e6d0', art: 'waves' },
    { id: 'jazz', title: 'Last Call Brushes', artist: 'Trio Crema', style: 'jazz', bpm: 116, swing: .3, beats: 4, spb: 2, key: 10, mode: 'major',
      A: ['Cm7', 'F7', 'Bbmaj7', 'Ebmaj7', 'Am7b5', 'D7b9', 'Gm7', 'G7b9'], B: ['Ebmaj7', 'Edim7', 'Bbmaj7/F', 'G7b9', 'Cm7', 'F7', 'Bbmaj7', 'F7sus4'], sideB: -2,
      compI: 'piano', bassI: 'upright', comp: [50, 70], rootless: true, lead: ['vibes', 'piano'], mel: [65, 84], dens: .36, tone: 7000, gain: 1,
      label: '#e3b25e', sleeve: '#26324a', artc: '#e3b25e', art: 'moon' },
    { id: 'bossa', title: 'Sunday Crema', artist: 'Os Fantasmas', style: 'bossa', bpm: 132, swing: 0, beats: 4, spb: 2, key: 7, mode: 'major',
      A: ['Am9', 'D9', 'Gmaj7', 'Cmaj7', 'F#m7b5', 'B7b9', 'Em9', 'Em9'], B: ['Cmaj7', 'Cm6', 'Bm7', 'E7b9', 'Am9', 'D9', 'Gmaj7', 'B7b9'], sideB: 3,
      compI: 'nylon', bassI: 'upright', comp: [50, 69], lead: ['flute', 'vibes'], mel: [67, 86], dens: .32, tone: 7500, gain: 1.1,
      label: '#7fb0a2', sleeve: '#e9c46a', artc: '#c0583a', art: 'sun' },
    { id: 'steam', title: 'Slow Steam', artist: 'Pour Over', style: 'ambient', bpm: 66, swing: 0, beats: 4, spb: 4, key: 2, mode: 'major', hold: 2,
      A: ['Dmaj9', 'Bm11', 'Gmaj9#11', 'A7sus4'], B: ['Em9', 'F#m7', 'Gmaj9', 'Asus2'], sideB: -3,
      compI: 'piano', bassI: 'ebass', comp: [50, 72], lead: ['piano', 'vibes'], mel: [72, 91], dens: .13, tone: 5500, gain: .8,
      label: '#bfd0ff', sleeve: '#7fb0a2', artc: '#fbf6ec', art: 'steam' },
    { id: 'waltz', title: 'Ghost Waltz', artist: 'The Spooky Trio', style: 'waltz', bpm: 150, swing: .08, beats: 3, spb: 2, key: 9, mode: 'minor',
      A: ['Am', 'Dm', 'E7', 'Am', 'F', 'Dm', 'E7', 'Am'], B: ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'E7'], sideB: 3,
      compI: 'nylon', bassI: 'upright', comp: [55, 72], lead: ['musicbox', 'vibes'], mel: [72, 93], dens: .45, tone: 6500, gain: 1.3,
      label: '#ff9ec0', sleeve: '#4a2e5c', artc: '#fbf8fc', art: 'ghost' },
    // only comes out of the crate at insane intensity
    { id: 'rave', title: 'Espresso Overdrive', artist: 'The Super Ghost', style: 'rave', bpm: 140, swing: 0, beats: 4, spb: 4, key: 5, mode: 'minor', insane: true,
      A: ['Fm', 'Db', 'Ab', 'Eb'], B: ['Fm', 'Db', 'Bbm', 'C'], sideB: 2,
      compI: 'stab', bassI: 'acid', comp: [56, 75], lead: ['saw', 'saw'], mel: [70, 89], dens: .3, tone: 9500, gain: 1,
      label: '#ff5fa2', sleeve: '#160c2a', artc: '#5ff0ff', art: 'rave' },
    { id: 'spotify', title: 'Spotify', artist: 'whatever you are playing', spotify: true, label: '#1ed760', sleeve: '#191414', artc: '#1ed760', art: 'spotify' }
  ];
  const byId = id => RECS.find(r => r.id === id);
  const locked = r => !!(r && r.insane && !(C.intensity && C.intensity.insane()));

  // ---------- saved settings ----------
  const saved = (() => { try { return JSON.parse(localStorage.getItem('cafe-deck')) || {}; } catch (_) { return {}; } })();
  const deck = {
    cur: byId(saved.id) ? saved.id : 'rain', side: saved.side === 'B' ? 'B' : 'A', rpm: saved.rpm === 45 ? 45 : 33,
    vol: typeof saved.vol === 'number' ? clamp(saved.vol, 0, 1) : .8,
    state: 'idle', needle: false, motor: false, want: false, speed: 0, hand: null, arm: 0, lift: 0,
    step: 0, lead: 0, runT: 0, swap: null, pending: null, rot: 0
  };
  const save = () => { try { localStorage.setItem('cafe-deck', JSON.stringify({ id: deck.cur, side: deck.side, rpm: deck.rpm, vol: deck.vol })); } catch (_) {} };
  const rpmF = () => deck.rpm === 45 ? 1.35 : 1;
  const cur = () => byId(deck.cur);
  const isSp = () => !!(cur() && cur().spotify);
  const notify = () => A.onchange && A.onchange();

  // ---------- harmony ----------
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14],
    m11: [0, 3, 7, 10, 14, 17], 13: [0, 4, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
    69: [0, 4, 7, 9, 14], add9: [0, 4, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], 'maj7#11': [0, 4, 7, 11, 18], 'maj9#11': [0, 4, 7, 11, 14, 18] };
  const MODES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  const pcOf = (l, acc, tr) => (NOTE[l] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + tr + 120) % 12;
  function parseChord(sym, tr) {
    const [main, slash] = sym.split('/'), m = main.match(/^([A-G])([#b]?)(.*)$/), iv = QUAL[m[3]];
    const root = pcOf(m[1], m[2], tr), sl = slash && slash.match(/^([A-G])([#b]?)$/);
    return { sym, root, bass: sl ? pcOf(sl[1], sl[2], tr) : root, iv, pcs: iv.map(i => (root + i) % 12) };
  }
  // the chord placed close to the last one, so the hands barely move between chords
  function voice(ch, prev, lo, hi, rootless) {
    let pcs = ch.iv.map(i => (ch.root + i) % 12);
    if (pcs.length > 5) pcs = pcs.filter((p, i) => i !== 2);
    if (rootless && pcs.length >= 4) pcs = pcs.slice(1);
    const c = prev ? prev.reduce((a, b) => a + b, 0) / prev.length : (lo + hi) / 2;
    let out = pcs.map(pc => { let m = pc + Math.round((c - pc) / 12) * 12; while (m < lo) m += 12; while (m > hi) m -= 12; return m; });
    out = [...new Set(out)].sort((a, b) => a - b);
    for (let i = 1; i < out.length; i++) if (out[i] - out[i - 1] < 2 && out[i] + 12 <= hi + 5) out[i] += 12;
    return out.sort((a, b) => a - b);
  }
  const nearOct = (pc, prev, lo, hi) => { let m = pc + Math.round((prev - pc) / 12) * 12; while (m < lo) m += 12; while (m > hi) m -= 12; return m; };
  function nearestPc(m, pcs, lo, hi) {
    for (let d = 0; d < 7; d++) for (const x of d ? [m + d, m - d] : [m]) if (x >= lo - 2 && x <= hi + 2 && pcs.includes((x + 120) % 12)) return x;
    return m;
  }
  function scaleStep(m, d, scale) { let x = m; for (let k = 0; k < Math.abs(d); k++) { let g = 0; do { x += Math.sign(d); } while (!scale.has((x + 120) % 12) && ++g < 12); } return x; }
  // passing tones for weak beats: the scale, minus anything rubbing a semitone against the chord
  const weakSet = (ch, scale) => [...new Set([...ch.pcs, ...[...scale].filter(p => !ch.pcs.some(c => (p - c + 12) % 12 === 1 || (c - p + 12) % 12 === 1))])];

  // ---------- composing a side ----------
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  // A tune for one section: two-bar rhythm cells, each carrying a contour (scale steps). Cells come back
  // (A A' A cadence), so the same shape returns over new chords; strong beats land on chord tones.
  function genMelody(R, chs, rec, scale) {
    const spb = rec.spb, per = rec.beats * spb, cs = per * 2, [lo, hi] = rec.mel, Lb = chs.length;
    const strong = S => S % per === 0 || (rec.beats === 4 && S % per === per / 2);
    const mkCell = keep => {
      const on = keep ? keep.filter(n => n.s < per).map(n => n.s) : [];
      for (let s = keep ? per : 0; s < cs; s++) {
        const p = rec.dens * (s % per === 0 ? 2.4 : s % spb === 0 ? 1.4 : .5) * (s >= cs - spb * 2 ? .35 : 1);
        if (R() < p) on.push(s);
      }
      if (!on.length || on[0] > spb) on.unshift(0);
      return on.map((s, i) => {
        const nx = i + 1 < on.length ? on[i + 1] : cs, old = keep && keep.find(n => n.s === s);
        return { s, len: Math.max(1, Math.min(nx - s, spb * 3) - (nx - s > 1 && R() < .3 ? 1 : 0)), d: old ? old.d : (Math.round((R() - .5) * 4.4) || (R() < .5 ? 1 : -1)) };
      });
    };
    const c1 = mkCell(), c2 = mkCell(c1), c3 = mkCell();
    const cad = [...c1.filter(n => n.s < per).map(n => Object.assign({}, n, { len: Math.min(n.len, per - n.s) })), { s: per, len: per - spb, d: -1 }];
    const plan = Lb <= 4 ? [c1, cad] : Lb <= 8 ? [c1, c2, c1, cad] : [c1, c2, c1, cad, c3, c2, c1, cad];
    const notes = []; let cur = nearestPc(Math.round((lo + hi) / 2), chs[0].pcs, lo, hi);
    for (let ci = 0; ci < Math.ceil(Lb / 2); ci++) {
      const cell = ci === Math.ceil(Lb / 2) - 1 ? cad : plan[ci % plan.length];
      for (const n of cell) {
        const S = ci * cs + n.s, ch = chs[Math.min(Lb - 1, Math.floor(S / per))];
        let t = scaleStep(cur, n.d, scale); if (t > hi || t < lo) t = scaleStep(cur, -n.d, scale);
        const st = strong(S), pool = st ? ch.pcs : weakSet(ch, scale);
        let m = nearestPc(t, pool, lo, hi);
        // the contour asked for movement: don't let snapping to the chord flatten it into a repeated note
        if (m === cur && n.d) { let k = cur + Math.sign(n.d), g = 0; while (!pool.includes((k + 120) % 12) && ++g < 12) k += Math.sign(n.d); if (k >= lo - 2 && k <= hi + 2) m = k; }
        notes.push({ s: S, m, len: n.len, v: (st ? .95 : .78) + (R() - .5) * .12 });
        cur = m;
      }
    }
    const last = notes[notes.length - 1], lc = chs[Lb - 1];
    if (last) last.m = nearestPc(last.m, [lc.root, lc.pcs[1]], lo, hi);
    return notes;
  }
  // the same tune played again, a little differently: ornaments, anticipations, a breath, (3) up an octave
  function vary(notes, lvl, R, rec, scale) {
    const taken = new Set(notes.map(n => n.s)), out = [], up = lvl >= 3 && Math.max(...notes.map(n => n.m)) + 12 <= rec.mel[1] + 5 ? 12 : 0;
    notes.forEach((n, i) => {
      const edge = i === 0 || i === notes.length - 1, weak = n.s % rec.spb !== 0;
      let m = n.m, s = n.s;
      if (weak && R() < .12 * lvl) m = scaleStep(m, R() < .5 ? 1 : -1, scale);
      if (!edge && R() < .05 * lvl) return;
      if (!edge && s > 0 && !taken.has(s - 1) && R() < .07 * lvl) s -= 1;
      if (s > 0 && !taken.has(s - 1) && R() < .07 * lvl) out.push({ s: s - 1, m: scaleStep(m, 1, scale) + up, len: 1, v: n.v * .6 });
      out.push({ s, m: m + up, len: n.len, v: n.v });
    });
    return out.sort((a, b) => a.s - b.s);
  }
  // song form: intro, A, A, B, A, breakdown, B, A (up an octave), outro
  const LV = { intro: { d: .5, b: 0, v: .85 }, A: { d: 1, b: 1, v: .95 }, A2: { d: 1, b: 1, v: .95 }, B: { d: 1.5, b: 1, v: 1 }, A3: { d: 1, b: 1, v: .95 },
    brk: { d: 0, b: .5, v: .85 }, B2: { d: 1.5, b: 1, v: 1 }, A4: { d: 1, b: 1, v: 1 }, outro: { d: .5, b: 1, v: .85 } };
  const scores = {};
  function score(rec, side) {
    if (!rec || rec.spotify) return null;
    const key = rec.id + side + deck.rpm; if (scores[key]) return scores[key];
    const tr = side === 'B' ? rec.sideB : 0, R = rng(hash(rec.id + side)), hold = rec.hold || 1;
    const progs = { A: rec.A.map(c => parseChord(c, tr)), B: rec.B.map(c => parseChord(c, tr)) };
    const per = rec.beats * rec.spb, stepDur = 60 / rec.bpm / rec.spb, barDur = per * stepDur, P = progs.A.length * hold;
    const blk = Math.max(P, Math.round(24 / barDur / P) * P), ib = barDur > 2.5 ? 2 : 4;
    const tonic = (rec.key + tr + 120) % 12, scale = new Set(MODES[rec.mode].map(i => (tonic + i) % 12));
    const chordAt = (p, b) => progs[p][Math.floor(b / hold) % progs[p].length];
    const span = (p, n) => Array.from({ length: n }, (_, b) => chordAt(p, b));
    const melA = genMelody(R, span('A', blk), rec, scale), melB = genMelody(R, span('B', blk), rec, scale);
    const [la, lb] = rec.lead;
    const FORM = [['intro', 'A', ib, null], ['A', 'A', blk, [melA, la]], ['A2', 'A', blk, [vary(melA, 1, R, rec, scale), la]], ['B', 'B', blk, [melB, lb]],
      ['A3', 'A', blk, [vary(melA, 2, R, rec, scale), la]], ['brk', 'B', ib * 2, [melB.filter(n => Math.floor(n.s / per) % 4 < 2), lb]],
      ['B2', 'B', blk, [vary(melB, 2, R, rec, scale), lb]], ['A4', 'A', blk, [vary(melA, 3, R, rec, scale), la]], ['outro', 'A', ib, [melA.filter(n => n.s < per * 2), la]]];
    const bars = []; let pv = null, pb = 40;
    for (const [kind, p, len, ml] of FORM) for (let b = 0; b < len; b++) {
      const c = chordAt(p, b), v = voice(c, pv, rec.comp[0], rec.comp[1], rec.rootless), bass = nearOct(c.bass, pb, 33, 50); pv = v; pb = bass;
      const mel = ml ? ml[0].filter(n => Math.floor(n.s / per) === b).map(n => Object.assign({}, n, { s: n.s - b * per })) : [];
      bars.push({ kind, p, b, len, c, v, bass, mel, lead: ml ? ml[1] : la });
    }
    bars.forEach((x, i) => { x.next = bars[i + 1] || bars[0]; });
    const sc = scores[key] = { rec, side, per, stepDur, barDur, bars, total: bars.length * per, scale };
    if (AC) prewarm(sc);
    return sc;
  }
  const stepLen = (sc, i) => sc.stepDur * (i % 2 === 0 ? 1 + sc.rec.swing : 1 - sc.rec.swing);

  // ---------- the signal chain ----------
  let AC = null, duck, musicIn, toneF, musicRoom, recG, vinylIn, reader, motionG, needleG, volG, crackleG, lastT = 0, dRead = D0, nextT = 0, lockT = 0, anchors = [];
  const buses = {}, bufs = {};
  let fluteWave, warmWave;
  const volCurve = () => deck.vol * deck.vol * 1.3;
  L.onInit(() => {
    AC = L.AC; const { gain, bq, chain } = L;
    // instruments (each on its own spot in the stereo field) → kick-ducked bus → tape warmth and a tone control
    // → the groove → stylus → volume
    duck = gain(1); musicIn = AC.createWaveShaper(); musicIn.curve = L.satCurve(1.4); musicIn.oversample = '2x';
    vinylIn = gain(1); recG = gain(1); toneF = bq('lowpass', 5000, .5);
    chain(duck, musicIn, toneF, bq('highpass', 38), recG, vinylIn);
    // a small stereo room: two different decays, one per ear
    musicRoom = AC.createConvolver();
    const sr = AC.sampleRate, imp = AC.createBuffer(2, Math.floor(sr * 2.2), sr);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * .32; d[i] = lp * Math.pow(1 - i / d.length, 2.8); } }
    musicRoom.buffer = imp; chain(musicRoom, gain(.4), musicIn);
    reader = AC.createDelay(DMAX + 1); reader.delayTime.value = D0;
    // a groove that isn't moving makes no sound: level follows platter speed, and a high-pass keeps a frozen read from becoming DC
    needleG = gain(0); volG = gain(volCurve()); motionG = gain(0);
    chain(vinylIn, reader, bq('highpass', 28, .6), motionG, needleG, volG, L.master);
    // surface noise lives in the groove too, so it slows and scratches with the music
    crackleG = gain(1);
    const cr = L.src(L.bufs.crackle, true); chain(cr, bq('highpass', 600), gain(.5), crackleG, vinylIn); cr.start(0, rnd(0, 4));
    const hs = L.src(L.bufs.white, true); chain(hs, bq('highpass', 6000), gain(.004), crackleG); hs.start(0, rnd(0, 4));
    // instrument buses: [pan, reverb send], into the duck; drums skip the duck
    const mk = (name, pan, send, dest = duck) => { const g = gain(1), p = AC.createStereoPanner(); p.pan.value = pan; chain(g, p, dest); const r = gain(send); g.connect(r); r.connect(musicRoom); buses[name] = g; return { g, p }; };
    const keys = mk('keys', -.1, .25); mk('piano', .12, .3); const vib = mk('vibes', -.25, .35); mk('musicbox', .2, .4);
    mk('flute', .22, .35); mk('nylon', .28, .22); mk('upright', 0, .1); mk('ebass', 0, .06); mk('pad', 0, .5);
    mk('stab', 0, .3); mk('saw', .12, .38); mk('acid', 0, .05);
    mk('kit', 0, .12, musicIn); mk('hats', .3, .1, musicIn); mk('cym', -.3, .2, musicIn); mk('perc', -.2, .15, musicIn);
    // a suitcase electric piano's stereo tremolo, and the vibraphone's spinning fans
    const lfo = (f, depth, param) => { const o = AC.createOscillator(), g = gain(depth); o.frequency.value = f; chain(o, g); g.connect(param); o.start(); };
    lfo(2.6, .35, keys.p.pan); lfo(5.2, .3, vib.g.gain);
    // a metallic noise for hats and cymbals: six square waves at clangorous ratios, like the classic drum machines
    bufs.metal = L.buf(1.5, (d, s) => { const fr = [205.3, 304.4, 369.6, 522.7, 540, 800].map(f => f * 2.1); for (let i = 0; i < d.length; i++) { let x = 0; for (const f of fr) x += Math.sin(2 * Math.PI * f * i / s) > 0 ? 1 : -1; d[i] = x / 6 + (Math.random() * 2 - 1) * .15; } });
    const wave = amps => AC.createPeriodicWave(new Float32Array(amps.length), new Float32Array(amps));
    fluteWave = wave([0, 1, .22, .1, .04, .02]);
    warmWave = wave([0, ...Array.from({ length: 16 }, (_, i) => 1 / Math.pow(i + 1, 1.7))]);
    lastT = AC.currentTime;
    prewarm(score(cur(), deck.side));
    setInterval(tick, 30);
  });

  // ---------- instruments ----------
  // Pitched instruments are rendered once per note into small buffers (additive synthesis for struck bars
  // and strings, Karplus-Strong for plucked strings), then played back with a release and a velocity filter.
  const SR = 22050, cache = new Map();
  const F = m => L.mtof(m) * rpmF();
  function mkBuf(sec, fill) {
    const n = Math.floor(SR * sec), b = AC.createBuffer(1, n, SR), d = b.getChannelData(0); fill(d);
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); if (pk) for (let i = 0; i < n; i++) d[i] /= pk;
    return b;
  }
  // partials are [ratio, amplitude, decay seconds]; noise is [level, seconds, brightness] for the strike
  function additive(d, f, parts, o = {}) {
    for (const [r, a, tau] of parts) {
      if (f * r > SR * .45) continue;
      const w = 2 * Math.PI * f * r / SR, dec = Math.exp(-1 / (tau * SR)); let amp = a, ph = Math.random() * 6.28;
      for (let i = 0; i < d.length; i++) { d[i] += amp * Math.sin(ph); ph += w; amp *= dec; if (amp < 1e-5) break; }
    }
    const att = Math.floor(SR * (o.att || .003)); for (let i = 0; i < att && i < d.length; i++) d[i] *= i / att;
    if (o.noise) { const [lv, sec, br] = o.noise, n = Math.floor(SR * sec); let lp = 0; for (let i = 0; i < n && i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * br; d[i] += lp * lv * (1 - i / n) ** 2; } }
  }
  function ks(f, sec, bright, t60) {
    return mkBuf(sec, d => {
      const N = SR / f - .5, n0 = Math.ceil(N) + 2, rho = Math.pow(.001, 1 / (t60 * f)); let lp = 0;
      for (let i = 0; i < n0 && i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; d[i] = lp * Math.sin(Math.PI * i / n0); }
      for (let i = n0; i < d.length; i++) { const p = i - N, k = Math.floor(p), fr = p - k; d[i] = (d[k] * (1 - fr) + d[k + 1] * fr + d[k - 1] * (1 - fr) + d[k] * fr) * .5 * rho; }
    });
  }
  const INST = {
    // electric piano: a strong fundamental with a slowly beating twin, a soft second, and the tine's bark that dies fast
    keys: (f, m) => mkBuf(2.6, d => { const t0 = clamp(4 - (m - 48) * .05, 1.2, 4); additive(d, f, [[1, 1, t0], [1.0016, .3, t0], [2, .32, t0 * .45], [3, .1, t0 * .3], [4, .05, .4], [7.1, .1, .07], [10.4, .03, .04]], { noise: [.04, .006, .5] }); }),
    // felt piano: soft hammers, slightly stretched partials, two strings per note drifting against each other
    piano: (f, m) => mkBuf(3, d => { const t1 = clamp(5 - (m - 40) * .07, 1.1, 5), B = .00025 * (1 + (m - 40) / 30), parts = [];
      for (let n = 1; n <= 9; n++) { const r = n * Math.sqrt(1 + B * n * n), a = Math.exp(-(n - 1) * .55) / n ** .6, tau = t1 / (1 + .6 * (n - 1)); parts.push([r, a, tau], [r * 1.0007, a * .7, tau * .9]); }
      additive(d, f, parts, { att: .004, noise: [.05, .012, .25] }); }),
    // vibraphone bar: tuned 1 : 4 : 10, the upper partials gone almost at once, and the mallet's tick
    vibes: f => mkBuf(2.8, d => additive(d, f, [[1, 1, 2.6], [4, .22, .5], [10, .05, .1]], { att: .002, noise: [.06, .004, .7] })),
    musicbox: f => mkBuf(2, d => additive(d, f, [[1, 1, 1.6], [2.01, .16, .4], [4.07, .1, .12], [6.9, .04, .05]], { att: .001, noise: [.08, .002, .9] })),
    nylon: f => ks(f, 2.2, .45, 2.4),
    upright: f => ks(f, 1.7, .22, 1.6),
    ebass: f => ks(f, 3, .12, 3)
  };
  function getBuf(name, m) {
    const f = F(m), key = name + Math.round(f * 8);
    let b = cache.get(key);
    if (!b) { b = INST[name](f, m); cache.set(key, b); if (cache.size > 320) [...cache.keys()].slice(0, 100).forEach(k => cache.delete(k)); }
    return b;
  }
  // render the notes a side will need a few at a time, so nothing has to be built mid-groove
  const warmQ = []; let warming = false;
  function prewarm(sc) {
    if (!sc || !AC) return;
    const r = sc.rec, add = (n, m) => { if (INST[n]) warmQ.push([n, m]); };
    sc.bars.slice(0, 16).concat(sc.bars).forEach(b => { b.v.forEach(m => add(r.compI, m)); add(r.bassI, b.bass); b.mel.forEach(n => add(b.lead, n.m)); });
    if (!warming) warmStep();
  }
  function warmStep() {
    warming = true; const t0 = performance.now();
    while (warmQ.length && performance.now() - t0 < 6) { const [n, m] = warmQ.shift(); getBuf(n, m); }
    if (warmQ.length) setTimeout(warmStep, 25); else warming = false;
  }
  function note(name, m, t, dur, v, o = {}) {
    if (!INST[name]) return name === 'flute' ? flute(m, t, dur, v) : name === 'saw' ? sawLead(m, t, dur, v) : null;
    const b = getBuf(name, m), s = AC.createBufferSource(), g = L.gain(0);
    s.buffer = b; let node = s;
    if (o.vel != null) { const lp = L.bq('lowpass', (700 + o.vel * o.vel * 5000) * rpmF(), .5); s.connect(lp); node = lp; }
    node.connect(g); g.connect(buses[name]);
    const end = t + Math.max(.05, Math.min(dur, b.duration - .1)), rel = o.rel ?? .3;
    g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, end); g.gain.exponentialRampToValueAtTime(.0001, end + rel);
    s.start(t); s.stop(end + rel + .02);
  }
  function strum(name, notes, t, dur, v, spread, vel) { notes.forEach((m, i) => note(name, m, t + i * spread + rnd(0, .004), dur, v * (i ? .85 : 1) * rnd(.9, 1.05), { vel })); }
  // flute: a soft reed-less tone that scoops up to pitch, vibrato that blooms, and breath sitting on the note
  function flute(m, t, dur, v) {
    const f = F(m), o = AC.createOscillator(), g = L.gain(0), lfo = AC.createOscillator(), lg = L.gain(0), out = buses.flute, d = Math.max(.2, dur);
    o.setPeriodicWave(fluteWave); o.frequency.setValueAtTime(f * .985, t); o.frequency.exponentialRampToValueAtTime(f, t + .07);
    lfo.frequency.value = 4.8; L.chain(lfo, lg); lg.connect(o.frequency); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .007, t + .4);
    L.chain(o, L.bq('lowpass', f * 4, .5), g, out);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .08); g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(.0001, t + d + .2);
    const nb = L.src(L.bufs.white), ng = L.gain(0); L.chain(nb, L.bq('bandpass', f * 2, 4), ng, out);
    ng.gain.setValueAtTime(.0001, t); ng.gain.exponentialRampToValueAtTime(v * .9, t + .03); ng.gain.exponentialRampToValueAtTime(v * .2, t + .16); ng.gain.setValueAtTime(v * .2, t + d); ng.gain.exponentialRampToValueAtTime(.0001, t + d + .18);
    nb.start(t, rnd(0, 4)); nb.stop(t + d + .25); [o, lfo].forEach(x => { x.start(t); x.stop(t + d + .25); });
  }
  // pad: soft-edged waves, detuned and spread left and right, through a filter that slowly opens and closes
  function pad(notes, t, dur, v) {
    const r = rpmF(), g = L.gain(0), lp = L.bq('lowpass', 500 * r, .7); L.chain(lp, g, buses.pad);
    lp.frequency.setValueAtTime(450 * r, t); lp.frequency.linearRampToValueAtTime(1400 * r, t + dur * .5); lp.frequency.linearRampToValueAtTime(600 * r, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 1.6); g.gain.setValueAtTime(v, t + Math.max(1.7, dur - 1.8)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    notes.forEach(m => [-7, 7].forEach(c => { const o = AC.createOscillator(), p = AC.createStereoPanner(); o.setPeriodicWave(warmWave); o.frequency.value = F(m); o.detune.value = c + rnd(-2, 2); p.pan.value = c < 0 ? -.5 : .5; L.chain(o, p, lp); o.start(t); o.stop(t + dur + .05); }));
  }
  // ---------- rave synths ----------
  // supersaw: three detuned saws a note, a filter that snaps shut; long=true for a breakdown pad
  function supersaw(notes, t, dur, v, long = false) {
    const r = rpmF(), g = L.gain(0), lp = L.bq('lowpass', 6000 * r, 1); L.chain(lp, g, buses.stab);
    lp.frequency.setValueAtTime((long ? 900 : 6500) * r, t); lp.frequency.exponentialRampToValueAtTime((long ? 3500 : 1400) * r, t + (long ? dur * .8 : .18));
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (long ? .8 : .004)); g.gain.setValueAtTime(v, t + Math.max(.01, dur - (long ? .8 : .05))); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .08);
    notes.forEach(m => [-14, 0, 14].forEach(c => { const o = AC.createOscillator(), p = AC.createStereoPanner(); o.type = 'sawtooth'; o.frequency.value = F(m); o.detune.value = c + rnd(-3, 3); p.pan.value = c / 25; L.chain(o, p, lp); o.start(t); o.stop(t + dur + .12); }));
  }
  function sawLead(m, t, dur, v) {
    const r = rpmF(), g = L.gain(0), lp = L.bq('lowpass', 3200 * r, 2); L.chain(lp, g, buses.saw);
    lp.frequency.setValueAtTime(5000 * r, t); lp.frequency.exponentialRampToValueAtTime(2200 * r, t + .25);
    const d = Math.max(.08, dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .005); g.gain.setValueAtTime(v * .8, t + d); g.gain.exponentialRampToValueAtTime(.0001, t + d + .12);
    [[-9, 'sawtooth'], [9, 'sawtooth'], [-1200, 'square']].forEach(([c, ty]) => { const o = AC.createOscillator(); o.type = ty; o.frequency.value = F(m); o.detune.value = c; const og = L.gain(ty === 'square' ? .3 : 1); L.chain(o, og, lp); o.start(t); o.stop(t + d + .15); });
  }
  // acid bass: one saw through a screaming resonant filter whose envelope opens wider on accents
  function acid(m, t, dur, v, accent) {
    const r = rpmF(), o = AC.createOscillator(), lp = L.bq('lowpass', 400, 14), g = L.gain(0);
    o.type = 'sawtooth'; o.frequency.value = F(m); L.chain(o, lp, L.gain(.5), g, buses.acid);
    lp.frequency.setValueAtTime((accent ? 3200 : 1300) * r, t); lp.frequency.exponentialRampToValueAtTime(260 * r, t + (accent ? .22 : .14));
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * (accent ? 1.25 : 1), t + .004); g.gain.setValueAtTime(v, t + Math.max(.01, dur - .02)); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .03);
    o.start(t); o.stop(t + dur + .06);
  }
  function clap(t, v) { const r = rpmF(); [0, .011, .022].forEach((d, i) => L.burst(t + d, i === 2 ? .16 : .012, .16 * v, [[1250 * r, 'bandpass', 1.4]], { a: .0005, dest: buses.kit })); }
  function riser(t, dur, v) {
    const b = L.burst(t, dur, v, [[800, 'highpass'], [1200, 'bandpass', 2]], { a: dur * .95, dest: buses.cym });
    b.fs[1].frequency.setValueAtTime(900, t); b.fs[1].frequency.exponentialRampToValueAtTime(9000, t + dur);
  }
  // ---------- drums ----------
  function kick(t, v = 1, pump = .4) {
    const r = rpmF(), k = buses.kit;
    L.tone(125 * r, t, .42, .6 * v, { to: 46 * r, glide: .08, dest: k }); L.burst(t, .008, .1 * v, [[2500, 'highpass']], { a: .0005, dest: k });
    duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(1 - pump * Math.min(1, v), t); duck.gain.setTargetAtTime(1, t + .02, pump > .5 ? .09 : .12);
  }
  function snare(t, v = 1) {
    const r = rpmF(), k = buses.kit;
    L.tone(185 * r, t, .12, .1 * v, { to: 168 * r, dest: k }); L.tone(330 * r, t, .07, .05 * v, { dest: k });
    L.burst(t, .22, .2 * v, [[2000 * r, 'bandpass', .7]], { dest: k }); L.burst(t, .07, .08 * v, [[5000 * r, 'highpass']], { a: .0005, dest: k });
  }
  function hat(t, v, open = false, f = 7000) { L.burst(t, open ? .34 : .05, v, [[f * rpmF(), 'highpass'], [10000, 'peaking', 1.5, 5]], { buf: bufs.metal, a: .0008, dest: buses.hats }); }
  function ride(t, v) {
    const r = rpmF();
    L.burst(t, 1.1, v, [[5200 * r, 'bandpass', .8]], { buf: bufs.metal, a: .001, dest: buses.cym });
    L.burst(t, .3, v * .5, [[9000, 'highpass']], { buf: bufs.metal, a: .0008, dest: buses.cym });
    L.tone(3150 * r, t, .5, v * .08, { dest: buses.cym });
  }
  function crash(t, v) { L.burst(t, 2, v * .12, [[4200 * rpmF(), 'highpass']], { buf: bufs.metal, a: .004, dest: buses.cym }); L.burst(t, 1.6, v * .06, [[5000, 'highpass']], { a: .003, dest: buses.cym }); }
  function brush(t, v) { L.burst(t, .22, v, [[3200 * rpmF(), 'bandpass', .6]], { a: .035, dest: buses.kit }); }
  function rim(t, v) { L.tone(1750 * rpmF(), t, .03, v * .5, { dest: buses.perc }); L.burst(t, .015, v, [[2500 * rpmF(), 'bandpass', 3]], { a: .0005, dest: buses.perc }); }
  function shaker(t, v) { L.burst(t, .07, v, [[6500 * rpmF(), 'highpass'], [9000, 'peaking', 1, 4]], { a: .025, dest: buses.hats }); }
  function tom(t, f, v) { const r = rpmF(); L.tone(f * r, t, .3, .3 * v, { to: f * .72 * r, glide: .25, dest: buses.kit }); L.burst(t, .08, .05 * v, [[f * 2 * r, 'bandpass', 2]], { dest: buses.kit }); }
  function swell(t, dur, v) { L.burst(t, dur, v, [[2500 * rpmF(), 'highpass']], { a: dur * .9, dest: buses.cym }); }
  // the lock groove at the end of a side: one soft thump per turn
  function groove(t) { L.tone(55 * rpmF(), t, .14, .1, { to: 38, dest: vinylIn }); L.burst(t, .012, .07, [[1400, 'bandpass', 1.2]], { a: .0005, dest: vinylIn }); }

  // ---------- styles: what each kind of record plays on a step ----------
  const near = (m, lo, hi) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; };
  const fifth = r => r + 7 > 52 ? r - 5 : r + 7;
  function walk(x) {
    const pcs = x.c.pcs, r = x.root, beat = x.s >> 1, odd = x.bar.b % 2;
    const third = r + ([3, 4].find(i => pcs.includes((r + i) % 12)) ?? 4), fif = r + ([7, 6, 8].find(i => pcs.includes((r + i) % 12)) ?? 7);
    return near([r, odd ? fif : third, odd ? third + 12 : fif, x.nroot + (x.bar.b % 3 ? 1 : -1)][beat], 31, 55);
  }
  const STYLE = {
    lofi(x) {
      const { s, t, D, lv, v, ch } = x, d = lv.d;
      if (x.p === 'A' || x.kind === 'intro' || x.kind === 'outro' || x.kind === 'brk') {
        if (s === 0) strum('keys', ch, t, D * 15, .055 * v, .025, .75);
        if (s === 8 && d >= 1 && x.r(.45)) strum('keys', ch.slice(1), x.h(), D * 6, .03 * v, .015, .5);
      } else if (s === 0 || s === 6 || s === 10) strum('keys', ch, x.h(), D * (s ? 3.5 : 5.5), (s ? .038 : .055) * v, .012, s ? .55 : .8);
      if (lv.b >= 1) {
        if (s === 0) note('ebass', x.root, t, D * (x.p === 'B' ? 5 : 7), .34 * v);
        if (s === 6 && x.p === 'B') note('ebass', x.root, x.h(), D * 2, .22 * v);
        if (s === 10) note('ebass', x.r(.5) ? fifth(x.root) : near(x.root + 12, 33, 55), x.h(), D * 3.5, .26 * v);
        if (x.fill && s === 14) note('ebass', x.nroot + (x.nroot >= x.root ? -1 : 1), x.h(), D * 2, .24 * v);
      } else if (lv.b > 0 && s === 0) note('ebass', x.root, t, D * 15, .28 * v);
      if (d >= 1) {
        const fill = x.fill && x.kind !== 'outro';
        if (s === 0 || s === 10 || (s === 7 && x.r(.55)) || (d > 1 && s === 3 && x.r(.3))) kick(t, s === 0 ? 1 : .85);
        if ((s === 4 || s === 12) && !(fill && s === 12)) snare(x.h(), .85);
        if (fill && s >= 12) snare(x.h(), .2 + (s - 12) * .15);
        if (d > 1 && (s === 7 || s === 15) && x.r(.35)) snare(x.h(), .16);
        if (x.first && s === 0 && x.kind !== 'A') crash(t, .5);
      }
      if (d > 0) {
        if (s % 2 === 0) hat(x.h(), s % 4 === 0 ? .05 : .032); else if (x.r(d > 1 ? .5 : .18)) hat(x.h(), .018);
        if (d > 1 && s === 14 && x.r(.6)) hat(x.h(), .03, true);
      }
    },
    jazz(x) {
      const { s, t, D, lv, v, ch } = x, B = D * 2, d = lv.d;
      if (d > 0) { if (s % 2 === 0) ride(x.h(), (s === 2 || s === 6 ? .06 : .045) * v); else if ((s === 3 || s === 7) && !(x.fill && s === 7)) ride(x.h(), .032 * v); }
      if (d >= 1) {
        if (s === 2 || s === 6) { hat(x.h(), .03, false, 5500); brush(x.h(), .05 * v); }
        if (s % 2 === 0) brush(x.h(), .018 * v);
        if (d > 1 && s % 2 === 1 && x.r(.2)) snare(x.h(), .12);
        if (x.fill) { if (s === 5) snare(x.h(), .35); if (s === 7) { snare(x.h(), .5); kick(x.h(), .5); } }
        if (x.first && s === 0 && x.kind !== 'A') crash(t, .35);
        if (s === 0 && x.r(.35)) kick(t, .3);
      }
      if (lv.b >= 1 && s % 2 === 0) note('upright', walk(x), x.h(), B * .92, .36 * v);
      else if (lv.b > 0 && s === 0) note('upright', x.root, t, B * 3.6, .32 * v);
      // piano comping: the Charleston in A, pushed off-beats in B
      const hits = x.p === 'A' ? [0, 3] : [1, 4, 7];
      if ((hits.includes(s) && (s === 0 || x.r(.7))) || (s % 2 === 1 && x.r(.06))) strum('piano', ch, x.h(), B * (s === 0 ? 1.4 : .7), .06 * v, .006, .55);
    },
    bossa(x) {
      const { s, t, D, lv, v, ch } = x, odd = x.bar.b % 2, d = lv.d;
      const G = x.p === 'A' ? (odd ? [1, 3, 6] : [0, 2, 5]) : (odd ? [1, 4, 6] : [0, 3, 5, 7]);
      if (G.includes(s)) strum('nylon', ch, x.h(), D * 2.6, (s === 0 ? .2 : .15) * v, .013);
      if (lv.b >= 1) {
        if (s === 0) note('upright', x.root, t, D * 3, .34 * v);
        if (s === 3 && x.r(.4)) note('upright', fifth(x.root), x.h(), D, .16 * v);
        if (s === 4) note('upright', fifth(x.root), t, D * 3, .28 * v);
        if (x.fill && s === 7) note('upright', x.nroot + (x.nroot >= x.root ? -1 : 1), x.h(), D, .22 * v);
      } else if (lv.b > 0 && s === 0) note('upright', x.root, t, D * 7, .3 * v);
      const CL = odd ? [2, 4] : [0, 3, 6];
      if (d > 0) shaker(x.h(), (s % 2 ? .035 : .018) * v);
      if (d >= 1) {
        if (CL.includes(s)) rim(x.h(), .07 * v);
        if (s === 0 || s === 4) kick(t, .32); if ((s === 3 || s === 7) && x.r(.5)) kick(x.h(), .16);
        if (d > 1 && s === 6 && x.r(.35)) tom(x.h(), 140, .5);
        if (x.fill && s >= 5) tom(x.h(), 190 - (s - 5) * 30, .7);
      }
    },
    ambient(x) {
      const { s, t, D, lv, v, ch } = x, d = lv.d, hold = x.hold, start = x.bar.b % hold === 0;
      if (s === 0 && start) { pad(ch, t, D * 16 * hold + .8, .03 * v); if (lv.b > 0) note('ebass', x.root, t, D * 16 * hold - D, .3 * v, { rel: 1.2 }); }
      // felt piano drifting through the chord over the pad
      if (d >= 1 && s % 4 === 2 && x.r(.5)) note('piano', ch[(x.bar.b * 3 + (s >> 1)) % ch.length] + 12, x.h(), D * 8, .045 * v, { vel: .35, rel: .8 });
      if (d > 0 && s % 4 === 2) shaker(x.h(), .009 * v);
      if (d >= 1 && s === 0) kick(t, .22);
      if (d > 1 && s % 8 === 4) rim(x.h(), .03 * v);
      if (x.fill && s === 8 && x.kind !== 'outro') swell(t, D * 8, .04 * v);
      if (s % 4 === 0 && x.r(.05)) note('musicbox', near(ch[ch.length - 1] + 24, 76, 98), x.h(), 1, .025 * v);
    },
    rave(x) {
      const { s, t, D, lv, v, ch } = x, d = lv.d, drop = x.p === 'B' && d > 1, brk = x.kind === 'brk';
      const build = x.fill && ['B', 'B2'].includes(x.bar.next.kind);            // the bar before a drop
      // four on the floor, pumping everything else; it drops out for the last beat of a build
      if (d >= 1 && s % 4 === 0 && !(build && s >= 12)) kick(t, 1, drop ? .8 : .6);
      else if (d > 0 && d < 1 && s % 8 === 0) kick(t, .5, .3);
      if (d >= 1 && (s === 4 || s === 12) && !build) clap(x.h(), drop ? 1 : .8);
      if (d > 0 && s % 4 === 2) hat(t, drop ? .07 : .05, true);
      if (d >= 1 && s % 2 === 1) hat(x.h(), .022);
      if (drop && s % 4 === 3) hat(x.h(), .03);
      // acid bass: sixteenths in the drop, eighths otherwise
      if (lv.b >= 1 && (drop || s % 2 === 0) && !(build && s >= 12)) {
        const pat = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 3, 0, 12, 10];
        acid(near(x.root + pat[s] - 12, 28, 52), t, D * .85, .12 * v, s % 4 === 0 || pat[s] === 12);
      }
      // stabs on the off-beats in the drop, syncopated in A, a slow pad in the breakdown and intro
      if (drop && s % 4 === 2) supersaw(ch, t, D * 1.5, .028 * v);
      if (x.p === 'A' && d >= 1 && !build && (s === 0 || s === 6 || s === 10)) supersaw(ch, t, D * 2.5, .026 * v);
      if ((brk || x.kind === 'intro' || x.kind === 'outro') && s === 0) supersaw(ch, t, D * 16, .02 * v, true);
      // the build: a snare roll that speeds up and a riser into the drop
      if (build) {
        if (s === 0) riser(t, D * 16, .12 * v);
        if ((s < 8 && s % 2 === 0) || s >= 8) snare(x.h(), .2 + s * .04);
      }
      if (x.first && drop && s === 0) crash(t, 1);
    },
    waltz(x) {
      const { s, t, D, lv, v, ch } = x, B = D * 2, d = lv.d;
      if (lv.b >= 1 && s === 0) note('upright', x.root, t, B * 1.5, .36 * v);
      if (lv.b >= 1 && x.p === 'B' && s === 4 && x.r(.5)) note('upright', fifth(x.root), x.h(), B, .22 * v);
      if (lv.b > 0 && lv.b < 1 && s === 0) note('upright', x.root, t, B * 2.6, .32 * v);
      if (s === 2 || s === 4) strum('nylon', ch, x.h(), B * .8, .11 * v, .008);
      if (x.p === 'B' && s === 5 && x.r(.4)) note('nylon', ch[ch.length - 1], x.h(), D, .07 * v);
      if (d > 0 && (s === 2 || s === 4)) brush(x.h(), .03 * v);
      if (d >= 1 && s === 0) kick(t, .25);
      if (d > 1 && s % 2 === 1 && x.r(.25)) brush(x.h(), .015 * v);
      if (x.fill && s === 5 && d >= 1) snare(x.h(), .2);
    }
  };
  // the tune, on whichever instrument leads this section
  const LEADV = { piano: .08, keys: .07, vibes: .065, musicbox: .055, flute: .045, saw: .03 };
  function lead(name, n, x) {
    const sus = name === 'flute' || name === 'saw' ? n.len * x.D * .95 : n.len * x.D + .15;
    note(name, n.m, x.h(), sus, LEADV[name] * n.v * x.v, { vel: n.v, rel: name === 'flute' ? .2 : .45 });
  }
  function playStep(sc, i, t) {
    const rec = sc.rec, bar = sc.bars[Math.floor(i / sc.per)], s = i % sc.per;
    let lv = LV[bar.kind];
    if (bar.kind === 'outro' && bar.b >= bar.len / 2) lv = { d: 0, b: 0, v: .75 };
    const x = { s, t, D: sc.stepDur / rpmF(), v: lv.v, lv, bar, kind: bar.kind, p: bar.p, first: bar.b === 0, fill: bar.b === bar.len - 1,
      ch: bar.v, c: bar.c, root: bar.bass, nroot: bar.next.bass, hold: rec.hold || 1, h: () => t + rnd(-.006, .008), r: p => Math.random() < p };
    STYLE[rec.style](x);
    for (const n of bar.mel) if (n.s === s) lead(bar.lead, n, x);
  }

  // ---------- the deck ----------
  const up = (v, r) => Math.min(1, v + r), dn = (v, r) => Math.max(0, v - r);
  function go(s) { deck.state = s; notify(); }
  function needleDrop() {
    A.needle(true);
    const t = AC.currentTime; dRead = D0;
    needleG.gain.cancelScheduledValues(t); needleG.gain.setTargetAtTime(.85, t, .01);
    crackleG.gain.setTargetAtTime(isSp() ? .35 : 1, t, .05);
    deck.lead = isSp() ? .5 : deck.step === 0 ? 1.4 : .05; deck.runT = 0;
    nextT = t + deck.lead; lockT = t; deck.needle = true;
    if (isSp()) S().play();
  }
  function needleUp() {
    if (!deck.needle) return;
    deck.needle = false; A.needle(false);
    const t = AC.currentTime; needleG.gain.cancelScheduledValues(t); needleG.gain.setTargetAtTime(0, t, .02);
    // back the groove up by whatever was written but never heard, so the next drop picks up there
    const sc = score(cur(), deck.side);
    if (sc && deck.step < sc.total) deck.step = Math.max(0, deck.step - Math.round((dRead + Math.max(0, nextT - t)) * rpmF() / sc.stepDur));
    if (isSp()) S().pause();
  }
  function machine(dt) {
    // the platter: a motor that spins up quickly and coasts down slowly, or a hand on the record
    const tgt = deck.motor ? 1 : 0;
    if (deck.hand != null) deck.speed += (deck.hand - deck.speed) * Math.min(1, dt * 30);
    else if (deck.speed < tgt) deck.speed = Math.min(tgt, deck.speed + dt / (deck.speed < 0 ? .12 : .6));
    else if (deck.speed > tgt) deck.speed = Math.max(tgt, deck.speed - dt / (deck.motor || deck.speed > 1 ? .2 : 1.9));
    switch (deck.state) {
      case 'cue':
        deck.lift = up(deck.lift, dt / .15);
        if (deck.lift >= 1) { deck.arm = up(deck.arm, dt / .9); if (deck.arm >= 1 && deck.speed > .85) go('lower'); }
        break;
      case 'lower': deck.lift = dn(deck.lift, dt / .45); if (deck.lift <= 0) { needleDrop(); go('on'); } break;
      case 'on': {
        if (deck.lead > 0 && deck.speed > .8) deck.lead -= dt;
        const sc = score(cur(), deck.side);
        if (sc && deck.step >= sc.total) { deck.runT += dt; if (deck.runT > 14 && !deck.pending) stop(); }
        if (!deck.motor && deck.speed <= .02 && deck.hand == null) go('lift');
        break;
      }
      case 'lift': deck.lift = up(deck.lift, dt / .2); if (deck.lift >= 1) { needleUp(); go('return'); } break;
      case 'return':
        deck.arm = dn(deck.arm, dt / .8);
        if (deck.arm <= 0) { deck.lift = dn(deck.lift, dt / .2); if (deck.lift <= 0) { deck.motor = deck.motor && !deck.pending; go('idle'); } }
        break;
      case 'idle': if (deck.pending && !deck.swap) startSwap(); break;
    }
    if (deck.swap) swapStep(dt);
  }
  function startSwap() {
    const p = deck.pending; deck.pending = null; deck.motor = false;
    deck.swap = { kind: p.kind, from: deck.cur, to: p.to, play: p.play, k: 0, phase: p.kind === 'flip' ? 'flip' : 'off' };
    A.paperCup(true);
  }
  function swapStep(dt) {
    const w = deck.swap;
    w.k = Math.min(1, w.k + dt / (w.phase === 'flip' ? 1.5 : 1.05));
    if (w.phase === 'flip' && w.k >= .5 && !w.flipped) { w.flipped = true; deck.side = deck.side === 'A' ? 'B' : 'A'; }
    if (w.k < 1) return;
    if (w.phase === 'off') { w.phase = 'on'; w.k = 0; deck.cur = w.to; deck.side = 'A'; A.paperCup(true); return; }
    deck.swap = null; deck.step = 0; save(); A.paperCup(false);
    if (w.play) play(); else notify();
  }
  function tick() {
    const now = AC.currentTime, dt = Math.min(.1, Math.max(0, now - lastT)); lastT = now;
    machine(dt);
    const sc = score(cur(), deck.side), on = deck.state === 'on';
    if (on && sc && deck.lead <= 0) {
      while (deck.step < sc.total && nextT < now + LOOK) {
        playStep(sc, deck.step, nextT); anchors.push([nextT, deck.step]); if (anchors.length > 32) anchors.shift();
        nextT += stepLen(sc, deck.step) / rpmF(); deck.step++;
      }
      if (deck.step >= sc.total) { if (lockT < nextT) lockT = nextT + .6; while (lockT < now + LOOK) { groove(lockT); lockT += 1.8 / rpmF(); } }
    } else if (on && sc) nextT = Math.max(nextT, now + .02);
    // the groove reader: delay grows by (1 - speed) a second, so reading slows, stops or runs backwards with the platter
    let v = deck.speed;
    if (deck.hand == null && deck.motor && Math.abs(deck.speed - 1) < .01) v *= 1 + clamp((dRead - D0) * .5, -.03, .03);
    if (deck.hand == null && deck.speed > .9 && Math.abs(dRead - D0) > .5) {          // let go far from where the platter is: skip back into place
      needleG.gain.setValueAtTime(0, now); needleG.gain.setTargetAtTime(on ? .85 : 0, now + .03, .01); dRead = D0;
    }
    dRead = clamp(dRead + (1 - v) * dt, .02, DMAX);
    const wow = tt => .0005 * Math.sin(tt * NOM * rpmF()) + .00008 * Math.sin(tt * 37);   // once-a-turn wow, a whisper of flutter
    const p = reader.delayTime; p.cancelScheduledValues(now); p.setValueAtTime(clamp(dRead + wow(now), .01, DMAX), now);
    p.linearRampToValueAtTime(clamp(dRead + (1 - v) * .06 + wow(now + .06), .01, DMAX), now + .06);
    volG.gain.setTargetAtTime(volCurve(), now, .05);
    recG.gain.setTargetAtTime(cur().gain || 1, now, .05);
    toneF.frequency.setTargetAtTime(cur().tone || 6000, now, .1);
    motionG.gain.setTargetAtTime(clamp(Math.abs(deck.speed) * 2.2, 0, 1), now, .015);
    // Spotify can't be bent, so its volume follows the platter instead (it fades as it spins down)
    if (isSp()) S().setVolume(on && deck.lead <= 0 && A.on ? deck.vol * clamp(Math.abs(deck.speed), 0, 1) : 0);
  }

  // ---------- controls ----------
  function play() {
    if (!A.ensure()) return;
    const r = cur();
    if (r.spotify && !S().connected()) { S().openPanel(); return; }
    if (r.spotify) S().activate();
    deck.want = true; deck.motor = true;
    if (deck.swap || deck.pending) { if (deck.swap) deck.swap.play = true; else deck.pending.play = true; notify(); return; }
    if (deck.state === 'idle' || deck.state === 'return') go('cue');
    else if (deck.state === 'lift') go('lower');
    else if (deck.state === 'on' && r.spotify) S().play();
    notify();
  }
  function stop() {
    deck.want = false; deck.motor = false;
    if (deck.swap) deck.swap.play = false; if (deck.pending) deck.pending.play = false;
    if (isSp()) S().pause();
    if (deck.state === 'cue' || deck.state === 'lower') go('lift');
    notify();
  }
  const playing = () => deck.want;
  function toggle() { A.ensure(); playing() ? stop() : play(); }
  // put a record on (the same one turns it over); the arm lifts and returns first
  function load(id) {
    const r = byId(id); if (!r || deck.swap) return;
    A.ensure();
    if (r.spotify && !S().connected()) { S().openPanel(); return; }
    if (locked(r)) { C.toast('That record only plays at insane intensity.', true); return; }
    if (r.spotify) S().activate();
    if (r.spotify && deck.cur === id) { play(); return; }
    const wasOn = deck.want;
    deck.pending = { kind: id === deck.cur ? 'flip' : 'change', to: id, play: wasOn || r.spotify };
    if (deck.state !== 'idle') { deck.motor = false; if (isSp()) S().pause(); if (deck.state !== 'return') go('lift'); }
    notify();
  }
  const flip = () => { if (!isSp()) load(deck.cur); };
  function next() {
    if (isSp() && S().connected() && deck.want) { S().next(); return; }
    const list = RECS.filter(r => !r.spotify && (!locked(r) || r.id === deck.cur)), i = list.findIndex(r => r.id === deck.cur);
    load(list[(i + 1) % list.length].id);
  }
  function setRpm(r) { deck.rpm = r; save(); A.tick(true); score(cur(), deck.side); notify(); }
  function setVol(v) { deck.vol = clamp(v, 0, 1); save(); notify(); }

  // ---------- what the bar needs to draw and react ----------
  function progress() {
    if (isSp()) return S().progress();
    const sc = score(cur(), deck.side); if (!sc) return 0;
    return deck.step >= sc.total ? 1.04 : deck.step / sc.total;
  }
  // beats of what is coming out of the speakers right now (for ghosts bobbing along), or null
  function beat() {
    if (!AC || deck.state !== 'on' || deck.speed < .5 || deck.lead > 0) return null;
    if (isSp()) return S().playing ? performance.now() / 600 : null;
    const sc = score(cur(), deck.side); if (!sc || deck.step >= sc.total) return null;
    const ta = AC.currentTime - dRead; let a = null;
    for (const x of anchors) if (x[0] <= ta) a = x;
    if (!a) return null;
    return (a[1] + (ta - a[0]) * rpmF() / sc.stepDur) / sc.rec.spb;
  }
  const audible = () => beat() != null;
  function label() {
    const r = cur();
    if (!deck.want) return 'Record off';
    if (r.spotify) { const tr = S().track; return tr ? `♪ ${tr.name} · ${tr.artists}` : '♪ Spotify'; }
    return `♪ ${r.title} · side ${deck.side}`;
  }
  // a hand on the record: v is its speed relative to the motor (1 = normal, 0 = held, negative = pulled back)
  function hand(v) { if (v == null) { deck.hand = null; return; } A.ensure(); deck.hand = clamp(v, -4, 4); }

  A.setMusic = v => v ? play() : stop();
  Object.defineProperty(A, 'music', { get: playing });

  const _tap = () => volG, _score = (id, side) => score(byId(id), side);     // test hooks: measure the output, read a composed side
  return { _tap, _score, locked, RECS, byId, deck, cur, isSp, rpmF, NOM, play, stop, toggle, load, flip, next, setRpm, setVol, hand, progress, beat, audible, label, playing };
})();
