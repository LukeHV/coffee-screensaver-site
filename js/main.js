// Wires input, the sound buttons and the animation loop to the bar.
{
  const C = Cafe, A = C.audio, M = C.music, m = C.mouse, cv = C.cv;
  C.resize(); addEventListener('resize', C.resize);

  const view = C.views.bar, tip = document.getElementById('tip');
  document.body.dataset.view = 'bar';
  A.setAmbience(view.ambience);
  view.enter && view.enter();

  // ---------- pointer (only does anything while the ghosts are lazy and take your directions) ----------
  function showTip(x, y) {
    const lab = view.hover ? view.hover(x, y) : null;
    cv.style.cursor = lab ? (view.dragging && view.dragging() ? 'grabbing' : 'pointer') : '';
    if (lab) { tip.textContent = lab; tip.hidden = false; tip.style.transform = `translate(${Math.min(x + 16, C.W - tip.offsetWidth - 8)}px,${y + 18}px)`; }
    else tip.hidden = true;
  }
  cv.addEventListener('pointermove', e => {
    if (m.x > -999) { m.dx += e.clientX - m.x; m.dy += e.clientY - m.y; }
    m.x = e.clientX; m.y = e.clientY;
    view.move && view.move(m.x, m.y, !!m.down);
    showTip(m.x, m.y);
  });
  addEventListener('pointermove', C.poke);
  cv.addEventListener('pointerleave', () => { m.x = m.y = -999; tip.hidden = true; });
  cv.addEventListener('pointerdown', e => {
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    m.down = { x: e.clientX, y: e.clientY }; m.x = e.clientX; m.y = e.clientY;
    C.poke(); A.ensure();
    view.down && view.down(e.clientX, e.clientY);
  });
  const up = e => {
    const d = m.down; m.down = null; if (!d) return;
    view.up && view.up(e.clientX, e.clientY, Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8);
    if (e.pointerType !== 'mouse') tip.hidden = true;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  addEventListener('wheel', () => A.ensure(), { passive: true });

  // ---------- keys ----------
  addEventListener('keydown', e => {
    C.poke();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input,textarea,dialog')) return;
    if ((e.key === ' ' || e.key === 'Enter') && e.target.closest && e.target.closest('button')) return;
    if (e.repeat) return;
    A.ensure();
    const k = e.key.toLowerCase();
    if (k === 'm') view.dj('toggle');
    else if (k === 'n') view.dj('next');
    else if (k === 'f') fullscreen();
    else if (k === 'arrowright' || k === 'arrowup') { C.intensity.nudge(.2); e.preventDefault(); }
    else if (k === 'arrowleft' || k === 'arrowdown') { C.intensity.nudge(-.2); e.preventDefault(); }
    else if (view.key && view.key(k)) e.preventDefault();
  });

  // ---------- buttons ----------
  const musicBtn = document.getElementById('musicBtn'), soundBtn = document.getElementById('soundBtn');
  // the record player is the DJ ghost's: buttons and keys ask it, rather than flipping switches themselves
  musicBtn.onclick = () => { view.dj('toggle'); C.poke(); };
  document.getElementById('nextBtn').onclick = () => { view.dj('next'); C.poke(); };
  soundBtn.onclick = () => { A.ensure(); A.setOn(!A.on); C.poke(); };
  document.getElementById('fsBtn').onclick = () => fullscreen();
  A.onchange = () => {
    musicBtn.setAttribute('aria-pressed', M.playing()); musicBtn.textContent = M.label();
    soundBtn.setAttribute('aria-pressed', !A.on); soundBtn.textContent = A.on ? 'Mute' : 'Muted';
  };
  A.onchange();
  function fullscreen() {
    try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p && p.catch && p.catch(() => {}); } catch (_) {}
  }
  setInterval(() => { if (performance.now() - C.lastPoke > 4000) { document.body.classList.add('idle'); tip.hidden = true; } }, 500);

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    if (!C.W || !C.H) C.resize();
    const dt = C.clamp((now - last) / 1000, 0, .05); last = now;
    if (C.W && C.H) {
      C.ctx.setTransform(C.DPR, 0, 0, C.DPR, 0, 0);
      view.frame(dt, now / 1000);
    }
    m.dx = m.dy = 0;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // test hook: fast-forward the bar by `sec` seconds (used when checking flows in a throttled browser)
  C.advance = sec => { if (!C.W) C.resize(); for (let i = 0; i < sec * 20; i++) { C.ctx.setTransform(C.DPR, 0, 0, C.DPR, 0, 0); view.frame(.05, performance.now() / 1000 + i * .05); } };
}
