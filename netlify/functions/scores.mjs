// Harvest Punch Out 2 — shared best times
//
// GET  /api/scores  -> every kept time as JSON
// POST /api/scores  -> body {name, time, who} ; returns the updated board
// GET  /api/scores?ghost=ID -> the fight behind a time, to box alongside
//
// A POST can carry the fight itself (`run`, see js/replay.js), kept in a blob of
// its own so the board stays small, and `me`: a random id the browser made up.
// One person holds one place per board, their best, so ten places are ten
// people. `me` is never sent back out, only a hash of it (`by`), or anybody
// could post as somebody else.
//
// Storage is Netlify Blobs, built into Netlify — no database, no API keys.
// The whole board lives in one JSON blob.
//
// Modelled on the Out Run lap-time board, and it keeps that board's two
// decisions, for the same reasons:
//
//   - **Lower is better.** How long you took to put them down. Sorting is
//     ascending and a "best" is a minimum.
//   - **Ten kept per opponent, not ten overall.** James Wooten telegraphs
//     everything and Josh Koan does not, so one combined board would be a
//     Wooten board and nobody would ever fight anyone else. A board each is
//     what makes the CEO worth attempting.
//
// `circuit` is one board more: the total time to put all eight away in one
// unbroken run, which is the only number that says you actually beat the game.
//
// Eight fights, seven boards. Adam Robertson opens the card and goes down to one
// punch, so a time against him measures nothing but how fast you found the key.
//
// Everything is validated here. The time is a number in a POST body, so anyone
// can curl a fake one; the bounds below stop a bad request corrupting the
// board or injecting anything, but they are not anti-cheat.

import { createHash, randomBytes } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { goodRun } from '../../js/replay.js';

// The sequel's own board. Signature moves, perfect dodges and the corner break
// all change how long a fight takes, so times from the first game would not be
// comparable. ⚠️ They are not gone: the first game's rows are still in this store
// under `scores-v3`, and nothing here reads or writes that key. Changing this
// one is also how you wipe the board.
const KEY = 'p2-scores-v1';
const PER_BOARD = 10;
const MAX_BODY = 200_000;                 // a ten minute fight is well under this
const ID = /^[a-f0-9]{16}$/;
const ghostKey = (id) => `ghost/${id}`;

// One entry per fighter with a board, in circuit order, plus the full run. Keep this list in
// step with ROSTER in index.html — an id that isn't here is filed under the
// first fighter rather than being dropped, so a typo shows up as a wrong board
// rather than as a score that silently vanished.
const FIGHTERS = ['wooten', 'mckiernan', 'faircloth', 'smith', 'nissen', 'morton', 'koan'];
const BOARDS = [...FIGHTERS, 'circuit'];

// A single fight can't legitimately be won inside six seconds, and anything
// past ten minutes is somebody who wandered off mid-round. The circuit is the
// sum of all eight, so it gets its own far wider window.
const BOUNDS = { fight: [6, 600], circuit: [60, 7200] };
const boundsFor = (who) => (who === 'circuit' ? BOUNDS.circuit : BOUNDS.fight);

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

/** Validate, then keep the fastest PER_BOARD for each board. */
const clean = (arr) => {
  const rows = (Array.isArray(arr) ? arr : [])
    .filter((e) => e && typeof e.time === 'number' && isFinite(e.time))
    .map((e) => {
      const who = BOARDS.includes(e.who) ? e.who : FIGHTERS[0];
      const [lo, hi] = boundsFor(who);
      return {
        // Three initials, cabinet style — the same as Soundcheck and Out Run.
        // Enforced here as well as in the page, because the page is not the
        // only thing that can POST.
        name: String(e.name ?? 'AAA').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'AAA',
        time: Math.round(Math.max(lo, Math.min(hi, e.time)) * 1000) / 1000,
        who,
        when: Number(e.when) || Date.now(),
        ...(ID.test(e.id) ? { id: e.id, ghost: !!e.ghost } : {}),
        ...(ID.test(e.by) ? { by: e.by } : {}),
      };
    })
    .sort((a, b) => a.time - b.time || a.when - b.when);

  const kept = [];
  for (const who of BOARDS) {
    // One place each. Times from before anybody had an id all stand.
    const held = new Set();
    kept.push(...rows.filter((r) => { if (r.who !== who) return false; if (r.by) { if (held.has(r.by)) return false; held.add(r.by); } return true; }).slice(0, PER_BOARD));
  }
  return kept;
};

export default async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('', { status: 204, headers: JSON_HEADERS });
  }

  let store;
  try {
    // ⚠️ `consistency: 'strong'`. The default is eventual, served from cache —
    // a score written and read a second later can come back missing, which is
    // exactly what happened on this board's first deploy and looked for all the
    // world like Blobs being broken. A leaderboard is read straight after it is
    // written, every single time, so eventual consistency is the wrong trade.
    store = getStore({ name: 'punchout', consistency: 'strong' });
  } catch (err) {
    // ⚠️ Answering [] here is what made a broken board indistinguishable from an
    // empty one: the page saw 200 with a valid array, called itself LIVE, and
    // threw every score away. A store we cannot reach is a 503, and the page
    // falls back to its browser-only board and says so.
    return new Response(JSON.stringify({ error: 'no blob store', detail: String(err && err.message || err) }),
      { status: 503, headers: JSON_HEADERS });
  }

  if (request.method === 'GET') {
    try {
      const want = new URL(request.url).searchParams.get('ghost');
      if (want != null) {
        const run = ID.test(want) ? await store.get(ghostKey(want), { type: 'json' }) : null;
        // A fight never changes once it is saved, so it only needs fetching once.
        return run ? new Response(JSON.stringify(run), { status: 200, headers: { ...JSON_HEADERS, 'Cache-Control': 'public, max-age=31536000, immutable' } })
          : new Response(JSON.stringify({ error: 'no such fight' }), { status: 404, headers: JSON_HEADERS });
      }
      const raw = await store.get(KEY, { type: 'json' });
      return new Response(JSON.stringify(clean(raw)), { status: 200, headers: JSON_HEADERS });
    } catch (err) {
      return new Response(JSON.stringify({ error: 'read failed', detail: String(err && err.message || err) }),
        { status: 503, headers: JSON_HEADERS });
    }
  }

  if (request.method === 'POST') {
    let entry;
    try {
      const raw = await request.text();
      if (raw.length > MAX_BODY) return new Response(JSON.stringify({ error: 'too big' }), { status: 413, headers: JSON_HEADERS });
      entry = JSON.parse(raw);
    } catch (err) {
      return new Response(JSON.stringify({ error: 'bad json' }), { status: 400, headers: JSON_HEADERS });
    }

    const who = BOARDS.includes(entry?.who) ? entry.who : null;
    if (!who) {
      return new Response(JSON.stringify({ error: 'bad opponent' }), { status: 400, headers: JSON_HEADERS });
    }

    const time = Number(entry?.time);
    const [lo, hi] = boundsFor(who);
    if (!isFinite(time) || time < lo || time > hi) {
      return new Response(JSON.stringify({ error: 'bad time' }), { status: 400, headers: JSON_HEADERS });
    }

    const id = randomBytes(8).toString('hex'), run = who !== 'circuit' && goodRun(entry.run, time) ? entry.run : null;
    const by = /^[a-f0-9]{32}$/.test(entry.me) ? createHash('sha256').update(entry.me).digest('hex').slice(0, 16) : undefined;
    const row = clean([{ name: entry?.name, time, who, when: Date.now(), id, by, ghost: !!run }])[0];

    // Read-modify-write, same caveat as the other two boards: two people
    // finishing in the same second could have one write clobber the other.
    // Fine at this scale, and Blobs exposes no compare-and-set to do better.
    let current = [];
    try {
      current = (await store.get(KEY, { type: 'json' })) || [];
    } catch (err) {
      // ⚠️ Not "carry on with an empty board": the write below would then wipe
      // every time there is. The page keeps the score in the browser instead.
      return new Response(JSON.stringify({ error: 'read failed' }), { status: 503, headers: JSON_HEADERS });
    }

    const next = clean([...(Array.isArray(current) ? current : []), row]), kept = new Set(next.map((r) => r.id));

    try {
      // The fight goes in before the board that points at it. If only the fight
      // can't be saved, the time still counts.
      if (run && kept.has(id)) try { await store.setJSON(ghostKey(id), run); } catch (err) { next.find((r) => r.id === id).ghost = false; }
      await store.setJSON(KEY, next);
    } catch (err) {
      return new Response(JSON.stringify({ error: 'write failed', detail: String(err && err.message || err) }),
        { status: 500, headers: JSON_HEADERS });
    }

    // Fights nobody can reach any more.
    await Promise.allSettled((Array.isArray(current) ? current : []).filter((r) => r.ghost && !kept.has(r.id)).map((r) => store.delete(ghostKey(r.id))));

    // Hand back the board we just computed rather than re-reading it. It is
    // identical to what was stored, it costs no second round trip, and it is
    // what the player needs to see their placing immediately.
    return new Response(JSON.stringify(next), { status: 200, headers: JSON_HEADERS });
  }

  return new Response(JSON.stringify({ error: 'method not allowed' }), { status: 405, headers: JSON_HEADERS });
};

export const config = { path: '/api/scores' };
