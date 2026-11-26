// Intensity dial: a scroll-driven tick scale in the style of a phone camera control.
// Scroll (trackpad or mouse wheel), drag it, or use the arrow keys. The value runs 0..5 in detents of 0.2:
// 0 is "lazy ghost" (you direct the ghosts yourself), 5 is "insane" (a super ghost takes charge).
{
  const C = Cafe, A = C.audio;
  const NAMES = ['lazy ghost', 'dreamy', 'steady', 'lively', 'hectic', 'insane'];
  const SPEEDS = [.55, .75, 1, 1.4, 1.9, 2.6];
  const STEP = .2, MAX = 5, PX = 64;                 // px of dial per whole level
  const el = document.getElementById('intensity'), nameEl = document.getElementById('intName');
  const dial = document.getElementById('intDial'), dc = dial.getContext('2d');
  let target = 2, shown = 2, lastInput = -1e9, snapT = 0, lastDetent = null;
  try { const v = parseFloat(localStorage.getItem('cafe-intensity')); if (!isNaN(v)) target = shown = Math.min(MAX, Math.max(0, v)); } catch (_) {}

  const level = () => Math.min(MAX, Math.max(0, Math.round(target)));
  const I = C.intensity = {
    get value() { return shown; },
    name: () => NAMES[level()],
    lazy: () => target < .5,
    insane: () => target >= 4.5,
    // ghost speed, eased between the named levels
    speed() { const v = Math.min(MAX, Math.max(0, shown)), i = Math.min(MAX - 1, Math.floor(v)), k = v - i; return SPEEDS[i] + (SPEEDS[i + 1] - SPEEDS[i]) * k; },
    nudge(d) { set(target + d, true); }
  };

  function set(v, snap) {
    const before = level();
    target = Math.min(MAX + .25, Math.max(-.25, v));            // a little rubber band past either end
    if (snap) target = Math.min(MAX, Math.max(0, Math.round(target / STEP) * STEP));
    lastInput = performance.now(); snapT = 0;
    el.classList.add('open'); C.poke();
    if (level() !== before) announce();
  }
  function announce() {
    nameEl.textContent = I.name();
    el.setAttribute('aria-valuenow', target.toFixed(1)); el.setAttribute('aria-valuetext', I.name());
    el.classList.toggle('lazy', I.lazy()); el.classList.toggle('insane', I.insane());
    nameEl.classList.remove('pop'); void nameEl.offsetWidth; nameEl.classList.add('pop');
    try { localStorage.setItem('cafe-intensity', String(Math.min(MAX, Math.max(0, target)))); } catch (_) {}
  }

  // trackpads send many small deltas; a mouse wheel sends big notches, each worth one detent
  addEventListener('wheel', e => {
    e.preventDefault();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY;
    const notch = e.deltaMode === 1 || (Math.abs(d) >= 50 && Number.isInteger(d));
    if (notch) set(target + Math.sign(d) * STEP, true);
    else set(target + d * .0045, false);
  }, { passive: false });

  // drag along the dial on touch screens (or with a mouse)
  let drag = null;
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, v: target }; try { el.setPointerCapture(e.pointerId); } catch (_) {} set(target, false); });
  el.addEventListener('pointermove', e => { if (drag) set(drag.v - (e.clientX - drag.x) / PX, false); });
  const end = () => { if (drag) { drag = null; set(target, true); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { I.nudge(STEP); e.preventDefault(); e.stopPropagation(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { I.nudge(-STEP); e.preventDefault(); e.stopPropagation(); }
  });

  function draw(now) {
    const dt = 1 / 60;
    // settle onto the nearest detent once the scrolling stops
    if (now - lastInput > 140 && !drag) { const snapped = Math.min(MAX, Math.max(0, Math.round(target / STEP) * STEP)); if (snapped !== target) { const b = level(); target = snapped; if (level() !== b) announce(); } }
    shown += (target - shown) * Math.min(1, dt * 14);
    if (Math.abs(target - shown) < .0005) shown = target;
    const det = Math.round(shown / STEP);
    if (lastDetent !== null && det !== lastDetent && el.classList.contains('open')) A.tick && A.tick(det % 5 === 0);
    lastDetent = det;
    if (now - lastInput > 2200 && !drag) el.classList.remove('open');

    const dpr = Math.min(2, devicePixelRatio || 1), w = dial.clientWidth, h = dial.clientHeight;
    if (dial.width !== Math.round(w * dpr)) { dial.width = Math.round(w * dpr); dial.height = Math.round(h * dpr); }
    dc.setTransform(dpr, 0, 0, dpr, 0, 0); dc.clearRect(0, 0, w, h);
    const cx = w / 2, half = w / 2;
    for (let k = 0; k <= MAX / STEP; k++) {
      const v = k * STEP, raw = (v - shown) * PX / half;
      if (Math.abs(raw) > 1.6) continue;
      // fisheye: ticks bunch up and fade toward both ends of the dial
      const d = Math.max(-1, Math.min(1, raw)), x = cx + Math.sign(d) * Math.sin(Math.abs(d) * Math.PI / 2) * (half - 6);
      const major = k % 5 === 0, near = Math.abs(v - shown) < STEP / 2;
      const a = Math.max(0, 1 - Math.pow(Math.abs(raw), 1.6)) * (major ? 1 : .7);
      const th = (major ? 16 : 9) * (1 - .45 * Math.abs(d));
      dc.globalAlpha = a; dc.fillStyle = near ? '#ffd23f' : '#f6ecdf';
      dc.fillRect(Math.round(x) - (major ? 1 : .5), 14 - th / 2 + 4, major ? 2 : 1, th);
      if (major) {
        dc.globalAlpha = a * (Math.abs(raw) < .25 ? 1 : .55);
        dc.font = `600 ${Math.round(11 - 3 * Math.abs(d))}px Fraunces, Georgia, serif`; dc.textAlign = 'center';
        dc.fillStyle = Math.abs(v - shown) < .5 ? '#ffd23f' : '#f6ecdf';
        dc.fillText(NAMES[Math.round(v)], x, h - 5);
      }
    }
    dc.globalAlpha = 1;
    // fixed centre marker
    dc.fillStyle = '#ffd23f'; dc.beginPath(); dc.moveTo(cx - 5, 0); dc.lineTo(cx + 5, 0); dc.lineTo(cx, 6); dc.closePath(); dc.fill();
    requestAnimationFrame(draw);
  }
  announce(); requestAnimationFrame(draw);
}
