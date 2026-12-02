// Judy's Pony Pals — accounts (name + 6-digit PIN), cloud save, friends, presence and invites.
(() => {
  const K = window.PonyKit; if (!K) return;
  const OWNER = 'judysPonyPals_owner', RECENT = 'judysPonyPals_players';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let N = null, me = null, started = false, profile = {};
  const friends = new Map(); // uid -> {name, pk, o, st:{...}|null, offs:[]}
  const listeners = new Set();
  const O = window.PonyOnline = {
    mode: 'off',
    get me() { return me }, get net() { return N }, friends,
    onChange(f) { listeners.add(f); return () => listeners.delete(f) },
    saved, setPark, invite, openFriends, startPark: h => window.PonyPark && PonyPark.start(h),
  };
  const changed = () => { renderChip(); renderFriends(); listeners.forEach(f => { try { f() } catch (e) { console.warn(e) } }) };
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(Object.assign(new Error('timeout'), { code: 'offline' })), ms))]);
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || '[]') } catch (e) { return [] } };
  const remember = u => { const r = recent().filter(x => x.uid !== u.uid); r.unshift({ uid: u.uid, name: u.name, pk: K.save.current }); localStorage.setItem(RECENT, JSON.stringify(r.slice(0, 6))) };
  const forget = uid => localStorage.setItem(RECENT, JSON.stringify(recent().filter(x => x.uid !== uid)));
  const ponyImg = pk => (K.PONIES[pk] || K.PONIES.buttercup).file;

  // ------------------------------------------------------------ UI shell
  const shell = document.createElement('div'); shell.className = 'acct-scrim hidden'; shell.id = 'acct';
  shell.innerHTML = '<section class="acct-panel" role="dialog" aria-modal="true" aria-label="Sign in"><div class="acct-body"></div></section>';
  document.body.appendChild(shell);
  const body = shell.querySelector('.acct-body');
  const show = html => { body.innerHTML = html; shell.classList.remove('hidden') };
  const hide = () => shell.classList.add('hidden');
  const curtain = msg => show(`<div class="acct-wait"><img src="${ponyImg(K.save.current)}" alt=""><p>${esc(msg)}</p></div>`);

  // ------------------------------------------------------------ boot
  function whenNet() { return new Promise(r => { const go = () => window.Net.ready.then(r); window.Net ? go() : addEventListener('net-script', go, { once: true }) }) }
  whenNet().then(net => {
    if (net.mode === 'off') { O.mode = 'off'; addParkCard(); return }
    N = net; O.mode = net.mode; addParkCard(); addChip();
    curtain('Saddling up…');
    let first = true;
    N.onAuth(u => { if (!first) return; first = false; boot(u) });
  });

  async function boot(u) {
    if (!u) return showWho();
    me = u;
    const owner = localStorage.getItem(OWNER);
    let cloud;
    try { cloud = await withTimeout(N.get(`users/${u.uid}/save`), 8000) }
    catch (e) {
      if (owner === u.uid) return start(); // offline: keep playing on this device, sync later
      return show(`<h2>Can't reach the internet</h2><p class="acct-note">Ask a grown-up to check the Wi-Fi, then try again.</p><button class="acct-big" id="acRetry">Try again</button>`), $('#acRetry').onclick = () => boot(u);
    }
    if (owner !== u.uid) {
      if (cloud && cloud.json) return adopt(cloud.json, u.uid);
      const local = localStorage.getItem(K.KEY);
      if (local && !owner && hasProgress(local) && await askKeep(u.name)) { localStorage.setItem(OWNER, u.uid); K.save.t = 0; return start(true) }
      window.ppNoSave = true; localStorage.removeItem(K.KEY); localStorage.setItem(OWNER, u.uid); location.reload(); return;
    }
    if (cloud && cloud.json && (cloud.t || 0) > (K.save.t || 0) + 1000) return adopt(cloud.json, u.uid);
    start(!cloud || (K.save.t || 0) > (cloud.t || 0));
  }
  function hasProgress(json) { try { const s = JSON.parse(json); return (s.stars || 0) > 12 || (s.owned || []).length > 0 || Object.keys(s.games || {}).some(k => (s.games[k] || 0) > 0) } catch (e) { return false } }
  function adopt(json, uid) {
    const last = +sessionStorage.getItem('ppAdopted') || 0;
    if (Date.now() - last < 30000 && localStorage.getItem(OWNER) === uid) return start(false); // already pulled a moment ago: don't loop
    window.ppNoSave = true; sessionStorage.setItem('ppAdopted', Date.now()); localStorage.setItem(K.KEY, json); localStorage.setItem(OWNER, uid); location.reload()
  }

  async function start(uploadNow) {
    started = true; hide(); remember(me); changed();
    K.say(`Hi ${me.name}!`, '♥');
    if (uploadNow) upload(true);
    try { await ensureProfile(); await presence(); watchFriends(); watchInvites(); } catch (e) { console.warn('online start', e) }
    changed();
  }

  // ------------------------------------------------------------ save sync
  let upT = null, lastSig = '', lastUpT = 0;
  const sigOf = s => JSON.stringify(s, (k, v) => (k === 'last' || k === 't') ? undefined : v);
  function saved() { if (!started || !me) return; clearTimeout(upT); upT = setTimeout(() => upload(false), 2500) }
  function upload(force) {
    if (!me || !N) return; const sig = sigOf(K.save); if (!force && sig === lastSig) return; lastSig = sig;
    K.save.t = N.now(); lastUpT = K.save.t;
    try { localStorage.setItem(K.KEY, JSON.stringify(K.save)) } catch (e) { }
    N.set(`users/${me.uid}/save`, { json: JSON.stringify(K.save), t: K.save.t }).catch(e => console.warn('save failed', e));
    const pk = K.save.current, o = (K.save.outfits && K.save.outfits[pk]) || {};
    const np = { n: me.name, pk, o, code: profile.code || null };
    if (JSON.stringify(np) !== JSON.stringify({ n: profile.n, pk: profile.pk, o: profile.o, code: profile.code || null })) { Object.assign(profile, np); N.update(`profiles/${me.uid}`, np).catch(() => { }); writeStatus() }
  }
  // ------------------------------------------------------------ profile, code, presence
  async function ensureProfile() {
    profile = (await N.get(`profiles/${me.uid}`)) || {};
    if (!profile.code) {
      for (let i = 0; i < 12 && !profile.code; i++) {
        const c = Array.from({ length: 6 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
        const r = await N.txn(`codes/${c}`, cur => cur == null ? me.uid : undefined);
        if (r.committed) profile.code = c;
      }
    }
    Object.assign(profile, { n: me.name, pk: K.save.current, o: (K.save.outfits || {})[K.save.current] || {} });
    await N.set(`profiles/${me.uid}`, profile);
  }
  let statusRef = null, myPark = null;
  async function presence() {
    statusRef = `status/${me.uid}`;
    await N.dcRemove(statusRef);
    await writeStatus();
    setInterval(writeStatus, 45000);
  }
  function writeStatus() { return statusRef ? N.set(statusRef, { n: me.name, pk: K.save.current, o: (K.save.outfits || {})[K.save.current] || {}, park: myPark, t: N.now() }).catch(() => { }) : Promise.resolve() }
  function setPark(host) { myPark = host || null; writeStatus() }

  // ------------------------------------------------------------ friends
  function watchFriends() {
    N.on(`friends/${me.uid}`, val => {
      const ids = new Set(Object.keys(val || {}));
      for (const [id, f] of friends) if (!ids.has(id)) { f.offs.forEach(x => x()); friends.delete(id) }
      ids.forEach(id => {
        if (friends.has(id)) return;
        const f = { uid: id, name: '…', pk: 'buttercup', o: {}, st: null, offs: [] }; friends.set(id, f);
        N.get(`profiles/${id}`).then(p => { if (p) Object.assign(f, { name: p.n, pk: p.pk || 'buttercup', o: p.o || {} }); changed() });
        f.offs.push(N.on(`status/${id}`, st => { const wasOn = !!f.st; f.raw = st; f.st = fresh(st) ? st : null; if (st && st.n) f.name = st.n; if (st && st.pk) f.pk = st.pk; if (st && !wasOn && started && friendsLoaded) K.say(`${f.name} is here!`, '♥'); changed() }));
      });
      setTimeout(() => { friendsLoaded = true }, 1500);
      changed();
    });
  }
  let friendsLoaded = false;
  const fresh = st => !!(st && N && N.now() - (st.t || 0) < 130000);
  setInterval(() => { let ch = false; friends.forEach(f => { const v = fresh(f.raw) ? f.raw : null; if (!!v !== !!f.st) { f.st = v; ch = true } }); if (ch) changed() }, 20000);
  async function addFriend(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) throw new Error('Friend codes have 6 letters and numbers.');
    const fid = await N.get(`codes/${code}`);
    if (!fid) throw new Error("We couldn't find that code.");
    if (fid === me.uid) throw new Error("That's your own code!");
    await N.set(`friends/${me.uid}/${fid}`, true);
    await N.set(`friends/${fid}/${me.uid}`, true);
    const p = await N.get(`profiles/${fid}`);
    return (p && p.n) || 'your friend';
  }
  async function removeFriend(fid) { await N.remove(`friends/${fid}/${me.uid}`).catch(() => { }); await N.remove(`friends/${me.uid}/${fid}`) }
  function invite(fid) { if (!me) return; N.set(`invites/${fid}/${me.uid}`, { n: me.name, park: myPark || me.uid, t: N.now() }).catch(e => console.warn(e)) }
  function watchInvites() {
    N.onChild(`invites/${me.uid}`, {
      added(from, inv) {
        N.remove(`invites/${me.uid}/${from}`).catch(() => { });
        if (!inv || N.now() - (inv.t || 0) > 10 * 60000) return;
        inviteToast(inv.n, inv.park || from);
      }
    });
  }
  function inviteToast(name, park) {
    const t = document.createElement('div'); t.className = 'invite-toast';
    t.innerHTML = `<img src="${ponyImg((friends.get(park) || {}).pk || 'buttercup')}" alt=""><div><b>${esc(name)}</b> wants to play in Pony Park!</div><button class="acct-big go">Join</button><button class="acct-x" aria-label="No thanks">×</button>`;
    document.body.appendChild(t); K.PonyAudio.sfx('shiny');
    K.Voice.say(`${name} wants to play in Pony Park! Tap join!`);
    const kill = () => t.remove(); t.querySelector('.acct-x').onclick = kill; setTimeout(kill, 45000);
    t.querySelector('.go').onclick = () => { kill(); document.querySelectorAll('.scrim:not(.hidden)').forEach(s => s.classList.add('hidden')); O.startPark(park) };
  }

  // ------------------------------------------------------------ home screen chip + friends panel + park card
  function addChip() {
    const ta = document.querySelector('.top-actions'); if (!ta || $('#whoBtn')) return;
    const b = document.createElement('button'); b.className = 'who-btn card'; b.id = 'whoBtn'; b.setAttribute('aria-label', 'Friends');
    ta.insertBefore(b, ta.firstChild); b.onclick = openFriends; renderChip();
  }
  function renderChip() {
    const b = $('#whoBtn'); if (!b) return;
    const on = [...friends.values()].filter(f => f.st).length;
    b.innerHTML = `<span class="who-face">👫</span><span class="who-name">${me ? esc(me.name) : 'Friends'}</span>${on ? `<i class="who-dot">${on}</i>` : ''}`;
  }
  // Pony Park goes where friends already are: a park with the most friends in it, else your own.
  function bestPark() {
    const n = {}; friends.forEach(f => { if (f.st && f.st.park) n[f.st.park] = (n[f.st.park] || 0) + 1 });
    const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : me.uid;
  }
  O.bestPark = () => me ? bestPark() : null;
  function addParkCard() {
    const gc = document.querySelector('.game-cards'); if (!gc || gc.querySelector('[data-game="park"]')) return;
    const b = document.createElement('button'); b.className = 'game-card park-card'; b.dataset.game = 'park';
    b.innerHTML = `<svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="44" fill="#bfe8ff" stroke="#5d4854" stroke-width="5"/><path d="M14 70q41-22 82 0v8q-41 26-82 0Z" fill="#8fd46e" stroke="#5d4854" stroke-width="5" stroke-linejoin="round"/><circle cx="38" cy="50" r="11" fill="#ffd34e" stroke="#5d4854" stroke-width="4"/><circle cx="72" cy="50" r="11" fill="#ff9fc8" stroke="#5d4854" stroke-width="4"/><path d="M48 50h14" stroke="#5d4854" stroke-width="5" stroke-linecap="round"/><path d="m55 20 4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1Z" fill="#fff" stroke="#5d4854" stroke-width="3"/></svg><strong>Pony Park</strong><small>Play with friends! Explore, do missions together and race your horses.</small>`;
    gc.insertBefore(b, gc.firstChild);
    b.addEventListener('click', () => {
      document.getElementById('playModal').classList.add('hidden');
      if (O.mode === 'off') return K.goalMessage("Online play isn't set up yet. Ask a grown-up!");
      if (!me) return showWho();
      O.startPark(bestPark());
    });
  }
  let panel = null;
  function openFriends() {
    if (!me) return O.mode === 'off' ? null : showWho();
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'scrim hidden'; panel.id = 'friendsModal';
      panel.innerHTML = `<section class="panel friends-panel" role="dialog" aria-modal="true" aria-label="Friends"><div class="panel-head"><div class="panel-title">Friends</div><button class="close-btn" aria-label="Close">×</button></div><div class="fr-body"></div></section>`;
      document.body.appendChild(panel);
      panel.querySelector('.close-btn').onclick = () => panel.classList.add('hidden');
      panel.addEventListener('click', e => { if (e.target === panel) panel.classList.add('hidden') });
    }
    panel.classList.remove('hidden'); frMsg = ''; renderFriends();
    K.Voice.say('Your friends! Tap Pony Park to play together.');
  }
  let frMsg = '';
  function renderFriends() {
    if (!panel || panel.classList.contains('hidden')) return;
    const list = [...friends.values()].sort((a, b) => (!!b.st - !!a.st) || a.name.localeCompare(b.name));
    panel.querySelector('.fr-body').innerHTML = `
      <div class="fr-me"><img src="${ponyImg(K.save.current)}" alt=""><div><small>Playing as</small><b>${esc(me.name)}</b></div><button class="acct-small" id="frSwitch">Switch player</button></div>
      <button class="acct-big park-go" id="frPark">🎠 Go to Pony Park</button>
      <div class="fr-code"><small>My friend code</small><b id="frCode">${esc(profile.code || '······')}</b><small>Share it with a friend's grown-up</small></div>
      <div class="fr-add"><input id="frIn" maxlength="7" placeholder="Friend's code" autocomplete="off" autocapitalize="characters"><button class="acct-small" id="frAdd">Add</button></div>
      <p class="fr-msg" id="frMsg">${esc(frMsg)}</p>
      <div class="fr-list">${list.length ? list.map(f => `<div class="fr-row ${f.st ? 'on' : ''}" data-u="${esc(f.uid)}"><img src="${ponyImg(f.pk)}" alt=""><div class="fr-who"><b>${esc(f.name)}</b><small>${f.st ? (f.st.park ? 'In Pony Park' : 'Online') : 'Away'}</small></div>${f.st && f.st.park ? `<button class="acct-small go" data-join="${esc(f.st.park)}">Join</button>` : ''}${f.st ? `<button class="acct-small alt" data-inv="${esc(f.uid)}">Invite</button>` : ''}<button class="acct-x" data-rm="${esc(f.uid)}" aria-label="Remove friend">×</button></div>`).join('') : '<p class="fr-empty">No friends yet. Add a friend with their code!</p>'}</div>`;
    const b = panel.querySelector('.fr-body');
    b.querySelector('#frSwitch').onclick = switchPlayer;
    b.querySelector('#frPark').onclick = () => { panel.classList.add('hidden'); O.startPark(bestPark()) };
    b.querySelector('#frAdd').onclick = async () => { const m = b.querySelector('#frMsg'); try { m.textContent = 'Looking…'; const n = await addFriend(b.querySelector('#frIn').value); m.textContent = frMsg = `${n} is your friend now!`; K.Voice.say(`${n} is your friend now!`); K.PonyAudio.fanfare() } catch (e) { m.textContent = frMsg = e.message; K.Voice.say(e.message) } };
    b.querySelectorAll('[data-join]').forEach(x => x.onclick = () => { panel.classList.add('hidden'); O.startPark(x.dataset.join) });
    b.querySelectorAll('[data-inv]').forEach(x => x.onclick = () => { invite(x.dataset.inv); x.textContent = 'Sent!'; x.disabled = true; K.Voice.say('Invite sent!') });
    b.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { const f = friends.get(x.dataset.rm); if (confirmRow(x, `Remove ${f ? f.name : 'friend'}?`)) removeFriend(x.dataset.rm) });
  }
  function confirmRow(btn, q) { if (btn.dataset.sure) return true; btn.dataset.sure = 1; btn.textContent = '✓?'; btn.title = q; K.Voice.say(q + ' Tap again.'); setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = '×' } }, 3000); return false }
  async function switchPlayer() {
    K.persist(); upload(true);
    await new Promise(r => setTimeout(r, 600));
    if (statusRef) { await N.dcCancel(statusRef).catch(() => { }); await N.remove(statusRef).catch(() => { }) }
    window.ppNoSave = true; await N.signOut(); localStorage.removeItem(OWNER); localStorage.removeItem(K.KEY); location.reload();
  }

  // ------------------------------------------------------------ sign-in screens
  function showWho() {
    const r = recent();
    show(`<h2>Who's playing?</h2><div class="who-grid">${r.map(p => `<button class="who-card" data-n="${esc(p.name)}"><img src="${ponyImg(p.pk)}" alt=""><b>${esc(p.name)}</b></button>`).join('')}
      <button class="who-card add" id="acNew"><span>➕</span><b>New player</b></button><button class="who-card add" id="acOld"><span>🔑</span><b>${r.length ? 'Someone else' : 'I have a player'}</b></button></div>`);
    K.Voice.say(r.length ? "Who's playing? Tap your name!" : "Hi! Ask a grown-up to make your player.");
    body.querySelectorAll('[data-n]').forEach(b => b.onclick = () => showPin('in', b.dataset.n));
    $('#acNew').onclick = () => showName('new'); $('#acOld').onclick = () => showName('in');
  }
  function showName(mode) {
    show(`<button class="acct-back" aria-label="Back">‹</button><h2>${mode === 'new' ? 'New player' : 'Sign in'}</h2><p class="acct-note">${mode === 'new' ? 'Type a name for the new player (a grown-up can help).' : 'Type your player name.'}</p>
      <input class="acct-in" id="acName" maxlength="16" autocomplete="off" placeholder="Name"><p class="acct-err" id="acErr"></p><button class="acct-big" id="acNext">Next ➜</button>`);
    K.Voice.say(mode === 'new' ? 'What is your name?' : 'Type your player name.');
    body.querySelector('.acct-back').onclick = showWho;
    const inp = $('#acName'); setTimeout(() => inp.focus(), 50);
    const next = () => { const n = window.Net.cleanName(inp.value); if (window.Net.nameKey(n).length < 2) { $('#acErr').textContent = 'Names need at least 2 letters.'; return } showPin(mode, n) };
    $('#acNext').onclick = next; inp.onkeydown = e => { if (e.key === 'Enter') next() };
  }
  function showPin(mode, name, first) {
    const title = mode === 'new' ? (first ? 'Type it again!' : 'Pick a secret PIN') : `Hi ${esc(name)}!`;
    const note = mode === 'new' ? (first ? 'Same 6 numbers again.' : 'Choose 6 numbers to remember.') : 'Type your secret 6 numbers.';
    show(`<button class="acct-back" aria-label="Back">‹</button><h2>${title}</h2><p class="acct-note">${note}</p><div class="pin-dots">${'<i></i>'.repeat(6)}</div><p class="acct-err" id="acErr"></p>
      <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-d="${n}">${n}</button>`).join('')}<button data-d="del" aria-label="Delete">⌫</button><button data-d="0">0</button><span></span></div>`);
    K.Voice.say(mode === 'new' ? (first ? 'Type the same numbers again!' : 'Pick 6 secret numbers. Remember them!') : `Hi ${name}! Type your secret numbers.`);
    body.querySelector('.acct-back').onclick = () => mode === 'in' && recent().some(r => r.name === name) ? showWho() : showName(mode);
    let pin = '', busy = false;
    const dots = [...body.querySelectorAll('.pin-dots i')], errEl = $('#acErr');
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const fail = msg => { errEl.textContent = msg; K.Voice.say(msg); body.querySelector('.pin-dots').classList.add('shake'); setTimeout(() => body.querySelector('.pin-dots') && body.querySelector('.pin-dots').classList.remove('shake'), 500); pin = ''; paint(); busy = false };
    const press = async d => {
      if (busy) return; K.PonyAudio.sfx('pop');
      if (d === 'del') { pin = pin.slice(0, -1); return paint() }
      if (pin.length >= 6) return; pin += d; paint();
      if (pin.length < 6) return;
      busy = true;
      if (mode === 'new' && !first) return setTimeout(() => showPin('new', name, pin), 250);
      if (mode === 'new' && pin !== first) return fail("Those numbers didn't match. Try again!");
      errEl.textContent = '…';
      try {
        const u = mode === 'new' ? await withTimeout(N.signUp(name, pin), 15000) : await withTimeout(N.signIn(name, pin), 15000);
        curtain('Saddling up…'); boot(Object.assign({}, u, { name: u.name || name }));
      } catch (e) {
        if (mode === 'new' && e.code === 'taken') { errEl.textContent = e.message; K.Voice.say(e.message); setTimeout(() => showName('new'), 1800); return }
        fail(e.code === 'offline' ? "Can't reach the internet right now." : e.message || 'Try again!');
      }
    };
    body.querySelectorAll('.pin-pad [data-d]').forEach(b => b.onclick = () => press(b.dataset.d));
    const kd = e => { if (shell.classList.contains('hidden') || !body.querySelector('.pin-pad')) return removeEventListener('keydown', kd); if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del') };
    addEventListener('keydown', kd);
  }
  function askKeep(name) {
    return new Promise(res => {
      show(`<h2>Keep these ponies?</h2><div class="keep-row"><img src="${ponyImg(K.save.current)}" alt=""><b>★ ${Math.floor(K.save.stars)}</b></div><p class="acct-note">This device already has ponies, stars and outfits. Give them to <b>${esc(name)}</b>?</p>
        <div class="keep-btns"><button class="acct-big" id="acYes">✔ Yes, keep them</button><button class="acct-big alt" id="acNo">✖ Start fresh</button></div>`);
      K.Voice.say(`Do you want to keep these ponies and stars for ${name}?`);
      $('#acYes').onclick = () => res(true); $('#acNo').onclick = () => res(false);
    });
  }
  O.switchPlayer = switchPlayer; O.forget = forget;
})();
