// Shared canvas, helpers and UI bits used by every view.
window.Cafe = (() => {
  const C = {};
  const cv = document.getElementById('c');
  C.cv = cv;
  C.ctx = cv.getContext('2d');
  C.W = 0; C.H = 0; C.DPR = 1;
  C.views = {};

  C.resize = () => {
    C.DPR = Math.min(devicePixelRatio || 1, 2);
    C.W = innerWidth; C.H = innerHeight;
    cv.width = Math.round(C.W * C.DPR);
    cv.height = Math.round(C.H * C.DPR);
    C.ctx.setTransform(C.DPR, 0, 0, C.DPR, 0, 0);
  };

  C.rnd = (a, b) => a + Math.random() * (b - a);
  C.lerp = (a, b, t) => a + (b - a) * t;
  C.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  C.hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  C.rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  C.pick = arr => arr[(Math.random() * arr.length) | 0];
  C.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  C.mouse = { x: -999, y: -999, dx: 0, dy: 0, down: null };

  C.rr = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  };

  // Soft round sprite, used for foam and steam.
  C.sprite = (size, col, hard = false) => {
    const s = document.createElement('canvas');
    s.width = s.height = size;
    const g = s.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, `rgba(${col},1)`);
    gr.addColorStop(hard ? .55 : .45, `rgba(${col},${hard ? .92 : .75})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return s;
  };
  C.steamSprite = C.sprite(128, '255,250,242');

  const toastEl = document.getElementById('toast');
  let toastTimer;
  C.toast = (m, force = false) => {          // ghosts at work keep quiet unless it matters (force)
    if (C.quiet && !force) return;
    toastEl.textContent = m;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  };

  // time of day drives both views; add ?hour=22 to the URL to preview another time
  const qHour = parseFloat(new URLSearchParams(location.search).get('hour'));
  C.tod = () => {
    const d = new Date();
    const h = isNaN(qHour) ? d.getHours() + d.getMinutes() / 60 : qHour;
    const night = h >= 21 || h < 5 ? 1 : h < 8 ? 1 - (h - 5) / 3 : h >= 18 ? (h - 18) / 3 : 0;
    return { h, night, sun: Math.sin(Math.PI * (h - 6) / 14) };
  };

  C.lastPoke = performance.now();
  C.poke = () => { C.lastPoke = performance.now(); document.body.classList.remove('idle'); };

  C.QUOTES = ['Espresso yourself.', 'Stay grounded.', 'Bean there, done that.', 'Sip happens.',
    'Deja brew: you have had this cup before.', 'Thanks a latte.', 'Life is short. Stay awake for it.',
    'Rise and grind.', 'Brew-tiful day, isn’t it?', 'Keep calm and foam on.',
    'Today’s special: one more cup.', 'Decaf? Bold choice.'];
  C.quoteIdx = (Math.random() * C.QUOTES.length) | 0;
  C.quote = () => C.QUOTES[C.quoteIdx];
  C.nextQuote = () => { C.quoteIdx = (C.quoteIdx + 1) % C.QUOTES.length; };

  return C;
})();
