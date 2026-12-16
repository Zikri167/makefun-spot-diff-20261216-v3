# A Thousand Lanterns — 16 scenes, 192 differences, 5 modes

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Zikri167/makefun-spot-diff-20261216-v3/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Zikri167/makefun-spot-diff-20261216-v3/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

A complete spot-the-difference game set in a festival night market, built
for the make.fun bounty **best-spot-the-difference-game-20261216-0400**.
It plays offline in a desktop browser from its own static files — no
network, no build step, no image or audio assets: every lantern, stall,
guest and goat is painted procedurally on canvas, and every sound is
synthesised with WebAudio.

## The game

- **16 scenes**, each with its own layout, palette and centrepiece: the
  Lantern Gate, Spice Row, Noodle Cart Corner, the Puppet Stage, the
  Menagerie Pen, the Mask Maker's Shop, the River Lantern Boat, Rooftop
  Chimneys, the Tea Garden, the Firework Bench, Books & Scrolls, the Mini
  Zoo Arch, Harbour Dock, the Acrobat Rig, the Observatory Roof and the
  Grand Parade finale.
- **192 differences** — exactly 12 per scene, of eight kinds: recolours,
  vanishings, appearances, turn-arounds, swaps, growing, shrinking and
  repainted sign lettering, spread across the whole panel.
- **Dense panels**: 80–103 painted props per picture — layered sky,
  string lanterns, bunting, stocked stalls, patterned rugs, characters
  with faces and hats, animals, signs with real words, gradients,
  shadows and glow throughout.
- **5 modes**: Classic (count-up, 3 hints), Blitz (90 seconds, double
  points), Zen (no clock, no penalties, endless hints), Marathon (all 16
  scenes back to back) and Ember Rush (each find feeds the dying lantern
  +7 seconds).
- Numbered marker rings on **both** panels, a big "x of 12 found / y LEFT
  TO FIND" counter with progress pips, timer, score, streak combo,
  wrong-tap penalties with shake, limited glowing hints, a working
  magnifier, a 16-scene market map with real rendered thumbnails and star
  progress, per-scene win screens, a finale screen, pause/restart, a
  find log that names each difference, keyboard reticle + mouse + touch,
  synthesised sound, and saved progress.

## Play it

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

## Verify it

```sh
node selftest.mjs      # 1,223 deterministic checks: scenes, diffs, modes, scoring
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Layout

- `main.ts` — entry program (Node 22): copies `game/` + `screenshots/` to
  the output directory and writes the dossier via `vendor/makefun-game.ts`.
- `game/index.html` + `game/src/` — the game: `scenes.js` (16 scene
  definitions + deterministic difference builder), `paint.js` (procedural
  canvas art), `main.js` (shell, input, HUD, overlays), `logic.js`
  (modes/scoring/stars), `audio.js` (WebAudio synth), `rng.js`.
- `screenshots/` — four real renders of the running game (1280×720).
- `selftest.mjs`, `serve.ts`, `shots.json` — test, local server, shot list.

MIT licensed. Original art, names and sounds throughout.
