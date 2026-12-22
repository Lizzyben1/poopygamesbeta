# Ruffled Feathers

An original slingshot physics game for mobile and desktop browsers. Fling a
flock of birds at the pigs' forts, use each bird's special power, and topple
every pig across 50 levels in ten themed chapters, from a gentle meadow to a
fortress in the clouds.

Everything you see and hear is generated in code. Birds, pigs, blocks and
landscapes are drawn with Canvas paths and gradients, and every sound and the
music are synthesized with the Web Audio API. The only external dependency is
[Matter.js](https://brm.io/matter-js/) for rigid-body physics, loaded from
cdnjs.

## Running it

There is no build step. Serve the folder with any static web server and open
`index.html`:

```bash
npx http-server -c-1 .        # or: python3 -m http.server 8080
# then open http://localhost:8080
```

Opening `index.html` directly from disk (`file://`) also works in most
browsers. An internet connection is needed the first time so Matter.js can
load from cdnjs. If it can't load, the game shows a friendly message instead
of a blank page.

## Controls

| Action | Mouse / keyboard | Touch |
|---|---|---|
| Aim | Press on the bird, drag back, release to launch | Drag from anywhere in the play area, release to launch |
| Cancel a shot | Release with a very short pull (a tap without dragging never fires) | same |
| Bird power (mid-flight) | Click, **Space** or **Enter** | Tap anywhere |
| Restart level | **R** | ↻ button |
| Pause / resume | **P** or **Esc** | ❚❚ button |
| Mute / unmute | **M** | Sound / Music toggles |
| Level select | **Arrow keys** to move, **number keys** to jump (type `1` `2` for level 12), **Enter** to play, **Esc** for back | Tap a tile |

The game pauses automatically when the tab is hidden or the window loses
focus. A short controls hint appears the first time you start a level, and
each new bird gets an introduction the first time it appears.

### Birds

| Bird | Power |
|---|---|
| Pip (red) | None, just steady and reliable |
| Trio (blue) | Splits into three. Strong against glass and ice |
| Zip (yellow) | Burst of speed. Strong against wood |
| Boomer (black) | Explodes on tap, or a moment after landing. Strong against stone and steel |
| Ovo (white) | Drops an explosive egg straight down and rockets away |
| Bruno (big) | Heavy, with a wide splash of damage on his first big impact. Dents steel |

Pigs come as **Piglets**, **Helmet pigs** (extra hit points, and the helmet
dents and cracks) and **King pigs** (big, tough, and worth the most points).
**Boom crates** explode when they break. **Steel girders** (from chapter 6 on)
shrug off most birds; explosions and Bruno are the answer.

### Chapters

| # | Chapter | Levels | Look |
|---|---|---|---|
| 1 | Sunny Meadow | 1–5 | rolling hills, a windmill, butterflies |
| 2 | Dusty Dunes | 6–10 | mesas, a sandstone arch, drifting dust |
| 3 | Frost Fortress | 11–15 | snowy peaks, ice spires, snowfall |
| 4 | Sunset Cove | 16–20 | a glowing sea, islands, gulls |
| 5 | Moonlit Keep | 21–25 | castles with lit windows, fireflies |
| 6 | Jungle Ruins | 26–30 | karst peaks, a waterfall, a temple, drifting pollen |
| 7 | Maple Hollow | 31–35 | farmland, a red barn, falling leaves |
| 8 | Stormy Harbor | 36–40 | a lighthouse in the rain, lightning |
| 9 | Ember Peak | 41–45 | a smouldering volcano, lava, embers |
| 10 | Sky Citadel | 46–50 | the pig fortress above the clouds (the hardest levels) |

Difficulty rises steadily through all 50 levels. `tools/difficulty.js` scores
each level from how much the best first shots achieve, how forgiving the aim
is, how many spare birds there are and how many (armoured) pigs there are:

| Chapter | Levels | Difficulty score | Spare birds |
|---|---|---|---|
| Sunny Meadow → Moonlit Keep | 1–25 | 1.9 → 6.7 | 1–3 |
| Jungle Ruins | 26–30 | 6.8 → 7.0 | 0–1 |
| Maple Hollow | 31–35 | 7.1 → 8.3 | 0 |
| Stormy Harbor | 36–40 | 8.1 → 8.6 | 0 |
| Ember Peak | 41–45 | 8.6 → 9.1 | 0 |
| Sky Citadel | 46–50 | 9.4 → 10.6 | 0 |

From level 31 on, every bird is needed. The Sky Citadel levels have 8–10
pigs, several of them kings, behind steel, marble and glass, and level 50
("Crown of the Clouds") is the hardest of all. The solver beats every level,
so each one is fair.

## Visual overhaul: before and after

The second release rebuilt the art. There are layered parallax backgrounds
with drifting clouds and ambient life, softer shadows and lighting on every
block and character, theme-tinted materials, new effects, themed level-select
banners, and a pig counter in the HUD. Five new chapter themes were added.
The same scenes, captured with `tools/screenshots.js` before and after:

| | |
|---|---|
| ![Meadow](docs/screenshots/compare/compare-meadow-m5.jpg) | ![Desert](docs/screenshots/compare/compare-desert-d4.jpg) |
| ![Ice](docs/screenshots/compare/compare-ice-i5.jpg) | ![Sunset](docs/screenshots/compare/compare-sunset-s2.jpg) |
| ![Night](docs/screenshots/compare/compare-night-n5.jpg) | ![Level select](docs/screenshots/compare/compare-level-select.jpg) |
| ![Explosion](docs/screenshots/compare/compare-explosion.jpg) | ![Win screen](docs/screenshots/compare/compare-win.jpg) |

The five new chapters (and the level select with all ten):

![New chapters](docs/screenshots/compare/new-chapters.jpg)

Full-size captures are in `docs/screenshots/before/` and
`docs/screenshots/after/`, and all comparisons are in
`docs/screenshots/compare/`. Despite the richer art, a frame takes about as
long to draw as before (the parallax layers are cached bitmaps drawn at whole
pixels).

## Project structure

```
index.html          screen markup; loads the CSS and scripts in dependency order
css/styles.css      menus, HUD, panels, transitions, safe-area handling
js/detmath.js       deterministic Math.sin/cos, so physics is identical in every browser
js/config.js        tunable constants: world, timing, physics, materials, birds, pigs, scoring
js/levels.js        chapters + the LEVEL DATA array (format documented at the top)
js/storage.js       localStorage progress and settings (all access wrapped in try/catch)
js/audio.js         synthesized sound effects, per-theme music sequencer, mute toggles
js/physics.js       Matter.js world, body factories, collision damage, explosions, cleanup
js/effects.js       particles, score pop-ups, screen shake, slow motion (visual only)
js/game.js          a level session: slingshot, bird queue, abilities, scoring, win/lose
js/sprites.js       code-drawn birds, pigs, blocks (with damage stages) and slingshot
js/themes.js        theme registry + painting kit (hills, mountains, trees, ground ...)
js/themes/*.js      one file per theme: palette, music and background painters
js/renderer.js      DPR-aware canvas, letterboxing, cached parallax layers, clouds,
                    ambient life (leaves, rain, embers ...), interpolation
js/input.js         pointer events (mouse/touch/pen) and keyboard
js/ui.js            screens, level select, HUD, hints, win/lose panels
js/main.js          boot, fixed-timestep loop, wiring of game events to sound/FX/UI
tools/headless.js   runs config + levels + physics + game in Node (no browser)
tools/validate-levels.js   level checker and solver
tools/difficulty.js        measures how hard each level is (for ordering)
tools/screenshots.js       deterministic screenshots of fixed scenes (visual review)
tests/run-browser-tests.js Playwright test suite
tests/solutions.json       recorded winning shots for every level (used by the tests)
```

All scripts are plain `<script>` tags sharing a `window.Game` namespace, with
no bundler and no ES modules. `config.js`, `levels.js`, `physics.js` and
`game.js` never touch the DOM, so the whole simulation runs headless in Node
for validation.

## How the game loop works

* **Fixed timestep.** Physics advances in fixed 1/60 s steps from an
  accumulator. The renderer draws every display frame and **interpolates**
  bodies between the last two steps. Play is therefore identical at 30, 60,
  120, 144 or 240 Hz, and motion stays smooth on high-refresh screens. Huge
  frame gaps (tab switches) are clamped, and a frame never runs more than 5
  catch-up steps.
* **Deterministic input.** Launches and ability taps are queued and applied
  at the start of the next physics step. The same shots always give the same
  result, in Node and in the browser, at any refresh rate. The tests check
  this.
* **Deterministic math.** Browsers ship different `Math.sin`/`Math.cos`
  implementations that differ in the last bit, and Matter.js rotates every
  body with them each step. Over a few hundred steps that difference grew
  enough that a recorded winning shot could lose in another browser.
  `js/detmath.js` (loaded before Matter.js) replaces both with a port of
  musl's versions. It uses only IEEE arithmetic, so it gives bit-identical
  results everywhere, within 1 ulp of the built-ins.
* **Slow motion** scales the accumulator, not the step size, so it never
  changes the outcome of a shot.
* **No pig can be hurt before the first launch.** When a level loads, it is
  silently pre-settled with damage turned off and every body is put to sleep.
  Collision damage is only enabled when the first bird leaves the slingshot.
  The validator also checks that a deliberately missed shot doesn't make any
  structure collapse on its own.

## Editing levels

Levels live in **one array, `Game.LEVELS`, in `js/levels.js`**. Each entry is
plain data:

```js
{
  id: 'm1', chapter: 'meadow', name: 'First Flight',
  birds: ['red', 'red', 'red'],          // launch order
  stars: [5000, 13000, 21000],           // score for 1 / 2 / 3 stars (any win gets 1 star)
  hint: 'Optional tip shown at the start',
  skyTime: 0.3,                          // optional: 0 = morning ... 1 = evening sky
  blocks: [
    { m: 'wood', x: 870, y: 0, w: 20, h: 90 },             // x = centre, y = bottom above ground
    { m: 'stone', x: 900, y: 90, w: 160, h: 20 },
    { m: 'glass', x: 900, y: 110, w: 120, h: 40, shape: 'tri' },
    { m: 'stone', x: 1000, y: 0, w: 40, shape: 'circle' }, // circles use w as diameter
    { m: 'terrain', x: 1100, y: 0, w: 260, h: 120 }        // static, indestructible scenery
  ],
  pigs: [ { type: 'basic', x: 900, y: 110 }, { type: 'king', x: 1100, y: 120 } ]
}
```

* The world is **1280 × 720** units. The ground is at `y = 640`, the slingshot at
  `x = 200`, and structures usually sit between `x = 650` and `x = 1230`.
* `y` is the height of a block's or pig's **bottom above the ground**, which
  makes stacking simple: a beam on top of 90-tall posts has `y: 90`.
* Materials: `wood`, `stone`, `ice`, `glass`, `metal` (steel), `tnt` (boom crate),
  `terrain` (static; it may float, for ledges and sky platforms).
  Pig types: `basic`, `helmet`, `king` (optional `r` overrides the radius).
  Birds: `red`, `blue`, `yellow`, `black`, `white`, `big`.

### Adding more levels or chapters

* Append objects to `Game.LEVELS`, or load an extra script after `levels.js`
  that calls `Game.Levels.register({...})` for each new level (it validates
  the data, and refuses a level with problems, logging why).
* Add a chapter in `Game.CHAPTERS` (`{ id, title, theme }`). Each theme is a
  file in `js/themes/` that calls `Game.Themes.register({...})` with a sky
  gradient, sun, cloud and ground palettes, block tints, an ambient effect,
  music, and painter functions for the far, mid, ground and near layers (the
  format is documented at the top of `js/themes.js`). Add its `<script>` tag
  to `index.html` after `js/themes.js`.
* The level select groups levels by chapter and scrolls, so it grows with
  your content. Progress is saved **by level id**, so inserting levels never
  breaks existing saves. Each level unlocks when the one before it is beaten.

### Checking levels

```bash
npm install                         # dev-only: installs matter-js for the tools
node tools/validate-levels.js       # all levels (about 9 minutes on 4 cores)
node tools/validate-levels.js --level 7 --quick   # one level, skip the solver
node tools/validate-levels.js --write             # also save tests/solutions.json
node tools/validate-levels.js --level c5 --deep   # wider search for very hard levels
node tools/difficulty.js                          # difficulty score for every level
```

To try a level pack before merging it into `levels.js`, point the tools at it:
`RF_LEVELS_FILE=pack.js RF_SOLUTIONS_FILE=pack-sol.json node tools/validate-levels.js --level 26 --write`,
and `node tools/screenshots.js out/ --extra pack.js --levels <id>` to look at it.

For every level the validator checks:

* the data is valid
* the structure is stable (nothing drifts when every body is woken up)
* no pig can die before the first launch, and after a missed shot (damage on,
  every body woken up and left to run for 10 s) nothing is damaged
* a beam search over launch angle, power and ability timing finds a line that
  clears the level with the birds provided
* star thresholds are ordered and the 3-star score is actually reachable

It prints suggested thresholds based on the solver's best score.

## Tuning physics and scoring

Everything is in `js/config.js`:

* `SLING.maxSpeed` and `maxPull` set launch power and drag distance.
  `GRAVITY_SCALE` sets gravity.
* `MATERIALS.*` sets density, friction, `hp`, `threshold` (impacts below
  this speed do nothing), `points`, and `absorb` (how much speed a bird loses
  smashing through).
* `DAMAGE.scale` is the global damage multiplier. `birdBonus` makes birds hit
  harder than falling debris.
* `BIRDS.*` sets size, density, ability parameters (blast radius, boost,
  split spread) and per-material multipliers (`mult`).
* `PIGS.*` sets hit points, impact threshold and points.
* `SCORING.birdLeft` is the bonus per unused bird. `damagePerHp` gives
  points for partial block damage.

Damage on impact is `(normal impact speed − threshold) × mass factor × scale`,
times the bird's material multiplier when a bird is the hitter. After
changing physics values, re-run `node tools/validate-levels.js --write` so
the solver re-checks every level and refreshes the recorded solutions.

## Tests

```bash
npm install
npx playwright install chromium   # skip if you already have Playwright's Chromium
npm test                          # or: node tests/run-browser-tests.js --grep touch
```

The browser suite (Playwright + Chromium) covers:

* boot and menus, plus the error message when Matter.js can't load
* level select locks, stars and keyboard navigation
* mouse drag, including releasing outside the window, and short-drag cancel
* touch aiming and tap abilities
* keyboard shortcuts and auto-pause when the tab is hidden or loses focus
* no pig damage before the first launch, on all 50 levels
* a tap never fires a bird, pausing mid-aim drops the aim, held keys don't repeat
* cancelled dialogs and fading screens never receive a stray Enter
* the result is final (no score change after a win) and off-screen pigs count as out
* **every level beaten in the browser by its recorded solution, with
  identical scores to Node**
* unlock order and persistence after a reload, and progress reset
* win and lose screens
* exactly 60 physics steps per second at 30–360 Hz
* identical outcomes at 60/144/240 Hz and with jittery frame times
* slow motion not affecting results
* layouts from phone portrait to ultrawide
* performance under explosions
* no leaked bodies, particles or listeners
* broken or blocked localStorage
* audio unlock

Screenshots are written to `test-output/`.

## Known limitations

* Matter.js must load from cdnjs (as specified). Fully offline play would
  need a local copy of `matter.min.js`.
* The camera is fixed: the whole 1280 × 720 play area is always visible. In
  portrait the play area is letterboxed (the HUD moves above it), and a hint
  suggests rotating the device.
* Stars and best scores are stored per browser via localStorage. There is no
  cloud sync.
* Physics is deterministic for a given Matter.js version (in every browser,
  thanks to `js/detmath.js`). Recorded solutions may need refreshing
  (`--write`) if Matter.js is upgraded.
