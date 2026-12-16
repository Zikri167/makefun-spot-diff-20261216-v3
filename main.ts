// A Thousand Lanterns — make.fun entry program (Node 22, standard library
// only). The game itself is the static site in game/: a night-market
// spot-the-difference with 16 procedurally painted scenes, 12 differences
// in each (192 in all) and 5 modes, playable offline in a desktop browser
// with mouse, touch or keyboard. This program hands it in: it copies game/
// and screenshots/ beside itself into the output directory (MAKEFUN_OUTPUT_DIR
// locally, /output in the grader) and writes dossier.json there using the
// vendored make.fun library, refusing loudly if anything breaks the caps.
//
// Play locally:  node serve.ts        then open http://localhost:8080
// Hand in:       mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';
// The game's own pure modules double as a pre-flight check: if the scene
// builder ever stops producing 16 scenes with 12 differences each, this
// program refuses to hand in a broken entry instead of shipping it.
// @ts-ignore -- plain JS module shared with the browser game
import { buildAllScenes } from './game/src/scenes.js';
// @ts-ignore -- plain JS module shared with the browser game
import { MODES } from './game/src/logic.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game/
// tree, and a dossier text budget. Anything over a cap is refused here with
// the library's own message rather than failing silently at grading time.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Pre-flight: prove the entry is the full game before copying anything.
const scenes = buildAllScenes();
const totalDiffs = scenes.reduce((sum: number, sc: { diffs: unknown[] }) => sum + sc.diffs.length, 0);
const minProps = Math.min(...scenes.map((sc: { props: unknown[] }) => sc.props.length));
if (scenes.length !== 16 || totalDiffs !== 192 || MODES.length !== 5) {
  console.error(`main.ts: refusing to hand in — expected 16 scenes / 192 differences / 5 modes, got ${scenes.length} / ${totalDiffs} / ${MODES.length}.`);
  process.exit(1);
}
const shotDir = join(here, 'screenshots');
const shots = existsSync(shotDir)
  ? readdirSync(shotDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
  : [];
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: refusing to hand in — expected 3 or 4 screenshots, found ${shots.length}.`);
  process.exit(1);
}
for (const name of shots) {
  const bytes = statSync(join(shotDir, name)).size;
  if (bytes > caps.screenshots.max_bytes) {
    console.error(`main.ts: refusing to hand in — screenshots/${name} is ${bytes} bytes, over the 256 KiB cap.`);
    process.exit(1);
  }
}
console.log(`Pre-flight OK: 16 scenes, 192 differences, 5 modes, ${minProps}+ props per panel, ${shots.length} screenshots within cap.`);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shotDir)) {
  cpSync(shotDir, join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`A Thousand Lanterns handed in: game/ + screenshots/ copied to ${out}, dossier.json written (${dossier.length} bytes).`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
