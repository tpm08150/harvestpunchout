/* ── Live matches ─────────────────────────────────────────────────────
   Two people, the same opponent, the same moment: whoever puts him away
   sooner wins. Each browser runs its own fight and says what is happening in
   it ten times a second, so nobody's connection can cost them a dodge, and the
   result goes by each player's own fight clock.

   Three parts: links (how two browsers talk), the door (how they find each
   other, through /api/match), and Duel (what they say). The first two are Harvest
   Out Run 2's, which is where they were tested against real networks being
   awkward; fix one there and fix it here.
   (This one looks again at who is on the fallback before it waits: with a single
   place, not doing that left the first few seconds of a match hanging.) Duel knows nothing about the network,
   so the tests can run a whole match without one.
   ───────────────────────────────────────────────────────────────────── */
import { goodSamples } from './replay.js';

export const VERSION = 1;                 // ⚠️ change it when the messages change
export const PLACES = 1;                  // guests in a room, the same as match.mjs
/** Who can be fought live: everybody with a board. */
export const CARD = ['wooten', 'mckiernan', 'faircloth', 'smith', 'nissen', 'morton', 'koan'];
const SILENT = 15e3;                      // nothing heard for this long: they're gone
const IDLE = 15 * 60e3;                   // an empty room closes itself
const now = () => performance.now();
const wait = ms => new Promise(r => setTimeout(r, ms));
const random = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

/* ── links ── send(m), close(), and you set .hear and .gone. */
class Link {
  hear = () => {}; gone = () => {}; dead = false;
  end() { if (this.dead) return; this.dead = true; this.gone(); }
}
/** Straight from browser to browser. */
class Direct extends Link {
  constructor(pc, ch) {
    super(); this.pc = pc; this.ch = ch; this.kind = 'direct';
    ch.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } this.hear(m); };
    ch.onclose = () => this.end(); pc.addEventListener('connectionstatechange', () => { if (/failed|closed/.test(pc.connectionState)) this.end(); });
  }
  send(m) { if (this.ch.readyState === 'open') try { this.ch.send(JSON.stringify(m)); } catch { /* closing */ } }
  close() { setTimeout(() => this.pc.close(), 300); this.end(); }     // let a goodbye out first
}
/** Through the mailboxes: everything not yet acknowledged goes in every time, so nothing is lost or repeated. */
export class Mail extends Link {
  out = []; base = 0; got = 0; kind = 'relay';
  send(m) { if (this.out.length > 900) return this.end(); this.out.push(m); }
  box() { return { ack: this.got, base: this.base, msgs: this.out }; }
  take(b) {
    if (!b || !Array.isArray(b.msgs)) return;
    while (this.base < b.ack && this.out.length) { this.out.shift(); this.base++; }
    b.msgs.forEach((m, i) => { if (b.base + i >= this.got) { this.got = b.base + i + 1; this.hear(m); } });
  }
  close() { this.end(); }
}

/* ── the door ─────────────────────────────────────────────────────── */
async function call(body) {
  const r = await fetch('/api/match', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(9000) });
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw Object.assign(new Error(d?.error || 'no answer'), { status: r.status }); return d;
}
// These two only ever tell a browser its own public address.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const gathered = pc => Promise.race([wait(2000), new Promise(r => { const f = () => pc.iceGatheringState === 'complete' && r(); pc.addEventListener('icegatheringstatechange', f); f(); })]);

/* ⚠️ On the fallback a match waits on these requests, so never on just one of them:
   past PATIENCE the next goes out anyway. Everything unacknowledged is in every
   one, and an answer older than one already read is thrown away. */
const PATIENCE = 700, PACE = 250;

/** Host a room. `welcome(link)` is called for everyone who gets in. */
export async function openDoor(welcome, closed) {
  const key = random(), { code } = await call({ op: 'open', key }), at = new Map(); let shut = false, busy = now(), wake = null;
  const leave = slot => { at.delete(slot); if (!shut) call({ op: 'free', code, key, slot }).catch(() => {}); };
  const admit = (slot, p, link) => { p.link = link; busy = now(); welcome(link); const was = link.gone; link.gone = () => { was(); if (at.get(slot) === p) leave(slot); }; };
  async function answer(slot, p, sdp) {
    const pc = p.pc = new RTCPeerConnection(ICE); pc.ondatachannel = e => { const ch = e.channel, go = () => { if (!p.link) admit(slot, p, new Direct(pc, ch)); }; if (ch.readyState === 'open') go(); else ch.onopen = go; };
    await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); p.down = { answer: pc.localDescription.sdp }; wake?.();
  }
  (async () => {
    let asked = 0, read = 0; while (!shut) {
      const downs = {}, relaying = () => [...at.values()].some(p => p.mail && !p.mail.dead);
      for (const [slot, p] of at) if (p.mail) downs[slot] = p.mail.box(); else if (p.down && !p.link) downs[slot] = p.down;
      const n = ++asked, ask = (async () => { try {
        const { ups } = await call({ op: 'doors', code, key, downs }); if (n < read || shut) return; read = n;
        for (const n in ups) {
          const slot = +n, u = ups[n]; let p = at.get(slot);
          if (!u) { if (p?.mail) p.mail.end(); continue; }
          if (!u.id) continue;                                    // still knocking
          if (p && p.id !== u.id) { at.delete(slot); p.link?.end(); p = null; }
          if (!p) { at.set(slot, p = { id: u.id }); if (u.offer && !u.mail) answer(slot, p, u.offer).catch(() => {}); }
          if (u.mail && !p.mail) { p.pc?.close(); p.mail = new Mail(); admit(slot, p, p.mail); }
          if (u.mail && at.get(slot) === p) p.mail.take(u.mail);
        }
      } catch (e) { if (!shut && (e.status === 404 || e.status === 403)) { shut = true; closed('gone'); } } })();
      await (relaying() ? Promise.race([ask, wait(PATIENCE)]) : ask); if (shut) break;
      if (at.size) busy = now(); else if (now() - busy > IDLE) { api.close(); closed('idle'); break; }
      await new Promise(r => { wake = r; setTimeout(r, relaying() ? PACE : [...at.values()].filter(p => p.link).length >= PLACES ? 5000 : 1300); });
    }
  })();
  const api = { code, close() { if (shut) return; shut = true; const last = {}; for (const [slot, p] of at) if (p.mail) last[slot] = p.mail.box(); (Object.keys(last).length ? call({ op: 'doors', code, key, downs: last }).then(() => wait(2500)) : wait(500)).then(() => call({ op: 'close', code, key })).catch(() => {}); } };
  return api;
}

/** Join a room by its code. Tries a direct connection, then the mailboxes. */
export async function knock(code, { relay = false } = {}) {
  const key = random(), id = key.slice(0, 10), { slot } = await call({ op: 'join', code, key }), swap = box => call({ op: 'box', code, slot, key, box });
  if (!relay && typeof RTCPeerConnection === 'function') {
    const pc = new RTCPeerConnection(ICE), ch = pc.createDataChannel('match'); let open = false, since = now(), told = false; const opened = new Promise(r => { ch.onopen = () => { open = true; r(); }; });
    try {
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); let box = { id, offer: pc.localDescription.sdp };
      while (!open && now() - since < (told ? 6000 : 16e3)) {
        const r = told ? null : await swap(box); box = undefined;
        if (r?.box?.answer) { told = true; since = now(); await pc.setRemoteDescription({ type: 'answer', sdp: r.box.answer }); }
        await Promise.race([opened, wait(told ? 6000 : 700)]);
      }
    } catch (e) { if (e.status === 404) { pc.close(); throw e; } }
    if (open) return new Direct(pc, ch);
    pc.close(); if (!told) throw new Error('the host isn\'t answering');
  }
  const m = new Mail(); let bad = 0, asked = 0, read = 0, gone = false;
  (async () => {
    for (let last = false; !last;) {
      last = m.dead; const n = ++asked;                           // once more after closing, to say goodbye
      const ask = swap({ id, mail: m.box() }).then(r => { bad = 0; if (n > read && !m.dead) { read = n; m.take(r.box); } }, e => { if (e.status === 404 || ++bad > 12) m.end(), gone = true; });
      await Promise.race([ask, wait(PATIENCE)]); if (gone) return; await wait(PACE);
    }
  })();
  return m;
}

/* ── the match ────────────────────────────────────────────────────── */
export const initials = s => String(s ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'AAA';
/* Everything that arrives came from somebody else's browser, so nothing is taken on trust. */
const goodP = m => int(m.i, 0, 6000) && goodSamples(m.d) && m.d.length <= 1200;
const goodEnd = m => typeof m.won === 'boolean' && Number.isFinite(m.t) && m.t > 0 && m.t < 900 && Number.isFinite(m.left) && m.left >= 0 && m.left <= 1;

export class Duel {
  /** hear(type, data): room, load, go, p, rest, end, left, closed. */
  constructor({ host, name, who, hear, clock = now }) {
    Object.assign(this, { host, hear, clock, who, name: initials(name), them: null, phase: 'lobby', heat: 0, link: null, offset: 0, trip: Infinity, over: false, mine: null, theirs: null });
    this.ready = new Set(); this.beat = setInterval(() => this.check(), 2000);
  }
  say(m) { this.link?.send(m); }

  /* host */
  add(link) {
    if (this.link) { link.close(); return; }
    this.link = link; link.last = this.clock(); link.hear = m => { link.last = this.clock(); this.fromGuest(m); };
    link.gone = () => { if (this.link === link) this.drop(); };
  }
  drop() {
    const l = this.link, name = this.them; this.link = null; this.them = null; if (l && !l.dead) l.close();
    if (this.over || !name) return; if (this.phase === 'load') this.go(); if (!this.theirs) this.gone = true; this.settle(); this.hear('left', { name }); this.hear('room');
  }
  share() { this.say({ k: 'room', name: this.name, who: this.who, phase: this.phase }); this.hear('room'); }
  fromGuest(m) {
    if (!m || this.over) return;
    if (m.k === 'ping') return this.say({ k: 'pong', a: m.a, b: this.clock() });
    if (m.k === 'bye') return this.drop();
    if (m.k === 'hi' && !this.them) { if (m.v !== VERSION) return this.say({ k: 'old' }); this.them = initials(m.name); return this.share(); }
    if (this.them) this.both(m);
  }
  pick(who) { if (this.host && this.phase === 'lobby' && CARD.includes(who)) { this.who = who; this.share(); } }
  start() {
    if (!this.host || !this.them || this.phase !== 'lobby') return false;
    this.heat++; this.phase = 'load'; this.fresh(); const m = { k: 'load', h: this.heat, who: this.who, seed: crypto.getRandomValues(new Uint32Array(1))[0] };
    this.say(m); this.hear('load', { who: m.who, seed: m.seed, name: this.them });
    const h = this.heat; this.slow = setTimeout(() => { if (this.heat === h && this.phase === 'load') this.go(); }, 12e3); return true;
  }
  /** Both start at the same moment on the host's clock. The fallback needs longer to pass it on. */
  go() { clearTimeout(this.slow); this.phase = 'fight'; const at = this.clock() + (this.link?.kind === 'relay' ? 3500 : 900); this.say({ k: 'go', h: this.heat, at }); this.hear('go', { at }); }

  /* guest */
  enter(link) {
    this.link = link; link.last = this.clock(); link.hear = m => { link.last = this.clock(); this.fromHost(m); }; link.gone = () => this.shut('lost');
    this.say({ k: 'hi', v: VERSION, name: this.name }); this.ping();
  }
  ping() { this.say({ k: 'ping', a: this.clock() }); }
  fromHost(m) {
    if (!m || this.over) return;
    if (m.k === 'pong' && Number.isFinite(m.a) && Number.isFinite(m.b)) { const n = this.clock(), trip = n - m.a; if (trip <= this.trip * 1.05) { this.trip = trip; this.offset = m.b - (m.a + n) / 2; } }
    if (m.k === 'old') return this.shut('old'); if (m.k === 'close') return this.shut('closed');
    if (m.k === 'room' && CARD.includes(m.who)) { this.them = initials(m.name); this.who = m.who; this.hear('room'); }
    if (m.k === 'load' && int(m.h, 1, 1e6) && CARD.includes(m.who) && int(m.seed, 0, 2 ** 32 - 1)) { this.heat = m.h; this.phase = 'load'; this.who = m.who; this.fresh(); this.hear('load', { who: m.who, seed: m.seed, name: this.them }); }
    if (m.k === 'go' && m.h === this.heat && Number.isFinite(m.at) && this.phase === 'load') { this.phase = 'fight'; this.hear('go', { at: m.at - this.offset }); }
    this.both(m);
  }

  /* both */
  fresh() { this.mine = this.theirs = null; this.gone = false; this.ready.clear(); }
  both(m) {
    if (m.h !== this.heat || !/load|fight/.test(this.phase)) return;
    if (m.k === 'loaded' && this.host) { this.ready.add('them'); this.meet(); }
    if (m.k === 'p' && goodP(m)) this.hear('p', { i: m.i, d: m.d });
    if (m.k === 'rest' && typeof m.on === 'boolean') this.hear('rest', { on: m.on });
    if (m.k === 'end' && !this.theirs && goodEnd(m)) { this.theirs = { t: m.t, won: m.won, left: m.left }; this.hear('end', this.theirs); this.settle(); }
  }
  meet() { if (this.phase === 'load' && this.ready.size === 2) this.go(); }
  /** Over when both are done, or the one still fighting has gone. */
  settle() { if (this.phase === 'fight' && this.mine && (this.theirs || this.gone)) { this.phase = 'lobby'; this.hear('room'); } }
  loaded() { if (this.host) { this.ready.add('me'); this.meet(); } else this.say({ k: 'loaded', h: this.heat }); }
  sample(i, d) { this.say({ k: 'p', h: this.heat, i, d }); }
  rest(on) { this.say({ k: 'rest', h: this.heat, on }); }
  end(r) { if (this.mine) return; this.mine = r; this.say({ k: 'end', h: this.heat, ...r }); this.settle(); }
  check() { const n = this.clock(), l = this.link; if (!l) return; if (!this.host) this.ping(); if (n - l.last > SILENT) { if (this.host) this.drop(); else this.shut('lost'); } }
  stop() { this.over = true; clearInterval(this.beat); clearTimeout(this.slow); }
  shut(why) { if (this.over) return; this.stop(); if (this.link && !this.link.dead) this.link.close(); this.hear('closed', { why }); }
  /** Leaving on purpose: say so, and don't tell ourselves about it. */
  leave() { if (this.over) return; this.stop(); if (this.link) { this.say({ k: this.host ? 'close' : 'bye' }); this.link.close(); } }
}
