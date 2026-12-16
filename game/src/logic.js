// Pure game rules for A Thousand Lanterns: modes, scoring, stars.
// No DOM here, so selftest.mjs can import and verify the same rules the
// browser game plays by.

export const DIFFS_PER_SCENE = 12;
export const SCENE_COUNT = 16;
export const TOTAL_DIFFS = DIFFS_PER_SCENE * SCENE_COUNT; // 192

export const MODES = [
  {
    id: 'classic',
    name: 'Classic',
    blurb: 'Count-up clock, 3 hints, wrong taps cost time.',
    clock: 'up', // seconds count up from zero
    startSeconds: 0,
    hints: 3,
    wrongPenaltySeconds: 5,
    wrongPenaltyScore: 40,
    findBase: 100,
    streakStep: 25,
    timeBonusPerSecondLeft: 0,
  },
  {
    id: 'blitz',
    name: 'Blitz',
    blurb: '90 seconds on the clock. Fast finds pay double.',
    clock: 'down',
    startSeconds: 90,
    hints: 1,
    wrongPenaltySeconds: 4,
    wrongPenaltyScore: 60,
    findBase: 200,
    streakStep: 50,
    timeBonusPerSecondLeft: 15,
  },
  {
    id: 'zen',
    name: 'Zen',
    blurb: 'No clock, no penalties, endless hints. Just look.',
    clock: 'none',
    startSeconds: 0,
    hints: Infinity,
    wrongPenaltySeconds: 0,
    wrongPenaltyScore: 0,
    findBase: 100,
    streakStep: 10,
    timeBonusPerSecondLeft: 0,
  },
  {
    id: 'marathon',
    name: 'Marathon',
    blurb: 'All sixteen scenes back to back, one running total.',
    clock: 'up',
    startSeconds: 0,
    hints: 2, // per scene
    wrongPenaltySeconds: 3,
    wrongPenaltyScore: 30,
    findBase: 120,
    streakStep: 30,
    timeBonusPerSecondLeft: 0,
    chainScenes: true,
  },
  {
    id: 'ember',
    name: 'Ember Rush',
    blurb: 'The lantern is dying: each find feeds it +7 seconds.',
    clock: 'down',
    startSeconds: 45,
    hints: 2,
    wrongPenaltySeconds: 5,
    wrongPenaltyScore: 50,
    findBase: 150,
    streakStep: 40,
    timeBonusPerSecondLeft: 10,
    findAddsSeconds: 7,
  },
];

export const modeById = (id) => MODES.find((m) => m.id === id) ?? MODES[0];

/** Points for a find, given the current consecutive-find streak (1-based). */
export function findScore(mode, streak) {
  return mode.findBase + Math.max(0, streak - 1) * mode.streakStep;
}

/** 1-3 stars for finishing a scene. Zen always earns a calm 3 for finishing. */
export function starsFor(mode, secondsUsed, wrongTaps, hintsUsed) {
  if (mode.id === 'zen') return 3;
  let stars = 3;
  if (wrongTaps >= 3 || hintsUsed >= 2) stars -= 1;
  const slow = mode.clock === 'down' ? secondsUsed > mode.startSeconds * 0.85 : secondsUsed > 240;
  if (slow || wrongTaps >= 6) stars -= 1;
  return Math.max(1, stars);
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** Rank title shown on the finale screen for a full 192-difference clear. */
export function finaleTitle(totalScore, totalSeconds) {
  if (totalScore >= 26000) return 'Keeper of the Thousandth Lantern';
  if (totalScore >= 20000) return 'Master of the Night Market';
  if (totalScore >= 14000) return 'Lantern-Lighter First Class';
  if (totalScore >= 8000) return 'Festival Sharp-Eye';
  return 'Wandering Festival Guest';
}
