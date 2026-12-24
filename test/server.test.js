import test from 'node:test';
import assert from 'node:assert/strict';
import { store, state } from './blobs.mjs';
const { default: match, PLACES } = await import('../netlify/functions/match.mjs');
const { default: scores } = await import('../netlify/functions/scores.mjs');
import * as live from '../js/live.js';

const ask = async body => { const r = await match(new Request('http://x/api/match', { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, ...await r.json() }; };
const K = n => String(n).repeat(32), post = async b => { const r = await scores(new Request('http://x/api/scores', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) })); return { status: r.status, body: await r.json() }; };
const get = async (q = '') => { const r = await scores(new Request('http://x/api/scores' + q)); return { status: r.status, body: await r.json() }; };
const run = s => Array.from({ length: s * 10 }, (_, i) => [0, 0, 1000 - i, 100]).flat();

test('a room takes one guest, passes notes both ways, and closes', async () => {
  assert.equal(PLACES, live.PLACES); const { code } = await ask({ op: 'open', key: K(0) }); assert.match(code, /^[A-Z]{4}$/);
  assert.equal((await ask({ op: 'join', code: code.toLowerCase(), key: K(1) })).slot, 1); assert.equal((await ask({ op: 'join', code, key: K(2) })).status, 409);
  await ask({ op: 'box', code, slot: 1, key: K(1), box: { id: 'g' } }); assert.deepEqual((await ask({ op: 'doors', code, key: K(0), downs: { 1: { answer: 'a' } } })).ups, { 1: { id: 'g' } }); assert.deepEqual((await ask({ op: 'box', code, slot: 1, key: K(1) })).box, { answer: 'a' });
  for (const op of ['doors', 'free', 'close']) assert.equal((await ask({ op, code, key: K(1), slot: 1 })).status, 403, op); assert.equal((await ask({ op: 'box', code, slot: 1, key: K(3), box: {} })).status, 404);
  assert.ok(![...store.values()].some(v => v.includes(K(0)) || v.includes(K(1))), 'keys are never stored');
  await ask({ op: 'close', code, key: K(0) }); assert.deepEqual([...store.keys()].filter(k => k.startsWith('live/')), []); assert.equal((await ask({ op: 'join', code, key: K(1) })).status, 404);
  for (const bad of [{ op: 'open' }, { op: 'nope', code: 'BCDF', key: K(0) }, null]) assert.ok((await ask(bad)).status >= 400);
});
test('a time brings its fight with it, and one person holds one place', async () => {
  store.clear(); store.set('p2-scores-v1', JSON.stringify([{ name: 'OLD', time: 50, who: 'koan', when: 1 }, { name: 'OLD', time: 51, who: 'koan', when: 1 }]));
  let r = await post({ name: 'kat', time: 40, who: 'koan', me: K('a'), run: run(40) }); assert.equal(r.status, 200); assert.equal(r.body[0].name, 'KAT'); assert.ok(r.body[0].ghost); assert.equal(r.body.length, 3, 'times from before are all still there');
  const id = r.body[0].id; assert.deepEqual((await get('?ghost=' + id)).body, run(40)); assert.equal((await get('?ghost=' + '0'.repeat(16))).status, 404); assert.equal((await get('?ghost=../x')).status, 404);
  assert.ok(![...store.values()].some(v => v.includes(K('a'))));
  r = await post({ name: 'KAT', time: 45, who: 'koan', me: K('a'), run: run(45) }); assert.equal(r.body.filter(e => e.name === 'KAT').length, 1); assert.equal(r.body[0].time, 40);
  r = await post({ name: 'KAT', time: 35, who: 'koan', me: K('a'), run: run(35) }); assert.equal(r.body[0].time, 35); assert.equal((await get('?ghost=' + id)).status, 404, 'the old fight is cleared away');
  r = await post({ name: 'FIB', time: 30, who: 'koan', me: K('b'), run: run(12) }); assert.equal(r.body[0].ghost, false, 'a fight that is not as long as it says is not kept');
  assert.equal((await post({ name: 'X', time: 30, who: 'robertson' })).status, 400); assert.equal((await post({ name: 'X', time: 1, who: 'koan' })).status, 400); assert.equal((await post('x'.repeat(250000))).status, 413); assert.equal((await post('{')).status, 400);
  assert.equal((await post({ name: 'CIR', time: 300, who: 'circuit', me: K('a') })).status, 200);
});
test('a board that cannot be read is never written over', async () => {
  const was = store.get('p2-scores-v1'); state.down = true; assert.equal((await post({ name: 'X', time: 30, who: 'koan' })).status, 503); assert.equal((await get()).status, 503); state.down = false; assert.equal(store.get('p2-scores-v1'), was);
});
test('on the fallback, one stuck request holds nobody up', async () => {
  const was = globalThis.fetch, wait = ms => new Promise(r => setTimeout(r, ms)); let stick = null, stuck = 0;
  globalThis.fetch = async (u, o) => { if (stick === JSON.parse(o.body).op) { stick = null; stuck++; await wait(4000); } return match(new Request('http://x' + u, { method: 'POST', body: o.body })); };
  let host = null; const heard = [], back = [], door = await live.openDoor(l => { host = l; l.hear = m => heard.push([m, performance.now()]); }, () => {}), guest = await live.knock(door.code, { relay: true }); guest.hear = m => back.push([m, performance.now()]);
  for (let i = 0; i < 40 && !host; i++) await wait(100); assert.ok(host, 'got in');
  const sent = []; for (let n = 0; n < 50; n++) { if (n === 10) stick = 'box'; if (n === 25) stick = 'doors'; sent.push(performance.now()); guest.send(n); host.send(n); await wait(100); } await wait(1500); globalThis.fetch = async () => new Response('{"error":"over"}', { status: 404 }); guest.close(); door.close();
  await wait(700); globalThis.fetch = was; assert.equal(stuck, 2);
  for (const [who, got] of [['host', heard], ['guest', back]]) { assert.deepEqual(got.map(e => e[0]), sent.map((_, i) => i), who + ': all of it, once, in order'); assert.ok(Math.max(...got.map(([n, t]) => t - sent[n])) < 2300); }
});
