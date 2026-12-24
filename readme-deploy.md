# Harvest Punch Out 2 — deploy

A Punch-Out-shaped fighter. Eight opponents in org-chart order — the lead
technician, three production managers, the warehouse, then CTO, COO, CEO. You cannot out-mash
anybody; you learn the wind-up and punish it.

Repo: **`tpm08150/harvestpunchout`** (https://github.com/tpm08150/harvestpunchout).
Set it up the same way as Soundcheck and Out Run: Netlify building from that repo. **Git, not drag-and-drop** — the function imports
`@netlify/blobs`, and a drag-and-drop deploy runs no `npm install`, so the
import crashes and the board silently falls back to browser-only. That has
already happened to Soundcheck once.

```
index.html          <- the fights, the drawing, the sound, the page
js/
  story.js          <- the story's words and rooms
  replay.js         <- recordings of a fight, and the dice (page and function)
  live.js           <- live matches: how two browsers find each other and talk
netlify.toml        <- publish dir, functions dir, API cache header
package.json        <- declares @netlify/blobs for the build
netlify/
  functions/
    scores.mjs      <- the board and its ghosts, routed to /api/scores
    match.mjs       <- where live matches meet, routed to /api/match
test/               <- npm test, and npm start for a local copy with a pretend store
```

The `netlify/functions/` nesting is the one thing that must not be flattened;
that path is how Netlify finds the function.

The Netlify site is **harvest-punchout**, so the game is at
`https://harvest-punchout.netlify.app`, and that is what the Hub's Arcade tab
points at. Repo `harvestpunchout`, site `harvest-punchout` — unlike Out Run,
whose repo and site names differ (`harvestoutrun` / `harvest-outrun`). If it gets a different name,
change the `url` in the `GAMES` array in `src/components/Game.jsx`.

## After deploying

Open `/api/scores`. `[]` means it works and nobody has fought yet. A 404 means
the function didn't deploy — check the folder nesting. A **503** means the
function is running but cannot reach Netlify Blobs, and the page will correctly
fall back to a browser-only board rather than pretending.

⚠️ **The store is opened with `consistency: 'strong'`.** Netlify Blobs defaults
to eventual consistency, served from cache — a score written and read back a
second later can come back missing. That happened on the first deploy of this
board and looked exactly like Blobs being broken, when the write had in fact
landed. A leaderboard is read immediately after it is written every single time,
so the default is the wrong trade here. Don't remove it.

In-game the board header tells you which backend you got:

| Header | Meaning |
| --- | --- |
| `BEST TIMES — LIVE` | The real shared board. What you want. |
| `BEST TIMES — THIS BROWSER ONLY` | No function reachable; times are local to that browser. |

## The eight

Order is the ladder, and it is `ROSTER` in `index.html` — reordering that array
reorders the card, and nothing else knows the sequence.

| # | Nickname | Who | What they do | Signature |
| --- | --- | --- | --- | --- |
| 1 | The Dimmer | Adam Robertson | One clean punch and he is asleep. | none, he never gets that far |
| 2 | Call Time | James Wooten | Telegraphs for 0.7s. One thing at a time. The tutorial. | **Last Call**: three jabs, each sooner than the last |
| 3 | Double Booked | Pete McKiernan | Throws in twos. | **Back to Back**: left hook, right hook, no gap |
| 4 | The Long Haul | Casey Faircloth | Body shots you cannot block. | **Road Case**: three body shots in a row |
| 5 | The Warehouse | Weston Smith | Slow, and it does not matter: the uppercut is 22 and unblockable. | **Forklift**: a squat. Hit the gold flash for two stars |
| 6 | The Firewall | Tyler Nissen | Guards 45% of the time and feints. | **Firewall**: heals behind a wall until four body shots break it |
| 7 | The Freight Train | Tyler Morton | Threes, and he gets *faster* below 40% health. | **Full Steam**: runs at you. A body shot on the gold flash drops him |
| 8 | The Headliner | Josh Koan | Everything above, quicker, plus an uppercut. | **Lights Out**: five punches in the dark |

Each one is an entry in `LOOKS` (the caricature) and a `fight` in `ROSTER` (the
behaviour), kept apart on purpose: changing somebody's hair should never change
how hard they hit.

**They are drawn, not photographed.** A photo of a colleague being punched is a
different thing entirely, and the drawn version is kinder. Photos were used only
to get the proportions right, and none is in this repo.

**Adam has no board.** He goes down in under a second, so a time against him
would only measure how fast somebody found the key. He still counts toward the
circuit, and `fight.glass` is the flag that does all of it.

## The card

The roster screen. Eight names in a list told you nothing about who you were
about to fight, so it now shows each one's face, what he does, and how you have
done against him.

- **Left**: his portrait, framed in his corner colour. It cycles from idle into
  his **wind-up** every few seconds — standing still tells you nothing about
  the one thing you actually have to read. Under it, nickname, name, title, and
  whether you have beaten him plus the board's best time against him.
- **Right**: a tale of the tape — SPEED, POWER, CHIN, GUARD out of five — then
  what he does in words, then his signature move and how to beat it.
- **Bottom**: all eight, with a green dot on the ones you have beaten.
  `◀ ▶` walks the card, or tap a face.

⚠️ **Everything on the right is derived from the fighter's own `fight` block**,
never typed in beside it. SPEED is read off his *shortest* tell, POWER off his
hardest move, CHIN off his health, GUARD off his guard chance; the "what he
does" lines come from which moves he actually has. A second, hand-written
description of a fighter is a second thing to keep in step, and it would start
lying the first time a tell was retuned. Add a move and the card describes it
with no other edit.

**You can look at all eight, including the ones you have not unlocked** — the
challenge here is execution, not information, and hiding the CEO's tape makes
the screen worse. A locked fighter shows everything and simply cannot be
selected: the bar says which fighter to beat first, and Enter, tap and the
punch buttons all refuse.

## The drawing

Everything pixelled goes through `Px`, an indexed buffer: a pixel holds a
*material* (skin, hair, glove…) and one of five *shades*, never a colour. The
palette is applied last. So a white hit flash, Morton's rally and Koan's blackout
are palette swaps, and nothing can produce a soft edge.

- `LOOKS` is who somebody is: skull outline, hair, beard, glasses, jewellery,
  shirt, build. `headArt` and `fighterArt` are the one routine that draws all of
  them, so a fix lands on everybody.
- `poseFor` turns a fight state into hand positions, a lean and an expression.
  The **shape** has to be readable before the colour is: a hook pulls out wide, a
  body shot sinks, an uppercut sinks and drops one hand.
- Each distinct pose is painted once, cached by its own description (`sprite`),
  and stamped from then on.

⚠️ **One sprite pixel is two canvas pixels (`PX`), everywhere, snapped to the
grid.** The first draft was at full resolution and Tyler's note was that it was
too detailed. Mixing pixel sizes, or letting a sprite land between two pixels, is
what makes pixel art look wrong. The canvas itself is 840×600 with the layout
done in 420×300, which only the lettering benefits from.

⚠️ **Eyes, noses and mouths are placed a pixel at a time**, not drawn as shapes.
A head is about twenty pixels wide in the ring and a smooth shape three pixels
wide is a smudge.

**Damage shows on the face**, which is how Punch-Out told you a fight was going: a
shiner, then a plaster, then sweat. No blood. It is cumulative across the fight
rather than a read of the health bar, because health resets on every knockdown.

They blink on their own clocks, so eight of them on one screen never blink
together.

### ?faces

`?faces` renders all eight against every expression plus a damaged pass, at the
size the ring draws them. Tuning a face by playing eight fights to reach it is
how faces end up untuned. Not linked from anywhere.

## How a fight works

Three rounds of 60 seconds. **There is no decision** — if the bell goes at the
end of round three you have lost. You need the knockout.

- **Yellow flash** — blockable. **Red flash** — you have to move; blocking does
  nothing. Punch-Out made you learn that from the animation alone; this gets
  three minutes of somebody's attention on a break, so it says so as well.
- **Gold flash** — hit him right then. Only in a lift or a charge, and it is
  worth waiting for.
- **Counter** — punch during their wind-up (the last 45% of it) for triple
  damage and a ★. Apart from tipping Weston's forklift and a slice of pizza,
  that is the only way to earn a star; they cannot be ground out by throwing
  more punches.
- **Dodge, then hit.** A dodged punch leaves them wide open for 0.7s at double
  damage. That is where the damage actually comes from, not from trading.
- **Perfect dodge.** Move inside the last 110ms (`P.perfect`) and it goes into
  slow motion, the opening lasts 1.05s and you get three hearts back.
- **Combos.** While he is open, swapping face and body adds 15% a swap, up to
  60%. Leaning on one button is worth the plain double.
- **Guard.** When their guard is up the face is unavailable and throwing at it
  costs three hearts. The body still gets through at half.
- **Hearts** are stamina, and they are what stops mashing. Throwing into a
  guard costs three times what landing one does, so the punishment for not
  waiting is being out of punches exactly when the opening arrives. At zero you
  cannot punch at all for 2.4 seconds.
- **Three knockdowns is a TKO**, both ways. When you go down, mash Body/Face to
  get up — the bar drains, so it is a real ask rather than a wait.

## Signature moves

One each, in `fight.sig`, and always announced: an arm goes up, the name goes
across the screen, and then it happens. They can take a third of your health, and
the deal is that you were told. The first comes at 6.5 seconds, or as soon as he
is under 60%, then every 11 to 16.

Every one has a right answer that leaves him worse off than if he had not tried
it. Dodge a whole scripted run and he is wide open for 1.5 seconds; a counter or a
star punch ends it on the spot.

`goldWindow()` is the one definition of the moment to hit, used by both the rules
and the flash, so the screen cannot say "now" when the rules disagree.

## Between rounds

Catering. Pick one with ◀, block or ▶, or tap it: **coffee** (stamina comes back
twice as fast next round), **gaff tape** (50 health back instead of 25) or
**pizza** (start the round with a star). Picking ends the break. The fight clock
is stopped during it, so reading the table does not cost a place on the board.

## Difficulty

Checked with a bot playing your side at three skill levels (2026-12-23, 60 to
100 fights each). A careful player wins the first six nearly every time in 20 to
50 seconds. An average one beats Morton about a quarter of the time and Koan
hardly ever; a good one beats Koan about seven times in ten. The signatures make
Morton slightly easier than he was without one and leave the rest within a second
or two.

## Pausing

It pauses itself when you switch away from the tab, and **any input brings it
back** — a click, a tap, a pad button or any key.

⚠️ That last part was a real bug, and it is worth not reintroducing. `G.paused`
could originally only be cleared by the `P` key, while `visibilitychange` set it
every time the tab was hidden mid-fight. So the sequence was: play a round,
switch tab, come back, click the game — and nothing happened, because the canvas
handler only advances menus (`G.screen !== 'fight'`) and the pad buttons feed an
update loop that pausing had gated off. It reads as a dead page rather than a
paused one, and it only bites on desktop because that is where the Hub embeds
the game in an iframe rather than opening a tab.

A live match never pauses; see below.

## The story

The shop coffee machine is dead and a new one takes eight signatures. The words
and the rooms are in `js/story.js`; each scene plays once per browser
(`harvest-punchout-2-story`), Skip or Escape gets past one, and **Replay the
story** starts it over. The page is public and the lines are in real people's
mouths, so keep them something they'd laugh at.

## Fighting beside somebody

Every win on the board carries a recording of the fight: ten samples a second of
fight clock, saying what the player was doing and how much of him was left. Pick
one on the card and they are there next to you, see-through, with a small panel
of how far they had got by now. It never touches your fight. Your own best is
kept in the browser too.

- A ghost only shows how that person did. The opponent's moves are fresh every
  time, or the top of the board could be learned by heart.
- One person holds one place per board, their best. "One person" is a random id
  their browser made up; times from before that all stand.
- A recording has to be as long as the time it claims, or the time is kept
  without it.

## Live matches

Two people, a four letter code, the same opponent throwing the same punches in
the same order, and one bell. Each browser runs its own fight, so a bad
connection can't cost anybody a dodge, and the result goes by each player's own
fight clock. A knockout beats none; two knockouts, the faster; none, whoever had
less of him left. Adam isn't on offer, for the reason he has no board.

- The two browsers talk to each other directly. `/api/match` only introduces
  them, unless a network won't allow it, when it passes the notes itself.
  `?relay` forces that, to test it.
- It never pauses, even in a hidden tab, or leaving the tab would be a way to
  stop and think.
- ⚠️ Change `VERSION` in `js/live.js` whenever the messages, or anything that
  decides what an opponent does, changes. Two versions would be fighting
  different people.
- ⚠️ `fightDice` keeps separate dice for the pause, the punch, the follow-up and
  the signature. Merge them and the two fights drift apart at the first punch.

`?debug` puts the insides on `window.punch`, for the tests that drive it.

## The boards

Ten per opponent (except Adam), plus a **circuit** board for the total time to put
all eight away in one run. One combined board would only ever be a Wooten board, the same
reasoning as Out Run's per-rig times.

⚠️ The first game never recorded one of these: it dropped the run every time the
card came back between fights. `G.run.at` is who the run is up to, and the run is
kept as long as that is who you fight next.

A circuit run only starts if you start at fight 1. Picking up mid-card is fine
and still sets per-opponent times, but it cannot produce a circuit time — and
the card screen says which of the two you are on. Time spent *losing* still
counts toward a circuit run, which is the honest way to price a retry.

Progress (who you have beaten) is kept in `localStorage`, so the ladder survives
a reload. Anybody who had progress in the first game keeps it, moved up by one
for Adam. The circuit run itself is not — quitting halfway voids that run.

## Sound

Generated from oscillators, nothing to fetch. There is a **♪ Music** button in
the header, remembered across visits, and **M** does the same thing; effects
stay on either way.

⚠️ **The page goes silent when it does not have focus.** `document.hidden` is
the obvious signal and it is not enough: it is **false** for a window sitting
behind another window, on a second monitor, or simply not the frontmost app —
which is exactly the state people describe as "it is playing in the
background". Hiding the tab was the only thing that ever stopped it. `blur`
suspends the whole `AudioContext` and `focus` resumes it (only if the page is
also not hidden, and not paused). If this window does not have focus, nobody is
playing it.

⚠️ The music scheduler's `setInterval` is cleared on suspend and restarted on
wake. Left running it keeps queueing notes against a clock that is not moving,
and it was a timer nothing ever cleared. Notes are queued onto the audio clock ~120ms early
by a lookahead scheduler, the same shape both other games use, because
`setInterval` is nowhere near accurate enough to place a note on a beat.

⚠️ The audio clock does not advance while suspended, so the scheduler is rebased
on resume. Without that it dumps every sixteenth it missed at once.

⚠️ **The crowd is a looping buffer with no natural end**, so it runs from the
first click to the end of the page's life unless something stops it. Ducking
gains is not enough — the whole `AudioContext` is **suspended** when the page is
hidden, on `pagehide`, and on pause, and the crowd is silenced on every screen
that is not a fight. This game sits in an iframe inside the Hub, so a tab left
open in the background humming crowd noise is a real thing that happened.
Verified: hidden → `suspended`, visible → `running`, `pagehide` → `suspended`.

## Names

Three initials, cabinet style, the same as the other two. Enforced in the page
and again in the function, since the page is not the only thing that can POST.

⚠️ It is a real focused `<input>`, never keys typed onto the canvas — on a phone
nothing else brings the keyboard up, so a top-ten score would have no way to be
signed. And every keystroke aimed at an input is ignored by the game, as a
*target* check rather than a game-state one, so the next shortcut added cannot
start eating characters out of names. Both other games shipped with that bug.

## Cheating

The time is a number in a POST body, so anyone with devtools can send whatever
they like. The function clamps times (6–600s a fight, 60–7200s a circuit) and
strips HTML from names, so a bad request cannot corrupt the board or inject
anything, but it cannot tell a real 41 seconds from an invented one. For
coworkers that is fine. To wipe the board, change `KEY` in `scores.mjs`. It is
`p2-scores-v1`. ⚠️ The first game's times are still in the same store under
`scores-v3`; nothing reads or writes them now.

## Testing note

The in-app browser pane reports `document.hidden` as true permanently, which
throttles `requestAnimationFrame` to nothing and also trips the game's own
pause-when-hidden handler — so the game looks frozen there while being
perfectly fine. To drive it, swap `window.requestAnimationFrame` for a
`setTimeout` shim and send a `KeyP` to unpause. In a real browser tab none of
this applies.
