// Spotify on the turntable. You sign in on Spotify's own page (PKCE: no server, no client secret);
// the page then becomes a Spotify Connect device ("Café turntable") through the Web Playback SDK,
// which needs Spotify Premium. The record player drives it: needle down plays, stop pauses,
// the volume follows the platter, and Next skips a track.
// Spotify only accepts loopback redirects by IP, so on localhost the page hops to 127.0.0.1 to sign in.
Cafe.spotify = (() => {
  const C = Cafe;
  const SCOPES = 'streaming user-modify-playback-state user-read-playback-state';
  const K = { cid: 'cafe-sp-client', tok: 'cafe-sp-token', ver: 'cafe-sp-verifier', st: 'cafe-sp-state', uri: 'cafe-sp-uri' };
  const get = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} };
  const base = () => (location.hostname === 'localhost' ? location.origin.replace('//localhost', '//127.0.0.1') : location.origin) + location.pathname.replace(/index\.html$/, '');

  const S = { ready: false, device: null, active: false, playing: false, track: null, pos: 0, dur: 0, at: 0, status: '' };
  let player = null, refreshing = null, lastVol = -1;
  let tok = (() => { try { return JSON.parse(get(K.tok)); } catch (_) { return null; } })();
  S.connected = () => !!(tok && tok.refresh);

  // ---------- sign-in (authorization code with PKCE) ----------
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[b % 62]).join('');
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function authorize(cid) {
    cid = (cid || '').trim();
    if (!/^[0-9a-f]{32}$/i.test(cid)) { say('That doesn’t look like a Client ID: it is 32 letters and numbers, on your app’s page in the Spotify dashboard.'); return; }
    if (location.hostname === 'localhost') { location.href = base() + '?spotify=connect&cid=' + encodeURIComponent(cid); return; }
    set(K.cid, cid);
    const ver = rand(64), state = rand(16);
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver)));
    set(K.ver, ver); set(K.st, state);
    const q = new URLSearchParams({ client_id: cid, response_type: 'code', redirect_uri: base(), scope: SCOPES, code_challenge_method: 'S256', code_challenge: challenge, state });
    location.href = 'https://accounts.spotify.com/authorize?' + q;
  }
  async function token(body) {
    const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error_description || j.error || ('error ' + r.status)), { code: j.error });
    tok = { access: j.access_token, refresh: j.refresh_token || (tok && tok.refresh), exp: Date.now() + (j.expires_in || 3600) * 1000 };
    set(K.tok, JSON.stringify(tok));
    return tok.access;
  }
  async function access() {
    if (!tok) throw new Error('not connected');
    if (Date.now() < tok.exp - 60000) return tok.access;
    if (!refreshing) refreshing = token({ grant_type: 'refresh_token', refresh_token: tok.refresh, client_id: get(K.cid) })
      .catch(e => { if (e.code === 'invalid_grant') disconnect('Your Spotify sign-in ran out. Connect again.'); throw e; })
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  async function api(method, path, body) {
    const r = await fetch('https://api.spotify.com/v1' + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + await access() }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error((j.error && j.error.message) || ('Spotify said ' + r.status)); }
  }
  const strip = keys => { const u = new URL(location.href); keys.forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u); };
  async function handleReturn() {
    const q = new URLSearchParams(location.search);
    if (q.get('spotify') === 'connect' && q.get('cid')) { const cid = q.get('cid'); strip(['spotify', 'cid']); authorize(cid); return; }
    const code = q.get('code'), err = q.get('error'), state = q.get('state');
    if (!code && !err) return;
    strip(['code', 'error', 'state']);
    if (err || !state || state !== get(K.st)) { say(err === 'access_denied' ? 'Spotify sign-in was cancelled.' : 'Spotify sign-in didn’t finish. Try connecting again.'); open(); return; }
    try {
      await token({ grant_type: 'authorization_code', code, redirect_uri: base(), client_id: get(K.cid), code_verifier: get(K.ver) });
      set(K.ver, null); set(K.st, null);
      say('Connected. Click the green record in the crate to play Spotify on the turntable.'); C.toast('Spotify connected', true);
      loadSdk(); open();
    } catch (e) { say('Couldn’t finish connecting: ' + e.message); open(); }
  }
  function disconnect(msg) {
    tok = null; set(K.tok, null);
    if (player) { try { player.disconnect(); } catch (_) {} player = null; }
    Object.assign(S, { ready: false, device: null, active: false, playing: false, track: null });
    if (C.music && C.music.isSp()) C.music.stop();
    say(msg || 'Disconnected from Spotify.'); changed();
  }

  // ---------- the player ----------
  function makePlayer() {
    if (player || !S.connected()) return;
    player = new window.Spotify.Player({ name: 'Café turntable', getOAuthToken: cb => { access().then(cb, () => {}); }, volume: .8 });
    player.addListener('ready', ({ device_id }) => { S.device = device_id; S.ready = true; say('Ready. The turntable shows up in Spotify as “Café turntable”.'); changed(); });
    player.addListener('not_ready', () => { S.ready = false; changed(); });
    player.addListener('player_state_changed', st => {
      if (!st) { S.active = false; S.playing = false; changed(); return; }
      S.active = true; S.playing = !st.paused; S.pos = st.position; S.dur = st.duration; S.at = performance.now();
      const tr = st.track_window && st.track_window.current_track;
      if (tr && (!S.track || S.track.uri !== tr.uri)) {
        S.track = { uri: tr.uri, name: tr.name, artists: tr.artists.map(a => a.name).join(', '), album: tr.album.name, art: null };
        const imgs = tr.album.images || [], src = (imgs.find(i => i.width >= 200) || imgs[0] || {}).url;
        if (src) { const im = new Image(), t = S.track; im.onload = () => { t.art = im; }; im.src = src; }
      }
      changed();
    });
    const fail = m => () => { say(m); C.toast(m, true); };
    player.addListener('initialization_error', fail('This browser can’t play Spotify (it needs protected-media support).'));
    player.addListener('authentication_error', () => disconnect('Spotify didn’t accept the sign-in. Connect again.'));
    player.addListener('account_error', fail('Playing in the browser needs Spotify Premium.'));
    player.addListener('playback_error', fail('Spotify couldn’t play that track.'));
    player.addListener('autoplay_failed', fail('The browser blocked autoplay. Click the record to start Spotify.'));
    player.connect();
  }
  function loadSdk() {
    if (!S.connected()) return;
    if (window.Spotify) { makePlayer(); return; }
    if (document.getElementById('spSdk')) return;
    window.onSpotifyWebPlaybackSDKReady = makePlayer;
    const s = document.createElement('script'); s.id = 'spSdk'; s.src = 'https://sdk.scdn.co/spotify-player.js';
    s.onerror = () => say('Couldn’t load the Spotify player. Check the connection.');
    document.head.appendChild(s);
  }
  // a Spotify link or URI → what to ask the player to start
  function what(link) {
    const m = (link || '').trim().match(/(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?|spotify:)(playlist|album|artist|track)[/:]([A-Za-z0-9]+)/);
    if (!m) return null;
    const uri = `spotify:${m[1]}:${m[2]}`;
    return m[1] === 'track' ? { uris: [uri] } : { context_uri: uri };
  }

  S.activate = () => { try { player && player.activateElement && player.activateElement(); } catch (_) {} };
  S.play = async () => {
    if (!S.connected()) return;
    if (!player || !S.ready) { loadSdk(); C.toast('Spotify is still warming up. Try again in a moment.', true); return; }
    try {
      if (S.active) { await player.resume(); return; }
      const body = what(get(K.uri));
      if (body) await api('PUT', '/me/player/play?device_id=' + encodeURIComponent(S.device), body);
      else await api('PUT', '/me/player', { device_ids: [S.device], play: true });
      setTimeout(async () => {
        const st = player && await player.getCurrentState();
        if (!st && C.music.isSp() && C.music.playing()) C.toast('Nothing is queued on Spotify. Start a song there, or add a playlist in the Spotify panel.', true);
      }, 3000);
    } catch (e) { C.toast('Spotify: ' + e.message, true); }
  };
  S.pause = () => { if (player && S.active) player.pause().catch(() => {}); };
  S.next = () => { if (player && S.active) player.nextTrack().catch(() => {}); };
  S.setVolume = v => { v = Math.round(Math.max(0, Math.min(1, v)) * 50) / 50; if (!player || v === lastVol) return; lastVol = v; player.setVolume(v).catch(() => {}); };
  S.progress = () => S.dur ? Math.min(1, (S.pos + (S.playing ? performance.now() - S.at : 0)) / S.dur) : 0;

  // ---------- the panel ----------
  const $ = id => document.getElementById(id);
  const dlg = $('spDlg');
  function say(m) { S.status = m; const el = $('spStatus'); if (el) { el.textContent = m; el.hidden = !m; } }
  function changed() { render(); A().onchange && A().onchange(); }
  const A = () => C.audio;
  function render() {
    if (!dlg) return;
    const on = S.connected();
    $('spSetup').hidden = on; $('spOn').hidden = !on;
    $('spRedirect').textContent = base();
    $('spCid').value = $('spCid').value || get(K.cid) || '';
    $('spUri').value = get(K.uri) || '';
    $('spState').textContent = !on ? '' : !S.ready ? 'Connecting the turntable to Spotify…' : S.track ? `Last played: ${S.track.name} · ${S.track.artists}` : 'Turntable ready.';
    $('spBtn') && $('spBtn').setAttribute('aria-pressed', on);
  }
  function open() { if (!dlg) return; render(); if (!dlg.open) dlg.showModal(); }
  S.openPanel = open;
  if (dlg) {
    $('spBtn').onclick = () => { C.poke(); open(); };
    $('spClose').onclick = () => dlg.close();
    $('spConnect').onclick = () => authorize($('spCid').value);
    $('spCid').addEventListener('keydown', e => { if (e.key === 'Enter') authorize($('spCid').value); });
    $('spCopy').onclick = async () => { try { await navigator.clipboard.writeText(base()); $('spCopy').textContent = 'Copied'; setTimeout(() => { $('spCopy').textContent = 'Copy'; }, 1500); } catch (_) {} };
    $('spUri').addEventListener('change', () => {
      const v = $('spUri').value.trim();
      if (v && !what(v)) { say('Paste a Spotify playlist, album, artist or track link.'); return; }
      set(K.uri, v || null); say(v ? 'Saved. That plays when the Spotify record goes on.' : 'Cleared. The turntable picks up whatever you last played.');
    });
    $('spPlay').onclick = () => { dlg.close(); const v = C.views.bar; v && v.dj ? v.dj('load', 'spotify') : C.music.load('spotify'); };
    $('spOff').onclick = () => disconnect();
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  }

  render();
  handleReturn();
  loadSdk();
  return S;
})();
