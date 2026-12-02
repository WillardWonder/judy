// Judy's Pony Pals — network layer.
// One small API (window.Net) over Firebase (Auth + Realtime Database).
// Players sign in with a name + 6-digit PIN; under the hood that is a Firebase
// email/password account whose "email" is made from the name (no real email is used).
// For local testing only, ?net=ws://127.0.0.1:PORT swaps in a tiny stand-in server.

const cfg = window.PONY_FIREBASE_CONFIG || null;
const qs = new URLSearchParams(location.search);
const devWS = qs.get('net');
const devOK = devWS && /^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(devWS);

export const nameKey = n => String(n || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
const emailFor = n => nameKey(n) + "@players.judysranch-259c9.firebaseapp.com";
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const err = (code, msg) => Object.assign(new Error(msg), { code });

function friendly(e) {
  const c = (e && e.code) || '';
  if (/email-already-in-use/.test(c)) return err('taken', 'That name is already taken. Try adding a number!');
  if (/user-not-found|wrong-password|invalid-credential|invalid-login/.test(c)) return err('nomatch', "That name and PIN don't match.");
  if (/too-many-requests/.test(c)) return err('slow', 'Too many tries. Wait a minute and try again.');
  if (/network/.test(c)) return err('offline', "Can't reach the internet right now.");
  return err(c || 'error', (e && e.message) || 'Something went wrong.');
}

// ---------------------------------------------------------------- Firebase adapter
async function firebaseAdapter() {
  const F = await import('./vendor/firebase.js');
  const app = F.initializeApp(cfg);
  const auth = F.getAuth(app);
  const db = F.getDatabase(app);
  if (qs.get('emu')) { // optional: test against local emulators
    try { F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectDatabaseEmulator(db, '127.0.0.1', 9000); } catch (e) {}
  }
  let offset = 0;
  F.onValue(F.ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  const R = p => F.ref(db, p);
  const user = u => u ? { uid: u.uid, name: u.displayName || '' } : null;
  return {
    mode: 'firebase',
    now: () => Date.now() + offset,
    onAuth: cb => F.onAuthStateChanged(auth, u => cb(user(u))),
    currentUser: () => user(auth.currentUser),
    async signUp(name, pin) {
      try { const c = await F.createUserWithEmailAndPassword(auth, emailFor(name), String(pin)); await F.updateProfile(c.user, { displayName: name }); return user(c.user); }
      catch (e) { throw friendly(e); }
    },
    async signIn(name, pin) {
      try { const c = await F.signInWithEmailAndPassword(auth, emailFor(name), String(pin)); return user(c.user); }
      catch (e) { throw friendly(e); }
    },
    signOut: () => F.signOut(auth),
    get: async p => (await F.get(R(p))).val(),
    set: (p, v) => F.set(R(p), v),
    update: (p, v) => F.update(R(p), v),
    remove: p => F.remove(R(p)),
    push: (p, v) => { const r = F.push(R(p)); return F.set(r, v).then(() => r.key); },
    newKey: p => F.push(R(p)).key,
    on: (p, cb) => F.onValue(R(p), s => cb(s.val()), () => cb(null)),
    onChild(p, h, opt = {}) {
      const q = opt.last ? F.query(R(p), F.limitToLast(opt.last)) : R(p), offs = [];
      if (h.added) offs.push(F.onChildAdded(q, s => h.added(s.key, s.val())));
      if (h.changed) offs.push(F.onChildChanged(q, s => h.changed(s.key, s.val())));
      if (h.removed) offs.push(F.onChildRemoved(q, s => h.removed(s.key, s.val())));
      return () => offs.forEach(f => f());
    },
    dcSet: (p, v) => F.onDisconnect(R(p)).set(v),
    dcRemove: p => F.onDisconnect(R(p)).remove(),
    dcCancel: p => F.onDisconnect(R(p)).cancel(),
    async txn(p, fn) { const r = await F.runTransaction(R(p), cur => { const v = fn(cur); return v === undefined ? undefined : v; }); return { committed: r.committed, value: r.snapshot.val() }; },
  };
}

// ---------------------------------------------------------------- local test adapter (stand-in server)
function wsAdapter(url) {
  let ws, seq = 0, offset = 0, authCb = [], me = null, open;
  const pend = new Map(), subs = new Map(), queue = [];
  const opened = new Promise(r => (open = r));
  function connect() {
    ws = new WebSocket(url);
    ws.onopen = () => { open(); queue.splice(0).forEach(m => ws.send(m)); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.hello) { offset = m.now - Date.now(); return; }
      if (m.ev) { const s = subs.get(m.sub); if (s) s(m); return; }
      const p = pend.get(m.id); if (p) { pend.delete(m.id); m.error ? p.rej(friendly({ code: m.error === 'taken' ? 'email-already-in-use' : m.error === 'nomatch' ? 'invalid-credential' : m.error })) : p.res(m.result); }
    };
  }
  connect();
  const send = msg => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); const s = JSON.stringify(Object.assign({ id }, msg)); ws.readyState === 1 ? ws.send(s) : queue.push(s); });
  const saved = () => { try { return JSON.parse(sessionStorage.getItem('fakeAuth') || localStorage.getItem('fakeAuth') || 'null'); } catch (e) { return null; } };
  const setMe = u => { me = u; localStorage.setItem('fakeAuth', JSON.stringify(u)); authCb.forEach(f => f(u)); if (u) send({ op: 'whoami', uid: u.uid }); };
  setTimeout(async () => { const s = saved(); if (s) { await opened; send({ op: 'whoami', uid: s.uid }); me = s; } authCb.forEach(f => f(me)); }, 30);
  const subscribe = (msg, fn) => { const sub = 's' + (++seq); subs.set(sub, fn); send(Object.assign({ op: 'sub', sub }, msg)); return () => { subs.delete(sub); send({ op: 'unsub', sub }); }; };
  return {
    mode: 'local',
    now: () => Date.now() + offset,
    onAuth: cb => { authCb.push(cb); return () => {}; },
    currentUser: () => me,
    async signUp(name, pin) { const u = await send({ op: 'signup', email: emailFor(name), pin: String(pin), name }); setMe(u); return u; },
    async signIn(name, pin) { const u = await send({ op: 'signin', email: emailFor(name), pin: String(pin) }); setMe(u); return u; },
    async signOut() { localStorage.removeItem('fakeAuth'); me = null; authCb.forEach(f => f(null)); },
    get: p => send({ op: 'get', path: p }),
    set: (p, v) => send({ op: 'set', path: p, value: v === undefined ? null : JSON.parse(JSON.stringify(v)) }),
    update: (p, v) => send({ op: 'update', path: p, value: JSON.parse(JSON.stringify(v)) }),
    remove: p => send({ op: 'set', path: p, value: null }),
    push: (p, v) => { const k = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); return send({ op: 'set', path: p + '/' + k, value: JSON.parse(JSON.stringify(v)) }).then(() => k); },
    newKey: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    on: (p, cb) => subscribe({ path: p, kind: 'value' }, m => cb(m.value)),
    onChild: (p, h, opt = {}) => subscribe({ path: p, kind: 'child', last: opt.last || 0 }, m => { const f = h[m.ev]; if (f) f(m.key, m.value); }),
    dcSet: (p, v) => send({ op: 'dc', path: p, value: v }),
    dcRemove: p => send({ op: 'dc', path: p, value: null }),
    dcCancel: p => send({ op: 'dccancel', path: p }),
    async txn(p, fn) {
      for (let i = 0; i < 20; i++) {
        const cur = await send({ op: 'get', path: p }); const nv = fn(cur === undefined ? null : cur);
        if (nv === undefined) return { committed: false, value: cur };
        const r = await send({ op: 'cas', path: p, expect: cur, value: nv });
        if (r.ok) return { committed: true, value: nv };
      }
      return { committed: false, value: null };
    },
  };
}

// ---------------------------------------------------------------- boot
const Net = { mode: 'off', ready: null, nameKey, cleanName };
Net.ready = (async () => {
  try {
    let impl = null;
    if (devOK) impl = wsAdapter(devWS);
    else if (cfg && cfg.apiKey && cfg.projectId) { if (!cfg.databaseURL) cfg.databaseURL = `https://${cfg.projectId}-default-rtdb.firebaseio.com`; impl = await firebaseAdapter(); }
    if (impl) Object.assign(Net, impl);
  } catch (e) { console.warn('Net offline', e); Net.mode = 'off'; }
  return Net;
})();
window.Net = Net;
window.dispatchEvent(new Event('net-script'));
