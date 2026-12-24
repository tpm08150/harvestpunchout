/* ── Recordings of a fight ────────────────────────────────────────────
   Ten times a second of fight clock: what you were doing, how far into it,
   how much of him is left, and how much of you. Four whole numbers. That is
   enough to draw somebody fighting beside you, and it is what a ghost on the
   board is and what a live match sends.

   Nothing here touches the page, so the tests, the Netlify function's rules
   and the game all agree on it.
   ───────────────────────────────────────────────────────────────────── */
export const EVERY = 100;                 // ms of fight clock per sample
export const DOING = ['idle', 'dodgeL', 'dodgeR', 'block', 'hurt', 'faceL', 'faceR', 'bodyL', 'bodyR', 'star', 'down'];
const GETS_UP = 0.55, WHOLE = 1 + 2 * GETS_UP;   // he gets up twice, with this much each time

/** How much of him is left across all three knockdowns, 1 down to 0. */
export function leftOf(o) {
  const lives = Math.max(0, (o.state === 'down' ? 3 : 2) - o.downs);
  return Math.max(0, Math.min(1, (Math.max(0, o.hp) / o.max + lives * GETS_UP) / WHOLE));
}
/** Back the other way: which time up he is on, and how full his bar is. */
export function barOf(left) {
  const v = left * WHOLE;
  if (v > 2 * GETS_UP + 1e-3) return { downs: 0, bar: v - 2 * GETS_UP };
  if (v > GETS_UP + 1e-3) return { downs: 1, bar: v - GETS_UP };
  return v > 1e-3 ? { downs: 2, bar: v } : { downs: 3, bar: 0 };
}

export function sampleOf(f, blocking) {
  const y = f.you, hand = y.punch === 'R' ? 'R' : 'L';
  const doing = y.state === 'punch' ? y.aim + hand : y.state === 'dodge' ? 'dodge' + hand : y.state === 'idle' && blocking ? 'block' : y.state;
  return [Math.max(0, DOING.indexOf(doing)), Math.min(999, Math.max(0, Math.round(y.t / 10))), Math.round(leftOf(f.opp) * 1000), Math.max(0, Math.round(y.hp))];
}
/** Keep the recording level with the clock. */
export function record(f, blocking) {
  let s; while (f.clock >= f.rec.length / 4 * EVERY) f.rec.push(...(s = s || sampleOf(f, blocking)));
}
/** Where a recording has got to at `ms`. */
export function at(p, ms) {
  const n = p.length / 4; if (!n) return null;
  const i = Math.max(0, Math.min(n - 1, Math.floor(ms / EVERY))), k = i * 4;
  return { doing: DOING[p[k]] || 'idle', t: p[k + 1] * 10 + Math.max(0, ms - i * EVERY), left: p[k + 2] / 1000, hp: p[k + 3], end: ms >= n * EVERY };
}

const within = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi;
export const goodSamples = (d) => Array.isArray(d) && d.length % 4 === 0 && d.length <= 24000 &&
  d.every((v, i) => within(v, [DOING.length - 1, 999, 1000, 100][i % 4]));
/** A saved run has to be as long as the time it claims. */
export const goodRun = (d, seconds) => goodSamples(d) && d.length >= 4 && Math.abs(d.length / 4 - seconds * 1000 / EVERY) <= 5;

/** Who a ghost should be, if nobody chose: the next person up from you. */
export function nextUp(rows, mine) {
  const with_ = rows.filter((r) => r.ghost);
  if (!with_.length) return null;
  if (mine == null) return with_[with_.length - 1];
  return with_.filter((r) => r.time < mine).pop() || null;
}

/** Numbers that come out the same for everybody given the same seed. */
export function dice(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* ⚠️ One set each for the pause, the punch, the follow-up and the signature.
   With a single set, two people in a live match would be facing different
   fighters as soon as one of them landed something the other didn't. */
export const fightDice = (seed) => ({ gap: dice(seed), act: dice(seed ^ 0x51ED27), chain: dice(seed ^ 0x2F6E2B1), sig: dice(seed ^ 0x7A3C19D) });

/** Who won a live match: 1 is a, -1 is b, 0 is nobody. */
export function verdict(a, b) {
  if (a.won !== b.won) return a.won ? 1 : -1;
  const d = a.won ? b.t - a.t : b.left - a.left;
  return Math.abs(d) < 1e-6 ? 0 : d > 0 ? 1 : -1;
}
