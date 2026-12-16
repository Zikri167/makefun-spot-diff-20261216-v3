// Deterministic self-test for A Thousand Lanterns.
// Imports the same pure modules the browser game uses and verifies:
// 16 scenes, exactly 12 differences each (192 total), valid coordinates,
// spatial spread, both-side visibility, five working modes, scoring,
// stars and clock formatting. Run: node selftest.mjs

import { buildAllScenes, buildScene, SCENES, PANEL_W, PANEL_H } from './game/src/scenes.js';
import { MODES, modeById, findScore, starsFor, formatClock, finaleTitle, TOTAL_DIFFS } from './game/src/logic.js';

let checks = 0;
function ok(cond, msg) {
  checks += 1;
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }
}

const scenes = buildAllScenes();
ok(scenes.length === 16, `expected 16 scenes, got ${scenes.length}`);
ok(SCENES.length === 16, 'scene definitions must number 16');
ok(new Set(SCENES.map((s) => s.name)).size === 16, 'scene names must be unique');
ok(new Set(SCENES.map((s) => s.centre)).size >= 14, 'centrepieces must mostly differ');
ok(new Set(SCENES.map((s) => s.sky[0])).size >= 12, 'palettes must differ across scenes');

let totalDiffs = 0;
const kindCounts = {};
scenes.forEach((sc, i) => {
  ok(sc.diffs.length === 12, `scene ${i} (${sc.def.name}) must have 12 diffs, got ${sc.diffs.length}`);
  totalDiffs += sc.diffs.length;
  ok(sc.props.length >= 80, `scene ${i} panel too sparse: ${sc.props.length} props (want 80+)`);
  const labels = new Set();
  sc.diffs.forEach((d, j) => {
    kindCounts[d.kind] = (kindCounts[d.kind] ?? 0) + 1;
    ok(d.x >= 20 && d.x <= PANEL_W - 20, `scene ${i} diff ${j} x out of bounds: ${d.x}`);
    ok(d.y >= 20 && d.y <= PANEL_H - 16, `scene ${i} diff ${j} y out of bounds: ${d.y}`);
    ok(d.r >= 20 && d.r <= 50, `scene ${i} diff ${j} radius unreasonable: ${d.r}`);
    ok(typeof d.label === 'string' && d.label.length > 8, `scene ${i} diff ${j} needs a find-log label`);
    labels.add(d.label);
    // the mutated prop must actually differ between panels
    const p = d.prop;
    ok(p.only === 'orig' || p.only === 'alt' || (p.alt && Object.keys(p.alt).length > 0),
      `scene ${i} diff ${j} (${d.kind}) does not change the altered panel`);
    if (d.kind === 'recolor') ok(p.alt.c !== p.c, `scene ${i} diff ${j} recolor is a no-op`);
    if (d.kind === 'flip') ok(p.alt.flip !== p.flip, `scene ${i} diff ${j} flip is a no-op`);
    if (d.kind === 'swap') ok(p.alt.type !== p.type, `scene ${i} diff ${j} swap is a no-op`);
    if (d.kind === 'text') ok(p.alt.text !== p.text, `scene ${i} diff ${j} sign text unchanged`);
    if (d.kind === 'grow') ok(p.alt.s > p.s * 1.2, `scene ${i} diff ${j} grow too subtle`);
    if (d.kind === 'shrink') ok(p.alt.s < p.s * 0.8, `scene ${i} diff ${j} shrink too subtle`);
  });
  ok(labels.size >= 8, `scene ${i} diff labels too repetitive (${labels.size} unique)`);
  // spatial spread: markers must cover the panel, not cluster
  let minPair = Infinity;
  for (let a = 0; a < sc.diffs.length; a++)
    for (let b = a + 1; b < sc.diffs.length; b++)
      minPair = Math.min(minPair, Math.hypot(sc.diffs[a].x - sc.diffs[b].x, sc.diffs[a].y - sc.diffs[b].y));
  ok(minPair >= 34, `scene ${i} diffs too clustered (min pair distance ${minPair.toFixed(1)})`);
  const quadrants = new Set(sc.diffs.map((d) => `${d.x < PANEL_W / 2 ? 'L' : 'R'}${d.y < PANEL_H / 2 ? 'T' : 'B'}`));
  ok(quadrants.size >= 3, `scene ${i} diffs cover only ${quadrants.size} quadrants`);
});
ok(totalDiffs === 192 && TOTAL_DIFFS === 192, `total diffs must be 192, got ${totalDiffs}`);
ok(Object.keys(kindCounts).length >= 6, `want 6+ difference kinds, got ${Object.keys(kindCounts).join(',')}`);

// determinism: rebuilding yields identical diff coordinates
const again = buildScene(7);
const first = scenes[7];
ok(JSON.stringify(again.diffs.map((d) => [d.x, d.y, d.kind, d.label])) ===
   JSON.stringify(first.diffs.map((d) => [d.x, d.y, d.kind, d.label])),
  'scene building must be deterministic');
ok(again.props.length === first.props.length, 'prop count must be deterministic');

// modes
ok(MODES.length === 5, `expected 5 modes, got ${MODES.length}`);
ok(new Set(MODES.map((m) => m.id)).size === 5, 'mode ids unique');
for (const id of ['classic', 'blitz', 'zen', 'marathon', 'ember'])
  ok(modeById(id).id === id, `mode ${id} must exist`);
ok(modeById('blitz').clock === 'down' && modeById('blitz').startSeconds === 90, 'blitz is a 90s countdown');
ok(modeById('zen').hints === Infinity && modeById('zen').wrongPenaltyScore === 0, 'zen has endless hints, no penalties');
ok(modeById('marathon').chainScenes === true, 'marathon chains scenes');
ok(modeById('ember').findAddsSeconds > 0, 'ember rush feeds time per find');
ok(modeById('nonsense').id === 'classic', 'unknown mode falls back to classic');

// scoring: streaks pay more, blitz pays double classic base
ok(findScore(modeById('classic'), 1) === 100, 'classic first find = 100');
ok(findScore(modeById('classic'), 4) === 175, 'classic streak 4 = 175');
ok(findScore(modeById('blitz'), 1) === 200, 'blitz first find = 200');
ok(findScore(modeById('ember'), 3) > findScore(modeById('ember'), 1), 'streaks increase score');
for (const m of MODES) ok(findScore(m, 12) > findScore(m, 1), `${m.id} streak scaling`);

// stars
ok(starsFor(modeById('zen'), 9999, 50, 50) === 3, 'zen always 3 stars');
ok(starsFor(modeById('classic'), 90, 0, 0) === 3, 'clean fast classic = 3 stars');
ok(starsFor(modeById('classic'), 90, 4, 0) === 2, 'several wrong taps = 2 stars');
ok(starsFor(modeById('classic'), 400, 9, 3) === 1, 'slow and sloppy = 1 star');
ok(starsFor(modeById('blitz'), 80, 0, 0) === 2, 'blitz using most of the clock = 2 stars');

// clock + finale
ok(formatClock(0) === '0:00' && formatClock(65) === '1:05' && formatClock(600) === '10:00', 'clock formatting');
ok(formatClock(-5) === '0:00', 'clock never negative');
ok(finaleTitle(30000, 900).includes('Thousandth'), 'top finale title');
ok(finaleTitle(10, 900).length > 4, 'low finale title exists');

console.log(`selftest OK — ${checks} checks passed`);
console.log(`scenes: ${scenes.length}, diffs: ${totalDiffs}, modes: ${MODES.length}`);
console.log(`diff kinds: ${Object.entries(kindCounts).map(([k, v]) => `${k}=${v}`).join(' ')}`);
console.log(`props per panel: min ${Math.min(...scenes.map((s) => s.props.length))}, max ${Math.max(...scenes.map((s) => s.props.length))}`);
