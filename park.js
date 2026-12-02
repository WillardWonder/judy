// Judy's Pony Pals — Pony Park: a shared world for friends.
// Ride around together, do co-op missions, race horses, send emotes, chat (read aloud) and talk over the mic.
(() => {
  const K = window.PonyKit, O = window.PonyOnline; if (!K || !O) return;
  const { Voice, rnd, rrect, wShadow, drawStar, starPath, drawPony, ponySprite, PONIES, drawCritter, DRAW, hudText } = K;
  const A = K.PonyAudio;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  let nextHost = null;
  window.PonyPark = { start(h) { nextHost = h; K.startGame('park') } };
  K.registerGame('park', () => {
    if (O.mode === 'off') { K.closeGame(); return K.goalMessage("Online play isn't set up yet. Ask a grown-up!") }
    if (!O.me) { K.closeGame(); return O.openFriends() }
    run(nextHost || O.me.uid);
  });

  const EMOTES = ['❤️', '😄', '👋', '⭐', '🐴', '🎉'];
  const PHRASES = ['Hi!', 'Follow me!', "Let's race!", 'Wait for me!', 'Over here!', 'Yay!', 'Good job!', 'Bye bye!'];
  const MISSIONS = {
    apples: { icon: '🍎', title: 'Apple Picking', say: 'Pick 12 apples together!', need: 12, stars: 8 },
    ducks: { icon: '🐥', title: 'Lost Ducklings', say: 'Find the 6 lost ducklings and take them to Mama Duck!', need: 6, stars: 10 },
    stars: { icon: '🌟', title: 'Star Shower', say: 'Catch 15 falling stars before time runs out!', need: 15, stars: 10 },
    gates: { icon: '🌈', title: 'Rainbow Gates', say: 'Ride through the rainbow gates in order!', need: 6, stars: 8 },
  };

  // ======================================================================= the park
  function run(host) {
    const N = O.net, me = O.me, base = `park/${host}`, isHost = host === me.uid;
    const W = 2600, H = 1900, BOARD = { x: 1150, y: 800 }, MAMA = { x: 600, y: 840 }, GATE = { x: 1700, y: 1330 }, FOUNT = { x: 1320, y: 860 };
    const TRACK = [1480, 1260, 2470, 1790];
    const hostName = host === me.uid ? me.name : ((O.friends.get(host) || {}).name || 'Friend');
    K.activityTitle.textContent = host === me.uid ? 'My Pony Park' : `${hostName}'s Park`;
    A.setScene('ride');
    const offs = [], players = new Map(); // uid -> remote state
    let M = null, R = null, alive = true, raceView = null, missionPick = null, lobbyEl = null, lastBoardT = 0, rewarded = new Set(K.save.parkDone || []);
    const sp = { x: 1300 + rnd(-120, 120), y: 1040 + rnd(-40, 60) };
    const orchard = [];
    const w = K.createWorld({
      W, H, view: 640, start: sp,
      water: { circles: [[520, 560, 230], [720, 450, 130], [330, 700, 110]] },
      trails: [[[1300, 1000], [1000, 920], [760, 860], [600, 860]], [[1300, 1000], [1600, 760], [1900, 560], [2100, 480]], [[1300, 1000], [1500, 1180], [1700, 1300]], [[1300, 1000], [1000, 1300], [700, 1500]], [[1300, 1000], [1320, 600], [1300, 300]]],
      build(api) {
        const o = api.obs;
        o.push({ type: 'fountain', x: FOUNT.x, y: FOUNT.y, r: 74, sp: 120, draw: drawFountain });
        o.push({ type: 'board', x: BOARD.x, y: BOARD.y, r: 26, sp: 60, draw: drawBoard });
        for (let i = 0; i < 9; i++) { const x = 1880 + (i % 3) * 200 + (Math.floor(i / 3) % 2) * 90, y = 300 + Math.floor(i / 3) * 170; const t = { type: 'apple', x, y, r: 24, sp: 60, v: .3, draw: drawAppleTree }; orchard.push(t); o.push(t) }
        [[TRACK[0], TRACK[1], TRACK[2], TRACK[1] + 12], [TRACK[0], TRACK[3] - 12, TRACK[2], TRACK[3]], [TRACK[2] - 12, TRACK[1], TRACK[2], TRACK[3]]].forEach(r => o.push({ type: 'rail', rect: r, mini: '#ffffff', draw: drawWhiteRail }));
        o.push({ type: 'rail', rect: [TRACK[0], TRACK[1], TRACK[0] + 12, GATE.y - 70], mini: '#ffffff', draw: drawWhiteRail });
        o.push({ type: 'rail', rect: [TRACK[0], GATE.y + 70, TRACK[0] + 12, TRACK[3]], mini: '#ffffff', draw: drawWhiteRail });
        o.push({ type: 'gatesign', x: GATE.x - 130, y: GATE.y - 90, r: 14, sp: 30, draw: drawRaceSign });
        const av = [{ x: 1300, y: 1000, r: 300 }, BOARD, MAMA, { x: 1960, y: 1520, r: 560 }, { x: 2100, y: 470, r: 360 }];
        api.scatter('tree', 12, 22, 54, [90, 2510, 170, 1850], av); api.scatter('bush', 12, 24, 36, [90, 2510, 170, 1850], av); api.scatter('rock', 5, 26, 38, [90, 2510, 170, 1850], av);
      },
      paintGround(b) {
        // plaza
        b.fillStyle = '#ecd8ae'; b.beginPath(); b.ellipse(1300, 930, 300, 200, 0, 0, 7); b.fill(); b.strokeStyle = 'rgba(160,120,80,.3)'; b.lineWidth = 3; for (let i = 1; i < 5; i++) { b.beginPath(); b.ellipse(1300, 930, i * 60, i * 40, 0, 0, 7); b.stroke() }
        // race track
        b.fillStyle = '#e2bd84'; rrect(b, TRACK[0], TRACK[1], TRACK[2] - TRACK[0], TRACK[3] - TRACK[1], 40); b.fill();
        b.fillStyle = '#8fd46e'; rrect(b, TRACK[0] + 150, TRACK[1] + 140, TRACK[2] - TRACK[0] - 300, TRACK[3] - TRACK[1] - 280, 60); b.fill();
        b.strokeStyle = 'rgba(255,255,255,.7)'; b.lineWidth = 4; b.setLineDash([18, 14]); rrect(b, TRACK[0] + 70, TRACK[1] + 70, TRACK[2] - TRACK[0] - 140, TRACK[3] - TRACK[1] - 140, 50); b.stroke(); b.setLineDash([]);
        for (let i = 0; i < 8; i++) { b.fillStyle = i % 2 ? '#fff' : '#333'; b.fillRect(GATE.x + 40, TRACK[1] + 12 + i * 16, 16, 16); b.fillStyle = i % 2 ? '#333' : '#fff'; b.fillRect(GATE.x + 56, TRACK[1] + 12 + i * 16, 16, 16) }
        // meadow flowers
        for (let i = 0; i < 90; i++) { const x = 300 + Math.random() * 700, y = 1250 + Math.random() * 500; b.fillStyle = ['#fff', '#ffd95c', '#f6a8c8', '#c9b6ff'][i % 4]; b.beginPath(); b.arc(x, y, 5, 0, 7); b.fill() }
        // orchard grass
        b.fillStyle = 'rgba(120,190,90,.35)'; b.beginPath(); b.ellipse(2100, 480, 380, 260, 0, 0, 7); b.fill();
      },
      target: api => target(api),
      onTap(x, y) { // tap a friend's pony to wave
        for (const [, p] of players) if (Math.hypot(p.x - x, p.y - 50 - y) < 60) { emote('👋'); return false }
        return false;
      },
      update, drawOver, drawUnder,
      miniExtra(mx, s) { players.forEach(p => { mx.fillStyle = '#4c9be8'; mx.strokeStyle = '#fff'; mx.lineWidth = 3 / s; mx.beginPath(); mx.arc(p.x, p.y, 32, 0, 7); mx.fill(); mx.stroke() }); mx.fillStyle = '#ffcf3f'; mx.beginPath(); mx.arc(BOARD.x, BOARD.y, 30, 0, 7); mx.fill() },
    });
    w.ents.push({ x: MAMA.x, y: MAMA.y, draw: (cx, api) => { drawCritter(cx, '🦆', MAMA.x, MAMA.y, 70, false, api.time, { water: false }); if (M && M.k === 'ducks' && !M.done) { const n = items().filter(i => i.by && !i.home).length; if (n) hudText(cx, 'Bring them here!', MAMA.x, MAMA.y - 100, 22, '#fff') } } });

    // ---------- HUD ----------
    const hud = document.createElement('div'); hud.className = 'pk-hud';
    hud.innerHTML = `<div class="pk-mission" id="pkMission"></div><div class="pk-log" id="pkLog"></div>
      <div class="pk-bar">${EMOTES.slice(0, 4).map(e => `<button class="pk-btn" data-emo="${e}" aria-label="Send ${e}">${e}</button>`).join('')}
      <button class="pk-btn" id="pkSay" aria-label="Chat">💬</button><button class="pk-btn" id="pkMic" aria-label="Talk with the microphone">🎤</button><button class="pk-btn" id="pkPeople" aria-label="Who's here">👥<i id="pkCount">1</i></button></div>
      <div class="pk-sheet hidden" id="pkChat"><div class="pk-phr">${PHRASES.map(p => `<button data-phr="${esc(p)}">${esc(p)}</button>`).join('')}${EMOTES.slice(4).map(e => `<button data-emo="${e}">${e}</button>`).join('')}</div>
        <div class="pk-type"><input id="pkIn" maxlength="80" placeholder="Type a message" autocomplete="off"><button id="pkSend">Send</button></div></div>
      <div class="pk-sheet hidden" id="pkPeopleSheet"></div>`;
    K.gameArea.appendChild(hud);
    const $h = s => hud.querySelector(s);
    hud.querySelectorAll('[data-emo]').forEach(b => b.onclick = () => { emote(b.dataset.emo); $h('#pkChat').classList.add('hidden') });
    hud.querySelectorAll('[data-phr]').forEach(b => b.onclick = () => { chat(b.dataset.phr); $h('#pkChat').classList.add('hidden') });
    $h('#pkSay').onclick = () => { $h('#pkPeopleSheet').classList.add('hidden'); $h('#pkChat').classList.toggle('hidden') };
    $h('#pkSend').onclick = () => { const v = $h('#pkIn').value.trim(); if (v) { chat(v); $h('#pkIn').value = ''; $h('#pkChat').classList.add('hidden') } };
    $h('#pkIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $h('#pkSend').click() });
    $h('#pkPeople').onclick = () => { $h('#pkChat').classList.add('hidden'); const s = $h('#pkPeopleSheet'); s.classList.toggle('hidden'); renderPeople() };
    $h('#pkMic').onclick = () => voice.toggle();
    K.hint(isHost ? 'Welcome to your Pony Park! Invite friends with the 👥 button.' : `Welcome to ${hostName}'s Pony Park!`, 4200);
    setTimeout(() => Voice.say('Ride to the board for a mission, or to the race track to race!', { queue: true }), 600);

    // ---------- my presence ----------
    const myPath = `${base}/p/${me.uid}`, my = { e: null, chat: null, mic: 0 };
    const look = () => ({ pk: K.save.current, o: (K.save.outfits || {})[K.save.current] || {} });
    N.dcRemove(myPath);
    N.set(myPath, Object.assign({ n: me.name, x: Math.round(w.P.x), y: Math.round(w.P.y), f: 1, s: 0, m: 0, mic: 0, t: N.now() }, look()));
    O.setPark(host);
    let sendT = 0, lastSent = '';
    function sendPos(dt) {
      sendT -= dt; if (sendT > 0) return; const P = w.P, v = { x: Math.round(P.x), y: Math.round(P.y), f: P.face, s: P.swim ? 1 : 0, m: P.moving ? 1 : 0 };
      const sig = JSON.stringify(v); if (sig === lastSent && sendT > -2) return; sendT = .1; lastSent = sig; v.t = N.now(); N.update(myPath, v).catch(() => { });
    }

    // ---------- other players ----------
    offs.push(N.onChild(`${base}/p`, {
      added(uid, v) { if (uid === me.uid || !v) return; const p = Object.assign({ uid, trail: [], step: 0, chat: null, buf: [{ t: v.t || N.now(), x: v.x, y: v.y }] }, v); players.set(uid, p); A.sfx('pop'); Voice.say(`${v.n} is here!`); toastLog(`👋 ${v.n} joined`); count(); voice.peer(uid); },
      changed(uid, v) { const p = players.get(uid); if (!p || !v) return; const sx = p.x, sy = p.y; Object.assign(p, v); p.x = sx; p.y = sy; snap(p, v); if (v.e && v.e.t !== p.eT) { p.eT = v.e.t; A.sfx('pop') } },
      removed(uid) { const p = players.get(uid); if (!p) return; players.delete(uid); toastLog(`👋 ${p.n} left`); count(); voice.drop(uid) },
    }));
    // Snapshot interpolation: play other players back ~200 ms behind, between timestamped positions.
    const DELAY = 200;
    function snap(p, v) { if (v.x == null) return; const t = v.t || N.now(), last = p.buf[p.buf.length - 1]; if (last && t <= last.t) return; p.buf.push({ t, x: v.x, y: v.y }); if (p.buf.length > 30) p.buf.shift() }
    function sample(p) {
      const b = p.buf, rt = N.now() - DELAY; if (!b.length) return null;
      if (rt <= b[0].t) return b[0];
      for (let i = b.length - 1; i > 0; i--) if (b[i - 1].t <= rt) { const a = b[i - 1], c = b[i]; if (rt >= c.t) break; const k = (rt - a.t) / Math.max(1, c.t - a.t); return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k } }
      const L = b[b.length - 1], P = b[b.length - 2], over = Math.min(250, rt - L.t);
      if (!P || L.t - P.t > 600 || over <= 0) return L;
      const vx = (L.x - P.x) / (L.t - P.t), vy = (L.y - P.y) / (L.t - P.t); return { x: L.x + vx * over, y: L.y + vy * over };
    }
    function count() { $h('#pkCount').textContent = players.size + 1; renderPeople() }
    function renderPeople() {
      const s = $h('#pkPeopleSheet'); if (s.classList.contains('hidden')) return;
      const here = [...players.values()];
      const online = [...O.friends.values()].filter(f => f.st && f.st.park !== host && !players.has(f.uid));
      s.innerHTML = `<h3>In the park</h3><div class="pk-ppl"><div class="pk-pp me"><img src="${PONIES[K.save.current].file}" alt=""><b>${esc(me.name)}</b>${voice.on ? '🎤' : ''}</div>${here.map(p => `<div class="pk-pp"><img src="${(PONIES[p.pk] || PONIES.buttercup).file}" alt=""><b>${esc(p.n)}</b>${p.mic ? '🎤' : ''}</div>`).join('')}</div>
        <h3>Invite friends</h3>${online.length ? online.map(f => `<div class="pk-inv"><img src="${(PONIES[f.pk] || PONIES.buttercup).file}" alt=""><b>${esc(f.name)}</b><button class="acct-small alt" data-inv="${esc(f.uid)}">Invite</button></div>`).join('') : '<p class="pk-none">No other friends online right now.</p>'}
        <button class="acct-small" id="pkFriends">Add a friend</button>`;
      s.querySelectorAll('[data-inv]').forEach(b => b.onclick = () => { O.invite(b.dataset.inv); b.textContent = 'Sent!'; b.disabled = true; Voice.say('Invite sent!') });
      s.querySelector('#pkFriends').onclick = () => O.openFriends();
    }
    const unFriends = O.onChange(() => { renderPeople(); elsewhere() }); offs.push(unFriends);
    // friends playing in a different park: offer a Join button, and merge automatically when both are alone
    let elseEl = null, mergeT = null;
    function elsewhere() {
      if (!alive) return;
      const other = [...O.friends.values()].filter(f => f.st && f.st.park && f.st.park !== host);
      if (!other.length) { if (elseEl) { elseEl.remove(); elseEl = null } return }
      const f = other[0], ph = f.st.park, pname = ph === f.uid ? f.name + "'s" : ((O.friends.get(ph) || {}).name || 'a friend') + "'s";
      if (!elseEl) { elseEl = document.createElement('div'); elseEl.className = 'pk-else'; hud.appendChild(elseEl) }
      elseEl.innerHTML = `<img src="${(PONIES[f.pk] || PONIES.buttercup).file}" alt=""><span><b>${esc(f.name)}</b> is in ${esc(pname)} park</span><button class="acct-small go">Join</button>`;
      elseEl.querySelector('button').onclick = () => window.PonyPark.start(ph);
      if (!mergeT && players.size === 0 && ph === f.uid && host === me.uid && me.uid > f.uid) {
        mergeT = setTimeout(() => { mergeT = null; if (alive && players.size === 0) { Voice.say(`Going to ${f.name}'s park!`); window.PonyPark.start(ph) } }, 2500);
      }
    }
    setTimeout(elsewhere, 800);

    // ---------- emotes + chat ----------
    function emote(e) { my.e = { k: e, t: N.now() }; N.update(myPath, { e: my.e }).catch(() => { }); A.sfx('pop') }
    function chat(m) { m = String(m).slice(0, 80); N.push(`${base}/chat`, { u: me.uid, n: me.name, m, t: N.now() }).catch(() => { }) }
    const t0Park = N.now();
    offs.push(N.onChild(`${base}/chat`, {
      added(k, c) {
        if (!c || c.t < t0Park - 60000) return;
        if (c.u === me.uid) my.chat = { m: c.m, t: N.now() }; else { const p = players.get(c.u); if (p) p.chat = { m: c.m, t: N.now() }; Voice.say(`${c.n} says: ${c.m}`, { queue: true }); A.sfx('pop') }
        toastLog(`<b>${esc(c.n)}:</b> ${esc(c.m)}`);
      }
    }, { last: 12 }));
    function toastLog(html) { const l = $h('#pkLog'), d = document.createElement('div'); d.innerHTML = html; l.appendChild(d); while (l.children.length > 4) l.firstChild.remove(); setTimeout(() => d.classList.add('fade'), 9000); setTimeout(() => d.remove(), 10000) }
    if (isHost) N.get(`${base}/chat`).then(c => { const ks = Object.keys(c || {}).sort(); if (ks.length > 40) { const up = {}; ks.slice(0, ks.length - 30).forEach(k => up[k] = null); N.update(`${base}/chat`, up) } }).catch(() => { });

    // ---------- missions ----------
    const items = () => M && M.items ? Object.entries(M.items).map(([k, v]) => Object.assign({ k }, v)) : [];
    offs.push(N.on(`${base}/m`, v => {
      const prev = M; M = v;
      if (M && (!prev || prev.id !== M.id) && !M.done && !M.fail) { const D = MISSIONS[M.k]; if (D) { A.fanfare(); w.showBanner(`${D.icon} ${D.title}!`, 2400); Voice.say((M.by && M.by !== me.name ? M.by + ' started a mission! ' : '') + D.say, { queue: true }) } }
      if (M && M.done && !rewarded.has(M.id) && N.now() - (M.t0 || 0) < 15 * 60000) reward(M);
      if (M && M.fail && prev && !prev.fail) { Voice.say('Oh no, time is up! Try again at the mission board.'); w.showBanner('⏰ Try again!', 2400) }
      renderMission();
    }));
    function reward(m) {
      rewarded.add(m.id); K.save.parkDone = [...rewarded].slice(-30);
      const D = MISSIONS[m.k] || { stars: 6, title: 'Mission' }; const g = K.earn(D.stars); K.persist();
      A.sfx('cheer'); A.fanfare(); w.burst(w.P.x, w.P.y - 80, 40, ['#ffd24e', '#ff9fc8', '#8fd4ff', '#b5f28f']);
      w.showBanner(`🎉 ${D.title} done! ${g ? `+${g} ★` : ''}`, 3200);
      Voice.say(`You did it together! ${g ? 'You got ' + g + ' stars!' : 'Your star jar is full today.'}`, { queue: true });
    }
    function renderMission() {
      const el = $h('#pkMission'); if (!el) return;
      if (!M || M.done || M.fail || N.now() - (M.t0 || 0) > 20 * 60000) { el.innerHTML = '<span class="pk-mi">📋</span><span>Ride to the board for a mission!</span>'; return }
      const D = MISSIONS[M.k], it = items();
      let prog = '';
      if (M.k === 'gates') prog = Array.from({ length: D.need }, (_, i) => `<i class="${i < (M.g || 0) ? 'got' : ''}">🌈</i>`).join('');
      else if (M.k === 'ducks') prog = it.map(i => `<i class="${i.home ? 'got' : i.by ? 'half' : ''}">🐥</i>`).join('');
      else { const got = it.filter(i => i.by).length; prog = `<b>${got} / ${D.need}</b>`; if (M.k === 'stars') prog += ` <b class="pk-time" id="pkTime"></b>` }
      el.innerHTML = `<span class="pk-mi">${D.icon}</span><span class="pk-prog">${prog}</span>`;
    }
    function startMission(k) {
      const D = MISSIONS[k], seed = Math.floor(Math.random() * 1e9), r = mulberry(seed);
      const m = { id: N.newKey(`${base}/m`) || String(seed), k, t0: N.now() + 1500, by: me.name, need: D.need, items: {}, g: 0 };
      if (k === 'apples') w.pick(D.need, 70, (x, y) => !w.isWater(x, y), [], [1760, 2480, 230, 860]).forEach((p, i) => m.items[i] = { x: Math.round(p.x), y: Math.round(p.y) });
      if (k === 'ducks') w.pick(D.need, 260, (x, y) => !w.isWater(x, y) && Math.hypot(x - MAMA.x, y - MAMA.y) > 420).forEach((p, i) => m.items[i] = { x: Math.round(p.x), y: Math.round(p.y) });
      if (k === 'stars') { const pts = w.pick(24, 90, (x, y) => !w.isWater(x, y) && Math.hypot(x - 1300, y - 950) < 760 && Math.hypot(x - FOUNT.x, y - FOUNT.y) > 130); pts.forEach((p, i) => m.items[i] = { x: Math.round(p.x), y: Math.round(p.y), s: Math.round(i * 2300 + r() * 900) }); m.end = 62000 }
      if (k === 'gates') { const C = [[1300, 1150], [900, 1080], [620, 1320], [900, 1620], [1300, 1500], [1250, 560], [1650, 700], [2000, 960], [1100, 300], [700, 1050]].sort(() => r() - .5).slice(0, 6); C.forEach(([x, y], i) => m.items[i] = { x, y }) }
      if (Object.keys(m.items).length < Math.min(D.need, 6)) return;
      N.set(`${base}/m`, m).catch(e => console.warn(e));
    }
    function openMissionPicker() {
      if (missionPick) return; A.sfx('pop');
      missionPick = document.createElement('div'); missionPick.className = 'pk-pick';
      missionPick.innerHTML = `<div class="pk-pick-card"><h3>Pick a mission!</h3><div class="pk-pick-grid">${Object.entries(MISSIONS).map(([k, D]) => `<button data-mk="${k}" data-say="${esc(D.title + '. ' + D.say)}"><span>${D.icon}</span><b>${D.title}</b><small>+${D.stars} ★ each</small></button>`).join('')}</div><button class="acct-small alt" id="pkPickX">Not now</button></div>`;
      K.gameArea.appendChild(missionPick); Voice.say('Pick a mission to do together!');
      missionPick.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { startMission(b.dataset.mk); closePicker() });
      missionPick.querySelector('#pkPickX').onclick = closePicker;
    }
    function closePicker() { if (missionPick) { missionPick.remove(); missionPick = null } lastBoardT = w.time + 4 }
    const claim = (k, fn) => N.txn(`${base}/m/items/${k}`, cur => { if (cur === null) return null; const nv = fn(cur); return nv === undefined ? undefined : Object.assign({}, cur, nv) });
    const pending = new Set();
    function missionTick(api) {
      if (!M || M.done || M.fail) return; const P = api.P, now = N.now(), it = items();
      if (now < M.t0) return;
      if (M.k === 'apples' || M.k === 'stars') {
        it.forEach(i => {
          if (i.by || pending.has(i.k)) return; if (M.k === 'stars' && !(now > M.t0 + i.s && now < M.t0 + i.s + 10000)) return;
          if (Math.hypot(i.x - P.x, i.y - P.y) < 64) { pending.add(i.k); claim(i.k, c => c.by ? undefined : { by: me.uid }).then(r => { pending.delete(i.k); if (r.committed) { A.sfx(M.k === 'stars' ? 'shiny' : 'pop'); api.burst(i.x, i.y - 30, 14, M.k === 'stars' ? ['#ffd24e', '#fff3a6'] : ['#ff6b6b', '#7bd36a']); const got = items().filter(x => x.by).length; api.pop(i.x, i.y - 70, got + '!', '#e0782b'); Voice.say(got + '!') } }) }
        });
        const got = it.filter(i => i.by).length;
        if (got >= M.need) N.update(`${base}/m`, { done: true });
        else if (M.k === 'stars' && now > M.t0 + M.end) N.update(`${base}/m`, { fail: true });
        if (M.k === 'stars') { const el = $h('#pkTime'); if (el) el.textContent = '⏰ ' + Math.max(0, Math.ceil((M.t0 + M.end - now) / 1000)) }
      }
      if (M.k === 'ducks') {
        it.forEach(i => { if (i.by || i.home || pending.has(i.k)) return; if (Math.hypot(i.x - P.x, i.y - P.y) < 70) { pending.add(i.k); claim(i.k, c => c.by ? undefined : { by: me.uid }).then(r => { pending.delete(i.k); if (r.committed) { A.sfx('quack'); const n = items().filter(x => x.by === me.uid && !x.home).length; Voice.say(n === 1 ? 'Peep! A duckling is following you! Take it to Mama Duck.' : n + '!') } }) } });
        const mine = it.filter(i => i.by === me.uid && !i.home);
        if (mine.length && Math.hypot(P.x - MAMA.x, P.y - MAMA.y) < 170) { const up = {}; mine.forEach(i => up[`items/${i.k}/home`] = 1); N.update(`${base}/m`, up); A.sfx('cheer'); Voice.say('Quack quack! Thank you!'); api.burst(MAMA.x, MAMA.y - 40, 20, ['#ffe36a', '#fff']) }
        if (it.length && it.every(i => i.home)) N.update(`${base}/m`, { done: true });
      }
      if (M.k === 'gates') {
        const g = M.g || 0, gi = it.find(i => +i.k === g);
        if (gi && !pending.has('g') && Math.hypot(gi.x - P.x, gi.y + 10 - P.y) < 80) { pending.add('g'); N.txn(`${base}/m/g`, cur => cur === null ? null : cur === g ? g + 1 : undefined).then(r => { pending.delete('g'); if (r.committed) { A.sfx('shiny'); api.burst(gi.x, gi.y - 80, 24, ['#ff6b6b', '#ffb34e', '#ffe14e', '#6fd17a', '#6ab8ff', '#b88bff']); Voice.say(g + 1 < M.need ? `${g + 1}! Next gate!` : 'All the gates!') } }) }
        if (g >= M.need) N.update(`${base}/m`, { done: true });
      }
    }
    function target(api) {
      if (R && R.state === 'run') return null;
      if (!M || M.done || M.fail) return { x: BOARD.x, y: BOARD.y, lift: 150 };
      if (N.now() < M.t0) return null;
      const P = api.P, it = items();
      if (M.k === 'gates') { const gi = it.find(i => +i.k === (M.g || 0)); return gi ? { x: gi.x, y: gi.y, lift: 190 } : null }
      if (M.k === 'ducks' && it.some(i => i.by === me.uid && !i.home)) return { x: MAMA.x, y: MAMA.y, lift: 120 };
      const now = N.now();
      const open = it.filter(i => !i.by && !i.home && (M.k !== 'stars' || (now > M.t0 + i.s && now < M.t0 + i.s + 10000)));
      let best = null, bd = 1e9; open.forEach(i => { const d = Math.hypot(i.x - P.x, i.y - P.y); if (d < bd) { bd = d; best = i } });
      return best ? { x: best.x, y: best.y, lift: 80 } : null;
    }

    // ---------- race lobby ----------
    offs.push(N.on(`${base}/race`, v => { R = v; renderLobby(); if (R && R.state === 'run' && R.lanes && R.lanes.some(l => l.u === me.uid) && !raceView && !ranSeeds.has(R.seed) && N.now() < R.t0 + 30000) { ranSeeds.add(R.seed); startRace(R) } }));
    const ranSeeds = new Set();
    const inGate = P => P.x > GATE.x - 120 && P.x < GATE.x + 120 && P.y > GATE.y - 110 && P.y < GATE.y + 110;
    let lobbyOpen = false;
    function renderLobby() {
      const joined = R && R.j ? Object.entries(R.j) : [], amIn = joined.some(([u]) => u === me.uid);
      const show = !raceView && (lobbyOpen || amIn);
      if (!show) { if (lobbyEl) { lobbyEl.remove(); lobbyEl = null } return }
      if (!lobbyEl) { lobbyEl = document.createElement('div'); lobbyEl.className = 'pk-lobby'; K.gameArea.appendChild(lobbyEl) }
      const running = R && R.state === 'run' && N.now() < R.t0 + 40000;
      lobbyEl.innerHTML = `<h3>🏁 Horse Race</h3><div class="pk-ppl">${joined.map(([u, j]) => `<div class="pk-pp"><img src="${(PONIES[j.pk] || PONIES.buttercup).file}" alt=""><b>${esc(j.n)}</b></div>`).join('') || '<p class="pk-none">Nobody is ready yet.</p>'}</div>
        ${running ? '<p class="pk-none">A race is running. Wait for the next one!</p>' : amIn ? `<button class="acct-big" id="pkGo" data-say="Start the race">Start the race!</button><button class="acct-small alt" id="pkOut">Leave</button>` : `<button class="acct-big" id="pkIn2" data-say="Join the race">Join the race!</button><button class="acct-small alt" id="pkNo">Not now</button>`}`;
      const q = s => lobbyEl.querySelector(s);
      if (q('#pkIn2')) q('#pkIn2').onclick = () => { N.set(`${base}/race/j/${me.uid}`, Object.assign({ n: me.name }, look())); A.sfx('pop'); Voice.say('You joined! Wait for friends, then press start.') };
      if (q('#pkNo')) q('#pkNo').onclick = () => { lobbyOpen = false; lobbyDismissT = w.time + 5; renderLobby() };
      if (q('#pkOut')) q('#pkOut').onclick = () => { N.remove(`${base}/race/j/${me.uid}`); lobbyOpen = false; lobbyDismissT = w.time + 5 };
      if (q('#pkGo')) q('#pkGo').onclick = () => {
        N.txn(`${base}/race`, cur => {
          if (cur && cur.state === 'run' && N.now() < (cur.t0 || 0) + 40000) return undefined;
          const j = (cur && cur.j) || {}; const lanes = Object.entries(j).slice(0, 4).map(([u, v]) => ({ u, n: v.n, pk: v.pk, o: v.o || {} }));
          if (!lanes.some(l => l.u === me.uid)) lanes.unshift(Object.assign({ u: me.uid, n: me.name }, look()));
          const used = new Set(lanes.map(l => l.pk)), bots = Object.keys(PONIES).filter(k => !used.has(k));
          while (lanes.length < 4) { const pk = bots.shift() || 'buttercup'; lanes.push({ bot: 1, n: PONIES[pk].name, pk, o: {} }) }
          return { state: 'run', t0: N.now() + 4500, seed: Math.floor(Math.random() * 1e9), lanes, by: me.uid };
        });
      };
    }
    let lobbyDismissT = 0;

    // ---------- loop hooks ----------
    function update(dt, api) {
      if (!alive) return;
      sendPos(dt); K.gameScore.textContent = Math.floor(K.save.stars);
      players.forEach(p => { const ox = p.x, oy = p.y, q = sample(p); if (q) { if (Math.hypot(q.x - p.x, q.y - p.y) > 400) { p.x = q.x; p.y = q.y } else { const f = Math.min(1, dt * 20); p.x += (q.x - p.x) * f; p.y += (q.y - p.y) * f } } const mv = Math.hypot(p.x - ox, p.y - oy) > .4; if (mv) p.step += dt; p.mv = mv || p.m; const lt = p.trail[p.trail.length - 1]; if (!lt || Math.hypot(p.x - lt.x, p.y - lt.y) > 6) { p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 120) p.trail.shift() } });
      // board
      const P = api.P;
      if (Math.hypot(P.x - BOARD.x, P.y - BOARD.y) < 110 && w.time > lastBoardT && !missionPick) { if (!M || M.done || M.fail || N.now() - (M.t0 || 0) > 20 * 60000) openMissionPicker(); else { lastBoardT = w.time + 6; Voice.say('A mission is already going! Help your friends.') } }
      if (missionPick && Math.hypot(P.x - BOARD.x, P.y - BOARD.y) > 260) closePicker();
      // race gate
      const g = inGate(P); if (g && !lobbyOpen && w.time > lobbyDismissT) { lobbyOpen = true; A.sfx('pop'); Voice.say('Horse race! Join the race, then press start!'); renderLobby() } else if (!g && lobbyOpen && Math.hypot(P.x - GATE.x, P.y - GATE.y) > 300) { lobbyOpen = false; renderLobby() }
      missionTick(api);
      if (M && M.k === 'stars' && !M.done) renderTimeOnly();
    }
    let lastProg = '';
    function renderTimeOnly() { const sig = JSON.stringify(M.items) + (M.g || 0); if (sig !== lastProg) { lastProg = sig; renderMission() } }
    const dk = () => M && M.k ? JSON.stringify(M.items) + (M.g || 0) : '';
    let lastDk = '';
    function drawUnder(cx, api) {
      const s = dk(); if (s !== lastDk) { lastDk = s; renderMission() }
      if (!M || M.done || M.fail) return; const now = N.now(); if (now < M.t0) return;
      if (M.k === 'gates') items().forEach(i => { const next = +i.k === (M.g || 0), done = +i.k < (M.g || 0); drawGate(cx, i.x, i.y, api.time, next, done, +i.k + 1) });
    }
    function drawOver(cx, api) {
      const now = N.now(), t = api.time;
      if (M && !M.done && !M.fail && now >= M.t0) {
        items().forEach(i => {
          if (M.k === 'apples' && !i.by) drawApple(cx, i.x, i.y, t, +i.k);
          if (M.k === 'stars' && !i.by && now > M.t0 + i.s && now < M.t0 + i.s + 10000) { const age = (now - M.t0 - i.s) / 1000, fall = Math.max(0, 1 - age * 2.2); const y = i.y - 30 - fall * 400; cx.save(); cx.globalAlpha = age > 8.5 ? .5 + .5 * Math.sin(t * 20) : 1; wShadow(cx, i.x, i.y, 18 * (1 - fall), 6, .2); drawStar(cx, i.x, y, 22, t * 2); cx.restore() }
          if (M.k === 'ducks') { let x = i.x, y = i.y, flip = false; const ownerTrail = i.by === me.uid ? w.hist : i.by && players.get(i.by) ? players.get(i.by).trail : null;
            if (i.home) { const n = +i.k; x = MAMA.x - 70 + (n % 3) * 44; y = MAMA.y + 40 + Math.floor(n / 3) * 30 }
            else if (i.by) { const tr0 = ownerTrail || []; const mineList = items().filter(j => j.by === i.by && !j.home), idx = mineList.findIndex(j => j.k === i.k); const op = i.by === me.uid ? w.P : players.get(i.by); let tp = tr0[Math.max(0, tr0.length - 1 - (idx + 1) * 9)]; if (!tp || (op && Math.hypot(tp.x - op.x, tp.y - op.y) > 60 + idx * 70)) tp = op ? { x: op.x - (op.face || op.f || 1) * (70 + idx * 42), y: op.y + 14 } : null; if (tp) { x = tp.x; y = tp.y + 10; flip = op ? op.x < tp.x : false } }
            drawCritter(cx, '🐥', x, y, 46, flip, t + +i.k) }
        });
      }
      players.forEach(p => drawRemoteTags(cx, p, t));
      drawTags(cx, w.P.x, w.P.y, me.name, my, t, true);
    }
    // remote ponies are y-sorted entities
    const remoteEnt = uid => ({ get x() { const p = players.get(uid); return p ? p.x : -1e4 }, get y() { const p = players.get(uid); return p ? p.y : -1e4 }, get hidden() { return !players.has(uid) }, draw: (cx, api) => { const p = players.get(uid); if (p) drawRemote(cx, p, api.time) } });
    const entFor = new Set();
    const ensureEnts = setInterval(() => { players.forEach((p, uid) => { if (!entFor.has(uid)) { entFor.add(uid); w.ents.push(remoteEnt(uid)) } }) }, 200);
    function drawRemote(cx, p, t) {
      const img = ponySprite(p.pk || 'buttercup', p.o || {}), h = 128 * 295 / 360;
      if (p.s) { const bob = Math.sin(t * 4) * 3, wl = p.y + 2; cx.save(); cx.beginPath(); cx.rect(p.x - 170, wl - 420, 340, 420); cx.clip(); drawPony(cx, img, p.x, p.y + h * .4 + bob, 128, p.f < 0); cx.restore(); cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(p.x, wl, 54, 13, 0, 0, 7); cx.stroke(); return }
      const bob = p.mv ? Math.abs(Math.sin(p.step * 12)) * 5 : 0; wShadow(cx, p.x, p.y, 46, 12, .25); drawPony(cx, img, p.x, p.y - bob, 128, p.f < 0, p.mv ? Math.sin(p.step * 12) * .03 : 0);
    }
    function drawRemoteTags(cx, p, t) { drawTags(cx, p.x, p.y, p.n, { e: p.e, chat: p.chat, mic: p.mic }, t, false) }
    function drawTags(cx, x, y, name, st, t, mine) {
      const now = N.now(), top = y - 128;
      cx.font = '1000 20px system-ui,sans-serif'; const tw = cx.measureText(name).width + (st.mic ? 26 : 0);
      cx.fillStyle = mine ? 'rgba(242,104,159,.92)' : 'rgba(76,155,232,.92)'; rrect(cx, x - tw / 2 - 10, top - 16, tw + 20, 30, 15); cx.fill();
      hudText(cx, (st.mic ? '🎤 ' : '') + name, x, top, 18, '#fff', 'rgba(0,0,0,.25)');
      if (st.e && now - st.e.t < 2600) { const a = (now - st.e.t) / 2600, yy = top - 34 - a * 30; K.wBubble(cx, x, yy, 70, (bx, by) => K.wEmoji(cx, st.e.k, bx + 35, by + 42, 34)) }
      else if (st.chat && now - st.chat.t < 6000) { cx.font = '900 18px system-ui,sans-serif'; const m = st.chat.m.length > 28 ? st.chat.m.slice(0, 27) + '…' : st.chat.m, bw = Math.max(70, cx.measureText(m).width + 28); K.wBubble(cx, x, top - 24, bw, (bx, by, bh) => { cx.fillStyle = '#5d4854'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(m, bx + bw / 2, by + bh / 2) }) }
    }

    // ---------- voice chat (WebRTC, audio only) ----------
    const voice = makeVoice(N, me, base, players, on => { my.mic = on ? 1 : 0; N.update(myPath, { mic: my.mic }).catch(() => { }); $h('#pkMic').classList.toggle('on', on); renderPeople() });

    // ---------- race ----------
    function startRace(r) {
      w.paused = true; hud.classList.add('hidden'); K.gameArea.classList.add('pk-racing'); if (lobbyEl) { lobbyEl.remove(); lobbyEl = null } closePicker();
      raceView = makeRace(r, N, me, base, () => { raceView = null; w.paused = false; K.gameArea.classList.remove('pk-racing'); hud.classList.remove('hidden'); lobbyOpen = false; lobbyDismissT = w.time + 6; renderLobby(); A.setScene('ride') });
      N.remove(`${base}/race/j/${me.uid}`).catch(() => { });
    }

    if (N.mode === 'local') window.__park = { w, players, voice, get M() { return M }, get R() { return R }, get race() { return raceView } };
    // ---------- leave ----------
    K.setCleanup(() => {
      alive = false; clearInterval(ensureEnts); clearTimeout(mergeT); K.gameArea.classList.remove('pk-racing'); offs.forEach(f => { try { f() } catch (e) { } });
      voice.close(); if (raceView) raceView.destroy();
      N.dcCancel(myPath).catch(() => { }); N.remove(myPath).catch(() => { }); N.remove(`${base}/race/j/${me.uid}`).catch(() => { });
      O.setPark(null); w.destroy(); K.persist();
    });
  }

  // ======================================================================= drawings
  function drawFountain(cx, o, api) {
    const { x, y } = o, t = api.time; wShadow(cx, x, y + 6, 100, 26, .2);
    cx.fillStyle = '#cfc6d8'; cx.strokeStyle = '#7d6f8a'; cx.lineWidth = 5; cx.beginPath(); cx.ellipse(x, y - 10, 92, 40, 0, 0, 7); cx.fill(); cx.stroke();
    cx.fillStyle = '#7fd3f2'; cx.beginPath(); cx.ellipse(x, y - 16, 76, 30, 0, 0, 7); cx.fill();
    cx.fillStyle = '#e8e0ef'; cx.fillRect(x - 12, y - 80, 24, 64); cx.strokeRect(x - 12, y - 80, 24, 64); cx.beginPath(); cx.ellipse(x, y - 82, 38, 14, 0, 0, 7); cx.fill(); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineWidth = 4; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + t * .5, ex = x + Math.cos(a) * 54, ey = y - 16 + Math.sin(a) * 20; cx.beginPath(); cx.moveTo(x, y - 96); cx.quadraticCurveTo((x + ex) / 2, y - 150 - Math.sin(t * 6 + i) * 6, ex, ey); cx.stroke() }
    cx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 5; i++) { cx.beginPath(); cx.arc(x + Math.sin(t * 3 + i * 2) * 40, y - 16 + Math.cos(t * 2 + i) * 12, 3, 0, 7); cx.fill() }
  }
  function drawBoard(cx, o, api) {
    const { x, y } = o, t = api.time; wShadow(cx, x, y + 2, 70, 14);
    cx.fillStyle = '#8a5a3a'; cx.fillRect(x - 56, y - 120, 12, 120); cx.fillRect(x + 44, y - 120, 12, 120);
    cx.fillStyle = '#c88a55'; cx.strokeStyle = '#6b3f24'; cx.lineWidth = 5; rrect(cx, x - 74, y - 170, 148, 96, 12); cx.fill(); cx.stroke();
    cx.fillStyle = '#fff6df'; rrect(cx, x - 64, y - 160, 128, 76, 8); cx.fill();
    ['🍎', '🐥', '🌟', '🌈'].forEach((e, i) => K.wEmoji(cx, e, x - 30 + (i % 2) * 60, y - 126 + Math.floor(i / 2) * 36 + Math.sin(t * 3 + i) * 2, 28));
    cx.fillStyle = '#ffcf3f'; cx.strokeStyle = '#8a5a22'; cx.lineWidth = 3; starPath(cx, x, y - 178, 16, t); cx.fill(); cx.stroke();
  }
  function drawAppleTree(cx, o) { DRAW.tree(cx, o); const { x, y } = o; [[-22, -100], [18, -86], [-40, -70], [30, -64], [2, -118], [-6, -76]].forEach(([dx, dy]) => { cx.fillStyle = '#ff4f4f'; cx.strokeStyle = '#8a2a2a'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x + dx, y + dy, 7, 0, 7); cx.fill(); cx.stroke() }) }
  function drawApple(cx, x, y, t, i) { const b = Math.sin(t * 3 + i) * 3; wShadow(cx, x, y, 16, 5, .2); cx.save(); cx.globalAlpha = .3 + .2 * Math.sin(t * 4 + i); cx.fillStyle = '#fff6b0'; cx.beginPath(); cx.arc(x, y - 20 + b, 26, 0, 7); cx.fill(); cx.restore(); cx.fillStyle = '#ff4f4f'; cx.strokeStyle = '#7a2424'; cx.lineWidth = 3; cx.beginPath(); cx.arc(x - 6, y - 18 + b, 13, 0, 7); cx.arc(x + 6, y - 18 + b, 13, 0, 7); cx.fill(); cx.stroke(); cx.strokeStyle = '#6b3f24'; cx.beginPath(); cx.moveTo(x, y - 30 + b); cx.lineTo(x + 2, y - 40 + b); cx.stroke(); cx.fillStyle = '#6abf5a'; cx.beginPath(); cx.ellipse(x + 9, y - 38 + b, 8, 4, -.4, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.6)'; cx.beginPath(); cx.arc(x - 10, y - 24 + b, 4, 0, 7); cx.fill() }
  function drawGate(cx, x, y, t, next, done, n) {
    const cols = ['#ff6b6b', '#ffb34e', '#ffe14e', '#6fd17a', '#6ab8ff', '#b88bff']; cx.save(); cx.globalAlpha = done ? .35 : 1;
    if (next) { cx.globalAlpha = .3 + .2 * Math.sin(t * 5); cx.fillStyle = '#fff6b0'; cx.beginPath(); cx.ellipse(x, y, 110, 34, 0, 0, 7); cx.fill(); cx.globalAlpha = 1 }
    cols.forEach((c, i) => { cx.strokeStyle = c; cx.lineWidth = 9; cx.beginPath(); cx.arc(x, y, 96 - i * 9, Math.PI, 0); cx.stroke() });
    cx.restore(); if (!done) hudText(cx, String(n), x, y - 120, 30, next ? '#fff' : '#ddd');
  }
  function drawWhiteRail(cx, o) { const r = o.rect; cx.fillStyle = '#ffffff'; cx.strokeStyle = '#9aa0a8'; cx.lineWidth = 2; if (r[2] - r[0] > r[3] - r[1]) { for (let x = r[0]; x <= r[2]; x += 60) { cx.fillRect(x - 4, r[1] - 26, 8, 34); cx.strokeRect(x - 4, r[1] - 26, 8, 34) } cx.fillRect(r[0], r[1] - 22, r[2] - r[0], 7); cx.fillRect(r[0], r[1] - 8, r[2] - r[0], 7) } else { for (let y = r[1]; y <= r[3]; y += 60) { cx.fillRect(r[0] - 2, y - 30, 10, 34) } cx.fillRect(r[0], r[1] - 20, 8, r[3] - r[1]) } }
  function drawRaceSign(cx, o, api) { const { x, y } = o; wShadow(cx, x, y, 30, 8); cx.fillStyle = '#8a5a3a'; cx.fillRect(x - 5, y - 90, 10, 90); cx.fillStyle = '#fff'; cx.strokeStyle = '#5d4854'; cx.lineWidth = 4; rrect(cx, x - 64, y - 140, 128, 56, 12); cx.fill(); cx.stroke(); K.wEmoji(cx, '🏁', x - 34, y - 100, 30); hudText(cx, 'RACE', x + 20, y - 112, 24, '#ff5a8a', '#fff'); }

  // ======================================================================= horse race
  function makeRace(r, N, me, base, onExit) {
    const L = 5200, GY = 392, lanes = r.lanes, myLane = lanes.findIndex(l => l.u === me.uid), rng = mulberry(r.seed);
    const hurdles = []; for (let d = 900; d < L - 500; d += 520 + Math.floor(rng() * 260)) hurdles.push(d);
    const shoes = []; for (let d = 700; d < L - 400; d += 900 + Math.floor(rng() * 500)) shoes.push(d);
    // bots: precompute distance every 1/30 s
    const bots = lanes.map((l, i) => {
      if (!l.bot) return null; const br = mulberry(r.seed + i * 977), base = 330 + br() * 80; const tl = [0]; let d = 0, v = 0, stun = 0, t = 0, hi = 0, fin = null;
      while (t < 45) { const dt = 1 / 30; t += dt; const tv = base * (1 + .07 * Math.sin(t * (1.3 + br()))); if (stun > 0) { stun -= dt; v *= .9 } else v += (tv - v) * Math.min(1, dt * 2.2); if (hi < hurdles.length && d >= hurdles[hi]) { if (br() < .22) { stun = .5; v *= .4 } hi++ } d += v * dt; tl.push(d); if (fin == null && d >= L) fin = t * 1000 }
      return { tl, fin: fin ?? 60000 };
    });
    const st = K.sideStage(), cx = st.cx;
    const ui = document.createElement('div'); ui.className = 'race-ui';
    ui.innerHTML = `<button class="race-jump" aria-label="Jump">⬆<small>JUMP</small></button><div class="race-tip">Tap tap tap to gallop!</div>`;
    K.gameArea.appendChild(ui); setTimeout(() => { const tp = ui.querySelector('.race-tip'); if (tp) tp.remove() }, r.t0 - N.now() + 5000);
    const me0 = { d: 0, v: 0, h: 0, vy: 0, stun: 0, fin: null, step: 0, boost: 0 }; let hi = 0, si = 0, done = false, stopped = false, raf, last = performance.now(), parts = [], cheer = .3, resultShown = false, lastSend = 0, goSaid = false, tSaid = -1;
    const remote = new Map(); const fins = {};
    const offs = [];
    offs.push(N.onChild(`${base}/race/pos`, { added: (u, v) => remote.set(u, Object.assign({ at: performance.now() }, v)), changed: (u, v) => remote.set(u, Object.assign({ at: performance.now() }, v)) }));
    offs.push(N.on(`${base}/race/fin`, v => Object.assign(fins, v || {})));
    const now = () => N.now() - r.t0;
    const gallop = () => { if (now() < 0 || me0.fin != null) return; if (me0.stun > 0) return; me0.v = Math.min(560, me0.v + 72); me0.step += .25; A.sfx('clop', 90) };
    const jump = () => { if (now() < 0 || me0.fin != null) return; if (me0.h > 0) return; me0.vy = 760; me0.h = .01; A.sfx('jump') };
    const pd = e => { e.preventDefault(); gallop() };
    st.cv.addEventListener('pointerdown', pd);
    const jb = ui.querySelector('.race-jump'); jb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); jump() });
    const kd = e => { if (e.repeat) return; if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); jump() } else if (e.key === 'ArrowRight' || e.key === 'Enter' || /^[a-z]$/i.test(e.key)) { e.preventDefault(); gallop() } };
    window.addEventListener('keydown', kd);
    A.setScene('rodeo'); Voice.say('Tap tap tap to gallop! Press jump for the fences!');
    const laneD = i => { const l = lanes[i]; if (i === myLane) return me0.d; if (l.bot) { const b = bots[i], k = Math.max(0, Math.min(b.tl.length - 1, Math.floor(now() / 1000 * 30))); return now() < 0 ? 0 : b.tl[k] } const p = remote.get(l.u); if (!p) return 0; if (fins[l.u]) return Math.max(L, p.d); return Math.min(L, p.d + (p.v || 0) * Math.min(.4, (performance.now() - p.at) / 1000)) };
    const laneH = i => { if (i === myLane) return me0.h; const l = lanes[i]; if (l.bot) { const d = laneD(i); let h = 0; hurdles.forEach(hx => { const k = (d - (hx - 110)) / 220; if (k > 0 && k < 1) h = Math.sin(k * Math.PI) * 110 }); return h } const p = remote.get(l.u); return p ? p.h || 0 : 0 };
    function update(dt) {
      const t = now();
      if (t < 0) { const n = Math.ceil(-t / 1000); if (n !== tSaid && n <= 3) { tSaid = n; A.sfx('pop'); Voice.say(String(n)) } return }
      if (!goSaid) { goSaid = true; A.sfx('whoosh'); Voice.say('Go!'); cheer = 1 }
      if (me0.fin == null) {
        if (me0.stun > 0) me0.stun -= dt;
        me0.v = Math.max(0, me0.v - me0.v * .85 * dt - 30 * dt);
        if (me0.boost > 0) { me0.boost -= dt; me0.v = Math.max(me0.v, 600) }
        if (me0.h > 0) { me0.vy -= 2400 * dt; me0.h += me0.vy * dt; if (me0.h <= 0) { me0.h = 0; me0.vy = 0; A.sfx('clop') } }
        me0.d += me0.v * dt; me0.step += me0.v * dt / 260;
        if (hi < hurdles.length && me0.d >= hurdles[hi]) { if (me0.h < 40) { me0.stun = .45; me0.v *= .5; A.sfx('bump'); cheer = .2 } else { A.sfx('cheer'); cheer = .9 } hi++ }
        if (si < shoes.length && me0.d >= shoes[si]) { me0.boost = 1.1; A.sfx('shiny'); si++ }
        if (me0.d >= L) { me0.fin = t; N.set(`${base}/race/fin/${me.uid}`, Math.round(t)).catch(() => { }); A.sfx('cheer'); A.fanfare(); Voice.say('You finished!') }
      }
      const pn = performance.now(); if (pn - lastSend > 125) { lastSend = pn; N.set(`${base}/race/pos/${me.uid}`, { d: Math.round(me0.d), v: Math.round(me0.v), h: Math.round(me0.h) }).catch(() => { }) }
      cheer = Math.max(.25, cheer - dt * .4);
      // results: when every human is in (or time is up)
      const humans = lanes.filter(l => !l.bot), allIn = humans.every(l => l.u === me.uid ? me0.fin != null : fins[l.u] != null);
      if (!resultShown && me0.fin != null && (allIn || t > (me0.fin + 12000))) { resultShown = true; setTimeout(showResults, 900) }
      if (!resultShown && t > 60000) { resultShown = true; showResults() }
    }
    function showResults() {
      const res = lanes.map((l, i) => ({ l, i, t: i === myLane ? (me0.fin ?? 1e9 - me0.d) : l.bot ? bots[i].fin : (fins[l.u] ?? 1e9 - laneD(i)) })).sort((a, b) => a.t - b.t);
      const place = res.findIndex(x => x.i === myLane), prize = [12, 9, 7, 5][place] || 4, g = K.earn(prize); K.persist(); K.gameScore.textContent = Math.floor(K.save.stars);
      const words = ['first', 'second', 'third', 'fourth'][place];
      Voice.say(`You came in ${words}! ${g ? 'You got ' + g + ' stars!' : 'Your star jar is full today.'}`);
      if (place === 0) A.fanfare();
      const el = document.createElement('div'); el.className = 'game-over';
      el.innerHTML = `<div class="result-card race-res"><h2>${place === 0 ? '🏆 You won!' : 'Great race!'}</h2><div class="podium">${res.map((x, k) => `<div class="pod ${x.i === myLane ? 'me' : ''}"><span>${['🥇', '🥈', '🥉', '🎀'][k]}</span><img src="${(PONIES[x.l.pk] || PONIES.buttercup).file}" alt=""><b>${esc(x.l.n)}</b><small>${x.t < 1e8 ? (x.t / 1000).toFixed(1) + 's' : 'still riding 🏇'}</small></div>`).join('')}</div><p><strong>${g ? '+' + g + ' stars' : 'Star jar full today ✓'}</strong></p><div class="btn-row"><button type="button">Back to the park</button></div></div>`;
      K.gameArea.appendChild(el); el.querySelector('button').onclick = () => { el.remove(); destroy(); onExit() };
    }
    const LANE_Y = i => GY + 22 + i * 46, LANE_S = i => .72 + i * .08;
    function draw(dt) {
      const VW = st.VW, VH = st.VH, t = now() / 1000, cam = me0.d - VW * .3;
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#9fdc86'; cx.fillRect(0, 0, st.cv.width, st.cv.height); st.begin();
      // sky + hills
      const sky = cx.createLinearGradient(0, 0, 0, GY - 120); sky.addColorStop(0, '#86cdf5'); sky.addColorStop(1, '#e8f7ff'); cx.fillStyle = sky; cx.fillRect(0, 0, VW, GY - 60);
      for (let k = 0; k < 2; k++) { cx.fillStyle = k ? '#8fd46e' : '#b6e39a'; cx.beginPath(); cx.moveTo(0, GY - 60); for (let x = 0; x <= VW + 20; x += 20) cx.lineTo(x, GY - 150 + k * 50 + Math.sin((x + cam * (.1 + k * .15)) * .006 + k) * 30); cx.lineTo(VW, GY - 60); cx.fill() }
      cx.fillStyle = '#fff3a6'; cx.beginPath(); cx.arc(VW - 90, 80, 44, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.92)'; for (let k = 0; k < 5; k++) { const x = ((k * 260 - cam * .05 - t * 8) % (VW + 300) + VW + 300) % (VW + 300) - 150, y = 60 + (k % 3) * 55; [[0, 0, 34], [30, -12, 28], [58, 0, 30], [28, 10, 30]].forEach(([dx, dy, r]) => { cx.beginPath(); cx.arc(x + dx, y + dy, r, 0, 7); cx.fill() }) }
      // crowd stand
      const off = ((cam * .5) % 400 + 400) % 400; for (let x = -off; x < VW; x += 400) { cx.fillStyle = '#d65a4a'; rrect(cx, x + 20, GY - 150, 250, 80, 10); cx.fill(); for (let j = 0; j < 9; j++) K.crowdPerson(cx, x + 40 + j * 26, GY - 120 + (j % 2) * 18, { c: ['#ff6b6b', '#6ab8ff', '#ffd24e', '#b88bff', '#6fd17a'][j % 5], s: ['#f6cda6', '#c88c5c', '#ffe3cc'][j % 3], h: ['#3b2a20', '#e8c06a', '#6b4226'][j % 3], p: j }, cheer, t) }
      // track
      cx.fillStyle = '#e2bd84'; cx.fillRect(0, GY - 60, VW, VH - GY + 60); cx.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 5; i++) cx.fillRect(0, LANE_Y(i) - 22 + (i ? 0 : -6), VW, 3);
      cx.fillStyle = '#fff'; const fo = ((cam) % 120 + 120) % 120; for (let x = -fo; x < VW; x += 120) { cx.fillRect(x, GY - 96, 8, 40) } cx.fillRect(0, GY - 92, VW, 7); cx.fillRect(0, GY - 76, VW, 7);
      // distance markers, start + finish
      const fx = L - cam; if (fx > -40 && fx < VW + 40) { for (let i = 0; i < 12; i++) { cx.fillStyle = i % 2 ? '#222' : '#fff'; cx.fillRect(fx, GY - 60 + i * 16, 14, 16); cx.fillStyle = i % 2 ? '#fff' : '#222'; cx.fillRect(fx + 14, GY - 60 + i * 16, 14, 16) } K.wEmoji(cx, '🏁', fx + 14, GY - 100, 50) }
      // hurdles + golden horseshoes
      hurdles.forEach(hx => { const x = hx - cam; if (x < -60 || x > VW + 60) return; for (let i = 0; i < 4; i++) { const y = LANE_Y(i), s = LANE_S(i); cx.fillStyle = '#fff'; cx.fillRect(x - 24 * s, y - 44 * s, 6 * s, 44 * s); cx.fillRect(x + 18 * s, y - 44 * s, 6 * s, 44 * s); cx.fillStyle = i % 2 ? '#ff6b6b' : '#6ab8ff'; cx.fillRect(x - 26 * s, y - 40 * s, 52 * s, 9 * s) } });
      shoes.forEach((sx, k) => { const x = sx - cam; if (x < -40 || x > VW + 40 || (k < si)) return; const y = LANE_Y(myLane) - 30 + Math.sin(t * 4 + k) * 5; cx.save(); cx.globalAlpha = .4; cx.fillStyle = '#fff3a6'; cx.beginPath(); cx.arc(x, y, 26, 0, 7); cx.fill(); cx.restore(); cx.strokeStyle = '#d99a1e'; cx.lineWidth = 9; cx.lineCap = 'round'; cx.beginPath(); cx.arc(x, y, 14, Math.PI * .15, Math.PI * .85, true); cx.stroke(); cx.strokeStyle = '#ffd24e'; cx.lineWidth = 5; cx.stroke() });
      // ponies back to front
      for (let i = 0; i < lanes.length; i++) {
        const l = lanes[i], d = laneD(i), x = d - cam, y = LANE_Y(i), s = LANE_S(i), h = laneH(i), img = ponySprite(l.pk || 'buttercup', l.o || {});
        const moving = now() > 0 && (i === myLane ? me0.v > 20 && me0.fin == null : d < L); const ph = i === myLane ? me0.step : d / 260;
        wShadow(cx, x, y, 44 * s, 10 * s, .25); const bob = moving && h <= 0 ? Math.abs(Math.sin(ph * 6)) * 6 : 0;
        drawPony(cx, img, x, y - bob - h * s, 150 * s, false, moving ? (h > 0 ? -.12 : Math.sin(ph * 6) * .05) : 0);
        cx.font = '1000 16px system-ui'; const tw = cx.measureText(l.n).width; cx.fillStyle = i === myLane ? 'rgba(242,104,159,.92)' : l.bot ? 'rgba(140,120,130,.8)' : 'rgba(76,155,232,.92)'; rrect(cx, x - tw / 2 - 8, y - 160 * s - h * s - 14, tw + 16, 26, 13); cx.fill(); hudText(cx, l.n, x, y - 160 * s - h * s, 15, '#fff', 'rgba(0,0,0,.2)');
        if (i === myLane && me0.boost > 0) for (let k = 0; k < 2; k++) parts.push({ x: x - 60 + rnd(-10, 10), y: y - rnd(10, 80), vx: -rnd(60, 160), vy: rnd(-40, 10), life: .5, r: rnd(4, 8), c: ['#ffd24e', '#fff3a6'][k], rot: 0 });
      }
      K.drawParticles(cx, parts, dt, 0);
      // progress bar
      cx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0); const bw = Math.min(st.w - 40, 520), bx = (st.w - bw) / 2, by = 14;
      cx.fillStyle = 'rgba(255,255,255,.85)'; rrect(cx, bx, by, bw, 18, 9); cx.fill(); cx.fillStyle = '#222'; cx.fillRect(bx + bw - 10, by, 10, 18);
      lanes.forEach((l, i) => { const p = Math.min(1, laneD(i) / L); cx.fillStyle = i === myLane ? '#f2689f' : l.bot ? '#a99' : '#4c9be8'; cx.beginPath(); cx.arc(bx + 9 + p * (bw - 18), by + 9, i === myLane ? 11 : 8, 0, 7); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.stroke() });
      const tt = now(); if (tt < 0) { const n = Math.ceil(-tt / 1000); if (n <= 3) hudText(cx, String(n), st.w / 2, st.h * .38, 110, '#ffd24e') } else if (tt < 900) hudText(cx, 'GO!', st.w / 2, st.h * .38, 110, '#7bd36a');
      if (me0.stun > 0) hudText(cx, 'Oops! Jump the fences!', st.w / 2, 70, 26, '#ff6b6b');
      if (me0.fin != null && !resultShown) hudText(cx, 'Finished! ' + (me0.fin / 1000).toFixed(1) + 's', st.w / 2, 70, 30, '#ffd24e');
    }
    function loop(ts) { if (stopped) return; const dt = Math.min(.05, (ts - last) / 1000); last = ts; update(dt); draw(dt); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop);
    function destroy() { if (stopped) return; stopped = true; cancelAnimationFrame(raf); st.stop(); st.cv.remove(); ui.remove(); window.removeEventListener('keydown', kd); offs.forEach(f => f()); }
    return { destroy };
  }

  // ======================================================================= voice chat
  function makeVoice(N, me, base, players, onState) {
    const pcs = new Map(), audios = new Map(), ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
    let mic = null, on = false, closed = false;
    const send = (to, msg) => N.push(`${base}/rtc/${to}`, Object.assign({ f: me.uid }, msg)).catch(() => { });
    const unsub = N.onChild(`${base}/rtc/${me.uid}`, { added: (k, m) => { N.remove(`${base}/rtc/${me.uid}/${k}`).catch(() => { }); if (m && m.f) handle(m.f, m) } });
    function make(uid) {
      if (closed || pcs.has(uid) || typeof RTCPeerConnection === 'undefined') return pcs.get(uid);
      const pc = new RTCPeerConnection({ iceServers: ICE }), rec = { pc, q: [], remote: false };
      pcs.set(uid, rec);
      pc.onicecandidate = e => { if (e.candidate) send(uid, { ice: JSON.stringify(e.candidate.toJSON()) }) };
      pc.ontrack = e => { let a = audios.get(uid); if (!a) { a = new Audio(); a.autoplay = true; a.playsInline = true; audios.set(uid, a) } a.srcObject = e.streams[0] || new MediaStream([e.track]); a.play().catch(() => { }) };
      pc.onconnectionstatechange = () => { rec.state = pc.connectionState; if (pc.connectionState === 'failed') { drop(uid); setTimeout(() => peer(uid), 3000) } };
      return rec;
    }
    async function peer(uid) {
      if (closed || me.uid > uid) return; // the smaller id makes the offer
      const rec = make(uid); if (!rec || rec.offered) return; rec.offered = true;
      const tr = rec.pc.addTransceiver('audio', { direction: 'sendrecv' }); rec.tr = tr; if (mic) await tr.sender.replaceTrack(mic);
      const off = await rec.pc.createOffer(); await rec.pc.setLocalDescription(off); send(uid, { sdp: JSON.stringify(rec.pc.localDescription) });
    }
    async function handle(from, m) {
      if (closed) return;
      if (m.sdp) {
        const d = JSON.parse(m.sdp); let rec = pcs.get(from);
        if (d.type === 'offer') { if (rec && rec.offered) return; if (!rec) rec = make(from); if (!rec) return; await rec.pc.setRemoteDescription(d); rec.remote = true; const tr = rec.pc.getTransceivers()[0]; if (tr) { tr.direction = 'sendrecv'; rec.tr = tr; if (mic) await tr.sender.replaceTrack(mic) } const ans = await rec.pc.createAnswer(); await rec.pc.setLocalDescription(ans); send(from, { sdp: JSON.stringify(rec.pc.localDescription) }) }
        else if (d.type === 'answer' && rec) { await rec.pc.setRemoteDescription(d); rec.remote = true }
        if (rec) { for (const c of rec.q.splice(0)) await rec.pc.addIceCandidate(c).catch(() => { }) }
      } else if (m.ice) { const rec = pcs.get(from) || make(from); if (!rec) return; const c = JSON.parse(m.ice); if (rec.remote) rec.pc.addIceCandidate(c).catch(() => { }); else rec.q.push(c) }
    }
    function drop(uid) { const r = pcs.get(uid); if (r) { try { r.pc.close() } catch (e) { } pcs.delete(uid) } const a = audios.get(uid); if (a) { a.srcObject = null; audios.delete(uid) } }
    async function toggle() {
      if (on) { on = false; if (mic) { mic.stop(); mic = null } pcs.forEach(r => r.tr && r.tr.sender.replaceTrack(null)); onState(false); Voice.say('Microphone off.'); return }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        mic = s.getAudioTracks()[0]; on = true; for (const [, r] of pcs) if (r.tr) await r.tr.sender.replaceTrack(mic); onState(true); A.sfx('shiny');
        audios.forEach(a => a.play().catch(() => { }));
      } catch (e) { Voice.say('The microphone is not allowed. Ask a grown-up to turn it on.'); K.hint('Microphone blocked — allow it in the browser settings.', 4000) }
    }
    return { peer, drop, toggle, get on() { return on }, pcs, close() { closed = true; unsub(); if (mic) mic.stop(); [...pcs.keys()].forEach(drop) } };
  }
})();
