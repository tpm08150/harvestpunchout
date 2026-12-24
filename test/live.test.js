import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, Mail, initials } from '../js/live.js';

let clock = 1000;
const pair = () => { const a = new Mail(), b = new Mail(); return { a, b, go: () => { const x = structuredClone(a.box()), y = structuredClone(b.box()); if (!b.dead) b.take(x); if (!a.dead) a.take(y); } }; };
function two() {
  const log = [], mk = (i, host) => new Duel({ host, name: 'P' + i, who: 'wooten', clock: () => clock + i * 7000, hear: (t, d) => log.push([i, t, d]) }), host = mk(0, true), pipes = [];
  const flush = () => { for (let k = 0; k < 6; k++) { clock += 10; pipes.forEach(p => p.go()); } };
  const join = i => { const p = pair(); pipes.push(p); host.add(p.a); const g = mk(i, false); g.enter(p.b); flush(); return g; };
  return { host, guest: join(1), join, flush, log, of: (i, t) => log.filter(e => e[0] === i && e[1] === t).map(e => e[2]), end(...g) { g.forEach(x => x.leave()); host.leave(); } };
}
const began = p => { assert.ok(p.host.start()); p.flush(); p.host.loaded(); p.guest.loaded(); p.flush(); };

test('a whole match: same opponent, same seed, same moment, one result', () => {
  const p = two(), { host, guest } = p; assert.equal(host.them, 'P1'); assert.equal(guest.them, 'P0');
  host.pick('koan'); guest.pick('smith'); host.pick('robertson'); p.flush(); assert.equal(guest.who, 'koan', 'only the host picks, and only from the card');
  assert.ok(!guest.start()); assert.ok(host.start()); p.flush(); const [a, b] = [p.of(0, 'load')[0], p.of(1, 'load')[0]]; assert.equal(a.seed, b.seed); assert.equal(b.who, 'koan'); assert.deepEqual([a.name, b.name], ['P1', 'P0']);
  host.loaded(); p.flush(); assert.equal(p.of(0, 'go').length, 0, 'waits for both'); guest.loaded(); p.flush(); assert.ok(Math.abs(p.of(0, 'go')[0].at - (p.of(1, 'go')[0].at - 7000)) <= 10, 'the same moment on different clocks');
  guest.sample(0, [5, 3, 900, 100]); host.rest(true); p.flush(); assert.deepEqual(p.of(0, 'p'), [{ i: 0, d: [5, 3, 900, 100] }]); assert.deepEqual(p.of(1, 'rest'), [{ on: true }]);
  guest.end({ t: 33.3, won: true, left: 0 }); p.flush(); assert.equal(host.phase, 'fight'); assert.equal(p.of(0, 'end')[0].t, 33.3); host.end({ t: 40, won: false, left: 0.3 }); p.flush(); assert.equal(host.phase, 'lobby'); assert.equal(guest.phase, 'lobby');
  host.pick('smith'); began(p); assert.equal(p.of(1, 'load')[1].who, 'smith', 'and again'); assert.notEqual(p.of(1, 'load')[1].seed, b.seed); p.end(guest);
});
test('leaving and vanishing never leave anybody stuck', () => {
  const p = two(); began(p); p.host.end({ t: 20, won: true, left: 0 }); p.guest.leave(); p.flush(); assert.equal(p.of(0, 'left')[0].name, 'P1'); assert.equal(p.host.phase, 'lobby'); assert.equal(p.host.them, null);
  p.guest = p.join(2); assert.equal(p.host.them, 'P2'); assert.ok(p.host.start()); p.flush(); p.host.loaded(); clock += 20000; p.host.check(); assert.equal(p.of(0, 'go').length, 2, 'it starts without them'); p.host.end({ t: 9, won: false, left: 0.9 }); assert.equal(p.host.phase, 'lobby', 'and still finishes');
  p.guest = p.join(3); began(p); p.host.leave(); p.flush(); assert.equal(p.of(3, 'closed')[0].why, 'closed'); p.end(p.guest);
});
test('nonsense, old copies and a third person are turned away', () => {
  const p = two(); began(p); const h = p.host.heat, n = p.log.length;
  for (const m of [null, 5, {}, { k: 'p', h, i: 0, d: ['x', 1, 1, 1] }, { k: 'p', h, i: -1, d: [1, 1, 1, 1] }, { k: 'p', h: 99, i: 0, d: [1, 1, 1, 1] }, { k: 'end', h, t: -4, won: true, left: 0 }, { k: 'end', h, t: 9, won: 'yes', left: 0 }, { k: 'rest', h, on: 'x' }, { k: 'room', who: 'nobody' }, { k: 'load', h: 5, who: 'koan', seed: 'x' }]) { p.guest.link.send(m); p.host.link.send(m); }
  p.flush(); assert.equal(p.log.length, n); assert.equal(initials('<b>"'), 'B'); const third = pair(); p.host.add(third.a); assert.ok(third.a.dead); assert.equal(p.host.them, 'P1'); p.guest.leave(); p.flush();
  const old = pair(); let told = null; p.host.add(old.a); old.b.hear = m => { told = m.k; }; old.b.send({ k: 'hi', v: 0, name: 'OLD' }); old.go(); old.go(); assert.equal(told, 'old'); assert.equal(p.host.them, null); p.end();
});
