// View 2: a warm, hand-inked espresso bar at golden hour, with a no-pressure order game.
// Style: flat cel shading (base, one hard shadow, one highlight) with dark-brown ink outlines.
// Everything is drawn in a 1600x900 design space; the wall and counter are pre-rendered
// at device resolution whenever the window size changes.
Cafe.views.bar = (() => {
  const C = Cafe, A = C.audio, M = C.music, ctx = C.ctx, { rnd, lerp, clamp } = C;
  const DW = 1600, DH = 900, COUNTER = 640;
  const INK = '#3b2116';
  let W = 0, H = 0, s = 1, ox = 0, oy = 0, lastKey = '';

  function layout() {
    W = C.W; H = C.H;
    s = Math.min(W / DW, H / DH);
    if (W / H < 1.25) s = Math.min(W / 1480, H / DH);
    ox = W / 2 - 800 * s; oy = (H - DH * s) / 2;
    if (W / H < 1.25) oy = Math.max(oy, H * .42 - 450 * s);
    tod = C.tod();
    const key = [W, H, C.DPR, Math.round(tod.night * 20)].join('x');
    if (key !== lastKey) { lastKey = key; renderBg(); }
  }
  const design = () => ctx.setTransform(C.DPR * s, 0, 0, C.DPR * s, C.DPR * ox, C.DPR * oy);
  const screen = () => ctx.setTransform(C.DPR, 0, 0, C.DPR, 0, 0);
  const toD = (x, y) => [(x - ox) / s, (y - oy) / s];
  const font = (w, px, fam = 'Caveat, cursive') => `${w} ${px}px ${fam}`;
  const hr = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const sstep = k => k * k * (3 - 2 * k);
  function skyAt(h) { let i = 0; while (i < SKY.length - 2 && h >= SKY[i + 1][0]) i++; const [h0, a] = SKY[i], [h1, b] = SKY[i + 1], k = clamp((h - h0) / (h1 - h0), 0, 1); return a.map((c, j) => mix(c, b[j], k)); }
  const pal = n => { const o = {}; for (const k in DAY) o[k] = mix(DAY[k], NIGHT[k], n); return o; };

  // ---------- cel-shading helpers ----------
  function ink(w = 2.2, g = ctx) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  // fill a shape flat, add a hard-edged shadow and highlight inside it, then ink the outline
  function cel(path, base, shadeFn, shade, hiFn, hi, w = 2.2) {
    path(); ctx.fillStyle = base; ctx.fill();
    if (shadeFn || hiFn) {
      ctx.save(); path(); ctx.clip();
      if (shadeFn) { ctx.fillStyle = shade; shadeFn(); }
      if (hiFn) { ctx.fillStyle = hi; hiFn(); }
      ctx.restore();
    }
    if (w) { path(); ink(w); }
  }
  const rrP = (x, y, w, h, r) => () => C.rr(ctx, x, y, w, h, r);
  // cel metal: light steel with a shadow band on the right and a bright vertical glint
  function steel(x, y, w, h, r, horiz = false) {
    cel(rrP(x, y, w, h, r), '#d6d0cf',
      () => horiz ? ctx.fillRect(x, y + h * .62, w, h) : ctx.fillRect(x + w * .66, y, w, h), '#a79c9e',
      () => horiz ? ctx.fillRect(x, y + h * .14, w, Math.max(1.5, h * .12)) : ctx.fillRect(x + w * .18, y, Math.max(2, w * .07), h), '#fbf7f1');
  }
  function shadow(b, x, y, c = 'rgba(70,30,15,.35)') { const k = s * C.DPR; ctx.shadowColor = c; ctx.shadowBlur = b * k; ctx.shadowOffsetX = x * k; ctx.shadowOffsetY = y * k; }
  function noShadow() { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = ctx.shadowOffsetY = 0; }
  function castShadow(x, y, rx, ry, a = .28) { ctx.fillStyle = `rgba(90,40,20,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
  function shade(hex, k) {
    const c = C.hex(hex).map(v => k > 0 ? v + (255 - v) * k : v * (1 + k));
    return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  }
  const hexA = (h, a) => `rgba(${C.hex(h).join(',')},${a})`;
  // day palette (warm golden plaster) and night palette (the earlier dusky purple look)
  const DAY = { w0: '#d98a5c', w1: '#e9a372', w2: '#efb07c', glow: '#ffd696', wa: '#ad653c', wb: '#9a5532', wc: '#c47a4b', rail: '#c98552', railHi: '#e8a56c', ct: '#c98149', ctHi: '#e4a465', ctLo: '#a5612f', p1: '#8c4d2c', p2: '#94532f', pHi: '#a86438' };
  const NIGHT = { w0: '#231a38', w1: '#36284c', w2: '#46334f', glow: '#8a9cf0', wa: '#4a2e40', wb: '#3e2636', wc: '#5a3a4c', rail: '#5e3c4a', railHi: '#74505e', ct: '#7a4a3c', ctHi: '#94604a', ctLo: '#5a3428', p1: '#3e2430', p2: '#442834', pHi: '#523040' };
  const SKY = [[0, ['#0e1030', '#241c52', '#3e2c66', '#5a3a70']], [5, ['#1c1a48', '#4a3a7a', '#c07a9a', '#f0a890']], [7, ['#88a8dc', '#f2b8b0', '#ffd6a8', '#ffe6bc']],
    [10, ['#7ab2e6', '#a6cdee', '#d6e8f2', '#f4eedc']], [15.5, ['#86b0de', '#b8cfe6', '#f0d8bc', '#ffdcae']], [18, ['#9a78c0', '#f49c86', '#ffc98a', '#ffe2a6']],
    [20, ['#3a2f6a', '#7a4a8a', '#d07a8a', '#f0a080']], [21.5, ['#0e1030', '#241c52', '#3e2c66', '#5a3a70']], [24.01, ['#0e1030', '#241c52', '#3e2c66', '#5a3a70']]];
  let tod = C.tod();
  const mix = (a, b, k) => { const x = C.hex(a), y = C.hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join(''); };

  // ---------- pre-rendered wall + counter ----------
  const bg = document.createElement('canvas'), bgc = bg.getContext('2d');
  function renderBg() {
    bg.width = Math.max(1, Math.round(W * C.DPR)); bg.height = Math.max(1, Math.round(H * C.DPR));
    const g = bgc, P = pal(Math.round(tod.night * 20) / 20);
    g.setTransform(C.DPR * s, 0, 0, C.DPR * s, C.DPR * ox, C.DPR * oy);
    const x0 = -ox / s - 80, x1 = (W - ox) / s + 80, y0 = -oy / s - 40;
    // plaster wall
    let gr = g.createLinearGradient(0, y0, 0, 480);
    gr.addColorStop(0, P.w0); gr.addColorStop(.5, P.w1); gr.addColorStop(1, P.w2);
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, 490 - y0);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = hr(i, 1) < .5 ? 'rgba(255,230,190,.07)' : 'rgba(160,80,40,.05)';
      g.beginPath(); g.ellipse(x0 + hr(i, 2) * (x1 - x0), y0 + hr(3, i) * (480 - y0), 20 + hr(i, 4) * 60, 6 + hr(i, 5) * 14, hr(i, 6), 0, 7); g.fill();
    }
    // golden light bleeding around the window
    gr = g.createRadialGradient(920, 240, 60, 920, 260, 640);
    const ga = 1 - tod.night * .55;
    gr.addColorStop(0, hexA(P.glow, .75 * ga)); gr.addColorStop(.45, hexA(P.glow, .28 * ga)); gr.addColorStop(1, hexA(P.glow, 0));
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, 490 - y0);
    // wainscot
    g.fillStyle = P.wa; g.fillRect(x0, 478, x1 - x0, COUNTER - 478 + 2);
    for (let x = Math.floor(x0 / 150) * 150; x < x1; x += 150) {
      g.fillStyle = P.wb; g.fillRect(x + 14, 498, 122, 132);
      g.fillStyle = P.wc; g.fillRect(x + 14, 498, 122, 3); g.fillRect(x + 14, 498, 3, 132);
      g.strokeStyle = INK; g.lineWidth = 1.6; g.strokeRect(x + 14, 498, 122, 132);
    }
    g.fillStyle = P.rail; g.fillRect(x0, 470, x1 - x0, 14);
    g.fillStyle = P.railHi; g.fillRect(x0, 470, x1 - x0, 3);
    g.beginPath(); g.moveTo(x0, 470); g.lineTo(x1, 470); g.moveTo(x0, 484); g.lineTo(x1, 484); ink(2, g);
    // framed posters
    frame(g, 30, 80, 140, 190, () => {
      g.fillStyle = '#f4e6d0'; g.fillRect(44, 94, 112, 162);
      g.fillStyle = '#e8784f'; g.beginPath(); g.arc(100, 150, 34, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
      g.lineWidth = 6; g.lineCap = 'round';
      ['#3d6a78', '#7fb0a2', '#e3b25e'].forEach((c, i) => { g.strokeStyle = c; g.beginPath(); for (let x = 54; x <= 146; x += 4) g.lineTo(x, 205 + i * 14 + Math.sin(x * .12 + i) * 5); g.stroke(); });
    });
    frame(g, 470, 110, 110, 110, () => {
      g.fillStyle = '#3d6a78'; g.fillRect(482, 122, 86, 86);
      g.fillStyle = '#1e1a1c'; g.beginPath(); g.arc(525, 165, 34, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; for (let r = 14; r < 33; r += 4) { g.beginPath(); g.arc(525, 165, r, 0, 7); g.stroke(); }
      g.fillStyle = '#e8784f'; g.beginPath(); g.arc(525, 165, 10, 0, 7); g.fill();
    });
    // counter (screen space)
    g.setTransform(C.DPR, 0, 0, C.DPR, 0, 0);
    const cy = oy + COUNTER * s, top = 26 * s;
    g.fillStyle = P.ct; g.fillRect(0, cy, W, top);
    g.fillStyle = P.ctHi; g.fillRect(0, cy, W, 5 * s);
    g.fillStyle = P.ctLo; g.fillRect(0, cy + top - 6 * s, W, 6 * s);
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(120,60,25,.18)'; const yy = cy + 6 * s + hr(i, 3) * (top - 14 * s), xx = hr(i, 8) * W; g.fillRect(xx, yy, (40 + hr(i, 9) * 160) * s, Math.max(1, s)); }
    g.beginPath(); g.moveTo(0, cy); g.lineTo(W, cy); g.moveTo(0, cy + top); g.lineTo(W, cy + top); ink(2 * s, g);
    const pw = 70 * s;
    for (let x = ox % pw - pw, i = 0; x < W; x += pw, i++) {
      g.fillStyle = i % 2 ? P.p1 : P.p2; g.fillRect(x, cy + top, pw, H);
      g.fillStyle = P.pHi; g.fillRect(x + 3 * s, cy + top, 4 * s, H);
      g.beginPath(); g.moveTo(x, cy + top); g.lineTo(x, H); ink(1.6 * s, g);
    }
    gr = g.createLinearGradient(0, cy + top, 0, cy + top + 46 * s); gr.addColorStop(0, 'rgba(60,25,10,.55)'); gr.addColorStop(1, 'rgba(60,25,10,0)');
    g.fillStyle = gr; g.fillRect(0, cy + top, W, 46 * s);
    gr = g.createLinearGradient(0, cy + top, 0, H); gr.addColorStop(0, 'rgba(50,20,10,0)'); gr.addColorStop(1, 'rgba(50,20,10,.45)');
    g.fillStyle = gr; g.fillRect(0, cy + top, W, H);
  }
  function frame(g, x, y, w, h, art) {
    g.fillStyle = 'rgba(90,40,20,.25)'; g.fillRect(x + 6, y + 8, w, h);
    g.fillStyle = '#7a4a2c'; g.fillRect(x, y, w, h); g.fillStyle = '#9a6440'; g.fillRect(x, y, w, 4);
    g.beginPath(); g.rect(x, y, w, h); ink(2.2, g);
    art();
    g.beginPath(); g.rect(x + 12, y + 12, w - 24, h - 24); ink(1.4, g);
  }

  // ---------- recipes & progress ----------
  const RECIPES = [
    { id: 'espresso', name: 'Espresso', desc: 'shot', need: { shots: 1 }, unlock: 0, vessel: 'small' },
    { id: 'latte', name: 'Latte', desc: 'shot + milk', need: { shots: 1, milk: 1 }, unlock: 0, vessel: 'large' },
    { id: 'americano', name: 'Americano', desc: 'shot + water', need: { shots: 1, water: 1 }, unlock: 2, vessel: 'medium' },
    { id: 'mocha', name: 'Mocha', desc: 'cocoa + shot + milk', need: { cocoa: 1, shots: 1, milk: 1 }, unlock: 4, vessel: 'large' },
    { id: 'vanilla', name: 'Vanilla latte', desc: 'vanilla + shot + milk', need: { vanilla: 1, shots: 1, milk: 1 }, unlock: 6, vessel: 'large' },
    { id: 'hotchoc', name: 'Hot chocolate', desc: 'cocoa + milk', need: { cocoa: 1, milk: 1 }, unlock: 8, vessel: 'medium' },
    { id: 'caramel', name: 'Caramel latte', desc: 'caramel + shot + milk', need: { caramel: 1, shots: 1, milk: 1 }, unlock: 10, vessel: 'large' },
    { id: 'doppio', name: 'Doppio', desc: '2 shots', need: { shots: 2 }, unlock: 12, vessel: 'small' }];
  const KEYS = ['shots', 'milk', 'water', 'cocoa', 'vanilla', 'caramel'];
  const VOL = { shots: 1, water: 3, milk: 3, cocoa: .4, vanilla: .25, caramel: .25 };
  const recipeVol = r => KEYS.reduce((a, k) => a + (r.need[k] || 0) * VOL[k], 0);
  // takeaway cups: top width, height, rim ellipse, capacity (in drink units) and where each size's stack stands on the counter
  const VESSELS = { small: { w: 30, h: 40, ry: 4, cap: 2.3, sx: 1239 }, medium: { w: 38, h: 58, ry: 5, cap: 4.6, sx: 1277 }, large: { w: 44, h: 76, ry: 5.5, cap: 5.1, sx: 1321 } };
  const LIDX = 1200, STACK_N = 5, STACK_STEP = 7, LID_N = 7;
  const prog = (() => { try { const p = JSON.parse(localStorage.getItem('cafe-progress')); if (p && typeof p.served === 'number') return p; } catch (_) {} return { served: 0, tips: 0 }; })();
  const save = () => { try { localStorage.setItem('cafe-progress', JSON.stringify(prog)); } catch (_) {} };
  const unlocked = () => RECIPES.filter(r => prog.served >= r.unlock);

  // ---------- state ----------
  const glass = { shots: 0, milk: 0, water: 0, cocoa: false, vanilla: false, caramel: false };
  const st = {
    lamp: true, swing: 0, steaming: false, foam: 0, foamToasted: false, pitcherMilk: 0,
    brewing: false, brewT: 0, shotFill: 0, waterT: 0, milkPour: 0, cartonPour: 0,
    grindT: 0, hopper: 1, bell: 0, purr: 0, flash: 0, pumpV: 0, pumpC: 0, cocoaT: 0, pucks: 0,
    drip: null, spoon: 0, gauge: .3, zT: 0, noteT: 0, idleT: 0, spawnT: 0, vessel: 'large', taking: null, pp: { x: 632, y: 650, rot: 0 }
  };
  const PF_HOME = { x: 300, y: 483, rot: 0 };
  const PP_HOME = { x: 632, y: 650, rot: 0 };      // the milk pitcher stands a little forward on the counter, in front of the machine
  const bag = { x: 0, y: 0, rot: 0, seq: [], on: false };      // bag of beans the third ghost fetches
  const beanFall = [];      // milk pitcher resting under the wand
  const pf = { x: 300, y: 483, rot: 0, hl: 1, state: 'empty', fill: 0, seq: [] };     // portafilter; hl: how much of the handle shows side-on (small when it's turned to face you)
  const carton = { x: 70, y: 640, rot: 0, seq: [] };
  const cup = { x: 300, y: 610, rot: 0, seq: [], has: false, lid: false, fade: 1 };      // the takeaway cup in play
  const lidO = { x: 0, y: 0, rot: 0, seq: [], on: false, w: 40 };                        // a lid on its way to the cup
  const powder = [];
  const steam = [], words = [], grounds = [], coins = [], falling = [], motes = [];
  const glassEmpty = () => !glass.shots && !glass.milk && !glass.water && !glass.cocoa && !glass.vanilla && !glass.caramel && st.shotFill === 0;
  const sig = () => ({ shots: glass.shots, milk: glass.milk > .5 ? 1 : 0, water: glass.water > .5 ? 1 : 0, cocoa: +glass.cocoa, vanilla: +glass.vanilla, caramel: +glass.caramel });
  const matches = r => { const g = sig(); return KEYS.every(k => (r.need[k] || 0) === g[k]); };
  function clearGlass() { Object.assign(glass, { shots: 0, milk: 0, water: 0, cocoa: false, vanilla: false, caramel: false }); }
  const volume = () => glass.shots + st.shotFill + glass.water * 3 + glass.milk * 3 + (glass.cocoa ? .4 : 0) + (glass.vanilla ? .25 : 0) + (glass.caramel ? .25 : 0);
  const fillLevel = () => clamp(volume() / VESSELS[st.vessel].cap, 0, 1);

  // how fast the ghosts work, set by the intensity dial
  const SPD = () => C.intensity.speed();
  // run a queue of tweens on an object: {to:{x,y,rot}, dur, start(), end()}
  function runSeq(o, dt) {
    const sg = o.seq[0]; if (!sg) return;
    if (sg.t === undefined) { sg.t = 0; sg.from = {}; for (const key in sg.to) sg.from[key] = o[key]; sg.start && sg.start(); }
    sg.t += sg.to ? dt * SPD() : dt;
    const k = sg.dur ? Math.min(1, sg.t / sg.dur) : 1, e = sstep(k);
    if (sg.to) for (const key in sg.to) o[key] = lerp(sg.from[key], sg.to[key], e);
    if (sg.arc) o.y -= Math.sin(Math.PI * e) * sg.arc;          // thrown things fly in an arc
    if (k >= 1) { o.seq.shift(); sg.end && sg.end(); }
  }

  // ---------- orders, printed on a rolling receipt ----------
  const NAMES = ['Sam', 'Jo', 'Riley', 'Alex', 'Mika', 'Noor', 'Kai', 'Ari', 'Lou', 'Rosa', 'Theo', 'Yuki', 'Ines', 'Remy', 'Bea', 'Omar'];
  const orders = [], torn = [];      // order: {no, name, r, state: 'printing' | 'open' | 'served', t}
  let orderNo = prog.served + 1, lastNew = null;
  const queue = () => orders.filter(o => o.state === 'open' || o.state === 'printing');
  const current = () => orders.find(o => o.state === 'open') || null;
  function spawn() {
    const un = unlocked();
    let r = C.pick(un);
    const fresh = un.find(x => x.unlock === prog.served && x.unlock > 0 && x.id !== lastNew);
    if (fresh) { r = fresh; lastNew = fresh.id; }
    orders.push({ no: orderNo++, name: C.pick(NAMES.filter(n => !orders.some(o => o.name === n))), r, state: 'printing', t: 0 });
    A.print(1.1);
  }

  // ---------- window (generated once) ----------
  const WX = 690, WY = 70, WWd = 460, WHt = 330;
  const buildings = [], rain = [], drops = [], clouds = [];
  {
    let x = WX - 10;
    while (x < WX + WWd) {
      const w = rnd(42, 92), h = rnd(60, 200), lit = [];
      for (let yy = 12; yy < h - 10; yy += 16) for (let xx = 8; xx < w - 8; xx += 14) if (Math.random() < .22) lit.push([xx, yy]);
      buildings.push({ x, w, h, c: C.pick(['#8a5a86', '#7a4f7c', '#946290']), lit, ant: Math.random() < .3 });
      x += w + rnd(-6, 4);
    }
    for (let i = 0; i < 5; i++) clouds.push({ x: rnd(WX - 60, WX + WWd), y: rnd(WY + 20, WY + 140), w: rnd(70, 140), v: rnd(3, 8) });
    for (let i = 0; i < 55; i++) rain.push({ x: rnd(WX - 60, WX + WWd), y: rnd(WY, WY + WHt), v: rnd(650, 950), l: rnd(12, 22) });
    for (let i = 0; i < 22; i++) drops.push({ x: rnd(WX + 6, WX + WWd - 6), y: rnd(WY + 6, WY + WHt - 6), r: rnd(1.5, 3.5), v: 0 });
    for (let i = 0; i < 40; i++) motes.push({ x: rnd(640, 1200), y: rnd(380, 640), ph: rnd(0, 6), v: rnd(3, 9) });
  }
  // beans in the hopper: packed rows, bottom first
  const hopperBeans = [];
  for (let row = 0; row < 15; row++) for (let i = 0; i < 9; i++) hopperBeans.push({ row, u: (i + (row % 2) * .5 + rnd(-.15, .15)) / 9, r: rnd(-1.2, 1.2), c: C.pick(['#6b3a1f', '#5a2f18', '#7a4426']) });

  // ---------- hotspots ----------
  const pfIdle = () => !pf.seq.length;
  const atHome = () => Math.abs(pf.x - PF_HOME.x) < .5 && Math.abs(pf.y - PF_HOME.y) < .5 && Math.abs(pf.rot) < .01;
  const pfLabel = () => !pfIdle() ? null : pf.state === 'used' ? 'Portafilter: knock out the used puck' : pf.state === 'empty' ? 'Portafilter: grind beans into it' : 'Portafilter is loaded: pull a shot';
  const cupLabel = () => {
    if (!cup.has) return null;
    if (cup.lid) return 'Ring the bell to serve';
    if (st.foam >= .8 && st.pitcherMilk && !glass.milk && !glass.water) return 'Pour the milk in';
    if (glassEmpty()) return 'Empty cup';
    return 'Ring the bell to serve';
  };
  const SW = { x: 226, y: 226, k: 1 };      // the lamp's light switch on the wall; k: where its toggle is, 1 up (on) to 0 down (off)
  const HS = [
    ['cupS', VESSELS.small.sx - 17, 640 - (STACK_N - 1) * STACK_STEP - 46, 34, 46 + (STACK_N - 1) * STACK_STEP, () => 'Small cups (espresso, doppio)'],
    ['cupM', VESSELS.medium.sx - 21, 640 - (STACK_N - 1) * STACK_STEP - 64, 42, 64 + (STACK_N - 1) * STACK_STEP, () => 'Medium cups (americano, hot chocolate)'],
    ['cupL', VESSELS.large.sx - 24, 640 - (STACK_N - 1) * STACK_STEP - 82, 48, 82 + (STACK_N - 1) * STACK_STEP, () => 'Large cups (lattes, mocha)'],
    ['lids', LIDX - 24, 640 - LID_N * 4 - 16, 48, LID_N * 4 + 16, () => cup.has && !cup.lid && !glassEmpty() ? 'Put a lid on the cup' : 'Lids'],
    ['receipt', 1334, 440, 134, 200, () => { const c = current(); return c ? `Order #${c.no}: ${c.r.name} for ${c.name}` : 'Receipt printer'; }],
    ['steam', 545, 395, 140, 255, () => st.pitcherMilk ? 'Steam wand: hold to froth the milk' : 'Milk pitcher (empty): fill it from the carton'],
    ['water', 366, 388, 32, 34, () => 'Hot water'],
    ['brew', 283, 388, 34, 34, () => 'Pull a shot'],
    ['pf', 150, 470, 195, 42, pfLabel],
    ['group', 255, 424, 90, 46, () => 'Pull a shot'],
    ['cup', 262, 500, 80, 110, cupLabel],
    ['tray', 180, 604, 360, 30, () => glassEmpty() ? 'Drip tray' : 'Tip the drink out'],
    ['carton', 42, 528, 64, 114, () => 'Milk carton: fill the pitcher'],
    ['grind', 700, 318, 124, 322, () => st.hopper < .12 ? 'Refill the hopper' : 'Grind beans'],
    ['vanilla', 838, 500, 50, 140, () => 'Vanilla syrup'],
    ['caramel', 888, 500, 50, 140, () => 'Caramel syrup'],
    ['cocoa', 944, 570, 62, 70, () => 'Cocoa'],
    ['knockbox', 1008, 585, 74, 55, () => pf.state === 'used' ? 'Knock out the used puck' : 'Knock box'],
    ['tips', 1082, 572, 46, 68, () => `Tips: $${prog.tips.toFixed(2)}`],
    ['bell', 1124, 596, 54, 48, () => queue().length ? 'Ring to serve the drink' : 'Ring the bell'],
    ['lamp', 280, 90, 160, 125, () => st.lamp ? 'Lamp off' : 'Lamp on'],
    ['lamp', SW.x - 18, SW.y - 26, 36, 52, () => st.lamp ? 'Light switch: lamp off' : 'Light switch: lamp on'],
    ['cat', 968, 330, 180, 84, () => 'Pet the cat'],
    ['window', WX, WY, WWd, WHt, () => 'Summon thunder'],
    ['board', 1250, 60, 300, 270, () => `Menu: ${unlocked().length} of ${RECIPES.length} drinks unlocked`],
    ['plant', 1170, 0, 75, 340, () => 'Water the plant'],
    ['plant', 1244, 370, 50, 62, () => 'Water the plant']
  ];
  const article = n => (/^[AEIOU]/.test(n) ? 'an ' : 'a ') + n.toLowerCase();
  function hit(x, y) {
    const [dx, dy] = toD(x, y);
    return HS.find(h => dx >= h[1] && dx <= h[1] + h[3] && dy >= h[2] && dy <= h[2] + h[4] && h[5]()) || null;
  }

  // ---------- actions ----------
  function say(txt, x, y, col = '#fff3e0', size = 26) { words.push({ txt, x, y, vx: rnd(-8, 8), vy: -rnd(22, 36), age: 0, life: 2.4, col, size }); }
  const busy = () => st.brewing || st.waterT > 0 || st.milkPour > 0 || !pfIdle() || carton.seq.length > 0 || cup.seq.length > 0 || lidO.seq.length > 0;
  function waitUp() { if (auto.force || !busy()) return false; C.toast('Hang on, still finishing the last step.'); return true; }
  // anything that goes into the drink needs an open cup under the group head
  function needCup() {
    if (!cup.has) { C.toast('Take a cup from the stack first.'); return true; }
    if (cup.lid) { C.toast('The lid is on. Ring the bell to serve.'); return true; }
    return false;
  }
  function startSteam() {
    if (st.steaming || st.milkPour > 0 || carton.seq.length) return;
    if (!st.pitcherMilk) { C.toast('The pitcher is empty. Click the milk carton to fill it.'); return; }
    st.steaming = true; A.steamStart();
  }
  function stopSteam() { if (!st.steaming) return; st.steaming = false; A.steamStop(); }
  function brew() {
    if (waitUp() || needCup()) return;
    if (pf.state === 'empty') { C.toast('The portafilter is empty. Grind some beans first.'); return; }
    if (pf.state === 'used') { C.toast('There is a used puck in the portafilter. Knock it out first.'); return; }
    if (glass.milk || glass.water) { C.toast('Pull the shot before adding milk or water.'); return; }
    if (glass.shots >= 2) { C.toast('That cup already has two shots.'); return; }
    st.brewing = true; st.brewT = 0; A.button(); A.brew(4.2);
  }
  function water() {
    if (waitUp() || needCup()) return;
    if (glass.water || glass.milk) { C.toast('No room for water in that one.'); return; }
    st.waterT = 2.2; A.button(); A.water(2.2);
  }
  // The portafilter is carried high, over the steam knob, the wand and the pitcher (PF_UP) and over the grinder's
  // hopper (PF_HIGH), and turns its handle towards you before it goes down into the grinder or the knock box,
  // so it never passes through anything on the counter (check with Cafe.views.bar._clipCheck()).
  const PF_UP = 374, PF_HIGH = 292, PF_GX = 650;
  const unlockPf = () => [{ to: { x: 300, y: 500, rot: .08 }, dur: .25, start: () => A.lock() }, { to: { x: 330, y: PF_UP, rot: 0 }, dur: .35 }];
  const lockPf = () => [{ to: { x: 330, y: PF_UP, rot: 0 }, dur: .45 }, { to: { x: 300, y: 500, rot: .08 }, dur: .35 }, { to: PF_HOME, dur: .25, end: () => A.lock() }];
  function grind() {
    if (waitUp()) return;
    if (st.hopper < .12) { st.hopper = 1; A.refill(); C.toast('Hopper refilled with fresh beans.'); return; }
    if (pf.state === 'used') { C.toast('Knock out the used puck first: click the knock box.'); return; }
    if (pf.state === 'filled') { C.toast('The portafilter is already loaded. Pull a shot.'); return; }
    pf.seq.push(...unlockPf(), { to: { x: PF_GX, y: PF_UP }, dur: .45 }, ...grindAt(), ...lockPf());
  }
  // from above the pitcher: turn the handle to face you, go down into the grinder's fork, grind and tamp, and come back up
  const grindAt = () => [{ to: { hl: .15 }, dur: .2 }, { to: { x: 665, y: 480 }, dur: .2 }, { to: { x: 750, y: 530 }, dur: .2 }, { to: { x: 762, y: 600 }, dur: .2 },
    { dur: 1.8, start: () => { st.grindT = 1.8; A.grind(1.8); } },
    { to: { y: 592 }, dur: .12, start: () => A.tamp() }, { to: { y: 600 }, dur: .12, end: () => { pf.state = 'filled'; pf.fill = 1; } },
    { to: { x: 750, y: 530 }, dur: .2 }, { to: { x: 665, y: 480 }, dur: .2 }, { to: { x: PF_GX, y: PF_UP }, dur: .2 }, { to: { hl: 1 }, dur: .2 }];
  // thenGrind (autopilot): carry the clean portafilter straight to the grinder instead of locking it back in first
  function knock(thenGrind) {
    if (waitUp()) return;
    if (pf.state === 'empty') { C.toast('The portafilter is already clean.'); return; }
    if (pf.state === 'filled') { C.toast('That is fresh coffee. Pull a shot with it first.'); return; }
    const KX = 1043;
    pf.seq.push(...unlockPf(), { to: { x: PF_GX, y: PF_UP }, dur: .45 }, { to: { y: PF_HIGH }, dur: .2 }, { to: { x: KX }, dur: .5 },
      { to: { hl: .15 }, dur: .2 }, { to: { y: 556 }, dur: .35 }, { to: { rot: Math.PI }, dur: .3 },
      { to: { y: 572 }, dur: .09, end: () => A.knock(1) }, { to: { y: 556 }, dur: .14 },
      { to: { y: 572 }, dur: .09, end: () => { A.knock(1); pf.state = 'empty'; pf.fill = 0; falling.push({ x: KX, y: 586, v: 0 }); } },
      { to: { y: 556 }, dur: .14 }, { to: { rot: 0 }, dur: .3 },
      { to: { y: PF_HIGH }, dur: .35 }, { to: { hl: 1 }, dur: .2 }, { to: { x: PF_GX }, dur: .5 }, { to: { y: PF_UP }, dur: .2 });
    if (thenGrind === true && st.hopper >= .12) pf.seq.push(...grindAt(), ...lockPf());
    else pf.seq.push(...lockPf());
  }
  function fillPitcher() {
    if (waitUp() || st.steaming) return;
    if (st.pitcherMilk) { C.toast('The pitcher already has milk.'); return; }
    // up past the machine's edge, over the portafilter, then tipped to pour from left of the steam wand
    carton.seq.push({ to: { x: 90, y: 448, rot: 0 }, dur: .4 }, { to: { x: 420, y: 448, rot: .3 }, dur: .5 }, { to: { x: 484, y: 550, rot: 1.18 }, dur: .45 },
      { dur: 1.2, start: () => { st.cartonPour = 1; A.glug(1.2); }, end: () => { st.cartonPour = 0; st.pitcherMilk = 1; st.foam = 0; st.foamToasted = false; } },
      { to: { x: 420, y: 448, rot: .3 }, dur: .45 }, { to: { x: 90, y: 448, rot: 0 }, dur: .5 }, { to: { x: 70, y: 640, rot: 0 }, dur: .4 });
  }
  const landed = () => A.paperCup();
  // cups (and lids) travel along the front edge of the counter, in front of everything standing on it
  const FRONT_Y = 662;
  const cupTrip = (x, action) => cup.seq.push({ to: { y: FRONT_Y }, dur: .25 }, { to: { x }, dur: .85, end: landed }, ...action, { to: { x: 300 }, dur: .85 }, { to: { y: 610 }, dur: .25, end: landed });
  function syrup(k) {
    if (waitUp() || needCup()) return;
    if (glass[k]) { C.toast(`It already has ${k}.`); return; }
    const bx = k === 'vanilla' ? 863 : 913;
    cupTrip(bx - 30, [{ dur: .25, start: () => { if (k === 'vanilla') st.pumpV = 1; else st.pumpC = 1; A.pump(); } },
      { dur: .65, start: () => { st.drip = { x: bx - 27, k }; }, end: () => { st.drip = null; glass[k] = true; } }]);
  }
  function cocoa() {
    if (waitUp() || needCup()) return;
    if (glass.cocoa) { C.toast('It already has cocoa.'); return; }
    cupTrip(922, [{ dur: 1.1, start: () => { st.spoon = .0001; A.cocoa(); }, end: () => { st.spoon = 0; glass.cocoa = true; } }]);
  }
  function cupClick() {
    if (!cup.has || waitUp()) return;
    if (cup.lid) { C.toast('The lid is on. Ring the bell to serve.'); return; }
    if (st.foam >= .8 && st.pitcherMilk && !glass.milk && !glass.water) { st.milkPour = .001; A.pourMilk(1.6); return; }
    const q = current();
    if (glassEmpty()) { C.toast(q ? `Start on ${q.name}'s ${q.r.name.toLowerCase()}. The ticket has the steps.` : 'The cup is empty.'); return; }
    if (q && matches(q.r)) { C.toast('Looks right. Ring the bell to serve.'); return; }
    C.toast(st.steaming || st.foam > 0 ? 'Keep steaming until the milk is silky.' : 'Check the ticket for what is still missing.');
  }
  function dump() {
    if (!cup.has || glassEmpty() || waitUp()) return;
    clearGlass(); cup.lid = false; A.dump(); say('tipped out', 380, 590, '#fff3e0', 22);
  }
  function serve() {
    st.bell = 1; A.ding();
    const c = current();
    if (!c) { C.toast('No orders right now.'); return; }
    if (busy() || st.handoffDue) { C.toast('Almost ready...'); return; }
    if (!cup.has || glassEmpty()) { C.toast(`Make ${c.name} ${article(c.r.name)} first.`); return; }
    if (!cup.lid) { C.toast('Put a lid on first: click the stack of lids.'); return; }
    const rightCup = st.vessel === c.r.vessel;
    if (matches(c.r) && rightCup) {
      const tip = Math.round(rnd(1, 2.5 + c.r.unlock * .1) * 4) / 4;
      const before = unlocked().length;
      prog.served++; prog.tips += tip; save();
      c.state = 'served'; c.t = 0;
      say(`thanks, ${c.name}!`, 1400, 500, '#fff3e0', 26);
      if (auto.on) cheer();
      for (let i = 0; i < 4; i++) coins.push({ x0: 1400, y0: 600, t: -i * .12 });
      A.coins(4);
      st.handoffDue = true;
      const now = unlocked();
      if (now.length > before) setTimeout(() => C.toast(`New on the menu: ${now[now.length - 1].name}!`), 900);
      else C.toast(`${c.name} tipped $${tip.toFixed(2)}.`);
    } else { st.receiptShake = 1; C.toast(`Not quite: ${c.name} asked for ${article(c.r.name)}${rightCup ? '' : ` in a ${c.r.vessel} cup`}.`); A.wrong(); }
  }
  // ---------- takeaway cups: from the stack, a lid on top, then off to the customer ----------
  const stackTop = size => 640 - (STACK_N - 1) * STACK_STEP;          // base of the top cup in a stack
  const lidTop = () => 640 - (LID_N - 1) * 4;
  function fetchFrom(size) {
    const v = VESSELS[size];
    st.vessel = size; st.taking = size; cup.has = true; cup.lid = false; cup.fade = 1;
    cup.x = v.sx; cup.y = stackTop(size); cup.rot = Math.PI;
    cup.seq.push({ to: { y: stackTop(size) - 30 }, dur: .3, start: () => A.paperCup(true) }, { to: { y: FRONT_Y }, dur: .3 }, { to: { x: 300, rot: 0 }, dur: 1.0 },
      { to: { y: 610 }, dur: .25, end: () => { st.taking = null; landed(); } });
  }
  function takeCup(size) {
    if (waitUp()) return;
    if (!current()) { C.toast('No orders yet. Wait for the printer.'); return; }
    takeCupNow(size);
  }
  function takeCupNow(size) {
    if (cup.has) {
      if (!glassEmpty()) { C.toast('There is a drink in that cup. Tip it out at the drip tray first.'); return; }
      if (st.vessel === size) { C.toast(`There is already a ${size} cup out.`); return; }
      // put the empty cup back on its own stack, then bring the new size
      const v = VESSELS[st.vessel];
      cup.lid = false;
      cup.seq.push({ to: { y: FRONT_Y }, dur: .25 }, { to: { x: v.sx, rot: Math.PI }, dur: 1.0 }, { to: { y: stackTop(st.vessel) - 30 }, dur: .3 },
        { to: { y: stackTop(st.vessel) }, dur: .25, end: () => { cup.has = false; cup.rot = 0; A.paperCup(true); fetchFrom(size); } });
      return;
    }
    fetchFrom(size);
  }
  function putLid() {
    if (waitUp()) return;
    if (!cup.has) { C.toast('Take a cup from the stack first.'); return; }
    if (cup.lid) { C.toast('It already has a lid.'); return; }
    if (glassEmpty()) { C.toast('Make the drink before the lid goes on.'); return; }
    // the cup comes forward to the front of the counter, and the lid comes along the front to meet it
    const v = VESSELS[st.vessel], top = FRONT_Y - v.h;
    cup.seq.push({ to: { y: FRONT_Y }, dur: .3 });
    Object.assign(lidO, { x: LIDX, y: lidTop(), rot: 0, on: true, w: v.w + 5 });
    lidO.seq.push({ to: { y: lidTop() - 30 }, dur: .25, start: () => A.paperCup(true) }, { to: { y: FRONT_Y - 4 }, dur: .25 }, { to: { x: 360 }, dur: .8 },
      { to: { y: top - 34 }, dur: .25 }, { to: { x: 300 }, dur: .15 },
      { to: { y: top }, dur: .2, end: () => { lidO.on = false; cup.lid = true; A.lidSnap(); cup.seq.push({ to: { y: 610 }, dur: .25, end: landed }); } });
  }
  // a served drink is whisked off to the pickup, then the bar is ready for a fresh cup
  function handOff() {
    st.handoffDue = false; cup.leaving = true;
    // carried along above the counter and out past the right-hand edge of the screen, to the customer
    const ex = offRight();
    cup.seq.push({ to: { y: FRONT_Y }, dur: .25 }, { to: { x: ex }, dur: .6 + (ex - 300) / 700 }, { dur: 0, end: cupGone });
  }
  function cupGone() { cup.has = false; cup.lid = false; cup.fade = 1; cup.leaving = false; cup.spin = false; cup.rot = 0; clearGlass(); cup.x = 300; cup.y = 610; }
  // insane: the super ghost flings the finished cup across the bar to the pickup, spinning
  function tossCup() {
    st.handoffDue = false; cup.leaving = true; cup.spin = true;
    const ex = offRight();
    cup.seq.push({ to: { y: 584 }, dur: .14 }, { to: { x: ex, y: 470, rot: Math.PI * 5 }, dur: .9 + (ex - 300) / 1400, arc: 260, start: () => A.paperCup(true) }, { dur: 0, end: cupGone });
  }
  // just past the right-hand edge of whatever the screen shows, in design space
  const offRight = () => (W - ox) / s + 90;
  function thunder() { st.flash = 1; setTimeout(() => A.thunder(), 450); }
  function act(id, c) {
    switch (id) {
      case 'brew': case 'group': brew(); break;
      case 'water': water(); break;
      case 'pf': pf.state === 'used' ? knock() : pf.state === 'empty' ? grind() : brew(); break;
      case 'knockbox': knock(); break;
      case 'cup': cupClick(); break;
      case 'tray': dump(); break;
      case 'carton': fillPitcher(); break;
      case 'grind': grind(); break;
      case 'vanilla': case 'caramel': syrup(id); break;
      case 'cocoa': cocoa(); break;
      case 'cupS': takeCup('small'); break;
      case 'cupM': takeCup('medium'); break;
      case 'cupL': takeCup('large'); break;
      case 'lids': putLid(); break;
      case 'tips': A.coins(2); say(`$${prog.tips.toFixed(2)}`, 1105, 560, '#ffe08a', 24); break;
      case 'bell': serve(); break;
      case 'receipt': break;
      case 'record': A.switch(); M.toggle(); break;
      case 'lamp': st.lamp = !st.lamp; A.switch(); break;
      case 'cat': st.purr = 3.2; A.purr(3.2); say('prrr', 1030, 320, '#ffd0e0'); break;
      case 'window': thunder(); break;
      case 'board': A.chalk(); break;
      case 'plant': A.watering(.9); say('thanks', 1210, 330, '#d8f5c8', 22); break;
    }
  }

  // ---------- ticket (HTML) ----------
  const tk = { name: document.getElementById('tkName'), drink: document.getElementById('tkDrink'), steps: document.getElementById('tkSteps'), served: document.getElementById('tkServed'), tips: document.getElementById('tkTips') };
  let tkKey = '';
  // the steps for an order, each with whether it is done and the action that does it
  function orderRows(c) {
    const n = c.r.need, rows = [];
    rows.push([`Take a ${c.r.vessel} cup from the stack`, cup.has && st.vessel === c.r.vessel, () => takeCup(c.r.vessel), 'stack']);
    if (n.cocoa) rows.push(['Spoon in cocoa', glass.cocoa, cocoa, 'cocoa']);
    if (n.vanilla) rows.push(['Pump vanilla syrup', glass.vanilla, () => syrup('vanilla'), 'cup']);
    if (n.caramel) rows.push(['Pump caramel syrup', glass.caramel, () => syrup('caramel'), 'cup']);
    if (n.shots) {
      const done = glass.shots >= n.shots;
      if (pf.state === 'used' && !done) rows.push(['Knock out the used puck', false, () => knock(auto.on), 'pf']);
      rows.push(['Grind beans into the portafilter', done || pf.state === 'filled', grind, 'pf']);
      rows.push([n.shots > 1 ? `Pull two shots (${Math.min(glass.shots, 2)}/2)` : 'Pull a shot', done, brew, 'brew']);
    }
    if (n.water) rows.push(['Add hot water', glass.water > .5, water, 'water']);
    if (n.milk) {
      const poured = glass.milk > .5;
      rows.push(['Fill the pitcher from the milk carton', poured || st.pitcherMilk > 0, fillPitcher, 'carton']);
      rows.push(['Steam the milk', poured || st.foam >= .8, startSteam, 'steam']);
      rows.push(['Pour the milk into the cup', poured, cupClick, 'pitcher']);
    }
    rows.push(['Put the lid on', cup.lid, putLid, 'lid']);
    rows.push(['Ring the bell to serve', false, serve, 'bell']);
    return rows;
  }
  function extrasIn(c) { const g = sig(); return KEYS.filter(k => g[k] > (c.r.need[k] || 0)); }
  function updateTicket() {
    const c = current();
    let html = '', name = 'No orders yet', drink = 'Waiting for the printer';
    if (c) {
      name = `Order #${c.no} · ${c.name}`; drink = c.r.name;
      html = orderRows(c).map(([t, d]) => `<li class="${d ? 'done' : ''}">${t}</li>`).join('');
      const extras = extrasIn(c);
      if (extras.length) html += `<li class="warn">Extra ${extras.join(', ').replace('shots', 'espresso')}: click the drip tray to tip it out</li>`;
    }
    const key = name + drink + html + prog.served + prog.tips;
    if (key === tkKey) return;
    tkKey = key;
    tk.name.textContent = name; tk.drink.textContent = drink; tk.steps.innerHTML = html;
    tk.served.textContent = `${prog.served} served`; tk.tips.textContent = `$${prog.tips.toFixed(2)} in tips`;
  }

  // ---------- the ghosts: a little team of baristas. Above "lazy ghost" they run the bar themselves;
  // at "lazy ghost" they doze until you send them (click a ghost, then a job, or drag a ghost onto it) ----------
  const auto = { on: true, force: false };
  const ghosts = [
    { tint: '#fbf8fc', shade: '#e2d8ee', sc: 1.2, rests: [[470, 316], [215, 318]] },
    { tint: '#fff5f8', shade: '#f0d4df', sc: 1.05, rests: [[650, 292], [560, 326]] },
    { tint: '#f4fcf8', shade: '#d2e8de', sc: .95, rests: [[380, 296], [990, 300]] }
  ].map((g, i) => Object.assign(g, { i, x: g.rests[0][0], y: g.rests[0][1], a: 0, vx: 0, job: null, linger: 0, lingerKey: null, idle: 0, happy: 0, restI: 0, restT: rnd(5, 9), grip: null, locked: false, lockKey: null, hold: 0, cd: i * .5, zz: false, sel: false, drag: false, pin: null }));
  // the super ghost, who turns up at "insane" to boss everyone about (and throw cups)
  const boss = { tint: '#f6efff', shade: '#d9c7f4', sc: 1.45, i: 3, x: 800, y: -140, a: 0, vx: 0, job: null, grip: null, idle: 0, happy: 0, zz: false, focus: null, line: '', lineT: 0, nag: 0 };
  // the DJ ghost, in headphones: runs the record player, always doing what you ask of it first
  const dj = { tween: null, liveHold: false, knob: null, hover: false, hoverHold: false, backK: 0, hands: null, calm: 'rain', tint: '#fffaf0', shade: '#efdcc0', sc: .95, i: 4, x: 1575, y: 342, a: 0, vx: 0, job: null, q: [], live: null, grip: null, idle: 0, happy: 0, startle: 0, zz: false, sel: false, drag: false, cd: 0, auto: false };
  let mode = null;                                  // 'lazy' or 'auto'
  const lazy = () => mode === 'lazy';
  function syncMode() {
    const want = C.intensity.lazy() ? 'lazy' : 'auto';
    if (want === mode) return;
    const first = mode === null; mode = want; auto.on = want === 'auto';
    document.body.classList.toggle('auto', auto.on); document.body.classList.toggle('lazy', !auto.on);
    for (const g of ghosts) { g.sel = false; g.pin = null; g.cd = g.i * .4; }
    C.quiet = false;
    if (!auto.on && !first) C.toast('Lazy ghosts. Click a ghost, then click what it should do (or drag it there).');
    C.quiet = auto.on;
  }
  // where a ghost takes hold of each thing: [gripX, gripY, bodyOffsetX, bodyOffsetY] in design space (offsets for the biggest ghost)
  const local = (o, lx, ly) => { const c = Math.cos(o.rot), s = Math.sin(o.rot); return [o.x + lx * c - ly * s, o.y + lx * s + ly * c]; };
  const cupGrip = () => { const v = VESSELS[st.vessel]; return [cup.x + v.w / 2 + 1, cup.y - v.h * .55, 32, -14]; };
  const GRIPS = {
    pf: () => { const h = pfHandle(); return [...local(pf, lerp(h.r0, h.he, .8), 7), -30, -20]; },
    hopper: () => [812, 340, 30, -6],
    brew: () => [294, 400, -28, -22],
    water: () => [388, 400, 28, -22],
    carton: () => [...local(carton, -24, -42), -30, -14],
    steam: () => [580, 414, 30, -20],
    pitcher: () => [...local(st.pp, 52, -44), 32, -14],
    cup: cupGrip, cocoa: cupGrip, tray: cupGrip, handoff: cupGrip, toss: cupGrip,
    stack: job => { if (cup.seq.length) return cupGrip(); const c = current(), z = (job && job.size) || (c ? c.r.vessel : st.vessel), v = VESSELS[z]; return [v.sx + v.w * .44, stackTop(z) - v.h * .45, 30, -14]; },
    lid: () => lidO.on ? [lidO.x, lidO.y - 9, 0, -30] : [LIDX, lidTop() - 8, 0, -30],
    bell: () => [1160, 596, 28, -22],
    cat: () => [1066, 356, 2, -30],
    lamp: () => [SW.x - 4, SW.y, -30, -8],
    record: () => { const d = discPos(); return d ? [d.x + d.rx * .75, d.y - 2, 24, -18] : [1319, 414, -26, -22]; },
    window: () => [940, 300, 24, 6],
    plant: () => [1262, 396, -30, -16],
    beans: () => bag.on ? [...local(bag, 16, 18), 30, -14] : [...offTop(), 30, -14]
  };
  // somewhere above the top of the screen, where the bean store is
  const offTop = () => [900, -oy / s - 140];
  // which parts of the bar each job ties up, so ghosts working at once never get in each other's way
  const RES = { cocoa: ['cup'], cup: ['cup'], tray: ['cup'], pf: ['pf'], hopper: ['pf'], brew: ['pf', 'cup'], water: ['cup'], carton: ['milk'], steam: ['milk'], pitcher: ['milk', 'cup'], bell: ['pf', 'cup', 'milk', 'bell'], cat: ['cat'], beans: ['beans'], stack: ['cup'], lid: ['cup'], handoff: ['cup'], toss: ['cup'], lamp: ['lamp'], record: ['record'], window: ['window'], plant: ['plant'] };
  const LANE = { cocoa: 'front', cup: 'front', pf: 'coffee', brew: 'coffee', water: 'coffee', carton: 'milk', steam: 'milk', pitcher: 'milk', stack: 'stack', lid: 'lid', bell: 'bell' };
  const resFree = r => r === 'pf' ? pfIdle() : r === 'cup' ? !cup.seq.length && !st.brewing && st.waterT === 0 && st.milkPour === 0 : r === 'milk' ? !carton.seq.length && !st.steaming && st.milkPour === 0 : r === 'beans' ? !bag.on : true;
  const claimed = r => ghosts.some(g => g.job && RES[g.job.key].includes(r)) || (boss.job && RES[boss.job.key].includes(r));
  const canDo = key => RES[key].every(r => resFree(r) && !claimed(r));
  // is the thing a ghost set going still playing out?
  const ACTIVE = { pf: () => !pfIdle(), brew: () => st.brewing, water: () => st.waterT > 0, carton: () => carton.seq.length > 0, steam: () => st.steaming, pitcher: () => st.milkPour > 0, cup: () => cup.seq.length > 0, cocoa: () => cup.seq.length > 0, beans: () => bag.on, stack: () => cup.seq.length > 0, lid: () => lidO.seq.length > 0, handoff: () => cup.seq.length > 0, record: () => !!(M.deck.swap || M.deck.pending) || ['cue', 'lower', 'lift', 'return'].includes(M.deck.state) };
  // the next step in each lane of the current order: front (syrups, cocoa), coffee (puck, grind, shots, water), milk (carton, steam, pour), then the bell
  const NEEDS_CUP = { cocoa: 1, cup: 1, brew: 1, water: 1, pitcher: 1 };
  function openJobs() {
    const lowHop = st.hopper < .12, out = st.hopper < .6 && !bag.on ? [['beans', fetchBeans]] : [];
    if (st.handoffDue) return out;                  // the served cup goes out first
    const c = current();
    if (!c) return !lowHop && pf.state === 'used' ? [...out, ['pf', () => knock(false)]] : out;
    if (extrasIn(c).length || (cup.has && !glassEmpty() && (st.vessel !== c.r.vessel || (cup.lid && !matches(c.r))))) return cup.seq.length ? out : [...out, ['tray', dump]];
    const seen = { coffee: lowHop }, shotsDone = !c.r.need.shots || glass.shots >= c.r.need.shots;
    const ready = cup.has && st.vessel === c.r.vessel && !cup.lid;            // an open cup of the right size is out
    let rest = true;
    for (const r of orderRows(c)) {
      const ln = LANE[r[3]];
      if (ln === 'bell') { if (rest) out.push([r[3], r[2]]); break; }
      if (r[1]) continue;
      if (ln === 'lid') { if (rest) out.push([r[3], r[2]]); rest = false; continue; }
      rest = false;
      if (seen[ln]) continue; seen[ln] = true;
      if (NEEDS_CUP[r[3]] && !ready) continue;
      if ((r[3] === 'water' || r[3] === 'pitcher') && !shotsDone) continue;
      out.push([r[3], r[2]]);
    }
    return out;
  }
  const BOSS_SAYS = { pf: ['grind it!', 'tamp tamp!'], brew: ['pull it!', 'shot, now!'], steam: ['steam!', 'make it silky!'], carton: ['milk!', 'pour the milk!'], pitcher: ['pour!', 'latte art!'], stack: ['cup!', 'grab a cup!'], lid: ['lid on!', 'seal it!'], bell: ['ding it!', 'serve!'], cup: ['syrup!', 'pump it!'], cocoa: ['cocoa!', 'spoon it!'], water: ['water!', 'top it up!'], beans: ['beans! now!', 'restock!'], tray: ['toss it!', 'start over!'], cat: ['back to work!', 'no petting!'], record: ['flip it!', 'next record!'], dj: ['drop the needle!', 'spin it!', 'louder!', 'play my song!'] };
  function bossAt(g, key) {
    if (!C.intensity.insane() || boss.a < .5 || boss.lineT > .4) return;
    boss.focus = g; boss.line = C.pick(BOSS_SAYS[key] || ['faster!', 'chop chop!']); boss.lineT = 1.4 / Math.max(1, SPD() * .6); g.startle = .5;
  }
  function autoStep(dt) {
    if (!auto.on) return;
    const sp = SPD();
    const free = ghosts.filter(g => !g.job && g.linger <= 0 && (g.cd -= dt * sp) <= 0);
    if (!free.length) return;
    for (const [key, fn] of openJobs()) {
      if (!free.length) break;
      if (!canDo(key)) continue;
      if (key === 'beans') { const g3 = ghosts[2], at = free.indexOf(g3); if (at >= 0) { free.splice(at, 1); g3.job = { key, fn, fired: false }; bossAt(g3, key); } continue; }
      const [gx, gy] = GRIPS[key]();
      free.sort((a, b) => Math.hypot(a.x - gx, a.y - gy) - Math.hypot(b.x - gx, b.y - gy));
      const g = free.shift(); g.job = { key, fn, fired: false }; bossAt(g, key);
    }
    // a ghost with nothing to do sometimes drifts over to pet the cat
    for (const g of free) if (st.purr <= 0 && canDo('cat') && Math.random() < dt * .05) { g.job = { key: 'cat', fn: () => act('cat'), fired: false }; bossAt(g, 'cat'); break; }
  }
  // the served cup goes out with the nearest free ghost (or, at insane, the super ghost throws it)
  function handoffStep() {
    if (!st.handoffDue || !canDo('handoff')) return;
    if (C.intensity.insane() && boss.a > .5) { if (!boss.job) boss.job = { key: 'toss', fired: false }; return; }
    const free = ghosts.filter(g => !g.job && !g.drag); if (!free.length) return;
    const [gx, gy] = cupGrip();
    free.sort((a, b) => Math.hypot(a.x - gx, a.y - gy) - Math.hypot(b.x - gx, b.y - gy));
    free[0].job = { key: 'handoff', fn: handOff, fired: false }; free[0].sel = false;
  }

  // ---------- lazy ghosts: you pick the ghost and the job ----------
  const CMD = id => {
    switch (id) {
      case 'pf': return pf.state === 'used' ? ['pf', () => knock(false)] : pf.state === 'empty' ? (st.hopper < .12 ? ['beans', fetchBeans] : ['pf', grind]) : ['brew', brew];
      case 'knockbox': return ['pf', () => knock(false)];
      case 'grind': return st.hopper < .12 ? ['beans', fetchBeans] : ['pf', grind];
      case 'brew': case 'group': return ['brew', brew];
      case 'water': return ['water', water];
      case 'carton': return ['carton', fillPitcher];
      case 'steam': return st.pitcherMilk ? ['steam', startSteam] : ['carton', fillPitcher];
      case 'cup': return st.foam >= .8 && st.pitcherMilk && cup.has && !cup.lid && !glass.milk && !glass.water ? ['pitcher', cupClick] : (cupClick(), null);
      case 'tray': return ['tray', dump];
      case 'vanilla': case 'caramel': return ['cup', () => syrup(id)];
      case 'cocoa': return ['cocoa', cocoa];
      case 'cupS': return ['stack', () => takeCup('small'), 'small'];
      case 'cupM': return ['stack', () => takeCup('medium'), 'medium'];
      case 'cupL': return ['stack', () => takeCup('large'), 'large'];
      case 'lids': return ['lid', putLid];
      case 'bell': return ['bell', serve];
      case 'cat': case 'lamp': case 'record': case 'window': case 'plant': return [id, () => act(id)];
      default: act(id); return null;           // tips, menu board, receipt: just a look
    }
  };
  let selected = null, dragG = null, dragFrom = null;
  function command(g, id) {
    const c = CMD(id); if (!c) return;
    const [key, fn, size] = c;
    if (!canDo(key)) { C.toast('Hang on, a ghost is already using that.'); return; }
    if (!g) {
      const [gx, gy] = GRIPS[key]({ size }), free = ghosts.filter(x => !x.job && !x.drag);
      if (!free.length) { C.toast('All the ghosts are busy.'); return; }
      g = free.sort((a, b) => Math.hypot(a.x - gx, a.y - gy) - Math.hypot(b.x - gx, b.y - gy))[0];
    } else if (g.job) { C.toast('That ghost is busy. Pick another, or wait.'); return; }
    g.job = { key, fn, size, fired: false }; g.sel = false; selected = null; g.idle = 0; g.pin = null;
    say('!', g.x + 14, g.y - 30, '#ffe08a', 22); A.tick(true);
  }
  const ghostAt = (dx, dy) => ghosts.slice().reverse().find(g => g.a > .5 && Math.hypot(dx - g.x, dy - g.y) < 24 * g.sc);

  function updateGhosts(dt, t) { syncMode(); handoffStep(); for (const g of ghosts) updateGhost(g, dt, t); updateDJ(dt, t); updateBoss(dt, t); }
  function updateGhost(g, dt, t) {
    const sp = SPD();
    g.a = clamp(g.a + dt * 2, 0, 1);
    g.happy = Math.max(0, g.happy - dt * 1.4); g.linger = Math.max(0, g.linger - dt * sp); g.startle = Math.max(0, (g.startle || 0) - dt);
    if (g.drag) { g.vx = 0; g.grip = null; g.idle = 0; return; }
    const j = g.job;
    if (j && j.fired) {
      if (j.key === 'steam' && st.foam >= 1 && (g.hold += dt) > .4) { stopSteam(); g.hold = 0; }
      if (!(ACTIVE[j.key] && ACTIVE[j.key]())) { g.job = null; g.lingerKey = j.key; g.linger = .5; g.cd = rnd(.3, .8); g.lingerAt = { grip: g.grip, x: g.x, y: g.y }; }
    }
    const key = g.job ? g.job.key : g.linger > 0 ? g.lingerKey : null;
    const k = g.sc / 1.2;
    let tx, ty, holdOn = false;
    if (key && !g.job && g.lingerAt) {          // just finished: stay where the job ended for a moment
      g.grip = g.lingerAt.grip; tx = g.lingerAt.x; ty = g.lingerAt.y; holdOn = true; g.idle = 0;
    } else if (key) {
      const [gx, gy, ox, oy] = GRIPS[key](g.job); g.grip = [gx, gy]; tx = gx + ox * k; ty = gy + oy * k; g.idle = 0;
      holdOn = !g.job || g.job.fired;
    } else {
      g.grip = null; g.idle += g.sel ? 0 : dt;
      if ((g.restT -= dt) <= 0) { g.restT = rnd(6, 11); g.restI = (g.restI + 1) % g.rests.length; }
      [tx, ty] = g.pin || g.rests[g.restI];
      const drift = lazy() ? .4 : 1;
      tx += Math.sin(t * .5 + g.i * 2) * 14 * drift; ty += Math.sin(t * .8 + g.i) * 5 * drift;
    }
    if (key !== g.lockKey) { g.locked = false; g.lockKey = key; }
    const px = g.x, dx = tx - g.x, dy = ty - g.y, d = Math.hypot(dx, dy);
    if (holdOn && g.locked) { g.x = tx; g.y = ty; }          // holding on: move exactly with the thing it carries
    else if (holdOn) { const f = Math.min(1, dt * 14); g.x += dx * f; g.y += dy * f; if (Math.hypot(tx - g.x, ty - g.y) < 2) g.locked = true; }
    else if (d > 0) { const step = Math.min(d, Math.max(d * dt * 4 * sp, 90 * dt * sp), 620 * dt * sp); g.x += dx / d * step; g.y += dy / d * step; }
    if (dt > 0) g.vx = lerp(g.vx, (g.x - px) / dt, Math.min(1, dt * 6));
    if (g.job && !g.job.fired && Math.hypot(tx - g.x, ty - g.y) < 3) {
      g.x = tx; g.y = ty; g.locked = true;
      const jb = g.job; jb.fired = true;
      if (!canDo2(jb.key, g)) { g.job = null; if (lazy()) say('?', g.x + 14, g.y - 30, '#e8e0ff', 22); return; }
      C.quiet = auto.on; auto.force = true; try { jb.fn(); } finally { auto.force = false; }
      if (jb.key === 'cat') { g.happy = 1; say('♥', g.x + 16, g.y - 28, '#ffb8cc', 22); }
    }
  }
  // the parts a job needs are still free (ignoring the ghost's own claim) at the moment it acts
  const canDo2 = (key, me) => RES[key].every(r => resFree(r) && !ghosts.some(g => g !== me && g.job && RES[g.job.key].includes(r)) && !(boss !== me && boss.job && RES[boss.job.key].includes(r)));

  // the super ghost: hovers by whichever ghost just got a job, points and shouts through a megaphone;
  // when a drink is served he flies to it and flings it to the pickup in a spinning arc
  function updateBoss(dt, t) {
    const on = C.intensity.insane(), sp = SPD();
    boss.a = clamp(boss.a + (on ? dt * 1.5 : -dt * 1.5), 0, 1);
    boss.happy = Math.max(0, boss.happy - dt * 1.4); boss.lineT = Math.max(0, boss.lineT - dt);
    if (!on) { boss.job = null; boss.focus = null; }
    if (boss.a <= 0 && !on) { boss.x = 800; boss.y = -140; return; }
    let tx, ty;
    const k = boss.sc / 1.2;
    if (boss.job) {
      const [gx, gy, ox, oy] = cupGrip(); boss.grip = [gx, gy]; tx = gx + ox * k; ty = gy + oy * k;
      if (Math.hypot(tx - boss.x, ty - boss.y) < 4 && canDo2('toss', boss)) {
        boss.job = null; tossCup(); boss.happy = 1; boss.focus = null;
        boss.line = C.pick(['catch!', 'yeet!', 'order up!']); boss.lineT = 1.1;
        say('★', boss.x - 10, boss.y - 40, '#ffd23f', 24);
      }
    } else if (!on) { boss.grip = null; tx = boss.x; ty = -160; }
    else if (boss.focus && boss.lineT > 0) {
      const f = boss.focus, side = f.x < 800 ? 1 : -1; boss.grip = null;
      tx = f.x + side * 74; ty = Math.max(200, f.y - 70);
    } else { boss.grip = null; tx = 800 + Math.sin(t * .35) * 360; ty = 236 + Math.sin(t * .9) * 12; }
    const px = boss.x, dx = tx - boss.x, dy = ty - boss.y, d = Math.hypot(dx, dy);
    if (d > 0) { const step = Math.min(d, Math.max(d * dt * 5 * sp, 120 * dt * sp), 900 * dt * sp); boss.x += dx / d * step; boss.y += dy / d * step; }
    if (dt > 0) boss.vx = lerp(boss.vx, (boss.x - px) / dt, Math.min(1, dt * 6));
  }
  function drawBoss(t) {
    if (boss.a < .01) return;
    const p = drawGhost(boss, t); if (!p) return;
    const [bx, by] = p, sc = boss.sc, f = boss.lineT > 0 && boss.focus;
    design(); ctx.save(); ctx.globalAlpha = boss.a; ctx.translate(bx, by); ctx.rotate(clamp(boss.vx / 1200, -.22, .22)); ctx.scale(sc, sc);
    // a little gold crown
    cel(() => { ctx.beginPath(); ctx.moveTo(-10, -19); ctx.lineTo(-11, -31); ctx.lineTo(-5, -25); ctx.lineTo(0, -34); ctx.lineTo(5, -25); ctx.lineTo(11, -31); ctx.lineTo(10, -19); ctx.closePath(); }, '#f2c14e', () => ctx.fillRect(2, -36, 12, 18), '#d39a2a', null, null, 1.6);
    [[-11, -31], [0, -34], [11, -31]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fillStyle = '#ff6f91'; ctx.fill(); });
    // megaphone aimed at whoever he is bossing
    if (f) {
      const dir = Math.sign((f.x - bx) || 1);
      ctx.save(); ctx.scale(dir, 1);
      cel(() => { ctx.beginPath(); ctx.moveTo(14, 1); ctx.lineTo(30, -7); ctx.lineTo(30, 12); ctx.lineTo(14, 5); ctx.closePath(); }, '#ef6a55', () => ctx.fillRect(22, 3, 10, 10), '#c84a3a', null, null, 1.6);
      ctx.beginPath(); ctx.ellipse(30, 2.5, 2.6, 9.5, 0, 0, 7); ctx.fillStyle = '#fbe6dc'; ctx.fill(); ink(1.4);
      ctx.restore();
    }
    ctx.restore();
    // speech bubble
    if (boss.lineT > 0 && boss.line) {
      const a = Math.min(1, boss.lineT * 4); ctx.save(); ctx.globalAlpha = a * boss.a;
      ctx.font = font(700, 20); const w = ctx.measureText(boss.line).width + 22, x = clamp(bx - w / 2, 10, 1590 - w), y = by - 82;
      cel(rrP(x, y, w, 32, 12), '#fffaf2', null, null, null, null, 2);
      ctx.beginPath(); ctx.moveTo(bx - 7, y + 31); ctx.lineTo(bx + 2, y + 44); ctx.lineTo(bx + 7, y + 31); ctx.closePath(); ctx.fillStyle = '#fffaf2'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - 7, y + 32); ctx.lineTo(bx + 2, y + 44); ctx.lineTo(bx + 7, y + 32); ink(2);
      ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(boss.line, x + w / 2, y + 23);
      ctx.restore();
    }
  }
  // sparkles trailing a thrown cup
  const sparkles = [];
  function drawSparkles(dt) {
    design();
    if (cup.spin && cup.seq.length) for (let i = 0; i < 2; i++) sparkles.push({ x: cup.x + rnd(-10, 10), y: cup.y - 30 + rnd(-10, 10), age: 0, life: rnd(.4, .8), r: rnd(3, 7), c: C.pick(['#ffd23f', '#ff9ec7', '#bfe8ff']) });
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const p = sparkles[i]; p.age += dt; if (p.age > p.life) { sparkles.splice(i, 1); continue; }
      const k = 1 - p.age / p.life, r = p.r * k; p.y += 20 * dt;
      ctx.fillStyle = p.c; ctx.globalAlpha = k;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - r); ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r); ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // the third ghost brings a bag of beans down from the store, opens the hopper and pours it in
  function fetchBeans() {
    const [fx, fy] = offTop();
    Object.assign(bag, { x: fx - 16, y: fy - 18, rot: 0, on: true });
    bag.seq.push({ to: { x: 860, y: 250, rot: 0 }, dur: 1.3 }, { to: { x: 799, y: 287 }, dur: .6 },
      { to: { rot: -2 }, dur: .45, start: () => { st.lidOpen = true; } },
      { dur: 2.2, start: () => { st.beanPour = 2.2; A.refill(); }, end: () => { st.beanPour = 0; st.hopper = 1; } },
      { to: { rot: 0 }, dur: .45, end: () => { st.lidOpen = false; } },
      { to: { x: 860, y: 250 }, dur: .6 }, { to: { x: fx - 16, y: fy - 18 }, dur: 1.3, end: () => { bag.on = false; } });
  }
  function drawBeanBag() {
    design();
    for (const b of beanFall) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 3, 0, 0, 7); ctx.fillStyle = b.c; ctx.fill(); ink(.8); ctx.restore(); }
    if (!bag.on) return;
    ctx.save(); ctx.translate(bag.x, bag.y); ctx.rotate(bag.rot);
    cel(rrP(-22, -28, 44, 58, 5), '#c8935a', () => ctx.fillRect(8, -30, 16, 62), '#a8743f', () => ctx.fillRect(-18, -24, 4, 50), '#e2b27a', 2);
    cel(rrP(-23, -35, 46, 10, 2), '#b07f4a', null, null, null, null, 1.8);
    ctx.beginPath(); ctx.ellipse(0, -35, 18, 3, 0, 0, 7); ctx.fillStyle = '#3a2216'; ctx.fill(); ink(1.2);
    ctx.beginPath(); ctx.arc(-1, 2, 12, 0, 7); ctx.fillStyle = '#fbf3e4'; ctx.fill(); ink(1.4);
    ctx.save(); ctx.translate(-1, 2); ctx.rotate(.5); ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 4.6, 0, 0, 7); ctx.fillStyle = '#6b3a1f'; ctx.fill(); ink(1);
    ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.bezierCurveTo(-1.5, -1.5, 1.5, 1.5, 4.5, 0); ctx.strokeStyle = '#2a1208'; ctx.lineWidth = 1.1; ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#6b4426'; ctx.font = font(700, 9); ctx.textAlign = 'center'; ctx.fillText('beans', -1, 24);
    ctx.restore();
  }
  // every ghost hops for joy when an order goes out
  function cheer() {
    const ringer = ghosts.find(g => g.job && g.job.key === 'bell') || ghosts[0];
    ghosts.forEach(g => { g.happy = 1 + g.i * .18; });
    say('♥', ringer.x + 16, ringer.y - 30, '#ffb8cc', 22);
  }
  function drawGhosts(t) { for (const g of ghosts) drawGhost(g, t); drawDJ(t); drawBoss(t); }
  function drawGhost(g, t) {
    if (g.a < .01) return;
    design();
    const sc = g.sc, sleepy = g.idle > (lazy() ? 1.5 : 7) && !g.job && !g.drag, hop = Math.sin(clamp(g.happy, 0, 1) * Math.PI) * 9 + (g.startle || 0) * 10;
    const bt = !g.job && !g.drag ? M.beat() : null, bob = bt == null ? 0 : Math.abs(Math.sin(Math.PI * bt)) * 5;
    const bx = g.x, by = g.y + Math.sin(t * 2.6 + g.i * 1.9) * (g.grip ? 1.5 : 3.5) - hop - bob, tilt = g.drag ? Math.sin(t * 14) * .18 : clamp(g.vx / 1200, -.22, .22);
    // picked ghost: a soft golden halo underneath
    if (g.sel || g.drag) {
      ctx.save(); ctx.globalAlpha = .55 + .25 * Math.sin(t * 5);
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.ellipse(bx, by + 30 * sc, 24 * sc, 6 * sc, 0, 0, 7); ctx.stroke(); ctx.restore();
    }
    // soft glow, stronger at night
    const glow = ctx.createRadialGradient(bx, by, 6, bx, by, 50 * sc);
    glow.addColorStop(0, `rgba(235,240,255,${(.16 + .3 * tod.night) * g.a})`); glow.addColorStop(1, 'rgba(235,240,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(bx - 60, by - 60, 120, 120);
    ctx.save(); ctx.globalAlpha = g.a * .96; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // arms: short stubby reaches that never stretch past their length
    const MAXA = (g.hands ? 32 : 22) * sc, turn = g.backK || 0, back = turn > .5;
    const arm = (sx, sy, ex, ey) => {
      const vx = ex - sx, vy = ey - sy, d = Math.hypot(vx, vy) || 1, L = Math.min(d, MAXA);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + vx / d * L, sy + vy / d * L);
      ctx.strokeStyle = INK; ctx.lineWidth = 7 * sc; ctx.stroke(); ctx.strokeStyle = g.tint; ctx.lineWidth = 4.2 * sc; ctx.stroke();
    };
    const reach = g.grip && Math.hypot(g.grip[0] - bx, g.grip[1] - by) < 34 * sc + MAXA ? g.grip : null;
    if (g.hands) { const [h1, h2] = g.hands; arm(bx - 13 * sc, by + 6 * sc, h1[0], h1[1]); arm(bx + 13 * sc, by + 6 * sc, h2[0], h2[1]); }
    else if (reach) {
      const side = Math.abs(reach[0] - bx) < 10 * sc ? 0 : Math.sign(reach[0] - bx);
      if (side) { arm(bx + side * 15 * sc, by - sc, reach[0], reach[1] - 3); arm(bx + side * 13 * sc, by + 8 * sc, reach[0] - side * 2, reach[1] + 3); }
      else { arm(bx - 14 * sc, by + 6 * sc, reach[0] - 6, reach[1]); arm(bx + 14 * sc, by + 6 * sc, reach[0] + 6, reach[1]); }
    } else { const w = Math.sin(t * 5 + g.i) * 3; arm(bx - 15 * sc, by + 4 * sc, bx - 24 * sc, by + (1 + w) * sc); arm(bx + 15 * sc, by + 4 * sc, bx + 24 * sc, by + (1 - w) * sc); }
    ctx.translate(bx, by); ctx.rotate(tilt); ctx.scale(sc * Math.max(.12, Math.abs(Math.cos(Math.PI * turn))), sc);     // turning round squashes it edge-on
    // body: a dome with a wavy, drifting hem
    const body = () => {
      ctx.beginPath(); ctx.moveTo(-19, 14); ctx.lineTo(-19, -4); ctx.arc(0, -4, 19, Math.PI, 0); ctx.lineTo(19, 14);
      for (let i = 0; i < 4; i++) {
        const x0 = 19 - i * 9.5, w = Math.sin(t * 4 + i * 1.7 + g.i) * 2.2;
        ctx.quadraticCurveTo(x0 - 4.75, 24 + w, x0 - 9.5, 15 + (i % 2 ? 0 : 1.5));
      }
      ctx.closePath();
    };
    cel(body, g.tint, () => { ctx.beginPath(); ctx.ellipse(16, 6, 12, 26, 0, 0, 7); ctx.fill(); }, g.shade, () => { ctx.beginPath(); ctx.ellipse(-8, -14, 5, 3.5, -.6, 0, 7); ctx.fill(); }, '#ffffff', 2 / sc * 1.2);
    // face
    const look = reach ? clamp((reach[0] - bx) / 8, -2.5, 2.5) : clamp(g.vx / 260, -2.5, 2.5);
    ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    if (back) { /* its back is to us: no face */ }
    else if (sleepy) { for (const ex of [-6.5, 6.5]) { ctx.beginPath(); ctx.arc(ex, -3, 2.6, .15, Math.PI - .15); ctx.stroke(); } }
    else if ((g.happy > 0 && g.happy <= 1) || g.drag) { for (const ex of [-6.5, 6.5]) { ctx.beginPath(); ctx.arc(ex, -1.5, 2.8, Math.PI + .2, -.2); ctx.stroke(); } }
    else for (const ex of [-6.5, 6.5]) {
      ctx.beginPath(); ctx.ellipse(ex + look, -3, 2.4, 3.3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex + look - .8, -4.3, .9, 0, 7); ctx.fill(); ctx.fillStyle = INK;
    }
    if (!back) {
      ctx.fillStyle = 'rgba(255,140,165,.5)'; ctx.beginPath(); ctx.ellipse(-11.5, 3, 3.6, 2, 0, 0, 7); ctx.ellipse(11.5, 3, 3.6, 2, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(look * .5, 3.2, g.happy > 0 && g.happy <= 1 ? 2.8 : 1.8, .2, Math.PI - .2); ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
    if (sleepy && Math.sin(t * 1.3 + g.i * 2.2) > .985 && !g.zz) { g.zz = true; say('z', bx + 18, by - 24, '#e8e0ff', 18); }
    if (Math.sin(t * 1.3 + g.i * 2.2) < .9) g.zz = false;
    return [bx, by, tilt];
  }

  // ---------- window, cat, board, shelf ----------
  function drawWindow(t) {
    design();
    ctx.save(); C.rr(ctx, WX, WY, WWd, WHt, 4); ctx.clip();
    const T = tod, sky = skyAt(T.h);
    let g = ctx.createLinearGradient(0, WY, 0, WY + WHt);
    g.addColorStop(0, sky[0]); g.addColorStop(.45, sky[1]); g.addColorStop(.8, sky[2]); g.addColorStop(1, sky[3]);
    ctx.fillStyle = g; ctx.fillRect(WX, WY, WWd, WHt);
    if (T.night > .05) for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${T.night * (.35 + hr(i, 1) * .5) * (.75 + .25 * Math.sin(t * 2 + i))})`; ctx.fillRect(WX + hr(i, 2) * WWd, WY + hr(3, i) * WHt * .55, 1.6, 1.6); }
    if (T.sun > -.15) {
      const k = clamp((T.h - 6) / 14, 0, 1), sx = WX + 50 + k * (WWd - 100), sy = WY + WHt - 30 - Math.max(-.15, T.sun) * (WHt - 110);
      const sc = mix('#fffbea', '#ffe0a0', 1 - Math.max(0, T.sun));
      g = ctx.createRadialGradient(sx, sy, 20, sx, sy, 200); g.addColorStop(0, hexA(sc, .9)); g.addColorStop(1, hexA(sc, 0));
      ctx.fillStyle = g; ctx.fillRect(WX, WY, WWd, WHt);
      ctx.fillStyle = sc; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
    }
    if (T.night > .2) {
      const mx = WX + 340, my = WY + 72; ctx.globalAlpha = clamp((T.night - .2) / .5, 0, 1);
      g = ctx.createRadialGradient(mx, my, 10, mx, my, 110); g.addColorStop(0, 'rgba(255,235,245,.35)'); g.addColorStop(1, 'rgba(255,235,245,0)');
      ctx.fillStyle = g; ctx.fillRect(mx - 110, my - 110, 220, 220);
      ctx.beginPath(); ctx.arc(mx, my, 26, 0, 7); ctx.fillStyle = '#fbf0f4'; ctx.fill(); ink(1.6);
      ctx.fillStyle = 'rgba(190,160,190,.4)'; ctx.beginPath(); ctx.arc(mx - 8, my - 6, 6, 0, 7); ctx.arc(mx + 9, my + 8, 4, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const cl of clouds) {
      const x = ((cl.x - WX + t * cl.v) % (WWd + 200)) + WX - 100;
      ctx.fillStyle = hexA(mix(T.sun > .55 ? '#ffffff' : '#ffd6c8', '#3c3466', T.night), .85);
      ctx.beginPath(); ctx.ellipse(x, cl.y, cl.w / 2, 12, 0, 0, 7); ctx.ellipse(x - cl.w * .18, cl.y - 9, cl.w * .22, 12, 0, 0, 7); ctx.ellipse(x + cl.w * .12, cl.y - 12, cl.w * .2, 14, 0, 0, 7); ctx.fill();
      ctx.fillStyle = hexA(mix(T.sun > .55 ? '#c6d2e6' : '#dc8c96', '#262046', T.night), .5); ctx.beginPath(); ctx.ellipse(x, cl.y + 6, cl.w / 2, 6, 0, 0, Math.PI); ctx.fill();
    }
    for (const b of buildings) {
      const by = WY + WHt - b.h;
      ctx.fillStyle = mix(b.c, '#241c3c', T.night * .8); ctx.fillRect(b.x, by, b.w, b.h);
      ctx.fillStyle = 'rgba(60,30,70,.35)'; ctx.fillRect(b.x + b.w * .65, by, b.w * .35, b.h);
      ctx.fillStyle = 'rgba(255,220,180,.4)'; ctx.fillRect(b.x, by, b.w * .08, b.h);
      if (b.ant) { ctx.fillStyle = b.c; ctx.fillRect(b.x + b.w / 2, by - 20, 2, 20); }
      for (const [lx, ly] of b.lit) { ctx.fillStyle = hexA('#ffe3a0', .35 + .65 * T.night); ctx.fillRect(b.x + lx, by + ly, 6, 8); if (T.night > .3) { ctx.fillStyle = hexA('#ffd28a', .25 * T.night); ctx.fillRect(b.x + lx - 2, by + ly - 2, 10, 12); } }
      ctx.beginPath(); ctx.rect(b.x, by, b.w, b.h + 2); ink(1.2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (const r of rain) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.l * .18, r.y - r.l); }
    ctx.stroke();
    if (st.flash > 0) { ctx.fillStyle = `rgba(255,250,240,${st.flash * .8})`; ctx.fillRect(WX, WY, WWd, WHt); }
    for (const d of drops) {
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(d.x - d.r * .3, d.y - d.r * .35, d.r * .32, 0, 7); ctx.fill();
    }
    // glass glints
    ctx.fillStyle = `rgba(255,255,255,${.18 * (1 - .6 * T.night)})`;
    ctx.beginPath(); ctx.moveTo(WX + 30, WY + WHt); ctx.lineTo(WX + 90, WY + WHt); ctx.lineTo(WX + 200, WY); ctx.lineTo(WX + 140, WY); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(WX + 110, WY + WHt); ctx.lineTo(WX + 125, WY + WHt); ctx.lineTo(WX + 235, WY); ctx.lineTo(WX + 220, WY); ctx.closePath(); ctx.fill();
    ctx.restore();
    // wooden frame, cel shaded
    const fr = (x, y, w, h) => cel(rrP(x, y, w, h, 2), '#c4804c', () => ctx.fillRect(x, y + h * .6, w, h), '#9c5c33', () => ctx.fillRect(x, y, w, Math.min(3, h * .25)), '#e4a66c', 2);
    fr(WX - 14, WY - 14, WWd + 28, 16); fr(WX - 14, WY + WHt - 2, WWd + 28, 16);
    fr(WX - 14, WY - 14, 16, WHt + 28); fr(WX + WWd - 2, WY - 14, 16, WHt + 28);
    fr(WX + WWd / 2 - 5, WY, 10, WHt); fr(WX, WY + WHt * .45 - 5, WWd, 10);
    // sill
    shadow(8, 0, 6);
    cel(rrP(WX - 30, WY + WHt + 4, WWd + 60, 22, 3), '#d48c55', () => ctx.fillRect(WX - 30, WY + WHt + 16, WWd + 60, 12), '#a8653a', () => ctx.fillRect(WX - 30, WY + WHt + 4, WWd + 60, 4), '#f1b47a');
    noShadow();
  }
  function drawCat(t) {
    design();
    const base = WY + WHt + 4, br = 1 + Math.sin(t * 1.7) * .03 + (st.purr > 0 ? Math.sin(t * 40) * .008 : 0);
    ctx.save(); ctx.translate(1060, base);
    const sw = Math.sin(t * (st.purr > 0 ? 3 : .9)) * 10;
    const tail = () => { ctx.beginPath(); ctx.moveTo(46, -12); ctx.bezierCurveTo(82, -6, 82 + sw, 12, 38 + sw * .5, 14); };
    ctx.lineCap = 'round'; tail(); ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = '#e8954f'; ctx.lineWidth = 10.5; ctx.stroke();
    const body = () => { ctx.beginPath(); ctx.ellipse(10, -26 * br, 58, 27 * br, 0, 0, 7); };
    cel(body, '#e8954f', () => ctx.fillRect(-60, -14, 140, 30), '#c4703a', () => { ctx.beginPath(); ctx.ellipse(0, -46, 34, 6, 0, 0, 7); ctx.fill(); }, '#f6b878');
    ctx.save(); body(); ctx.clip(); ctx.strokeStyle = '#b8612f'; ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-10 + i * 16, -54); ctx.quadraticCurveTo(-4 + i * 16, -36, -12 + i * 16, -22); ctx.stroke(); }
    ctx.restore();
    const ear = (a, b, c2) => () => { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c2); ctx.closePath(); };
    cel(ear([-60, -50], [-58, -78], [-40, -62]), '#e8954f', null, null, null, null);
    cel(ear([-34, -63], [-20, -80], [-16, -52]), '#e8954f', null, null, null, null);
    const head = () => { ctx.beginPath(); ctx.arc(-38, -40, 23, 0, 7); };
    cel(head, '#e8954f', () => ctx.fillRect(-62, -30, 50, 20), '#c4703a', () => { ctx.beginPath(); ctx.ellipse(-44, -55, 9, 4, -.3, 0, 7); ctx.fill(); }, '#f6b878');
    ctx.fillStyle = '#f6d6b8'; ctx.beginPath(); ctx.ellipse(-38, -31, 10, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff9fa8'; ctx.beginPath(); ctx.moveTo(-41, -38); ctx.lineTo(-35, -38); ctx.lineTo(-38, -35); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    if (st.purr > 0) { ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(-47, -44, 3, 3.6, 0, 0, 7); ctx.ellipse(-29, -44, 3, 3.6, 0, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(-47, -46, 4, .3, Math.PI - .3); ctx.moveTo(-25.5, -44.5); ctx.arc(-29, -46, 4, .3, Math.PI - .3); ctx.stroke(); }
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-50, -32); ctx.lineTo(-68, -34); ctx.moveTo(-50, -30); ctx.lineTo(-67, -27); ctx.moveTo(-26, -32); ctx.lineTo(-8, -34); ctx.moveTo(-26, -30); ctx.lineTo(-9, -27); ctx.stroke();
    ctx.restore();
  }
  function drawBoard() {
    design();
    shadow(12, 6, 8);
    cel(rrP(1250, 60, 300, 270, 8), '#b8703f', () => ctx.fillRect(1250, 300, 300, 40), '#8f5130', () => ctx.fillRect(1250, 60, 300, 6), '#dc9a62');
    noShadow();
    cel(rrP(1264, 74, 272, 242, 4), '#34433d', () => ctx.fillRect(1264, 260, 272, 60), '#2c3934', null, null, 1.8);
    ctx.fillStyle = 'rgba(255,255,255,.04)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(1290 + hr(i, 5) * 220, 100 + hr(5, i) * 200, 40, 12, hr(i, i) * 3, 0, 7); ctx.fill(); }
    const d = new Date();
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f6f0e2'; ctx.textAlign = 'left'; ctx.font = font(700, 38); ctx.fillText('menu', 1280, 112);
    ctx.textAlign = 'right'; ctx.font = font(600, 26); ctx.fillStyle = '#ffd08a'; ctx.fillText(d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), 1522, 110);
    ctx.strokeStyle = 'rgba(246,240,226,.5)'; ctx.setLineDash([7, 5]); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(1280, 124); ctx.lineTo(1522, 124); ctx.stroke(); ctx.setLineDash([]);
    RECIPES.forEach((r, i) => {
      const y = 150 + i * 22, open = prog.served >= r.unlock;
      ctx.globalAlpha = open ? 1 : .4;
      ctx.textAlign = 'left'; ctx.fillStyle = '#f6f0e2'; ctx.font = font(600, 21); ctx.fillText(open ? r.name : '? ? ?', 1280, y);
      ctx.textAlign = 'right'; ctx.fillStyle = open ? '#a9e0cf' : '#f6f0e2'; ctx.font = font(500, 16);
      ctx.fillText(open ? r.desc : `after ${r.unlock} served`, 1522, y);
    });
    ctx.globalAlpha = 1;
  }
  function leaf(x, y, rx, ry, a, light) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fillStyle = light ? '#7cb86a' : '#5a9a56'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, ry * .3, rx * .9, ry * .55, 0, 0, Math.PI); ctx.fillStyle = 'rgba(40,80,40,.35)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ink(1.4);
    ctx.restore();
  }
  function drawShelf(t) {
    design();
    [1262, 1556].forEach(x => cel(() => { ctx.beginPath(); ctx.moveTo(x, 442); ctx.lineTo(x + 18, 442); ctx.lineTo(x, 470); ctx.closePath(); }, '#8f5130', null, null, null, null, 1.6));
    shadow(8, 0, 6);
    cel(rrP(1226, 430, 372, 13, 2), '#c4804c', () => ctx.fillRect(1226, 438, 372, 6), '#9c5c33', () => ctx.fillRect(1226, 430, 372, 3), '#e8aa70');
    noShadow();
    cel(rrP(1250, 398, 38, 32, [3, 3, 8, 8]), '#e07b4f', () => ctx.fillRect(1276, 398, 14, 34), '#b85c38', () => ctx.fillRect(1250, 398, 38, 5), '#f59a6c');
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * .42 + Math.sin(t * .8 + k) * .03; leaf(1269 + Math.cos(a) * 13, 393 + Math.sin(a) * 13, 12, 5, a, k % 2); }
    drawRecordPlayer(t);
  }

  // ---------- record player: turntable, crate of records, the sleeve of what's on ----------
  const TT = { x: 1294, w: 206, top: 372, face: 400, base: 430, cx: 1380, cy: 386, rx: 70, k: .16 };
  const CR = { px: 1549, py: 452 };
  const PIV = [1474, 378], REST = [1488, 398];
  let rpDown = null, crateHov = -1;
  const ellP = (x, y, rx, ry) => () => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); };
  // sleeve art: a little picture per record (Spotify shows the album cover, as it is)
  function sleeveArt(rec, w) {
    const c = rec.artc;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (rec.art) {
      case 'waves':
        ctx.fillStyle = rec.label; ctx.beginPath(); ctx.arc(w * .64, w * .36, w * .17, 0, 7); ctx.fill();
        ctx.strokeStyle = c; ctx.lineWidth = w * .055;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let x = w * .1; x <= w * .9; x += w * .05) ctx.lineTo(x, w * (.62 + i * .12) + Math.sin(x / w * 12 + i) * w * .035); ctx.stroke(); }
        break;
      case 'moon':
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(w * .58, w * .4, w * .22, 0, 7); ctx.fill();
        ctx.fillStyle = rec.sleeve; ctx.beginPath(); ctx.arc(w * .67, w * .33, w * .2, 0, 7); ctx.fill();
        ctx.fillStyle = c; [[.2, .22], [.3, .7], [.8, .75], [.15, .5], [.85, .18]].forEach(([x, y], i) => { ctx.beginPath(); ctx.arc(w * x, w * y, w * (i % 2 ? .02 : .028), 0, 7); ctx.fill(); });
        break;
      case 'sun':
        ctx.strokeStyle = c; ctx.lineWidth = w * .05;
        for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; ctx.beginPath(); ctx.moveTo(w * .5 + Math.cos(a) * w * .26, w * .66 + Math.sin(a) * w * .26); ctx.lineTo(w * .5 + Math.cos(a) * w * .38, w * .66 + Math.sin(a) * w * .38); ctx.stroke(); }
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(w * .5, w * .66, w * .2, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#3d6a78'; ctx.fillRect(0, w * .66, w, w * .34);
        break;
      case 'steam':
        ctx.fillStyle = c; C.rr(ctx, w * .3, w * .56, w * .36, w * .28, [2, 2, w * .1, w * .1]); ctx.fill();
        ctx.strokeStyle = c; ctx.lineWidth = w * .05; ctx.beginPath(); ctx.arc(w * .68, w * .66, w * .07, -1.4, 1.4); ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let y = w * .5; y > w * .14; y -= w * .04) ctx.lineTo(w * (.38 + i * .1) + Math.sin(y / w * 14 + i) * w * .03, y); ctx.stroke(); }
        break;
      case 'ghost':
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(w * .5, w * .44, w * .22, Math.PI, 0);
        ctx.lineTo(w * .72, w * .78); for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(w * (.69 - i * .11), w * (i % 2 ? .84 : .72), w * (.665 - i * .11), w * .78);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = rec.sleeve; [.42, .58].forEach(x => { ctx.beginPath(); ctx.ellipse(w * x, w * .45, w * .03, w * .05, 0, 0, 7); ctx.fill(); });
        ctx.fillStyle = rec.label; ctx.font = font(700, w * .2); ctx.textAlign = 'center'; ctx.fillText('♪', w * .2, w * .3);
        break;
      case 'rave':
        ctx.lineWidth = w * .06;
        [['#ff5fa2', .3], [c, .5], ['#ffd23f', .7]].forEach(([col, y]) => { ctx.strokeStyle = col; ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(w * i / 8, w * (y + (i % 2 ? -.08 : .08))); ctx.stroke(); });
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(w * .56, w * .08); ctx.lineTo(w * .36, w * .5); ctx.lineTo(w * .5, w * .5); ctx.lineTo(w * .42, w * .92); ctx.lineTo(w * .66, w * .42); ctx.lineTo(w * .52, w * .42); ctx.closePath(); ctx.fill();
        break;
      case 'spotify': {
        const tr = C.spotify && C.spotify.track;
        if (tr && tr.art) { ctx.drawImage(tr.art, 0, 0, w, w); break; }
        ctx.strokeStyle = c; ctx.lineWidth = w * .06;
        [.3, .22, .14].forEach((r, i) => { ctx.beginPath(); ctx.arc(w * .5, w * (.62 + i * .02), w * r, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); });
        ctx.fillStyle = c; ctx.font = font(700, w * .2); ctx.textAlign = 'center'; ctx.fillText('Spotify', w * .5, w * .86);
        break;
      }
    }
  }
  function drawSleeve(rec, x, y, w, rot = 0) {
    ctx.save(); ctx.translate(x + w / 2, y + w); ctx.rotate(rot); ctx.translate(-w / 2, -w);
    shadow(4, 1, 2);
    cel(rrP(0, 0, w, w, 2), rec.sleeve, null, null, null, null, 0);
    noShadow();
    ctx.save(); C.rr(ctx, 0, 0, w, w, 2); ctx.clip(); sleeveArt(rec, w);
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(w * .86, 0, w, w); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(0, 0, w, 2);
    ctx.restore();
    C.rr(ctx, 0, 0, w, w, 2); ink(1.5);
    ctx.restore();
  }
  // a record: grooves, a fixed sheen from the window, and a label that turns with it
  function drawVinyl(x, y, rx, ry, rec, side, rot) {
    const R = Math.max(rx, ry, 1);
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fillStyle = '#1d171c'; ctx.fill(); ink(1.4);
    ctx.lineWidth = .7;
    for (let i = 0; i < 9; i++) { const q = .4 + i * .064; ctx.strokeStyle = i % 3 === 2 ? 'rgba(255,255,255,.17)' : 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.ellipse(x, y, rx * q, ry * q, 0, 0, 7); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,240,220,.3)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(x, y, rx * .8, ry * .8, 0, Math.PI * 1.1, Math.PI * 1.36); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, rx * .64, ry * .64, 0, Math.PI * .1, Math.PI * .28); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.scale(rx / R, ry / R); ctx.rotate(rot);
    const lr = R * .32;
    ctx.fillStyle = side === 'B' ? shade(rec.label, -.2) : rec.label; ctx.beginPath(); ctx.arc(0, 0, lr, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(0, 0, lr * .92, -.7, .7); ctx.arc(0, 0, lr * .6, .7, -.7, true); ctx.fill();
    ctx.fillStyle = 'rgba(40,20,20,.45)'; ctx.fillRect(-lr * .55, lr * .3, lr * 1.1, lr * .1); ctx.fillRect(-lr * .35, lr * .5, lr * .7, lr * .1);
    ctx.fillStyle = '#f6ecdf'; ctx.beginPath(); ctx.arc(0, 0, lr * .16, 0, 7); ctx.fill();
    ctx.fillStyle = '#1d171c'; ctx.beginPath(); ctx.arc(0, 0, lr * .08, 0, 7); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(x, y, rx * .32, ry * .32, 0, 0, 7); ctx.strokeStyle = 'rgba(40,20,20,.5)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // where the record is while it's being swapped or turned over (in someone's hands), or null
  function discPos() {
    const w = M.deck.swap; if (!w) return null;
    const px = TT.cx, py = TT.cy - 2, fx = TT.rx - 3, fy = (TT.rx - 3) * TT.k, R = 36;
    if (w.phase === 'flip') {
      const k = w.k, l = k < .3 ? sstep(k / .3) : k > .7 ? sstep((1 - k) / .3) : 1;
      const spin = k < .3 || k > .7 ? 1 : Math.abs(Math.cos(Math.PI * (k - .3) / .4));
      return { x: px, y: py - l * 50, rx: lerp(fx, R, l), ry: lerp(fy, R, l) * Math.max(.04, spin), rec: M.cur(), side: M.deck.side };
    }
    const k = w.phase === 'off' ? w.k : 1 - w.k, e = sstep(k);              // 0 on the platter, 1 in the crate
    const l = sstep(clamp(k / .25, 0, 1)), into = clamp((k - .8) / .2, 0, 1);
    return { x: lerp(px, CR.px, e), y: lerp(py, 356, e) - Math.sin(Math.PI * e) * 64, rx: lerp(fx, R, l) * (1 - into * .85), ry: lerp(fy, R, l), rec: M.byId(w.phase === 'off' ? w.from : w.to), side: M.deck.side };
  }
  const crateRecs = () => M.RECS.filter(r => r.id !== M.deck.cur && !M.locked(r));      // the rave record only comes out at insane
  const fanA = (j, n) => (j - (n - 1) / 2) * .14;
  function drawRecordPlayer(t) {
    const D = M.deck, rec = M.cur(), { cx, cy, rx, k } = TT;
    // the sleeve of the record that's on, propped against the wall
    drawSleeve(rec, 1302, 332, 42, -.07);
    // crate: sleeves fanned out behind the front slats (the one under the pointer pops up)
    const list = crateRecs();
    list.forEach((r, j) => { ctx.save(); ctx.translate(CR.px, CR.py); ctx.rotate(fanA(j, list.length)); drawSleeve(r, -26, -78 - (j === crateHov ? 8 : 0), 52); ctx.restore(); });
    shadow(5, 0, 3);
    cel(rrP(1504, 398, 90, 33, 3), '#b8794a', () => ctx.fillRect(1504, 421, 90, 12), '#9a5f36', () => ctx.fillRect(1504, 398, 90, 3), '#d99a64');
    noShadow();
    ctx.fillStyle = '#5a3420'; ctx.fillRect(1507, 413, 84, 2.5);
    cel(rrP(1536, 402, 26, 7, 3.5), '#4a2a1a', null, null, null, null, 1.2);
    // plinth: a pale top seen from just above, a darker front with the controls
    shadow(6, 0, 4);
    cel(rrP(TT.x, TT.top, TT.w, TT.base - TT.top, 6), '#c98552', () => ctx.fillRect(TT.x, TT.face, TT.w, 40), '#9a5832', () => ctx.fillRect(TT.x, TT.top, TT.w, 3), '#eaa86e');
    noShadow();
    ctx.fillStyle = '#7e4426'; ctx.fillRect(TT.x + 3, TT.base - 6, TT.w - 6, 4);
    ctx.beginPath(); ctx.moveTo(TT.x + 1, TT.face); ctx.lineTo(TT.x + TT.w - 1, TT.face); ink(1.4);
    // start/stop, with its lamp
    cel(rrP(1304, 407, 30, 15, 4), D.motor ? '#4a3438' : '#3a2a30', null, null, () => ctx.fillRect(1304, 407, 30, 2), '#6a5058', 1.4);
    ctx.fillStyle = D.motor ? '#8af0b0' : '#6a4a40'; ctx.beginPath(); ctx.arc(1312, 414.5, 2.4, 0, 7); ctx.fill();
    if (D.motor) { ctx.fillStyle = 'rgba(138,240,176,.35)'; ctx.beginPath(); ctx.arc(1312, 414.5, 5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#f6ecdf'; ctx.beginPath(); ctx.moveTo(1319, 411); ctx.lineTo(1324, 414.5); ctx.lineTo(1319, 418); ctx.fill(); ctx.fillRect(1325.5, 411, 4, 7);
    // 33 / 45
    [[33, 1342], [45, 1362]].forEach(([r, x]) => {
      const on = D.rpm === r;
      cel(rrP(x, 408, 18, 13, 3), on ? '#f0c66a' : '#6e3c22', null, null, null, null, 1.2);
      ctx.fillStyle = on ? '#3b2116' : '#e8c9a8'; ctx.font = font(700, 10, 'Fraunces, Georgia, serif'); ctx.textAlign = 'center'; ctx.fillText(String(r), x + 9, 418);
    });
    ctx.fillStyle = 'rgba(246,236,223,.85)'; ctx.font = font(700, 15); ctx.textAlign = 'center'; ctx.fillText('ghostone', 1424, 420);
    // volume knob: a pointer sweeping a ring of dots
    for (let i = 0; i <= 10; i++) { const a = -2.4 + i * .48; ctx.fillStyle = i / 10 <= D.vol + .01 ? '#f0c66a' : 'rgba(40,20,10,.45)'; ctx.beginPath(); ctx.arc(1482 + Math.sin(a) * 12, 415 - Math.cos(a) * 12, 1.2, 0, 7); ctx.fill(); }
    cel(ellP(1482, 415, 8, 8), '#d6d0cf', () => ctx.fillRect(1484, 405, 8, 20), '#a79c9e', null, null, 1.4);
    const va = -2.4 + D.vol * 4.8; ctx.beginPath(); ctx.moveTo(1482, 415); ctx.lineTo(1482 + Math.sin(va) * 6.5, 415 - Math.cos(va) * 6.5); ink(1.8);
    // platter: a steel rim with strobe dots on its edge
    cel(ellP(cx, cy + 4, rx + 2, rx * k + 2), '#a79c9e', null, null, null, null, 1.6);
    cel(ellP(cx, cy, rx + 2, rx * k + 2), '#d6d0cf', null, null, null, null, 1.4);
    ctx.fillStyle = 'rgba(60,40,40,.6)';
    for (let j = 0; j < 40; j++) { const a = D.rot + j * Math.PI / 20, sn = Math.sin(a); if (sn > .2) ctx.fillRect(cx + Math.cos(a) * (rx + 2) - .7, cy + 1.2 + sn * (rx * k + 2), 1.4, 2.4); }
    if (!D.swap) drawVinyl(cx, cy - 1.5, rx - 3, (rx - 3) * k, rec, D.side, D.rot);
    else { cel(ellP(cx, cy - 1, rx - 3, (rx - 3) * k), '#3a3436', null, null, null, null, 1.2); ctx.fillStyle = '#d6d0cf'; ctx.beginPath(); ctx.ellipse(cx, cy - 3, 2, 3, 0, 0, 7); ctx.fill(); ink(1); }
    // tonearm: rest post, pivot and counterweight, then the arm out to the groove it's reading
    const [hx, hy] = armHead();
    ctx.fillStyle = '#3a2a30'; ctx.fillRect(REST[0] - 2, REST[1] - 1, 4, 6);
    cel(rrP(PIV[0] - 10, PIV[1] - 3, 20, 10, 3), '#a79c9e', null, null, null, null, 1.4);
    cel(ellP(PIV[0], PIV[1] - 3, 10, 3.5), '#d6d0cf', null, null, null, null, 1.2);
    const ang = Math.atan2(hy - PIV[1], hx - PIV[0]);
    ctx.save(); ctx.translate(PIV[0] - Math.cos(ang) * 13, PIV[1] - 6 - Math.sin(ang) * 5); cel(rrP(-6, -5, 11, 10, 3), '#4a4046', null, null, () => ctx.fillRect(-6, -5, 11, 2.5), '#7a6e74', 1.4); ctx.restore();
    ctx.beginPath(); ctx.moveTo(PIV[0], PIV[1] - 6); ctx.quadraticCurveTo((PIV[0] + hx) / 2 + 8, (PIV[1] + hy) / 2 - 9 - D.lift * 3, hx + 5, hy - 3);
    ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#e4ddd8'; ctx.lineWidth = 3; ctx.stroke();
    cel(rrP(hx - 7, hy - 6, 14, 6, 1.5), '#3a2a30', null, null, null, null, 1.2);
    ctx.fillStyle = '#e8784f'; ctx.fillRect(hx - 4, hy, 5, 2.5);
    ctx.beginPath(); ctx.moveTo(hx + 6, hy - 5); ctx.lineTo(hx + 11, hy - 8); ctx.strokeStyle = '#e4ddd8'; ctx.lineWidth = 1.6; ctx.stroke();
    // cue lever: up while the arm is lifted
    ctx.save(); ctx.translate(1494, 384); ctx.rotate(-.5 - D.lift * .7); ctx.fillStyle = '#3a2a30'; ctx.fillRect(-1.5, -9, 3, 9); ctx.restore();
    ctx.beginPath(); ctx.arc(1494, 384, 2.5, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(1);
  }
  // where the headshell is: at rest, or over the groove it's reading (raised while cueing)
  function armHead() {
    const D = M.deck, { cx, cy, rx, k } = TT, p = clamp(M.progress(), 0, 1.04), gr = lerp(rx * .9, rx * .42, Math.min(1, p)) - (p > 1 ? 3 : 0), phi = -.42;
    const gx = cx + Math.cos(phi) * gr, gy = cy - 2 + Math.sin(phi) * gr * k;
    return [lerp(REST[0], gx, sstep(D.arm)), lerp(REST[1], gy, sstep(D.arm)) - D.lift * 7];
  }
  // the top of a record's sleeve in the crate (or the platter, for the record that's on)
  function sleeveTop(id) {
    const list = crateRecs(), j = list.findIndex(r => r.id === id);
    if (j < 0) return [TT.cx + 46, TT.cy - 4];
    const a = fanA(j, list.length); return [CR.px + Math.sin(a) * 74, CR.py - Math.cos(a) * 74];
  }
  // the record in someone's hands, drawn over everything on the shelf
  function drawSwapDisc() { const d = discPos(); if (!d) return; design(); drawVinyl(d.x, d.y, d.rx, d.ry, d.rec, d.side, M.deck.rot); }

  // ---------- the DJ ghost ----------
  // Every record-player command goes in its queue: it flies over, does the thing, and stays with it
  // while it plays out (guiding the tonearm, carrying a record between crate and platter).
  const armBusy = () => ['cue', 'lower', 'lift', 'return'].includes(M.deck.state);
  const atArm = () => { const [x, y] = armHead(); return [x, y, 6, -22]; };
  const atRecord = () => { const d = discPos(); return d ? [d.x + d.rx * .75, d.y - 2, 24, -18] : null; };
  function djCommand(kind, arg) {
    const D = M.deck, S = C.spotify;
    switch (kind) {
      case 'toggle': return { kind, at: () => (dj.job && dj.job.fired && dj.job.t > .35 && armBusy() ? atArm() : [1319, 414, -24, -22]),
        fn: () => { A.switch(); M.toggle(); }, hold: () => armBusy() || (D.state === 'on' && !D.motor && D.speed > .05) };
      case 'load': {
        if (arg === 'spotify' && !(S && S.connected())) { S && S.openPanel(); return null; }
        const swapping = () => !!(D.swap || D.pending);
        return { kind, at: () => (dj.job && dj.job.fired && (atRecord() || (armBusy() ? atArm() : null))) || [...sleeveTop(arg), -22, -20],
          fn: () => M.load(arg), hold: () => swapping() || armBusy() };
      }
      case 'next': {
        if (M.isSp() && S && S.connected() && D.want) return { kind, at: () => [1319, 414, -24, -22], fn: () => { A.tick(); M.next(); } };
        const list = M.RECS.filter(r => !r.spotify && (!M.locked(r) || r.id === D.cur)), i = list.findIndex(r => r.id === D.cur);
        return djCommand('load', list[(i + 1) % list.length].id);
      }
      case 'flip': return M.isSp() ? null : djCommand('load', D.cur);
      case 'rpm': return { kind, at: () => [1362, 414, -22, -22], fn: () => M.setRpm(D.rpm === 33 ? 45 : 33) };
      case 'vol': return { kind, at: () => [1482, 415, 22, -22], fn: () => { dj.tween = { from: D.vol, to: D.vol >= .99 ? .25 : Math.min(1, Math.round(D.vol * 4 + 1) / 4), t: 0 }; A.tick(); }, hold: () => !!dj.tween };
    }
    return null;
  }
  function djDo(kind, arg, auto = false) {
    const c = djCommand(kind, arg); if (!c) return;
    c.auto = auto;
    if (!auto) dj.q = dj.q.filter(x => !x.auto);                       // what you ask for comes before its own ideas
    if (kind === 'toggle' && dj.q.length && dj.q[dj.q.length - 1].kind === 'toggle') { dj.q.pop(); return; }   // on-then-off cancels out
    if (dj.q.length >= 4) dj.q.shift();
    dj.q.push(c); dj.idle = 0;
    if (!auto && !dj.job) { dj.startle = .4; say('!', dj.x + 14, dj.y - 30, '#ffe08a', 22); }
  }
  const KNOB = [1482, 415];
  const djHome = () => ((W - ox) / s > 1600 ? [1575, 342] : [1262, 348]);
  function updateDJ(dt, t) {
    const D = M.deck;
    dj.a = clamp(dj.a + dt * 2, 0, 1); dj.happy = Math.max(0, dj.happy - dt * 1.4); dj.startle = Math.max(0, dj.startle - dt); dj.cd = Math.max(0, dj.cd - dt);
    if (!M.cur().insane) dj.calm = D.cur;
    if (M.locked(M.cur()) && !D.swap && !D.pending && !dj.job && !dj.q.some(j => j.kind === 'load')) djDo('load', dj.calm, true);
    // left to itself (above lazy), it turns over or swaps a record that has run out
    if (!lazy() && !dj.job && !dj.q.length && !dj.live && D.state === 'on' && !M.isSp() && M.progress() > 1 && D.runT > 2.2) djDo(Math.random() < .5 ? 'flip' : 'next', null, true);
    if (!dj.job && dj.q.length && dj.cd <= 0) { dj.job = dj.q.shift(); dj.job.fired = false; dj.job.t = 0; if (C.intensity.insane()) bossAt(dj, 'dj'); }
    if (dj.tween) { const w = dj.tween; w.t = Math.min(1, w.t + dt / .6); M.setVol(lerp(w.from, w.to, sstep(w.t))); if (w.t >= 1) dj.tween = null; }
    let tx, ty, follow = false, faceAway = false;
    dj.hands = null;
    const near = () => Math.hypot(tx - dj.x, ty - dj.y) < 4;
    // the pointer, in the bar's own coordinates (or nowhere if it has left the window or gone idle)
    const ptr = C.mouse.x > -999 && performance.now() - C.lastPoke < 4000 ? toD(C.mouse.x, C.mouse.y) : null;
    const dKnob = ptr ? Math.hypot(ptr[0] - KNOB[0], ptr[1] - KNOB[1]) : 1e9;
    if (!dj.knob && !dj.live && !dj.job && !rpDown) { if (dKnob < 60) dj.hover = true; else if (dKnob > 120) { dj.hover = false; dj.hoverHold = false; } } else { dj.hover = false; dj.hoverHold = false; }
    if (dj.knob) {
      // hands on the volume: it floats just above the knob, turns its back to us and works it with both hands
      const k = dj.knob; tx = KNOB[0]; ty = KNOB[1] - 36; dj.idle = 0; dj.grip = KNOB;
      if (!k.hold && near()) { k.hold = true; A.tick(); }
      if (k.hold) {
        follow = true; faceAway = true;
        if (k.step && !k.stepped && dj.backK > .9) { k.stepped = true; dj.tween = { from: D.vol, to: D.vol >= .99 ? .25 : Math.min(1, Math.round(D.vol * 4 + 1) / 4), t: 0 }; }
        if (dj.backK > .5) { const va = -2.4 + D.vol * 4.8, hand = th => [KNOB[0] + Math.sin(th) * 7, KNOB[1] - Math.cos(th) * 7], a = hand(va - Math.PI / 2), b = hand(va + Math.PI / 2); dj.hands = a[0] < b[0] ? [a, b] : [b, a]; }
        if (k.rel && !dj.tween && (!k.step || k.stepped)) { k.done = (k.done || 0) + dt; if (k.done > .35) dj.knob = null; }
      }
    } else if (dj.live) {
      // your hand on the record player: the DJ flies over first, then stays with it
      dj.grip = dj.live; tx = dj.live[0] + 18; ty = dj.live[1] - 24; dj.idle = 0;
      if (!dj.liveHold && near()) dj.liveHold = true;
      follow = dj.liveHold;
    } else if (dj.job) {
      const j = dj.job, [gx, gy, gox, goy] = j.at(); dj.grip = [gx, gy]; tx = gx + gox; ty = gy + goy; dj.idle = 0;
      if (j.last && Math.hypot(tx - j.last[0], ty - j.last[1]) > 12) j.locked = false;      // a new thing to hold (button → tonearm): glide there
      j.last = [tx, ty];
      if (!j.fired && near()) { j.fired = true; j.locked = true; j.fn(); }
      if (j.fired) {
        if (!j.locked && near()) j.locked = true;
        follow = j.locked; j.t += dt;
        if (j.t > .45 && !(j.hold && j.hold())) { dj.job = null; dj.cd = .25; if (!j.auto) dj.happy = 1; }
      }
    } else if (dj.hover && ptr) {
      // you're near the volume knob: it comes over and keeps its hand by your cursor
      dj.grip = ptr; tx = ptr[0] + 18; ty = ptr[1] - 24; dj.idle = 0;
      if (!dj.hoverHold && near()) dj.hoverHold = true;
      follow = dj.hoverHold;
    } else {
      dj.grip = null; [tx, ty] = djHome();
      const b = M.beat();
      if (b != null) { tx += Math.sin(Math.PI * b / 2) * 6; dj.idle = 0; } else { dj.idle += dt; tx += Math.sin(t * .5) * 6; ty += Math.sin(t * .8) * 3; }
    }
    dj.backK = clamp(dj.backK + (faceAway ? 1 : -1) * dt / .35, 0, 1);
    const px = dj.x, dx = tx - dj.x, dy = ty - dj.y, d = Math.hypot(dx, dy);
    if (follow) { const f = Math.min(1, dt * (dj.hover ? 9 : 16)); dj.x += dx * f; dj.y += dy * f; }
    else if (d > 0) { const st = Math.min(d, Math.max(d * dt * 4, 200 * dt), 620 * dt); dj.x += dx / d * st; dj.y += dy / d * st; }
    if (dt > 0) dj.vx = lerp(dj.vx, (dj.x - px) / dt, Math.min(1, dt * 6));
  }
  function drawDJ(t) {
    const r = drawGhost(dj, t); if (!r) return;
    const [bx, by, tilt] = r, k = dj.sc;
    design(); ctx.save(); ctx.translate(bx, by); ctx.rotate(tilt); ctx.scale(k * Math.max(.12, Math.abs(Math.cos(Math.PI * dj.backK))), k); ctx.globalAlpha = dj.a;
    // headphones: a band over the dome and a cup on each side
    ctx.beginPath(); ctx.arc(0, -4, 22, Math.PI + .25, -.25); ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#e8784f'; ctx.lineWidth = 3; ctx.stroke();
    for (const sx of [-1, 1]) { cel(rrP(sx * 21 - 4.5, -10, 9, 14, 4), '#3a2a30', null, null, () => ctx.fillRect(sx * 21 - 4.5, -10, 9, 3), '#6a5058', 1.6); }
    ctx.restore();
    // a note floats off while it's spinning records
    if (M.audible() && Math.random() < .006) say(C.pick(['♪', '♫']), bx + 20, by - 30, '#ffd0e0', 20);
  }

  // ---------- record player: pointer ----------
  const discAngle = (dx, dy) => Math.atan2((dy - TT.cy) / TT.k, dx - TT.cx);
  function crateAt(dx, dy) {
    if (dx < 1500 || dx > 1598 || dy < 340 || dy > 431) return -1;
    const list = crateRecs(), a = Math.atan2(dx - CR.px, CR.py - dy);
    let best = -1, bd = 9; list.forEach((r, j) => { const d = Math.abs(fanA(j, list.length) - a); if (d < bd) { bd = d; best = j; } });
    return best;
  }
  // what on the record player is under the pointer: {id, label, cmd (a ghost job, if a ghost can do it)}
  function rpAt(dx, dy) {
    const D = M.deck, on = M.playing(), rec = M.cur();
    const sp = C.spotify;
    const nowLabel = () => rec.spotify ? (sp && sp.track ? `On the deck: ${sp.track.name} · ${sp.track.artists} (Spotify)` : 'On the deck: Spotify') : `On the deck: ${rec.title} by ${rec.artist}, side ${D.side}`;
    const j = crateAt(dx, dy);
    if (j >= 0) {
      const r = crateRecs()[j];
      return { id: 'crate', j, rec: r, cmd: 'crate:' + r.id, label: r.spotify ? (sp && sp.connected() ? 'Put the Spotify record on' : 'Spotify: connect your account to play it here') : `Put on ${r.title} by ${r.artist}` };
    }
    if (dx >= 1298 && dx <= 1348 && dy >= 330 && dy <= 376) return { id: 'sleeve', label: nowLabel() };
    if (dx >= 1302 && dx <= 1336 && dy >= 405 && dy <= 424) return { id: 'start', cmd: 'record', label: on ? 'Stop the record' : 'Start the record' };
    if (dx >= 1340 && dx <= 1382 && dy >= 405 && dy <= 424) return { id: 'rpm', label: `${D.rpm} rpm: click for ${D.rpm === 33 ? 45 : 33}` };
    if (Math.hypot(dx - 1482, dy - 415) < 14) return { id: 'vol', label: `Volume ${Math.round(D.vol * 100)}%: click, or drag up and down` };
    // the DJ itself (the controls under it come first, so it never gets in your way)
    if (Math.hypot(dx - dj.x, dy - dj.y) < 26 * dj.sc) return { id: 'dj', label: dj.job ? 'DJ ghost: on it' : 'DJ ghost: click the record player to tell it what to play' };
    if (((dx - TT.cx) / (TT.rx + 4)) ** 2 + ((dy - TT.cy) / 16) ** 2 <= 1) return { id: 'disc', cmd: 'record', label: on ? 'Drag the record to scratch it, or click to stop' : 'Click to play, or drag to scratch' };
    if (dx >= TT.x && dx <= TT.x + TT.w && dy >= TT.top - 4 && dy <= TT.base) return { id: 'deck', cmd: 'record', label: nowLabel() };
    return null;
  }
  // tooltips name who does it: the DJ ghost
  const rpLabel = r => ['start', 'rpm', 'vol', 'crate', 'deck'].includes(r.id) ? 'DJ ghost: ' + r.label[0].toLowerCase() + r.label.slice(1) : r.label;
  function rpMove(dx, dy) {
    const d = rpDown;
    if (!d.moved && Math.hypot(dx - d.x, dy - d.y) < 4) return;
    d.moved = true;
    if (d.r.id === 'vol') {
      dj.tween = null;
      if (!(dj.knob && dj.knob.hold && dj.backK > .9)) { d.vol = M.deck.vol; d.y = dy; return; }      // not turned round with both hands on it yet: nothing turns
      M.setVol(d.vol + (d.y - dy) / 60); return;
    }
    if (d.r.id === 'disc') dj.live = [dx, dy];
    if (d.r.id !== 'disc') return;
    const th = discAngle(dx, dy), now = performance.now();
    let dth = th - d.th; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
    M.deck.rot += dth;                                   // the record follows the hand
    M.hand(dth / Math.max(.008, (now - d.t) / 1000) / (M.NOM * M.rpmF()));
    d.th = th; d.t = now; d.last = now;
  }
  function rpClick(r) {
    switch (r.id) {
      case 'start': case 'disc': case 'deck': djDo('toggle'); break;
      case 'rpm': djDo('rpm'); break;
      case 'crate': djDo('load', r.rec.id); break;
      case 'sleeve': C.toast(r.label.replace('On the deck: ', ''), true); break;
      case 'dj': dj.happy = 1; say(M.audible() ? '♫' : '♪', dj.x + 16, dj.y - 30, '#ffd0e0', 22); A.tick(); break;
    }
  }
  function drawHangingPlant(t) {
    design();
    const top = -oy / s - 10, sway = Math.sin(t * .6) * 2;
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(1205, top); ctx.lineTo(1188 + sway, 204); ctx.moveTo(1205, top); ctx.lineTo(1222 + sway, 204); ctx.stroke();
    [[1190, 330, 1], [1204, 300, -1], [1218, 345, 1]].forEach(([x, y2, d], i) => {
      const xe = x + sway * 1.5 + Math.sin(t * .5 + i) * 3;
      ctx.strokeStyle = '#3f7040'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + sway, 220); ctx.quadraticCurveTo(x + d * 10, (220 + y2) / 2, xe, y2); ctx.stroke();
      for (let k = 1; k <= 6; k++) { const u = k / 7; leaf(lerp(x + sway, xe, u) + d * 5 * Math.sin(u * 3) + (k % 2 ? 6 : -6), lerp(220, y2, u), 8, 4.5, k % 2 ? .5 : -.5, k % 2); }
    });
    cel(rrP(1186 + sway, 200, 38, 32, [3, 3, 10, 10]), '#f1d9b4', () => ctx.fillRect(1212 + sway, 200, 14, 34), '#d4b48c', () => ctx.fillRect(1186 + sway, 200, 38, 4), '#fff0d6');
    for (let k = 0; k < 6; k++) leaf(1192 + k * 6 + sway, 196 - (k % 3) * 5, 10, 5, -.6 + k * .25, k % 2);
  }

  // ---------- machine & bar tools ----------
  function button(x, y, c, cs, pressed, label) {
    ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(1.8);
    const p = pressed ? 1.5 : 0;
    cel(() => { ctx.beginPath(); ctx.arc(x, y + p, 11, 0, 7); }, c, () => ctx.fillRect(x - 11, y + p + 3, 22, 10), cs, () => { ctx.beginPath(); ctx.ellipse(x - 4, y + p - 5, 3.5, 2, -.5, 0, 7); ctx.fill(); }, '#fff', 1.6);
    ctx.fillStyle = '#244a42'; ctx.font = font(600, 11, 'Fraunces, Georgia, serif'); ctx.textAlign = 'center'; ctx.fillText(label, x, y + 30);
  }
  function drawMachine(t) {
    design();
    // cup warmer cups
    [150, 202, 254, 306].forEach((x, i) => {
      const c = ['#f6ecdf', '#e98f8a', '#f6ecdf', '#5fb3a3'][i];
      cel(() => { ctx.beginPath(); ctx.moveTo(x, 338); ctx.lineTo(x + 40, 338); ctx.lineTo(x + 34, 310); ctx.quadraticCurveTo(x + 20, 306, x + 6, 310); ctx.closePath(); },
        c, () => ctx.fillRect(x + 26, 300, 20, 40), shade(c, -.18), () => ctx.fillRect(x + 8, 312, 4, 24), '#fff', 1.8);
    });
    steel(128, 334, 464, 26, 8, true);
    for (let x = 140; x < 584; x += 14) { ctx.fillStyle = 'rgba(60,40,40,.45)'; ctx.fillRect(x, 341, 7, 3); }
    // body: mint enamel
    shadow(26, 12, 14);
    C.rr(ctx, 120, 358, 480, 264, 22); ctx.fillStyle = '#74c0ac'; ctx.fill(); noShadow();
    cel(rrP(120, 358, 480, 264, 22), '#74c0ac',
      () => { ctx.fillRect(520, 358, 90, 270); ctx.fillRect(120, 520, 480, 110); }, '#549e8c',
      () => { ctx.fillRect(140, 366, 440, 7); ctx.fillRect(136, 380, 8, 150); }, '#a8e2d2', 2.6);
    ctx.fillStyle = 'rgba(255,248,230,.35)'; ctx.beginPath(); ctx.ellipse(330, 377, 110, 5, 0, 0, 7); ctx.fill();
    steel(120, 548, 480, 12, 2, true);
    [[138, 384], [582, 384], [138, 600], [582, 600]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(1.2); ctx.beginPath(); ctx.moveTo(x - 2.5, y + 1); ctx.lineTo(x + 2.5, y - 1); ink(1); });
    ctx.fillStyle = 'rgba(160,255,190,.5)'; ctx.beginPath(); ctx.arc(156, 404, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8ffd8'; ctx.beginPath(); ctx.arc(156, 404, 3.5, 0, 7); ctx.fill(); ink(1.2);
    button(300, 405, '#f26b5b', '#c44c3e', st.brewing, 'shot');
    button(382, 405, '#6aa8dc', '#4a82b4', st.waterT > 0, 'water');
    // group head
    steel(255, 424, 90, 48, 8);
    [440, 456].forEach(y => { ctx.beginPath(); ctx.moveTo(258, y); ctx.lineTo(342, y); ink(1.2); });
    // hot water spout
    ctx.beginPath(); ctx.moveTo(356, 470); ctx.lineTo(356, 488); ctx.lineTo(338, 512);
    ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#d6d0cf'; ctx.lineWidth = 6; ctx.stroke();
    if (pfIdle() && atHome()) drawPortafilter();
    // gauge
    ctx.beginPath(); ctx.arc(460, 430, 40, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(2.2);
    ctx.save(); ctx.beginPath(); ctx.arc(460, 430, 40, 0, 7); ctx.clip(); ctx.fillStyle = '#a79c9e'; ctx.fillRect(470, 380, 40, 100); ctx.restore();
    ctx.beginPath(); ctx.arc(460, 430, 32, 0, 7); ctx.fillStyle = '#fbf3e4'; ctx.fill(); ink(1.8);
    ctx.strokeStyle = '#e4574a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(460, 430, 25, -.35, .55); ctx.stroke();
    ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(600, 8, 'Fraunces, Georgia, serif');
    for (let i = 0; i <= 12; i++) {
      const a = -2.4 + i * (2.95 / 12), long = i % 3 === 0;
      ctx.lineWidth = long ? 1.6 : .9; ctx.beginPath(); ctx.moveTo(460 + Math.cos(a) * (long ? 21 : 24), 430 + Math.sin(a) * (long ? 21 : 24)); ctx.lineTo(460 + Math.cos(a) * 28, 430 + Math.sin(a) * 28); ctx.stroke();
      if (long) ctx.fillText(String(i), 460 + Math.cos(a) * 15, 430 + Math.sin(a) * 15);
    }
    ctx.textBaseline = 'alphabetic';
    const na = -2.4 + st.gauge * 2.95;
    ctx.strokeStyle = '#d23b2e'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(460 - Math.cos(na) * 6, 430 - Math.sin(na) * 6); ctx.lineTo(460 + Math.cos(na) * 25, 430 + Math.sin(na) * 25); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(460, 430, 3.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(460, 430, 27, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();
    // badge
    cel(rrP(402, 500, 116, 34, 6), '#f4e6d0', () => ctx.fillRect(402, 522, 116, 14), '#dcc8aa', null, null, 2);
    ctx.fillStyle = INK; ctx.font = font(700, 25); ctx.textAlign = 'center'; ctx.fillText('nocturne', 460, 525);
    // steam knob
    ctx.save(); ctx.translate(565, 420); ctx.rotate(st.steaming ? 1.2 : 0);
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fillStyle = '#3a2a30'; ctx.fill(); ink(2);
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.2; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(1.4);
    ctx.strokeStyle = '#f26b5b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, -16); ctx.stroke();
    ctx.restore();
    // drip tray + feet
    steel(180, 606, 360, 28, 6, true);
    for (let x = 192; x < 530; x += 12) { ctx.fillStyle = '#6a5a5e'; C.rr(ctx, x, 611, 6, 9, 2); ctx.fill(); }
    cel(rrP(140, 622, 28, 18, 3), '#3a2a30', null, null, null, null, 1.6); cel(rrP(552, 622, 28, 18, 3), '#3a2a30', null, null, null, null, 1.6);
  }
  // where the portafilter's handle starts and ends, in its own frame (it turns to face you as hl goes to 0)
  const pfHandle = () => { const hl = pf.hl ?? 1, r0 = -42 * clamp((hl - .15) / .85, 0, 1); return { r0, he: r0 - 94 * hl }; };
  // portafilter: basket centred at its (x,y)
  function drawPortafilter() {
    ctx.save(); ctx.translate(pf.x, pf.y); ctx.rotate(pf.rot);
    // handle (wood): side-on it sticks out to the left; turned to face you (hl small) it comes out of the
    // middle of the basket's front, foreshortened to a stub, and is drawn over the basket
    const { r0, he } = pfHandle(), hl = pf.hl ?? 1;
    const handle = () => {
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(r0, 2); ctx.lineTo(he, 2 + 8 * hl); ctx.strokeStyle = INK; ctx.lineWidth = 19; ctx.stroke();
      ctx.strokeStyle = '#a5643a'; ctx.lineWidth = 14; ctx.stroke();
      if (hl > .3) { ctx.beginPath(); ctx.moveTo(r0 - 8, -1); ctx.lineTo(he + 6, -1 + 7 * hl); ctx.strokeStyle = '#d08a55'; ctx.lineWidth = 3; ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(he, 2 + 8 * hl, 4, 0, 7); ctx.fillStyle = '#d08a55'; ctx.fill(); }      // the end of the handle, pointing at you
    };
    const basket = () => { steel(-40, -13, 80, 26, [4, 4, 12, 12]); steel(-14, 11, 8, 12, 2); steel(6, 11, 8, 12, 2); };
    if (hl > .5) { handle(); steel(r0 - 10, -9, 12, 20, 3); basket(); }
    else { basket(); ctx.beginPath(); ctx.arc(r0, 3, 9.5, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(1.8); handle(); }
    // contents seen from above when it is out of the group head
    if (!atHome()) {
      ctx.beginPath(); ctx.ellipse(0, -13, 36, 5, 0, 0, 7); ctx.fillStyle = '#5a5054'; ctx.fill(); ink(1.4);
      if (pf.state === 'filled' || pf.fill > 0) { ctx.beginPath(); ctx.ellipse(0, -13, 33 * Math.max(.4, pf.fill), 3 + pf.fill * 4, 0, Math.PI, 0); ctx.fillStyle = '#6a3a20'; ctx.fill(); }
      else if (pf.state === 'used') { ctx.beginPath(); ctx.ellipse(0, -13, 32, 3.5, 0, 0, 7); ctx.fillStyle = '#2a170e'; ctx.fill(); }
    }
    ctx.restore();
  }
  function drawWand() {
    design();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(570, 436); ctx.lineTo(588, 470); ctx.lineTo(636, 582);
    ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.stroke(); ctx.strokeStyle = '#d6d0cf'; ctx.lineWidth = 7; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(567, 438); ctx.lineTo(585, 471); ctx.lineTo(632, 580); ctx.strokeStyle = '#fbf7f1'; ctx.lineWidth = 2; ctx.stroke();
    drawGrip();
  }
  // the rubber grip sleeved over the wand (drawn again over the stretch of wand the pitcher redraws)
  function drawGrip() {
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(590.6, 476); ctx.lineTo(599.6, 497); ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = '#3a2a30'; ctx.lineWidth = 11; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(589.4, 479); ctx.lineTo(596.4, 495); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2; ctx.stroke();
  }
  // milk pitcher with its base centre at (x,y), tilted by rot; the spout is part of the body outline
  function drawPitcher(x, y, rot, shake) {
    design(); ctx.save(); ctx.translate(x + shake, y); ctx.rotate(rot);
    if (!rot) castShadow(4, 1, 46, 6);
    ctx.beginPath(); ctx.moveTo(34, -66); ctx.bezierCurveTo(66, -64, 66, -18, 40, -16);
    ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#d6d0cf'; ctx.lineWidth = 6; ctx.stroke();
    const body = () => { ctx.beginPath(); ctx.moveTo(-60, -91); ctx.quadraticCurveTo(-46, -81, -30, -80); ctx.lineTo(34, -79); ctx.lineTo(42, -4); ctx.quadraticCurveTo(42, 0, 38, 0); ctx.lineTo(-38, 0); ctx.quadraticCurveTo(-42, 0, -42, -4); ctx.lineTo(-37, -62); ctx.quadraticCurveTo(-42, -76, -60, -91); ctx.closePath(); };
    cel(body, '#d6d0cf', () => ctx.fillRect(14, -82, 40, 84), '#a79c9e', () => ctx.fillRect(-24, -78, 6, 78), '#fbf7f1');
    const open = () => { ctx.beginPath(); ctx.ellipse(2, -79.5, 32, 4.5, 0, 0, 7); };
    ctx.save(); open(); ctx.clip();
    ctx.fillStyle = '#8f8588'; ctx.fillRect(-32, -86, 70, 12);
    if (st.pitcherMilk) {
      const dy = (1 - (.55 + .45 * st.foam)) * 9;
      ctx.beginPath(); ctx.ellipse(2, -79.5 + dy, 32, 4.5, 0, 0, 7); ctx.fillStyle = mix('#ece2d2', '#fffdf8', st.foam); ctx.fill();
      if (st.steaming && !rot) {
        ctx.strokeStyle = 'rgba(190,175,160,.85)'; ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) { const a = performance.now() / 120 + i * 2.1; ctx.beginPath(); ctx.ellipse(2, -79.5 + dy, 9 + i * 7, 1.3 + i * .9, 0, a, a + 1.6); ctx.stroke(); }
      }
    }
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(2, -79.5, 32, 4.5, 0, Math.PI, Math.PI * 2); ink(1.6);       // back of the rim
    if (!rot && x === 632) {
      // the wand goes in over the back rim and disappears under the milk
      const ax = 588 - (x + shake), ay = 470 - y, bx = 636 - (x + shake), by = 582 - y;
      const sy = st.pitcherMilk ? -79.5 + (1 - (.55 + .45 * st.foam)) * 9 : -72;
      const k = (sy - ay) / (by - ay), ex = ax + (bx - ax) * k;
      ctx.save(); ctx.beginPath(); ctx.rect(-300, -400, 600, 320.5); ctx.ellipse(2, -79.5, 31, 4, 0, 0, 7); ctx.clip();
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, sy); ctx.lineCap = 'butt';
      ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.stroke(); ctx.strokeStyle = '#d6d0cf'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#fbf7f1'; ctx.lineWidth = 2; ctx.stroke();
      if (st.pitcherMilk) {
        ctx.beginPath(); ctx.ellipse(ex, sy, 6.5, 1.6, 0, 0, 7); ctx.fillStyle = mix('#ece2d2', '#fffdf8', st.foam); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(ex, sy, 8, 2, 0, 0, 7); ctx.stroke();
        if (st.steaming) {
          const tm = performance.now();
          for (let i = 0; i < 7; i++) { const a = tm / 110 + i * .9, r = 6 + ((i * 7 + tm / 25) % 20); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(ex + Math.cos(a) * r, sy + Math.sin(a) * r * .18, .7 + (i % 3) * .35, 0, 7); ctx.fill(); }
        }
      }
      ctx.restore();
      ctx.save(); ctx.translate(-(x + shake), -y); drawGrip(); ctx.restore();
    }
    ctx.beginPath(); ctx.ellipse(2, -79.5, 32, 4.5, 0, 0, Math.PI); ink(1.6);                 // front of the rim
    ctx.restore();
  }
  function drawCarton() {
    design(); ctx.save(); ctx.translate(carton.x, carton.y); ctx.rotate(carton.rot);
    if (!carton.rot && carton.y === 640) castShadow(4, 1, 30, 5);
    // side panel in shade, then the printed front panel
    cel(() => { ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(16, -78); ctx.lineTo(28, -84); ctx.lineTo(28, -5); ctx.closePath(); }, '#d6ccbb', () => ctx.fillRect(16, -40, 14, 26), '#4a7ea6', null, null, 2);
    const front = rrP(-24, -78, 40, 78, [0, 0, 2, 2]);
    front(); ctx.fillStyle = '#f7f2e8'; ctx.fill();
    ctx.save(); front(); ctx.clip();
    ctx.fillStyle = '#5fa8d6'; ctx.fillRect(-24, -40, 40, 26);
    ctx.fillStyle = '#4686b0'; ctx.beginPath(); ctx.moveTo(-24, -14); ctx.quadraticCurveTo(-12, -20, -2, -14); ctx.quadraticCurveTo(8, -8, 16, -14); ctx.lineTo(16, -10); ctx.lineTo(-24, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-21, -76, 3, 72);
    ctx.restore();
    front(); ink(2);
    ctx.fillStyle = '#ffffff'; ctx.font = font(700, 18); ctx.textAlign = 'center'; ctx.fillText('milk', -4, -21);
    ctx.fillStyle = '#4686b0'; ctx.font = font(600, 8, 'Fraunces, Georgia, serif'); ctx.fillText('whole', -4, -50);
    ctx.beginPath(); ctx.ellipse(-4, -62, 7, 5, 0, 0, 7); ctx.fillStyle = '#5fa8d6'; ctx.fill();
    // gable: triangular end panel and the sloped roof panel, sealed with a fin on top
    cel(() => { ctx.beginPath(); ctx.moveTo(16, -78); ctx.lineTo(28, -84); ctx.lineTo(22, -100); ctx.closePath(); }, '#cfc4b2', null, null, null, null, 2);
    cel(() => { ctx.beginPath(); ctx.moveTo(-24, -78); ctx.lineTo(16, -78); ctx.lineTo(22, -100); ctx.lineTo(-18, -100); ctx.closePath(); }, '#efe8dc', () => ctx.fillRect(-30, -90, 60, 12), '#e2d8c8', null, null, 2);
    ctx.fillStyle = '#5fa8d6'; ctx.beginPath(); ctx.moveTo(-14, -84); ctx.lineTo(6, -84); ctx.lineTo(9, -94); ctx.lineTo(-11, -94); ctx.closePath(); ctx.fill();
    cel(rrP(-19, -106, 42, 6, 1), '#f7f2e8', null, null, null, null, 1.8);
    ctx.restore();
    if (st.cartonPour) {
      const r = carton.rot, sx = carton.x + 22 * Math.cos(r) + 104 * Math.sin(r), sy = carton.y + 22 * Math.sin(r) - 104 * Math.cos(r);
      ctx.save(); ctx.beginPath(); ctx.rect(-2000, -2000, 5600, 571 + 2000); ctx.ellipse(634, 570.5, 30, 3.8, 0, 0, 7); ctx.clip();
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 2, sy + 12, 606, 576); ctx.strokeStyle = INK; ctx.lineWidth = 7.5; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 4.5; ctx.stroke();
      ctx.restore();
    }
  }

  // ---------- the cup (vessel depends on the order) ----------
  function drinkColors() {
    const syr = glass.caramel ? '#b8692a' : glass.vanilla ? '#e8d29a' : null;
    let base = glass.shots || st.shotFill ? (glass.cocoa ? '#2e140a' : '#33190c') : glass.cocoa ? '#4a2416' : syr || '#33190c';
    if (glass.water) base = glass.shots ? '#4a2614' : '#d9e8ee';
    if (syr && (glass.shots || glass.cocoa)) base = mix(base, syr, .18);
    let surface = base;
    if (glass.milk) {
      const k = glass.milk;
      return { milk: true, bottom: mix(base, '#b0703e', .45 * k), mid: mix(base, '#e2b98c', .7 * k), surface: glass.cocoa && !glass.shots ? mix('#e9d2b4', '#8a5034', .35) : '#fbf5ec' };
    }
    if (glass.shots || st.shotFill) surface = glass.water ? '#6a3a20' : '#c78545';
    return { milk: false, bottom: shade(base, -.2), mid: base, surface };
  }
  const cupHome = () => cup.has && !cup.seq.length && Math.abs(cup.x - 300) < .5 && Math.abs(cup.y - 610) < .5;
  function vesselGeom() { const v = VESSELS[st.vessel]; return { ...v, cx: cup.x, by: cup.y, x0: cup.x - v.w / 2, x1: cup.x + v.w / 2, top: cup.y - v.h }; }
  function surfaceY() { const g = vesselGeom(); return g.by - 8 - fillLevel() * (g.h - 10); }
  // where a pour lands: the liquid in a glass, or the surface seen through an opaque cup's opening
  const streamEnd = () => { const g = vesselGeom(); return g.top + (1 - fillLevel()) * g.ry * 2.2; };
  // an opaque cup hides anything below its rim except what is seen through the opening
  function streamClip() {
    const g = vesselGeom();
    ctx.beginPath(); ctx.rect(-2000, -2000, 5600, g.top + 2000); ctx.ellipse(g.cx, g.top, g.w / 2 - 1.5, g.ry - .8, 0, 0, 7); ctx.clip();
  }
  function pourLine(x0, y0, cxq, cyq, x1, y1, color, w) {
    design(); ctx.save(); streamClip(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cxq, cyq, x1, y1);
    if (color === '#fffaf0') { ctx.strokeStyle = INK; ctx.lineWidth = w + 3; ctx.stroke(); }
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); ctx.restore();
  }
  // a paper takeaway cup: tapered white body, a kraft sleeve on the bigger sizes and a rolled rim
  function paperCup(cx, by, size, inside) {
    const v = VESSELS[size], w = v.w, h = v.h, top = by - h, bw = w * .74;
    const body = () => { ctx.beginPath(); ctx.moveTo(cx - w / 2, top); ctx.lineTo(cx + w / 2, top); ctx.lineTo(cx + bw / 2, by - 2); ctx.quadraticCurveTo(cx, by + 1.5, cx - bw / 2, by - 2); ctx.closePath(); };
    cel(body, '#fbf6ee', () => ctx.fillRect(cx + w * .14, top - 2, w, h + 6), '#e4d9c9', () => ctx.fillRect(cx - w * .34, top + 6, 3, h - 14), '#ffffff', 2);
    ctx.save(); body(); ctx.clip();
    if (size === 'small') { ctx.fillStyle = '#d97a5a'; ctx.fillRect(cx - w, top + h * .42, w * 2, 5); }
    else {
      const y0 = top + h * .32, y1 = top + h * .7;
      ctx.fillStyle = '#c8955c'; ctx.fillRect(cx - w, y0, w * 2, y1 - y0);
      ctx.fillStyle = '#ad7a45'; ctx.fillRect(cx + w * .14, y0, w, y1 - y0);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - w, y0); ctx.lineTo(cx + w, y0); ctx.moveTo(cx - w, y1); ctx.lineTo(cx + w, y1); ctx.stroke();
      ctx.save(); ctx.translate(cx - 2, (y0 + y1) / 2); ctx.rotate(.5); ctx.beginPath(); ctx.ellipse(0, 0, 5, 3.6, 0, 0, 7); ctx.fillStyle = '#6b3a1f'; ctx.fill();
      ctx.strokeStyle = '#f0d6b0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3.4, 0); ctx.bezierCurveTo(-1, -1.2, 1, 1.2, 3.4, 0); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
    body(); ink(2);
    // the opening: the paper inside, and the drink if there is one
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, top, w / 2, v.ry, 0, 0, 7); ctx.clip();
    ctx.fillStyle = '#cdbfab'; ctx.fillRect(cx - w / 2, top - v.ry, w, v.ry * 2);
    if (inside) inside(cx, top, w, v.ry);
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(cx, top, w / 2, v.ry, 0, 0, 7); ink(2);
    ctx.beginPath(); ctx.ellipse(cx, top + .6, w / 2 - 1.6, v.ry - 1.2, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // a takeaway cup turned upside down, its rim resting at rimY: the base faces up and the rolled rim is at the bottom
  function paperCupInv(cx, rimY, size) {
    const v = VESSELS[size], w = v.w, h = v.h, base = rimY - h, bw = w * .74;
    const body = () => { ctx.beginPath(); ctx.moveTo(cx - bw / 2, base); ctx.lineTo(cx + bw / 2, base); ctx.lineTo(cx + w / 2, rimY); ctx.quadraticCurveTo(cx, rimY + v.ry * 1.6, cx - w / 2, rimY); ctx.closePath(); };
    cel(body, '#fbf6ee', () => ctx.fillRect(cx + w * .14, base - 2, w, h + 8), '#e4d9c9', () => ctx.fillRect(cx - w * .34, base + 8, 3, h - 14), '#ffffff', 2);
    ctx.save(); body(); ctx.clip();
    if (size === 'small') { ctx.fillStyle = '#d97a5a'; ctx.fillRect(cx - w, rimY - h * .42 - 5, w * 2, 5); }
    else {
      const y0 = rimY - h * .7, y1 = rimY - h * .32;
      ctx.fillStyle = '#c8955c'; ctx.fillRect(cx - w, y0, w * 2, y1 - y0);
      ctx.fillStyle = '#ad7a45'; ctx.fillRect(cx + w * .14, y0, w, y1 - y0);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - w, y0); ctx.lineTo(cx + w, y0); ctx.moveTo(cx - w, y1); ctx.lineTo(cx + w, y1); ctx.stroke();
      ctx.save(); ctx.translate(cx - 2, (y0 + y1) / 2); ctx.rotate(.5 + Math.PI); ctx.beginPath(); ctx.ellipse(0, 0, 5, 3.6, 0, 0, 7); ctx.fillStyle = '#6b3a1f'; ctx.fill();
      ctx.strokeStyle = '#f0d6b0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3.4, 0); ctx.bezierCurveTo(-1, -1.2, 1, 1.2, 3.4, 0); ctx.stroke(); ctx.restore();
    }
    // rolled rim along the bottom edge
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(cx - w / 2 + 1, rimY - 2); ctx.quadraticCurveTo(cx, rimY + v.ry * 1.6 - 2.5, cx + w / 2 - 1, rimY - 2); ctx.stroke();
    ctx.restore();
    body(); ink(2);
    ctx.beginPath(); ctx.moveTo(cx - w / 2 + .5, rimY - 3.2); ctx.quadraticCurveTo(cx, rimY + v.ry * 1.6 - 3.6, cx + w / 2 - .5, rimY - 3.2); ctx.strokeStyle = 'rgba(59,33,22,.45)'; ctx.lineWidth = 1; ctx.stroke();
    // the closed base, seen from just above
    ctx.beginPath(); ctx.ellipse(cx, base, bw / 2, v.ry * .75, 0, 0, 7); ctx.fillStyle = '#efe6d8'; ctx.fill(); ink(1.8);
  }
  // a dark plastic dome lid whose rim sits at y
  function drawLid(cx, y, w) {
    cel(rrP(cx - w / 2, y - 5, w, 7, 3), '#4a3430', () => ctx.fillRect(cx + w * .2, y - 6, w, 9), '#36241f', null, null, 1.8);
    cel(() => { ctx.beginPath(); ctx.moveTo(cx - w / 2 + 3, y - 5); ctx.quadraticCurveTo(cx - w / 2 + 5, y - 12, cx - w / 2 + 11, y - 12); ctx.lineTo(cx + w / 2 - 11, y - 12); ctx.quadraticCurveTo(cx + w / 2 - 5, y - 12, cx + w / 2 - 3, y - 5); ctx.closePath(); },
      '#5a423c', () => ctx.fillRect(cx + w * .18, y - 14, w, 10), '#44302b', () => ctx.fillRect(cx - w / 2 + 8, y - 11, w * .3, 1.6), '#7a625c', 1.8);
    ctx.beginPath(); ctx.ellipse(cx + w * .2, y - 12, 4.5, 1.4, 0, 0, 7); ctx.fillStyle = '#1e1412'; ctx.fill();
  }
  function drawLidO() { if (!lidO.on) return; design(); drawLid(lidO.x, lidO.y, lidO.w); }
  function drawCup(t) {
    design();
    const g = vesselGeom(), f = fillLevel(), col = drinkColors(), cx = g.cx, by = g.by;
    cup.fade = 1;
    ctx.save(); ctx.globalAlpha = cup.fade;
    if (cupHome() || cup.y >= 639.5) castShadow(cx + 2, by, g.w / 2 + 6, 4);
    // turned over (while being flipped off the stack) the cup is drawn base up
    const rot = cup.rot || 0, mid = by - g.h / 2;
    ctx.translate(cx, mid);
    if (Math.cos(rot) < 0 && !cup.spin) { ctx.rotate(rot - Math.PI); ctx.translate(-cx, -mid); paperCupInv(cx, by, st.vessel); ctx.restore(); return drawCupStreams(t, g, cx); }
    ctx.rotate(rot); ctx.translate(-cx, -mid);
    paperCup(cx, by, st.vessel, (cx, top, w, ry) => {
      if (f <= 0) return;
      const dy = (1 - f) * ry * 2.2;
      ctx.beginPath(); ctx.ellipse(cx, top + dy, w / 2 * (.86 + .14 * f), ry, 0, 0, 7); ctx.fillStyle = col.surface; ctx.fill();
      if (col.milk && glass.milk >= 1) {
        ctx.fillStyle = mix(col.mid, '#8a5034', .2); ctx.beginPath(); ctx.ellipse(cx, top + dy, w * .3, ry * .7, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fbf5ec'; ctx.beginPath(); ctx.ellipse(cx - 3, top + dy - .8, 4, 2, -.4, 0, 7); ctx.ellipse(cx + 3, top + dy - .8, 4, 2, .4, 0, 7); ctx.fill();
      } else if (!col.milk && (glass.shots || st.shotFill)) { ctx.strokeStyle = 'rgba(90,40,15,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, top + dy, w * .32, ry * .5, 0, 0, 7); ctx.stroke(); }
    });
    if (cup.lid) drawLid(cx, g.top + 1.5, g.w + 5);
    ctx.restore();
    drawCupStreams(t, g, cx);
  }
  function drawCupStreams(t, g, cx) {
    // whatever is pouring in
    ctx.save(); streamClip(); ctx.lineCap = 'round';
    const se = streamEnd();
    if (st.brewing && st.brewT > .7 && st.brewT < 4) {
      ctx.strokeStyle = '#4a2614'; ctx.lineWidth = st.brewT > 3.6 ? (4 - st.brewT) * 6 : 2.6;
      ctx.beginPath(); ctx.moveTo(290, 507); ctx.quadraticCurveTo(291 + Math.sin(t * 20) * .6, 540, cx - 4, se); ctx.moveTo(310, 507); ctx.quadraticCurveTo(309 + Math.sin(t * 23) * .6, 540, cx + 4, se); ctx.stroke();
    } else if (st.brewing && st.brewT < .7 && Math.sin(t * 30) > .6) { ctx.fillStyle = '#4a2614'; ctx.fillRect(289, 510 + (st.brewT * 300) % 50, 2, 5); }
    if (st.waterT > .2) { ctx.strokeStyle = 'rgba(225,240,255,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(337, 512); ctx.quadraticCurveTo(326, 530, cx + 12, se); ctx.stroke(); }
    if (st.drip) { ctx.strokeStyle = st.drip.k === 'vanilla' ? '#e8cc80' : '#b8662a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(st.drip.x, 513); ctx.lineTo(st.drip.x + 1, se); ctx.stroke(); }
    ctx.restore();
  }
  // cocoa spoon: dips into the tin, swings over the cup and tips the powder in
  function spoonPos(u) {
    const g = vesselGeom(), tx = g.cx + 4, ty = g.top - 14;
    if (u < .3) { const k = sstep(u / .3); return { x: 975, y: lerp(548, 582, k), tilt: 0, full: k > .8 }; }
    if (u < .72) { const k = sstep((u - .3) / .42); return { x: lerp(975, tx, k), y: lerp(582, ty, k) - Math.sin(k * Math.PI) * 40, tilt: 0, full: true }; }
    const k = sstep(clamp((u - .72) / .2, 0, 1)); return { x: tx, y: ty, tilt: -k * 1.1, full: k < .7 };
  }
  function drawSpoon() {
    design();
    for (const p of powder) { ctx.fillStyle = '#5a2e1c'; ctx.fillRect(p.x, p.y, 2.2, 2.2); }
    if (!(st.spoon > 0)) return;
    const sp = spoonPos(st.spoon / 1.1);
    ctx.save(); ctx.translate(sp.x, sp.y); ctx.rotate(sp.tilt);
    ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(36, -30); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#d6d0cf'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(1.6);
    if (sp.full) { ctx.beginPath(); ctx.ellipse(0, -1, 8, 4.5, 0, Math.PI, 0); ctx.fillStyle = '#5a2e1c'; ctx.fill(); }
    ctx.restore();
  }

  // ---------- grinder, station ----------
  function drawGrinder(t) {
    design();
    const sh = st.grindT > 0 ? rnd(-.8, .8) : 0;
    ctx.save(); ctx.translate(sh, 0);
    castShadow(764, 640, 64, 6);
    // back column + base platform
    cel(rrP(788, 520, 30, 110, 6), '#3a2a30', null, null, null, null, 2);
    cel(rrP(704, 618, 118, 22, 6), '#3a2a30', () => ctx.fillRect(704, 630, 118, 12), '#2a1e24', () => ctx.fillRect(712, 620, 100, 3), '#5a4650');
    // hopper: smoky glass with packed beans
    const hop = () => { ctx.beginPath(); ctx.moveTo(710, 334); ctx.lineTo(814, 334); ctx.lineTo(790, 442); ctx.lineTo(734, 442); ctx.closePath(); };
    hop(); ctx.fillStyle = 'rgba(255,235,215,.35)'; ctx.fill();
    ctx.save(); hop(); ctx.clip();
    const rows = 15, rowH = 7.3, level = st.hopper * rows;
    for (const b of hopperBeans) {
      if (b.row >= level) continue;
      const y = 438 - b.row * rowH + (st.grindT > 0 ? rnd(-1, 1) : 0);
      const half = lerp(28, 52, (442 - y) / 108);
      const x = 762 + (b.u - .5) * 2 * half;
      ctx.save(); ctx.translate(x, y); ctx.rotate(b.r);
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 5, 0, 0, 7); ctx.fillStyle = b.c; ctx.fill(); ink(1);
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.bezierCurveTo(-2, -1.6, 2, 1.6, 5, 0); ctx.strokeStyle = '#2a1208'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,220,180,.4)'; ctx.beginPath(); ctx.ellipse(-2.5, -2.2, 2, 1, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(720, 342); ctx.lineTo(727, 342); ctx.lineTo(742, 434); ctx.lineTo(738, 434); ctx.closePath(); ctx.fill();
    hop(); ink(2.2);
    if (st.lid > 0) { ctx.save(); ctx.translate(708, 328); ctx.rotate(-sstep(st.lid) * 1.35); ctx.translate(-708, -328); }
    cel(rrP(706, 320, 112, 16, 7), '#3a2a30', () => ctx.fillRect(706, 330, 112, 8), '#2a1e24', () => ctx.fillRect(716, 322, 92, 3), '#6a5660');
    if (st.lid > 0) ctx.restore();
    // collar + motor body
    steel(728, 440, 68, 12, 3, true);
    shadow(10, 4, 6);
    C.rr(ctx, 720, 450, 84, 112, 12); ctx.fillStyle = '#e8785a'; ctx.fill(); noShadow();
    cel(rrP(720, 450, 84, 112, 12), '#e8785a', () => ctx.fillRect(776, 450, 30, 114), '#c25a40', () => ctx.fillRect(728, 458, 6, 96), '#ffa384', 2.4);
    ctx.beginPath(); ctx.arc(762, 488, 17, 0, 7); ctx.fillStyle = '#d6d0cf'; ctx.fill(); ink(2);
    ctx.beginPath(); ctx.arc(762, 488, 11, 0, 7); ctx.fillStyle = '#3a2a30'; ctx.fill(); ink(1.4);
    const da = st.grindT > 0 ? t * 12 : -.8;
    ctx.strokeStyle = '#fbf3e4'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(762, 488); ctx.lineTo(762 + Math.cos(da) * 9, 488 + Math.sin(da) * 9); ctx.stroke();
    // chute
    steel(751, 560, 22, 26, [2, 2, 5, 5]);
    for (const gr of grounds) { ctx.fillStyle = '#5a3018'; ctx.fillRect(gr.x, gr.y, 2.2, 2.2); }
    ctx.restore();
  }
  function bottle(cx, liquid, label, press) {
    castShadow(cx + 2, 640, 22, 4);
    const body = rrP(cx - 20, 558, 40, 82, 8);
    body(); ctx.fillStyle = 'rgba(255,250,240,.25)'; ctx.fill();
    ctx.save(); body(); ctx.clip();
    ctx.fillStyle = liquid; ctx.fillRect(cx - 20, 570, 40, 70);
    ctx.fillStyle = shade(liquid, -.2); ctx.fillRect(cx + 6, 570, 14, 70);
    ctx.fillStyle = shade(liquid, .3); ctx.fillRect(cx - 20, 570, 40, 3);
    ctx.restore();
    body(); ink(2);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(cx - 15, 564, 3, 66);
    cel(rrP(cx - 8, 540, 16, 20, 3), 'rgba(255,250,240,.4)', null, null, null, null, 1.8);
    steel(cx - 11, 532, 22, 10, 3, true);
    const p = press * 7;
    steel(cx - 2, 512 + p, 4, 22, 1);
    cel(rrP(cx - 13, 504 + p, 26, 11, 4), '#3a2a30', null, null, () => ctx.fillRect(cx - 10, 505 + p, 18, 2), '#6a5660', 1.8);
    cel(rrP(cx - 28, 507 + p, 17, 5, 2), '#3a2a30', null, null, null, null, 1.4);
    cel(rrP(cx - 18, 580, 36, 36, 3), '#fbf3e4', () => ctx.fillRect(cx + 12, 580, 8, 38), '#e6d6bc', null, null, 1.6);
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = font(700, 17);
    const fs = Math.min(17, 17 * 29 / ctx.measureText(label).width); ctx.font = font(700, fs); ctx.fillText(label, cx - 1, 599);
    ctx.fillStyle = '#8a6a5a'; ctx.font = font(600, 8, 'Fraunces, Georgia, serif'); ctx.fillText('syrup', cx - 1, 610);
  }
  function drawStation() {
    design();
    bottle(863, '#efd796', 'vanilla', st.pumpV);
    bottle(913, '#c0702e', 'caramel', st.pumpC);
    ctx.save(); ctx.translate(975, 640); ctx.rotate(st.cocoaT > 0 ? Math.sin(st.cocoaT * 25) * st.cocoaT * .08 : 0);
    castShadow(2, 0, 28, 4);
    cel(rrP(-25, -52, 50, 52, 4), '#7a3a22', () => ctx.fillRect(8, -52, 20, 54), '#5a2816', null, null);
    cel(rrP(-25, -38, 50, 22, 0), '#f4e0bc', () => ctx.fillRect(8, -38, 20, 22), '#dcc39a', null, null, 1.6);
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = font(700, 17); ctx.fillText('cocoa', 0, -22);
    if (st.spoon > 0) { ctx.save(); ctx.translate(34, -30); ctx.rotate(.6); steel(-27, -4, 54, 9, 3, true); ctx.restore(); } else steel(-27, -58, 54, 9, 3, true);
    ctx.restore();
    // knock box with spent pucks
    castShadow(1047, 640, 34, 5);
    cel(rrP(1013, 598, 64, 42, 7), '#3a2a30', () => ctx.fillRect(1050, 598, 30, 44), '#2a1e24', () => ctx.fillRect(1018, 612, 4, 22), '#5a4650');
    ctx.fillStyle = '#2a170e'; C.rr(ctx, 1019, 600 - Math.min(6, st.pucks), 52, 8 + Math.min(6, st.pucks), 3); ctx.fill();
    steel(1011, 602, 68, 7, 3, true);
    ctx.fillStyle = '#f4e6d0'; ctx.font = font(600, 10, 'Fraunces, Georgia, serif'); ctx.textAlign = 'center'; ctx.fillText('knock', 1045, 628);
    for (const p of falling) { ctx.beginPath(); ctx.ellipse(p.x, p.y, 16, 5, 0, 0, 7); ctx.fillStyle = '#2a170e'; ctx.fill(); ink(1.2); }
    // tip jar
    const n = Math.min(26, Math.floor(prog.tips * 1.5));
    castShadow(1106, 640, 24, 4);
    for (let i = 0; i < n; i++) {
      const yy = 634 - Math.floor(i / 3) * 5, xx = 1094 + (i % 3) * 11 + hr(i, 2) * 3;
      ctx.beginPath(); ctx.ellipse(xx, yy, 6, 2.6, 0, 0, 7); ctx.fillStyle = i % 4 === 0 ? '#d9a840' : '#f2cf62'; ctx.fill(); ink(.9);
    }
    const jar = rrP(1085, 578, 40, 62, [4, 4, 8, 8]);
    jar(); ctx.fillStyle = 'rgba(255,250,240,.2)'; ctx.fill(); ink(2);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(1090, 584, 3, 50);
    ctx.beginPath(); ctx.ellipse(1105, 578, 20, 2.5, 0, 0, 7); ink(1.4);
    cel(rrP(1093, 596, 24, 14, 2), '#fbf3e4', null, null, null, null, 1.2);
    ctx.fillStyle = INK; ctx.font = font(700, 13); ctx.fillText('tips', 1105, 607);
    // bell
    const b = st.bell > 0 ? Math.sin(st.bell * 25) * st.bell * 3 : 0;
    cel(() => { ctx.beginPath(); ctx.ellipse(1150, 637, 24, 6, 0, 0, 7); }, '#3a2a30', null, null, null, null, 1.6);
    ctx.save(); ctx.translate(1150, 634); ctx.rotate(b * .03);
    cel(() => { ctx.beginPath(); ctx.arc(0, 0, 18, Math.PI, 0); ctx.closePath(); }, '#f0c050', () => ctx.fillRect(4, -20, 20, 22), '#c89530', () => { ctx.beginPath(); ctx.ellipse(-7, -10, 4, 2, -.6, 0, 7); ctx.fill(); }, '#fff6c8');
    ctx.beginPath(); ctx.arc(0, -21 + (st.bell > .8 ? 3 : 0), 4, 0, 7); ctx.fillStyle = '#c89530'; ctx.fill(); ink(1.4);
    ctx.restore();
    // takeaway cups nested in stacks by size, and a stack of lids
    for (const size of ['small', 'medium', 'large']) {
      const v = VESSELS[size], n = STACK_N - (st.taking === size ? 1 : 0);
      castShadow(v.sx + 2, 640, v.w / 2 + 4, 4);
      for (let i = 0; i < n; i++) paperCupInv(v.sx, 640 - i * STACK_STEP, size);
    }
    castShadow(LIDX + 2, 640, 26, 4);
    const nl = LID_N - (lidO.on ? 1 : 0);
    for (let i = 0; i < nl; i++) drawLid(LIDX, 640 - i * 4, 46);
  }
  // a light switch on the wall left of the lamp, and the hand that reaches in from the left to flip it
  const pull = { t: -1, toggled: false, rel: null, from: true }, PULL_T = 1.8;
  const pressing = () => pull.t > .62 && pull.t < .9;
  function pullLamp() { if (pull.t >= 0) return; pull.t = 0; pull.toggled = false; pull.rel = null; pull.from = st.lamp; }
  // where the fingertip presses: above the toggle to push it down, below it to push it up
  const pressAt = () => { const p = sstep(clamp((pull.t - .62) / .2, 0, 1)), d = pull.from ? 1 : -1; return [SW.x + 1, SW.y + d * lerp(-10, 4, p)]; };
  function updatePull(dt) {
    if (pull.t >= 0) {
      const u = pull.t += dt;
      if (u >= .8 && !pull.toggled) { pull.toggled = true; st.lamp = !st.lamp; A.switch(); }
      if (u > PULL_T) pull.t = -1;
    }
    if (pressing()) { const ty = pressAt()[1] + (pull.from ? 4 : -4); SW.k = clamp((SW.y + 5 - ty) / 10, 0, 1); }      // the toggle goes where the finger pushes it
    else SW.k = lerp(SW.k, st.lamp ? 1 : 0, Math.min(1, dt * 18));
  }
  function drawSwitch() {
    design();
    const { x, y, k } = SW;
    shadow(3, 1, 2); cel(rrP(x - 12, y - 19, 24, 38, 4), '#efe6d6', () => ctx.fillRect(x + 5, y - 19, 8, 38), '#d6c8b2', () => ctx.fillRect(x - 9, y - 17, 2, 34), '#fffaf0', 2); ctx.shadowColor = 'transparent';
    for (const sy of [y - 14, y + 14]) { ctx.beginPath(); ctx.arc(x, sy, 1.6, 0, 7); ctx.fillStyle = '#a89a86'; ctx.fill(); }
    cel(rrP(x - 4.5, y - 9, 9, 18, 2), '#5a4238', null, null, null, null, 1.6);
    const ty = y + lerp(5, -5, k), th = 8;
    cel(rrP(x - 3.5, ty - th / 2, 7, th, 2.5), '#fbf4e6', () => ctx.fillRect(x + 1, ty - th / 2, 4, th), '#ddd0bb', null, null, 1.6);
  }
  const SKIN = '#f2c9a8', SKIN_SH = '#d9a283', TIP = [21, -7];      // fingertip, from the middle of the hand
  function drawPullHand() {
    if (pull.t < 0) return;
    design();
    const u = pull.t, Lx = -ox / s, S0 = [Lx - 80, SW.y + 40], root = [Lx - 240, SW.y - 20];
    const T = pull.t < .62 ? [SW.x + 1, SW.y + (pull.from ? -10 : 10)] : pressAt(), G = [T[0] - TIP[0], T[1] - TIP[1]];
    let H;
    if (u < .9) { const k = sstep(clamp(u / .58, 0, 1)); H = [lerp(S0[0], G[0], k), lerp(S0[1], G[1], k) - Math.sin(k * Math.PI) * 25]; }
    else {
      if (!pull.rel) pull.rel = G;
      const r = sstep(clamp((u - 1.0) / .75, 0, 1)), back = sstep(clamp((u - .9) / .15, 0, 1)) * 6;
      H = [lerp(pull.rel[0] - back, S0[0], r), lerp(pull.rel[1], S0[1], r) + Math.sin(r * Math.PI) * 30];
    }
    // a knit sleeve curving in from off the left edge, with a cream cuff
    const ctl = [(root[0] + H[0]) / 2, (root[1] + H[1]) / 2 + 28];
    let dx = H[0] - ctl[0], dy = H[1] - ctl[1]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const cuff = [H[0] - dx * 20, H[1] - dy * 20], cuff0 = [cuff[0] - dx * 9, cuff[1] - dy * 9];
    const curve = () => { ctx.beginPath(); ctx.moveTo(root[0], root[1]); ctx.quadraticCurveTo(ctl[0], ctl[1], cuff0[0], cuff0[1]); };
    ctx.lineCap = 'round';
    curve(); ctx.strokeStyle = INK; ctx.lineWidth = 27; ctx.stroke();
    curve(); ctx.strokeStyle = '#5f8796'; ctx.lineWidth = 22.5; ctx.stroke();
    ctx.save(); ctx.translate(0, 5); curve(); ctx.restore(); ctx.strokeStyle = '#4a6c7a'; ctx.lineWidth = 8; ctx.stroke();
    const seg = (a, b, w, c) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.strokeStyle = INK; ctx.lineWidth = w + 4.5; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
    seg(cuff, H, 15, SKIN);                         // wrist
    seg(cuff0, cuff, 25, '#efe2c8');                // cuff
    // the hand: palm, curled fingers, and the index finger pointing at the switch
    const hx = H[0], hy = H[1];
    cel(() => { ctx.beginPath(); ctx.ellipse(hx - 4, hy + 3, 13, 12, -.3, 0, 7); }, SKIN, () => ctx.fillRect(hx - 20, hy + 7, 30, 12), SKIN_SH, null, null, 2.2);
    for (let i = 1; i < 4; i++) { const fy = hy - 7 + i * 5.2; cel(() => { ctx.beginPath(); ctx.ellipse(hx + 6, fy, 5.2, 3.4, 0, 0, 7); }, SKIN, () => ctx.fillRect(hx + 6, fy, 8, 6), SKIN_SH, null, null, 1.8); }
    seg([hx + 3, hy - 6], [hx + TIP[0] - 2.5, hy + TIP[1]], 6, SKIN);
    ctx.beginPath(); ctx.arc(hx + TIP[0] - 4.5, hy + TIP[1] - .6, 1.4, -1.2, 1.2); ctx.strokeStyle = SKIN_SH; ctx.lineWidth = 1.2; ctx.stroke();      // nail
    cel(() => { ctx.beginPath(); ctx.ellipse(hx + 1, hy - 8, 8, 4.4, -.2, 0, 7); }, SKIN, null, null, () => ctx.fillRect(hx - 5, hy - 12, 8, 2), '#fbe0cb', 1.8);
  }
  function drawLamp(t) {
    design();
    const ang = Math.sin(t * .6) * .006 + Math.sin(t * 2.4) * st.swing, top = -oy / s - 10;
    ctx.save(); ctx.translate(360, top); ctx.rotate(ang); const L = 150 - top;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, L); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.translate(0, L);
    steel(-8, -6, 16, 10, 3);
    const shadeP = () => { ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.lineTo(76, 58); ctx.lineTo(-76, 58); ctx.closePath(); };
    cel(shadeP, '#f08a4f', () => { ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(30, 0); ctx.lineTo(90, 60); ctx.lineTo(40, 60); ctx.fill(); }, '#c8663a', () => { ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-7, 2); ctx.lineTo(-44, 56); ctx.lineTo(-58, 56); ctx.fill(); }, '#ffb27c', 2.4);
    ctx.beginPath(); ctx.ellipse(0, 58, 76, 9, 0, 0, 7); ctx.fillStyle = st.lamp ? '#fff3cf' : '#6a5050'; ctx.fill(); ink(2);
    if (st.lamp) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 58, 22, 4, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function drawLight(t) {
    design(); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const sh = (1 - tod.night) * clamp(tod.sun * 2, 0, 1);
    if (sh > 0) {
      for (const [a, b, c2, d] of [[760, 836, 640, 820], [880, 930, 800, 920], [990, 1080, 960, 1130]]) {
        const g = ctx.createLinearGradient(0, 120, 0, 640); g.addColorStop(0, `rgba(255,214,150,${.12 * sh})`); g.addColorStop(1, 'rgba(255,214,150,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a, 120); ctx.lineTo(b, 120); ctx.lineTo(d, 640); ctx.lineTo(c2, 640); ctx.closePath(); ctx.fill();
      }
      for (const m of motes) { ctx.fillStyle = `rgba(255,236,190,${(.25 + .25 * Math.sin(t * 1.5 + m.ph)) * sh})`; ctx.beginPath(); ctx.arc(m.x, m.y, 1.4, 0, 7); ctx.fill(); }
    }
    if (st.lamp) {
      const li = 1 + tod.night * .8;
      let g = ctx.createRadialGradient(360, 215, 10, 360, 260, 520);
      g.addColorStop(0, `rgba(255,190,120,${.22 * li})`); g.addColorStop(.5, `rgba(255,150,100,${.05 * li})`); g.addColorStop(1, 'rgba(255,150,100,0)');
      ctx.fillStyle = g; ctx.fillRect(-200, -200, 1100, 900);
      g = ctx.createLinearGradient(0, 210, 0, 650); g.addColorStop(0, `rgba(255,220,160,${.06 * tod.night})`); g.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(288, 210); ctx.lineTo(432, 210); ctx.lineTo(650, 645); ctx.lineTo(70, 645); ctx.closePath(); ctx.fill();
      g = ctx.createRadialGradient(360, 645, 10, 360, 645, 330); g.addColorStop(0, `rgba(255,210,150,${.18 * li})`); g.addColorStop(1, 'rgba(255,210,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(360, 645, 330, 30, 0, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- receipt printer and its paper ----------
  const BH = 48, RW = 100, RX = 1400, RY = 486;
  const stripLen = () => orders.reduce((a, o) => a + (o.state === 'printing' ? BH * clamp(o.t / 1.1, 0, 1) : BH), 0);
  function receiptBlock(o, top, isCurrent) {
    const L = -RW / 2 + 8, R = RW / 2 - 8;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#6a5a52'; ctx.font = font(600, 10, 'Fraunces, Georgia, serif');
    ctx.textAlign = 'left'; ctx.fillText(`#${o.no}`, L, top + 14);
    ctx.textAlign = 'right'; ctx.fillText(o.name, R, top + 14);
    ctx.font = font(700, 19); ctx.textAlign = 'center';
    if (isCurrent) { const w = ctx.measureText(o.r.name).width; ctx.fillStyle = 'rgba(255,214,90,.6)'; ctx.fillRect(-w / 2 - 3, top + 22, w + 6, 15); }
    ctx.fillStyle = INK; ctx.fillText(o.r.name, 0, top + 35);
    ctx.strokeStyle = 'rgba(80,60,50,.35)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-RW / 2 + 4, top + BH - .5); ctx.lineTo(RW / 2 - 4, top + BH - .5); ctx.stroke(); ctx.setLineDash([]);
    if (o.state === 'served') {
      const k = clamp(o.t / .15, 0, 1);
      ctx.save(); ctx.translate(14, top + 26); ctx.rotate(-.22); ctx.scale(2 - k, 2 - k); ctx.globalAlpha *= k * .85;
      ctx.strokeStyle = '#c23b2e'; ctx.lineWidth = 2; C.rr(ctx, -30, -10, 60, 20, 4); ctx.stroke();
      ctx.fillStyle = '#c23b2e'; ctx.font = font(700, 12, 'Fraunces, Georgia, serif'); ctx.textAlign = 'center'; ctx.fillText('served', 0, 4);
      ctx.restore();
    }
  }
  function paper(L) {
    ctx.beginPath(); ctx.moveTo(-RW / 2, 0); ctx.lineTo(RW / 2, 0); ctx.lineTo(RW / 2, L);
    for (let x = RW / 2; x > -RW / 2; x -= 10) { ctx.lineTo(x - 5, L + 3); ctx.lineTo(x - 10, L); }
    ctx.closePath();
  }
  function drawReceipt(t) {
    design();
    // the printer, mounted under the shelf
    cel(rrP(1334, 444, 132, 42, 6), '#3a2a30', () => ctx.fillRect(1334, 468, 132, 20), '#2a1e24', () => ctx.fillRect(1342, 447, 116, 3), '#5a4650');
    ctx.fillStyle = '#140f16'; C.rr(ctx, 1346, 480, 108, 6, 3); ctx.fill();
    const printing = orders.some(o => o.state === 'printing');
    ctx.fillStyle = printing ? '#8af0b0' : '#f0b04a'; ctx.beginPath(); ctx.arc(1452, 458, 3, 0, 7); ctx.fill(); ink(1);
    ctx.fillStyle = '#6a5660'; ctx.font = font(600, 9, 'Fraunces, Georgia, serif'); ctx.textAlign = 'left'; ctx.fillText('orders', 1344, 462);
    const len = stripLen();
    if (len > .5) {
      const sway = Math.sin(t * .7) * .006 + (st.receiptShake > 0 ? Math.sin(st.receiptShake * 30) * .025 * st.receiptShake : 0);
      ctx.save(); ctx.translate(RX, RY); ctx.rotate(sway);
      shadow(6, 3, 4, 'rgba(70,30,15,.3)'); paper(len); ctx.fillStyle = '#fbf7ee'; ctx.fill(); noShadow();
      ctx.save(); paper(len); ctx.clip();
      ctx.fillStyle = '#ece4d4'; ctx.fillRect(RW / 2 - 12, 0, 12, len + 4);
      const cur = current();
      let y = 0;
      for (let i = orders.length - 1; i >= 0; i--) {
        const o = orders[i], h = o.state === 'printing' ? BH * clamp(o.t / 1.1, 0, 1) : BH;
        receiptBlock(o, y + h - BH, o === cur);
        y += h;
      }
      ctx.restore();
      paper(len); ink(1.6);
      ctx.restore();
    }
    // torn-off orders drifting down to the counter
    for (const p of torn) {
      ctx.save(); ctx.globalAlpha = clamp(p.a, 0, 1); ctx.translate(RX + p.x, p.y + BH / 2); ctx.rotate(p.rot); ctx.translate(0, -BH / 2);
      ctx.beginPath(); ctx.rect(-RW / 2, 0, RW, BH); ctx.fillStyle = '#fbf7ee'; ctx.fill(); ink(1.4);
      receiptBlock(p.o, 0, false);
      ctx.restore();
    }
    // coins flying to the tip jar
    for (const k of coins) {
      if (k.t < 0) continue; const u = Math.min(1, k.t / .7);
      const x = lerp(k.x0, 1105, u), y = lerp(k.y0, 590, u) - Math.sin(u * Math.PI) * 120;
      ctx.beginPath(); ctx.ellipse(x, y, 7, 7 * Math.abs(Math.cos(k.t * 12)) + 1, 0, 0, 7); ctx.fillStyle = '#f2cf62'; ctx.fill(); ink(1.4);
    }
  }
  function updateOrders(dt) {
    for (let i = orders.length - 1; i >= 0; i--) {
      const o = orders[i]; o.t += dt;
      if (o.state === 'printing' && o.t > 1.1) o.state = 'open';
      if (o.state === 'served' && o.t > .9) { torn.push({ o, x: 0, y: RY + stripLen() - BH, v: 0, rot: 0, vr: rnd(-1.2, 1.2), a: 1.4 }); orders.splice(i, 1); A.tear(); }
    }
    for (let i = torn.length - 1; i >= 0; i--) { const p = torn[i]; p.v += 500 * dt; p.y += p.v * dt; p.x += p.vr * 30 * dt; p.rot += p.vr * dt; if (p.y > 600) p.a -= dt * 2.5; if (p.a <= 0) torn.splice(i, 1); }
    st.receiptShake = Math.max(0, (st.receiptShake || 0) - dt * 1.5);
    st.spawnT += dt;
    const n = queue().length;
    if (n < 3 && st.spawnT > (n === 0 ? 1.5 : 10 / SPD())) { st.spawnT = 0; spawn(); }
    for (let i = coins.length - 1; i >= 0; i--) { coins[i].t += dt; if (coins[i].t > .7) coins.splice(i, 1); }
  }

  // ---------- particles ----------
  function drawParticles(dt) {
    design();
    for (let i = steam.length - 1; i >= 0; i--) {
      const p = steam[i]; p.age += dt; if (p.age > p.life) { steam.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(p.age * 2 + p.ph) * 10) * dt; p.y += p.vy * dt;
      const k = p.age / p.life, sz = lerp(p.s0, p.s1, k);
      ctx.globalAlpha = Math.sin(Math.PI * k) * p.a; ctx.drawImage(C.steamSprite, p.x - sz / 2, p.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'center';
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i]; w.age += dt; if (w.age > w.life) { words.splice(i, 1); continue; }
      w.x += (w.vx + Math.sin(w.age * 3) * 8) * dt; w.y += w.vy * dt;
      ctx.globalAlpha = Math.min(1, (w.life - w.age) * 1.5, w.age * 5);
      ctx.font = font(700, w.size); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.strokeText(w.txt, w.x, w.y);
      ctx.fillStyle = w.col; ctx.fillText(w.txt, w.x, w.y);
    }
    ctx.globalAlpha = 1;
  }
  function puff(x, y, n, big) {
    for (let i = 0; i < n; i++) steam.push({ x: x + rnd(-6, 6), y: y + rnd(-4, 4), vx: rnd(-14, 14), vy: -rnd(big ? 60 : 18, big ? 110 : 36), ph: rnd(0, 6), age: 0, life: rnd(1.6, big ? 3 : 4.5), s0: big ? 24 : 16, s1: rnd(big ? 90 : 50, big ? 140 : 80), a: big ? .3 : .14 });
  }

  // ---------- clipping check (a test hook: Cafe.views.bar._clipCheck()) ----------
  // Runs every move the bar makes with a carried thing (portafilter, milk carton, cup, lid) and reports each
  // frame where it overlaps something standing on the counter. Things carried along the front of the counter
  // (base at y >= 650) are nearer than everything standing at the back and may pass in front of it.
  function clipCheck() {
    const rect = (n, x0, y0, x1, y1) => ({ n, hit: (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 });
    const segD = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - k * dx, y - ay - k * dy); };
    const cupBox = (n, cx, by, size) => { const v = VESSELS[size]; return rect(n, cx - v.w / 2, by - v.h, cx + v.w / 2, by); };
    const moving = o => o.seq.length > 0;
    function obstacles() {
      const o = [
        { n: 'steam wand', hit: (x, y) => Math.min(segD(x, y, 570, 436, 588, 470), segD(x, y, 588, 470, 636, 582)) < 5.5 + 4 },      // with room to spare, so nothing even brushes it
        { n: 'steam knob', hit: (x, y) => Math.hypot(x - 565, y - 420) < 19 + 2 },
        rect('cup warmer cups', 150, 306, 346, 338),
        rect('grinder hopper', 710, 320, 814, 442), rect('grinder collar', 728, 440, 796, 452),
        rect('grinder motor', 720, 450, 804, 562), rect('grinder column', 788, 520, 818, 630), rect('grinder chute', 751, 560, 773, 586), rect('grinder base', 704, 618, 822, 640),
        rect('cocoa tin', 950, 582, 1002, 640), rect('knock box', 1011, 598, 1079, 640), rect('tip jar', 1085, 578, 1125, 640), rect('bell', 1126, 613, 1174, 643),
        rect('lids', LIDX - 23, 640 - LID_N * 4 - 8, LIDX + 23, 640)
      ];
      for (const [cx, n] of [[863, 'vanilla'], [913, 'caramel']]) o.push(rect(n + ' bottle', cx - 20, 540, cx + 20, 640), rect(n + ' pump', cx - 13, 504, cx + 13, 542), rect(n + ' spout', cx - 28, 507, cx - 11, 512));
      for (const z of ['small', 'medium', 'large']) { const v = VESSELS[z]; o.push(Object.assign(rect(z + ' cup stack', v.sx - v.w / 2, 640 - (STACK_N - 1) * STACK_STEP - v.h, v.sx + v.w / 2, 640), { size: z })); }
      if (!st.milkPour) o.push(Object.assign(rect('milk pitcher', 572, 559, 674, 650), { z: PP_HOME.y }), Object.assign(rect('milk pitcher handle', 674, 584, 698, 634), { z: PP_HOME.y }));
      if (!moving(carton)) o.push(rect('milk carton', 46, 534, 98, 640));
      if (!moving(pf) && atHome()) o.push(rect('portafilter', 260, 470, 340, 506), rect('portafilter handle', 164, 477, 258, 503));
      if (cup.has && !moving(cup)) o.push(cupBox('cup', cup.x, cup.y, st.vessel));
      return o;
    }
    // sample points over each carried thing, in design space
    const place = (o, pts) => { const c = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0); return pts.map(([lx, ly]) => [o.x + lx * c - ly * sn, o.y + lx * sn + ly * c]); };
    const grid = (x0, y0, x1, y1, d = 3) => { const p = []; for (let x = x0; x <= x1; x += d) for (let y = y0; y <= y1; y += d) p.push([x, y]); return p; };
    function carried() {
      const out = [];
      if (moving(pf)) {
        const { r0, he } = pfHandle(), hl = pf.hl ?? 1, pts = [...grid(-40, -13, 40, 13), ...grid(-14, 11, 14, 23)];
        for (let k = 0; k <= 1; k += .05) for (let w = -8; w <= 8; w += 4) pts.push([lerp(r0, he, k), lerp(2, 2 + 8 * hl, k) + w]);
        out.push({ n: 'portafilter', pts: place(pf, pts), skip: /grinder (motor|chute|base|column)|knock box/ });
      }
      if (moving(carton)) out.push({ n: 'milk carton', pts: place(carton, grid(-24, -106, 28, 0)), skip: null });
      if (cup.has && moving(cup)) { const v = VESSELS[st.vessel]; out.push({ n: 'cup', z: cup.y, pts: grid(cup.x - v.w / 2 + 2, cup.y - v.h + 2, cup.x + v.w / 2 - 2, cup.y - 2), skip: new RegExp(st.vessel + ' cup stack') }); }
      if (lidO.on && moving(lidO)) out.push({ n: 'lid', z: lidO.y, pts: grid(lidO.x - lidO.w / 2, lidO.y - 8, lidO.x + lidO.w / 2, lidO.y + 2), skip: /^lids$|^cup$/ });
      return out;
    }
    const save = JSON.stringify({ pf: { x: pf.x, y: pf.y, rot: pf.rot, state: pf.state, fill: pf.fill }, carton: { x: carton.x, y: carton.y, rot: carton.rot }, cup: { x: cup.x, y: cup.y, rot: cup.rot, has: cup.has, lid: cup.lid }, glass, vessel: st.vessel, pm: st.pitcherMilk, hopper: st.hopper });
    const reset = () => {
      for (const o of [pf, carton, cup, lidO]) o.seq.length = 0;
      Object.assign(pf, PF_HOME, { state: 'empty', fill: 0, hl: 1 }); Object.assign(carton, { x: 70, y: 640, rot: 0 });
      Object.assign(cup, { x: 300, y: 610, rot: 0, has: false, lid: false, leaving: false, spin: false }); lidO.on = false;
      clearGlass(); st.pitcherMilk = 0; st.hopper = 1; st.vessel = 'large'; st.taking = null;
    };
    const withCup = (z = 'large') => { cup.has = true; st.vessel = z; };
    const SC = {
      'grind': () => grind(),
      'knock out the puck': () => { pf.state = 'used'; knock(false); },
      'knock out, then grind': () => { pf.state = 'used'; knock(true); },
      'fill the milk pitcher': () => fillPitcher(),
      'take a small cup': () => fetchFrom('small'), 'take a medium cup': () => fetchFrom('medium'), 'take a large cup': () => fetchFrom('large'),
      'swap cup sizes': () => { withCup('small'); takeCupNow('large'); },
      'vanilla syrup': () => { withCup(); syrup('vanilla'); }, 'caramel syrup': () => { withCup(); syrup('caramel'); }, 'cocoa': () => { withCup(); cocoa(); },
      'put a lid on': () => { withCup(); glass.shots = 1; putLid(); }, 'hand off the drink': () => { withCup(); glass.shots = 1; cup.lid = true; handOff(); }
    };
    const report = [], oldForce = auto.force; auto.force = true;
    for (const [name, run] of Object.entries(SC)) {
      reset(); run();
      const hits = {};
      for (let i = 0; i < 6000 && (pf.seq.length || carton.seq.length || cup.seq.length || lidO.seq.length); i++) {
        for (const o of [pf, carton, cup, lidO]) runSeq(o, 1 / 240);
        const obs = obstacles();
        for (const c of carried()) for (const ob of obs) {
          if (c.skip && c.skip.test(ob.n)) continue;
          if ((c.z || 0) >= (ob.z || 640) + 8) continue;      // carried along in front of it
          const p = c.pts.find(([x, y]) => ob.hit(x, y));
          if (p) { const k = c.n + ' through ' + ob.n; hits[k] = hits[k] || { frames: 0, at: p.map(Math.round) }; hits[k].frames++; }
        }
      }
      for (const [k, v] of Object.entries(hits)) report.push(`${name}: ${k} (${v.frames} frames, first at ${v.at})`);
    }
    // and nothing standing on the counter overlaps anything else standing at the same depth
    const ST = [['drip tray', 180, 606, 540, 634], ['machine foot (left)', 140, 622, 168, 640], ['machine foot (right)', 552, 622, 580, 640], ['milk carton', 46, 534, 98, 640],
      ['grinder base', 704, 618, 822, 640], ['vanilla bottle', 843, 540, 883, 640], ['caramel bottle', 893, 540, 933, 640], ['cocoa tin', 950, 582, 1002, 640], ['knock box', 1011, 598, 1079, 640],
      ['tip jar', 1085, 578, 1125, 640], ['bell', 1126, 613, 1174, 643], ['lids', LIDX - 23, 600, LIDX + 23, 640],
      ...['small', 'medium', 'large'].map(z => { const v = VESSELS[z]; return [z + ' cup stack', v.sx - v.w / 2, 560, v.sx + v.w / 2, 640]; })];
    for (let i = 0; i < ST.length; i++) for (let j = i + 1; j < ST.length; j++) {
      const a = ST[i], b = ST[j];
      if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) report.push(`standing: ${a[0]} overlaps ${b[0]}`);
    }
    auto.force = oldForce; reset();
    const sv = JSON.parse(save); Object.assign(pf, sv.pf); Object.assign(carton, sv.carton); Object.assign(cup, sv.cup); Object.assign(glass, sv.glass); st.vessel = sv.vessel; st.pitcherMilk = sv.pm; st.hopper = sv.hopper;
    return report;
  }

  // ---------- update ----------
  function update(dt, t) {
    runSeq(pf, dt); runSeq(carton, dt); runSeq(cup, dt); runSeq(bag, dt); runSeq(lidO, dt);
    st.lid = clamp((st.lid || 0) + (st.lidOpen ? dt : -dt) * 4, 0, 1);
    if (st.beanPour > 0) {
      const was = st.beanPour; st.beanPour = Math.max(0, st.beanPour - dt);
      if (was > 1.1 && st.beanPour <= 1.1) A.refill();
      st.hopper = Math.min(1, st.hopper + dt * .45);
      const [mx, my] = local(bag, 0, -33);
      for (let n = Math.floor(dt * 55 + Math.random()); n > 0; n--) beanFall.push({ x: mx + rnd(-5, 5), y: my + rnd(-2, 2), vx: rnd(-25, 5), vy: rnd(10, 40), r: rnd(0, 6), c: C.pick(['#6b3a1f', '#5a2f18', '#7a4426']) });
    }
    for (let i = beanFall.length - 1; i >= 0; i--) { const b = beanFall[i]; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 6; if (b.y > 340) beanFall.splice(i, 1); }
    if (st.spoon > 0) { st.spoon += dt; const u = st.spoon / 1.1, sp = spoonPos(u); if (u > .74 && u < .95) for (let i = 0; i < 2; i++) powder.push({ x: sp.x - 8 + rnd(-3, 3), y: sp.y + 2, v: rnd(10, 40) }); }
    { const ct = vesselGeom().top; for (let i = powder.length - 1; i >= 0; i--) { const p = powder[i]; p.v += 400 * dt; p.y += p.v * dt; if (p.y > ct + 3) powder.splice(i, 1); } }
    const mp = st.milkPour;
    if (mp > 0) {
      st.milkPour += dt;
      if (mp > .55 && mp < 1.9) { glass.milk = Math.min(1, glass.milk + dt / 1.3); st.foam = Math.max(.35, st.foam - dt * .5); }
      if (st.milkPour > 2.4) { st.milkPour = 0; glass.milk = 1; st.foam = 0; st.pitcherMilk = 0; st.foamToasted = false; }
    }
    if (st.steaming) {
      st.foam = Math.min(1, st.foam + dt / 4); A.steamStretch(st.foam);
      if (Math.random() < dt * 30) puff(632 + rnd(-20, 20), 565, 1, true);
      if (st.foam >= 1 && !st.foamToasted) { st.foamToasted = true; C.toast('Silky microfoam. Click the cup to pour it in.'); }
    }
    if (st.brewing) {
      st.brewT += dt; st.shotFill = clamp((st.brewT - .9) / 3, 0, 1);
      if (st.brewT > 4.2) { st.brewing = false; st.shotFill = 0; glass.shots++; pf.state = 'used'; pf.fill = 0; say('shot!', 300, 470, '#fff3e0'); }
    }
    if (st.waterT > 0) { st.waterT = Math.max(0, st.waterT - dt); if (st.waterT < 2) glass.water = Math.min(1, glass.water + dt / 1.8); if (st.waterT === 0) glass.water = 1; }
    if (st.grindT > 0) {
      st.grindT = Math.max(0, st.grindT - dt); pf.fill = Math.min(1, pf.fill + dt / 1.8);
      st.hopper = Math.max(0, st.hopper - dt * .1 / 1.8);
      for (let i = 0; i < 3; i++) grounds.push({ x: 759 + rnd(0, 6), y: 586, v: rnd(40, 90) });
    }
    for (let i = grounds.length - 1; i >= 0; i--) { const g = grounds[i]; g.y += g.v * dt; g.v += 300 * dt; if (g.y > 594) grounds.splice(i, 1); }
    for (let i = falling.length - 1; i >= 0; i--) { const p = falling[i]; p.v += 900 * dt; p.y += p.v * dt; if (p.y > 606) { falling.splice(i, 1); st.pucks++; } }
    const gt = st.brewing && st.brewT > .3 ? .78 + Math.sin(t * 9) * .02 : st.steaming ? .3 : .38;
    st.gauge = lerp(st.gauge, gt, Math.min(1, dt * 3));
    st.bell = Math.max(0, st.bell - dt * 1.5);
    st.pumpV = Math.max(0, st.pumpV - dt * 3); st.pumpC = Math.max(0, st.pumpC - dt * 3); st.cocoaT = Math.max(0, st.cocoaT - dt * 1.5);
    st.swing *= Math.pow(.4, dt); st.flash = Math.max(0, st.flash - dt * 2.2); st.purr = Math.max(0, st.purr - dt);
    if (!(rpDown && rpDown.moved && rpDown.r.id === 'disc')) M.deck.rot += dt * M.deck.speed * M.NOM * M.rpmF();
    else if (performance.now() - rpDown.last > 70) M.hand(0);          // a hand resting on the record holds it still
    for (const r of rain) { r.y += r.v * dt; r.x += r.v * .18 * dt; if (r.y > WY + WHt + 30) { r.y = WY - rnd(0, 40); r.x = rnd(WX - 60, WX + WWd); } }
    for (const d of drops) {
      if (d.v === 0 && Math.random() < dt * .05) d.v = rnd(20, 60);
      if (d.v) { d.y += d.v * dt; if (d.y > WY + WHt - 4) { d.y = WY + rnd(4, 60); d.x = rnd(WX + 6, WX + WWd - 6); d.v = 0; } }
    }
    for (const m of motes) { m.y -= m.v * dt * .3; m.x += Math.sin(t * .4 + m.ph) * 4 * dt; if (m.y < 380) { m.y = 640; m.x = rnd(700, 1180); } }
    st.zT += dt; if (st.zT > 3.5 && st.purr <= 0) { st.zT = 0; say('z', 1035, 318, '#fff3e0', 22); }
    if (M.audible()) { st.noteT += dt * M.deck.speed; if (st.noteT > .9) { st.noteT = 0; say(C.pick(['♪', '♫']), 1380 + rnd(-50, 50), 366, C.pick(['#ffd0e0', '#bff0e6', '#fff3e0', M.cur().label]), 24); } }
    if (cup.has && cup.fade > .5 && !glassEmpty() && Math.random() < dt * 2) puff(cup.x + rnd(-10, 10), Math.min(streamEnd(), vesselGeom().top) - 6, 1, false);
    if (Math.random() < dt * .25) puff(rnd(160, 340), 306, 1, false);
    updateOrders(dt); autoStep(dt); updateGhosts(dt, t); updatePull(dt);
    st.idleT += dt;
    if (performance.now() - C.lastPoke > 30000 && st.idleT > 25 && Math.random() < dt / 20) { st.idleT = 0; st.flash = .7; setTimeout(() => A.thunder(.5), 600); }
  }

  return {
    hint: '',
    ambience: 'rain',
    frame(dt, t) {
      layout(); update(dt, t);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
      drawWindow(t); drawCat(t); drawBoard(); drawShelf(t); drawHangingPlant(t);
      drawReceipt(t);          // printer and paper hang on the back wall, behind everything on the counter
      drawSwapDisc();
      drawMachine(t); if (cupHome()) drawCup(t); drawWand();
      const mp = st.milkPour;
      if (mp > 0) {
        const k = mp < .5 ? mp / .5 : mp > 1.9 ? Math.max(0, 1 - (mp - 1.9) / .5) : 1, e = sstep(k), g = vesselGeom();
        const px = lerp(PP_HOME.x, g.cx + 105, e), py = lerp(PP_HOME.y, g.top + 7, e), r = -e * .85;
        st.pp = { x: px, y: py, rot: r }; drawPitcher(px, py, r, 0);
        if (mp > .55 && mp < 1.9) {
          const sx = px + (-58 * Math.cos(r) + 89 * Math.sin(r)), sy = py + (-58 * Math.sin(r) - 89 * Math.cos(r)), se = streamEnd();
          pourLine(sx, sy, sx - 2, (sy + se) / 2, g.cx, se, '#fffaf0', 4.5);
        }
      } else { st.pp = PP_HOME; drawPitcher(PP_HOME.x, PP_HOME.y, 0, st.steaming ? rnd(-1, 1) : 0); }
      drawGrinder(t); drawBeanBag(); drawStation(); drawSwitch(); drawLamp(t);
      design(); if (!(atHome() && pfIdle())) drawPortafilter();
      if (cup.has && !cupHome()) drawCup(t);
      drawLidO(); drawSparkles(dt);
      drawSpoon(); drawCarton();
      drawParticles(dt); drawPullHand();
      if (tod.night > 0) { screen(); ctx.fillStyle = `rgba(22,12,48,${.3 * tod.night})`; ctx.fillRect(0, 0, W, H); }
      drawLight(t);
      if (!st.lamp) { screen(); ctx.fillStyle = 'rgba(40,20,40,.35)'; ctx.fillRect(0, 0, W, H); }
      drawGhosts(t);
      if (st.flash > 0) { screen(); ctx.fillStyle = `rgba(255,250,240,${st.flash * .12})`; ctx.fillRect(0, 0, W, H); }
      screen();
      updateTicket();
    },
    _act: act, _clipCheck: clipCheck,      // test hooks: runs every carry and reports anything passing through something else
    _state: () => ({ pull, SW, pullLamp, dj, pf, carton, ghosts, boss, bag, beanFall, cup, lidO, auto, command, ghostAt, st, glass, prog, orders }),     // test hook
    hover(x, y) {
      const [dx, dy] = toD(x, y), rp = rpDown ? rpDown.r : rpAt(dx, dy);
      crateHov = rp && rp.id === 'crate' ? rp.j : -1;
      if (!lazy()) { if (rp) return rpLabel(rp); const h = hit(x, y); return h && h[0] === 'lamp' ? h[5]() : null; }
      const g = dragG || ghostAt(dx, dy);
      if (dragG) { const h = hit(x, y); return rp ? 'The DJ ghost looks after the record player' : h ? `Send it: ${h[5]()}` : 'Drop the ghost somewhere'; }
      if (g) return g.job ? 'This ghost is busy' : g.sel ? 'Now click a job for it' : 'Ghost: click it, then a job (or drag it there)';
      if (rp) return rpLabel(rp);
      const h = hit(x, y); if (!h) return null;
      return selected ? `Send the ghost: ${h[5]()}` : h[5]();
    },
    dragging: () => !!dragG || !!(rpDown && rpDown.moved),
    dj: (kind, arg) => { A.ensure(); djDo(kind, arg); },
    down(x, y) {
      const [dx, dy] = toD(x, y), g = lazy() ? ghostAt(dx, dy) : null, rp = g ? null : rpAt(dx, dy);
      // the record player is yours to play in any mode (in lazy mode a picked ghost can be sent to it instead)
      if (rp && rp.id === 'vol') { dj.tween = null; dj.knob = { hold: false, step: false, rel: false }; }
      if (rp) { A.ensure(); rpDown = { r: rp, x: dx, y: dy, moved: false, th: discAngle(dx, dy), t: performance.now(), last: performance.now(), vol: M.deck.vol }; return; }
      if (!lazy()) return;
      dragFrom = g && !g.job ? { g, x: dx, y: dy } : null;
    },
    move(x, y, isDown) {
      if (rpDown) { if (isDown) rpMove(...toD(x, y)); return; }
      if (!lazy() || !isDown || !dragFrom) return;
      const [dx, dy] = toD(x, y);
      if (!dragG && Math.hypot(dx - dragFrom.x, dy - dragFrom.y) > 8) { dragG = dragFrom.g; dragG.drag = true; dragG.sel = false; selected = null; }
      if (dragG) { dragG.x = dx; dragG.y = dy; }
    },
    up(x, y, moved) {
      const onLamp = () => { const h = hit(x, y); return !!h && h[0] === 'lamp'; };
      if (!rpDown && !dragG && !moved && !selected && onLamp() && !(lazy() && ghostAt(...toD(x, y)))) { dragFrom = null; pullLamp(); return; }
      if (rpDown) { const d = rpDown; rpDown = null; dj.live = null; dj.liveHold = false; if (d.r.id === 'vol' && dj.knob) { dj.knob.rel = true; dj.knob.step = !d.moved; return; } if (d.r.id === 'disc' && d.moved) M.hand(null); else if (!d.moved) rpClick(d.r); return; }
      if (!lazy()) return;
      const [dx, dy] = toD(x, y), rp = rpAt(dx, dy);
      if (dragG) {
        const g = dragG; g.drag = false; dragG = null; dragFrom = null;
        const h = hit(x, y);
        if (h && !rp) command(g, h[0]); else { g.pin = [clamp(dx, 60, 1540), clamp(dy, 120, 600)]; g.idle = 0; }
        return;
      }
      dragFrom = null;
      const g = ghostAt(dx, dy);
      if (g) {
        if (g.job) { C.toast('That ghost is busy. Pick another, or wait.'); return; }
        const was = g.sel; ghosts.forEach(o => { o.sel = false; }); g.sel = !was; selected = g.sel ? g : null; g.idle = 0;
        if (g.sel) { g.startle = .4; say('?', g.x + 14, g.y - 30, '#ffe08a', 20); }
        return;
      }
      const h = hit(x, y);
      if (h) command(selected, h[0]);
      else if (selected) { selected.sel = false; selected = null; }
    },
    key(k) {
      if (k === 'escape' && selected) { selected.sel = false; selected = null; return true; }
      return false;
    },
    enter() { mode = null; syncMode(); },
    exit() { stopSteam(); for (const g of ghosts) g.job = null; dj.job = null; dj.q = []; dj.knob = null; }
  };
})();
