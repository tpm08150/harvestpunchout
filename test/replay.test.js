import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { at, barOf, dice, fightDice, goodRun, goodSamples, leftOf, nextUp, record, verdict } from '../js/replay.js';
import { CARD } from '../js/live.js';
import { ENDING, FIGHTS, OPENING, SETS } from '../js/story.js';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const roster = [...page.slice(page.indexOf('const ROSTER = ['), page.indexOf('ROSTER.forEach(')).matchAll(/^    id:'(\w+)'/gm)].map(m => m[1]);
const fight = (o = {}, y = {}) => ({ clock: 0, rec: [], opp: { hp: 100, max: 100, downs: 0, state: 'idle', ...o }, you: { state: 'idle', t: 0, hp: 100, punch: null, ...y } });

test('how much of him is left only goes down, across all three knockdowns', () => {
  const v = [['idle', 100, 0], ['idle', 40, 0], ['down', 0, 1], ['idle', 55, 1], ['idle', 5, 1], ['down', 0, 2], ['idle', 55, 2], ['idle', 1, 2], ['down', 0, 3]].map(([state, hp, downs]) => leftOf({ state, hp, max: 100, downs }));
  assert.equal(v[0], 1); assert.equal(v.at(-1), 0); v.forEach((x, i) => assert.ok(!i || x <= v[i - 1] + 1e-9, i + ': ' + v)); assert.equal(v[2], v[3], 'getting up gives nothing back');
  assert.deepEqual(barOf(1), { downs: 0, bar: 1 }); assert.equal(barOf(v[4]).downs, 1); assert.ok(Math.abs(barOf(v[4]).bar - 0.05) < 1e-9); assert.deepEqual(barOf(0), { downs: 3, bar: 0 });
});
test('a fight records ten times a second and plays back what happened', () => {
  const f = fight(); while (f.clock < 5000) { f.clock += 16.7; const k = f.clock % 1000; f.you.state = k < 300 ? 'punch' : 'idle'; f.you.t = k < 300 ? k : 0; f.you.aim = 'body'; f.you.punch = 'R'; f.opp.hp = 100 - f.clock / 100; record(f, false); }
  assert.ok(goodSamples(f.rec)); assert.ok(goodRun(f.rec, f.clock / 1000)); assert.ok(!goodRun(f.rec, 9)); assert.ok(!goodRun(null, 5));
  const s = at(f.rec, 2150); assert.equal(s.doing, 'bodyR'); assert.ok(Math.abs(s.t - 150) < 30, s.t); assert.equal(at(f.rec, 2700).doing, 'idle'); assert.ok(at(f.rec, 9e9).end); assert.equal(at([], 5), null);
  for (const bad of [[1, 2, 3], [99, 0, 0, 0], [0, 0, 1001, 0], [0, 0, 0, 1.5], ['x', 0, 0, 0], 'no']) assert.ok(!goodSamples(bad));
});
test('two people with the same seed face the same punches, whatever else differs', () => {
  const a = fightDice(77), b = fightDice(77); for (let i = 0; i < 9; i++) b.chain(); b.sig(); b.gap();
  assert.deepEqual([1, 2, 3].map(() => a.act()), [1, 2, 3].map(() => b.act())); assert.notEqual(dice(1)(), dice(2)());
  const d = dice(5), v = Array.from({ length: 5000 }, d); assert.ok(v.every(x => x >= 0 && x < 1)); assert.ok(Math.abs(v.reduce((x, y) => x + y) / 5000 - 0.5) < 0.02);
});
test('who you fight beside, and who won', () => {
  const rows = [['A', 20, 1], ['B', 30, 1], ['C', 35, 0], ['D', 40, 1]].map(([name, time, ghost]) => ({ name, time, ghost: !!ghost }));
  assert.equal(nextUp(rows, null).name, 'D'); assert.equal(nextUp(rows, 38).name, 'B'); assert.equal(nextUp(rows, 25).name, 'A'); assert.equal(nextUp(rows, 10), null); assert.equal(nextUp([], 10), null);
  const w = t => ({ won: true, t, left: 0 }), l = left => ({ won: false, t: 60, left }); assert.equal(verdict(w(20), w(21)), 1); assert.equal(verdict(l(0.1), w(90)), -1); assert.equal(verdict(l(0.1), l(0.4)), 1); assert.equal(verdict(l(0.2), l(0.2)), 0);
});
test('the page, the board, live matches and the story agree on who is on the card', () => {
  assert.equal(roster.length, 8); assert.deepEqual(CARD, roster.slice(1)); assert.deepEqual(Object.keys(FIGHTS), roster);
  const board = readFileSync(new URL('../netlify/functions/scores.mjs', import.meta.url), 'utf8').match(/const FIGHTERS = \[(.*?)\]/)[1]; assert.deepEqual([...board.matchAll(/'(\w+)'/g)].map(m => m[1]), CARD);
  const people = [...roster, 'you'];
  for (const p of [...OPENING, ...ENDING, ...Object.values(FIGHTS).flatMap(f => [...f.before, ...f.after])]) {
    assert.ok(p.form !== undefined || SETS[p.set], JSON.stringify(p)); assert.ok(p.say || p.note); assert.ok((p.say || p.note).length <= 120, 'fits: ' + p.say);
    if (p.who) assert.ok(people.includes(p.who)); if (p.with) assert.ok(roster.includes(p.with)); assert.ok(!p.say || p.who);
  }
  for (const id of roster) { assert.ok(FIGHTS[id].before.length && FIGHTS[id].after.length && FIGHTS[id].taunt.length < 60); }
});
