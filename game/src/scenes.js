// The sixteen night-market scenes of A Thousand Lanterns, and the
// deterministic builder that turns a scene definition into a crowded panel
// of props plus exactly twelve differences between ORIGINAL and ALTERED.
//
// A prop is a small record: { type, x, y, s, c, c2, flip, v, layer, label }.
// The altered panel reuses the same prop list; a difference either overrides
// fields on one prop (prop.alt), hides it on one side (prop.only), or adds
// a prop that exists on one side only. Coordinates live in a 640x560 panel.

import { rngFrom, pick, range, shuffled } from './rng.js';
import { DIFFS_PER_SCENE } from './logic.js';

export const PANEL_W = 640;
export const PANEL_H = 560;

export const TYPE_LABELS = {
  lantern: 'round lantern', lanternTall: 'tall lantern', bulb: 'string bulb',
  jar: 'spice jar', bottle: 'glass bottle', basket: 'woven basket', crate: 'wooden crate',
  books: 'stack of books', mask: 'festival mask', fan: 'folding fan', teapot: 'teapot',
  cup: 'tea cup', cake: 'layer cake', drum: 'hand drum', kite: 'paper kite',
  balloon: 'hot-air balloon', plant: 'potted fern', flowers: 'flower pot',
  umbrella: 'paper umbrella', sign: 'painted sign', clock: 'wall clock',
  mirror: 'hand mirror', puppet: 'shadow puppet', scroll: 'rolled scroll',
  telescope: 'brass telescope', globe: 'star globe', fishbowl: 'fish bowl',
  birdcage: 'bird cage', hat: 'hat on a stand', fruit: 'pile of fruit',
  bread: 'bread loaves', cheese: 'cheese wheel', flask: 'potion flask',
  candle: 'lit candle', gift: 'gift box', horse: 'toy horse', abacus: 'abacus',
  anchor: 'iron anchor', pumpkin: 'carved pumpkin', mushroom: 'spotted mushroom',
  crystal: 'crystal ball', person: 'festival guest', cat: 'cat', dog: 'dog',
  rabbit: 'rabbit', owl: 'owl', parrot: 'parrot', turtle: 'turtle', goat: 'goat',
  firework: 'firework burst', ribbon: 'ribbon banner', shoes: 'pair of shoes',
  pot: 'cooking pot', skewers: 'skewer stand', noodles: 'noodle bowl',
  rocket: 'firework rocket', star: 'paper star', moon: 'crescent moon charm',
  boat: 'toy boat', wheel: 'prize wheel', bell: 'brass bell', key: 'golden key',
};

const SWAP_PAIRS = {
  jar: 'bottle', bottle: 'jar', basket: 'crate', crate: 'basket',
  fan: 'mask', mask: 'fan', books: 'scroll', scroll: 'books',
  candle: 'lanternTall', lanternTall: 'candle', plant: 'flowers', flowers: 'plant',
  cake: 'fruit', fruit: 'cake', drum: 'gift', gift: 'drum',
  kite: 'balloon', balloon: 'kite', owl: 'parrot', parrot: 'owl',
  cat: 'rabbit', rabbit: 'cat', dog: 'goat', goat: 'dog',
  cup: 'flask', flask: 'cup', bread: 'cheese', cheese: 'bread',
  pumpkin: 'mushroom', mushroom: 'pumpkin', crystal: 'fishbowl', fishbowl: 'crystal',
};
const FLIPPABLE = new Set(['person', 'cat', 'dog', 'rabbit', 'owl', 'parrot', 'goat',
  'teapot', 'kite', 'umbrella', 'horse', 'telescope', 'boat', 'puppet', 'turtle', 'anchor']);

// Each scene: its own palette, layout, centrepiece, sign words and prop pools,
// so no two panels share a silhouette or a colour story.
export const SCENES = [
  { name: 'The Lantern Gate', sub: 'Where the festival begins', layout: 'stalls', centre: 'gate',
    sky: ['#1b1440', '#4a2560'], far: '#2c1c52', ground: '#5b3350', ground2: '#472741',
    accent: '#e8452c', accent2: '#f5b942', cream: '#ffe8c2', wood: '#7a4a2b', roof: '#8c2f39',
    signs: ['LANTERNS', 'FESTIVAL', 'WELCOME'], crowd: 4,
    shelf: ['lantern', 'jar', 'gift', 'candle', 'mask', 'fan', 'crystal', 'bell'],
    groundPool: ['basket', 'crate', 'plant', 'pumpkin', 'drum', 'shoes', 'cat'],
    skyPool: ['kite', 'star', 'balloon'], animals: ['cat', 'dog'] },
  { name: 'Spice Row', sub: 'Saffron, smoke and cinnamon', layout: 'stalls', centre: 'stallBig',
    sky: ['#2a1030', '#6b2d4f'], far: '#3d1a3a', ground: '#6e3b2e', ground2: '#57302a',
    accent: '#f08c1e', accent2: '#d64550', cream: '#ffedc9', wood: '#8a5a33', roof: '#a03d2d',
    signs: ['SPICES', 'SAFFRON', 'HOT!'], crowd: 4,
    shelf: ['jar', 'flask', 'basket', 'cheese', 'bread', 'pot', 'skewers', 'jar'],
    groundPool: ['basket', 'crate', 'fruit', 'pumpkin', 'mushroom', 'cat', 'shoes'],
    skyPool: ['star', 'kite', 'moon'], animals: ['cat', 'goat'] },
  { name: 'Noodle Cart Corner', sub: 'Steam, broth and second helpings', layout: 'plaza', centre: 'cart',
    sky: ['#0d2b33', '#1d5c5c'], far: '#123c42', ground: '#4f4a38', ground2: '#3d3a2e',
    accent: '#e4572e', accent2: '#f2c14e', cream: '#fff3d6', wood: '#6e4a2f', roof: '#b54434',
    signs: ['NOODLES', 'HOT SOUP', 'EAT'], crowd: 5,
    shelf: ['noodles', 'cup', 'teapot', 'pot', 'skewers', 'jar', 'cake', 'bread'],
    groundPool: ['crate', 'basket', 'plant', 'drum', 'shoes', 'dog', 'flowers'],
    skyPool: ['lantern', 'star', 'kite'], animals: ['dog', 'cat'] },
  { name: 'The Puppet Stage', sub: 'Shadows tell the old stories', layout: 'front', centre: 'stage',
    sky: ['#200f2e', '#571f3d'], far: '#33173f', ground: '#54304a', ground2: '#42263c',
    accent: '#c9372c', accent2: '#e8b84b', cream: '#ffe9c4', wood: '#5e3a24', roof: '#7c2434',
    signs: ['PUPPETS', 'TONIGHT', 'STORIES'], crowd: 5,
    shelf: ['puppet', 'mask', 'drum', 'candle', 'scroll', 'bell', 'fan', 'gift'],
    groundPool: ['basket', 'crate', 'flowers', 'plant', 'shoes', 'rabbit', 'drum'],
    skyPool: ['star', 'moon', 'kite'], animals: ['rabbit', 'owl'] },
  { name: 'The Menagerie Pen', sub: 'Every creature gets a ribbon', layout: 'plaza', centre: 'pen',
    sky: ['#0f2e26', '#2c5f4a'], far: '#173f33', ground: '#4d5a33', ground2: '#3c4729',
    accent: '#e9a13b', accent2: '#d64550', cream: '#fdf0d0', wood: '#77512e', roof: '#5f7a3a',
    signs: ['MENAGERIE', 'FEED ME', 'RIBBONS'], crowd: 4,
    shelf: ['birdcage', 'fishbowl', 'basket', 'fruit', 'jar', 'hat', 'bell', 'flowers'],
    groundPool: ['crate', 'basket', 'pumpkin', 'plant', 'shoes', 'mushroom', 'fruit'],
    skyPool: ['parrot', 'kite', 'star'], animals: ['goat', 'rabbit', 'turtle', 'dog'] },
  { name: "The Mask Maker's Shop", sub: 'A face for every mood', layout: 'front', centre: 'shop',
    sky: ['#241239', '#4c2a6e'], far: '#30194d', ground: '#4a3260', ground2: '#3a2749',
    accent: '#d65d8f', accent2: '#c0c8e8', cream: '#f6e8ff', wood: '#5b3a5e', roof: '#6e3a7c',
    signs: ['MASKS', 'TRY ONE', 'NEW FACES'], crowd: 4,
    shelf: ['mask', 'fan', 'mirror', 'hat', 'crystal', 'candle', 'gift', 'books'],
    groundPool: ['crate', 'basket', 'plant', 'flowers', 'shoes', 'cat', 'mirror'],
    skyPool: ['moon', 'star', 'balloon'], animals: ['cat', 'owl'] },
  { name: 'River Lantern Boat', sub: 'Wishes float downstream', layout: 'water', centre: 'boat',
    sky: ['#0a1e3c', '#274b73'], far: '#12294d', ground: '#274b5e', ground2: '#1d3a4a',
    accent: '#f0762e', accent2: '#ffd166', cream: '#ffeecf', wood: '#6b4a2e', roof: '#9c4a2f',
    signs: ['WISHES', 'FERRY', 'RIVER'], crowd: 4,
    shelf: ['lantern', 'candle', 'fishbowl', 'jar', 'basket', 'scroll', 'bell', 'teapot'],
    groundPool: ['crate', 'anchor', 'basket', 'plant', 'shoes', 'cat', 'drum'],
    skyPool: ['star', 'moon', 'kite'], animals: ['cat', 'turtle'] },
  { name: 'Rooftop Chimneys', sub: 'The festival from above', layout: 'roofs', centre: 'chimneys',
    sky: ['#2b1a4a', '#8a4a6e'], far: '#3c2560', ground: '#5e3a52', ground2: '#4a2d42',
    accent: '#f28c5a', accent2: '#ffd166', cream: '#ffe9d2', wood: '#6e4630', roof: '#94405a',
    signs: ['ROOF TEA', 'MIND THE CAT', 'UP HERE'], crowd: 3,
    shelf: ['teapot', 'cup', 'plant', 'flowers', 'books', 'candle', 'hat', 'jar'],
    groundPool: ['crate', 'basket', 'plant', 'shoes', 'pumpkin', 'mushroom', 'flowers'],
    skyPool: ['kite', 'balloon', 'owl', 'star'], animals: ['cat', 'owl'] },
  { name: 'The Tea Garden', sub: 'Jasmine, steam and quiet talk', layout: 'plaza', centre: 'teahouse',
    sky: ['#12352e', '#3a7a63'], far: '#1a463c', ground: '#51683f', ground2: '#405433',
    accent: '#e88ca0', accent2: '#f5d76e', cream: '#fdf6dc', wood: '#6b4f30', roof: '#4a7a5c',
    signs: ['TEA', 'JASMINE', 'SIT A WHILE'], crowd: 4,
    shelf: ['teapot', 'cup', 'cake', 'flowers', 'jar', 'fan', 'books', 'candle'],
    groundPool: ['plant', 'flowers', 'basket', 'mushroom', 'shoes', 'rabbit', 'crate'],
    skyPool: ['kite', 'star', 'lantern'], animals: ['rabbit', 'turtle'] },
  { name: 'The Firework Bench', sub: 'Handle with wonder', layout: 'stalls', centre: 'bench',
    sky: ['#0d1030', '#33255e'], far: '#181c44', ground: '#453a5e', ground2: '#362e4a',
    accent: '#e84a8a', accent2: '#ffd166', cream: '#ffeecf', wood: '#5e4630', roof: '#5a3a7c',
    signs: ['FIREWORKS', 'BOOM', 'SPARKLE'], crowd: 4,
    shelf: ['rocket', 'jar', 'flask', 'candle', 'gift', 'drum', 'crystal', 'bell'],
    groundPool: ['crate', 'basket', 'rocket', 'pumpkin', 'shoes', 'dog', 'plant'],
    skyPool: ['firework', 'star', 'moon'], animals: ['dog', 'owl'] },
  { name: 'Books & Scrolls', sub: 'Every story, slightly used', layout: 'stalls', centre: 'bookstall',
    sky: ['#2e2118', '#6e4a2e'], far: '#3f2d1e', ground: '#5e4630', ground2: '#4a3826',
    accent: '#2e8a8a', accent2: '#e8b84b', cream: '#f7ecd2', wood: '#7a5a38', roof: '#8a5a34',
    signs: ['BOOKS', 'SCROLLS', 'RARE MAPS'], crowd: 4,
    shelf: ['books', 'scroll', 'candle', 'globe', 'abacus', 'jar', 'mirror', 'hat'],
    groundPool: ['crate', 'books', 'basket', 'plant', 'shoes', 'cat', 'scroll'],
    skyPool: ['star', 'moon', 'kite'], animals: ['cat', 'owl'] },
  { name: 'The Mini Zoo Arch', sub: 'Small animals, grand entrance', layout: 'plaza', centre: 'zooarch',
    sky: ['#14301e', '#3f6e3a'], far: '#1d4229', ground: '#5a6136', ground2: '#474d2b',
    accent: '#f0a13b', accent2: '#d64550', cream: '#fdf0d0', wood: '#77512e', roof: '#6e8a3a',
    signs: ['MINI ZOO', 'THIS WAY', 'NO FEEDING'], crowd: 5,
    shelf: ['birdcage', 'fruit', 'basket', 'hat', 'bell', 'fishbowl', 'flowers', 'gift'],
    groundPool: ['crate', 'pumpkin', 'plant', 'mushroom', 'shoes', 'fruit', 'basket'],
    skyPool: ['parrot', 'balloon', 'star'], animals: ['goat', 'dog', 'rabbit', 'turtle'] },
  { name: 'Harbour Dock', sub: 'Crates, ropes and salt air', layout: 'water', centre: 'dock',
    sky: ['#10283e', '#33617e'], far: '#183650', ground: '#3a5a66', ground2: '#2e4750',
    accent: '#f0765a', accent2: '#ffd166', cream: '#ffeecf', wood: '#6b4a2e', roof: '#7c5a3a',
    signs: ['HARBOUR', 'FRESH FISH', 'TICKETS'], crowd: 4,
    shelf: ['fishbowl', 'jar', 'basket', 'lantern', 'scroll', 'bell', 'bottle', 'crate'],
    groundPool: ['crate', 'anchor', 'basket', 'shoes', 'cat', 'drum', 'plant'],
    skyPool: ['kite', 'star', 'balloon'], animals: ['cat', 'dog'] },
  { name: 'The Acrobat Rig', sub: 'Hold your breath, please', layout: 'front', centre: 'rig',
    sky: ['#2e1226', '#6e2440'], far: '#3f1832', ground: '#5e3350', ground2: '#4a2840',
    accent: '#e8452c', accent2: '#f5d76e', cream: '#ffeecf', wood: '#6e4630', roof: '#94405a',
    signs: ['ACROBATS', 'NO NET!', 'APPLAUSE'], crowd: 5,
    shelf: ['drum', 'gift', 'hat', 'mask', 'fan', 'bell', 'cake', 'ribbon'],
    groundPool: ['crate', 'basket', 'shoes', 'plant', 'flowers', 'dog', 'drum'],
    skyPool: ['balloon', 'star', 'kite'], animals: ['dog', 'parrot'] },
  { name: 'The Observatory Roof', sub: 'Charts, brass and cold stars', layout: 'roofs', centre: 'dome',
    sky: ['#0a1230', '#243a6e'], far: '#121e44', ground: '#3a4468', ground2: '#2e3654',
    accent: '#4ac8d8', accent2: '#f5d76e', cream: '#eaf2ff', wood: '#5e4a30', roof: '#3a5a8a',
    signs: ['OBSERVATORY', 'STAR CHARTS', 'QUIET'], crowd: 3,
    shelf: ['telescope', 'globe', 'books', 'scroll', 'candle', 'crystal', 'abacus', 'jar'],
    groundPool: ['crate', 'plant', 'basket', 'shoes', 'books', 'cat', 'flowers'],
    skyPool: ['star', 'moon', 'firework'], animals: ['cat', 'owl'] },
  { name: 'The Grand Parade', sub: 'A thousand lanterns, one last song', layout: 'plaza', centre: 'float',
    sky: ['#1c1440', '#5e2a63'], far: '#2a1c52', ground: '#63395c', ground2: '#4f2d4a',
    accent: '#e8452c', accent2: '#ffd166', cream: '#fff0d2', wood: '#7a4a2b', roof: '#a03d5e',
    signs: ['PARADE', 'FINALE', 'ONE THOUSAND'], crowd: 6,
    shelf: ['lantern', 'mask', 'drum', 'gift', 'cake', 'fan', 'bell', 'flowers'],
    groundPool: ['basket', 'crate', 'plant', 'pumpkin', 'shoes', 'ribbon', 'fruit'],
    skyPool: ['firework', 'balloon', 'kite', 'star'], animals: ['dog', 'rabbit', 'parrot'] },
];

const SKIN = ['#f2c49b', '#d99e6e', '#b57a4e', '#8a5a38', '#f7d7b5'];
const ROBES = ['#c9372c', '#2e6e8a', '#3a7a4e', '#7c3a8a', '#d98a2b', '#b5446e', '#2e8a7a', '#8a5a2b', '#4a5aa8', '#a83a3a'];

function propColors(scene) {
  return [scene.accent, scene.accent2, '#2e8a8a', '#d65d8f', '#7ac74f', '#f5f0e0',
    '#8a5adf', '#e8762e', '#4a9ad8', '#c9372c', '#f2c14e', '#3a9a6e'];
}

/** Build one scene: crowded prop list + exactly twelve differences. */
export function buildScene(index) {
  const def = SCENES[index];
  const rng = rngFrom(`thousand-lanterns:${index}:${def.name}`);
  const colors = propColors(def);
  const props = [];
  const add = (type, x, y, s, layer, extra = {}) => {
    const p = {
      type, x, y, s, layer,
      c: extra.c ?? pick(rng, colors),
      c2: extra.c2 ?? pick(rng, colors),
      flip: extra.flip ?? rng() < 0.5,
      v: extra.v ?? Math.floor(rng() * 4),
      text: extra.text ?? null,
      label: TYPE_LABELS[type] ?? type,
      diffable: extra.diffable ?? true,
      only: null, alt: null,
    };
    props.push(p);
    return p;
  };

  const layout = def.layout;
  const water = layout === 'water';
  const horizon = water ? 372 : 402;

  // --- sky dressing -------------------------------------------------------
  const skySlots = [[86, 84], [548, 72], [320, 58], [168, 128], [476, 122], [256, 96], [392, 88]];
  shuffled(rng, skySlots).slice(0, 5).forEach(([x, y], i) => {
    add(def.skyPool[i % def.skyPool.length], x + range(rng, -14, 14), y + range(rng, -8, 8),
      range(rng, 0.85, 1.25), 0);
  });
  // hanging lantern strings: two sagging catenaries of glowing lanterns
  const stringRows = layout === 'front' ? [64, 118] : [52, 108];
  stringRows.forEach((topY, row) => {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = 36 + t * (PANEL_W - 72);
      const y = topY + Math.sin(t * Math.PI) * 34 + (row ? 6 : 0);
      add(i % 3 === 2 ? 'bulb' : 'lantern', x, y, row ? 0.62 : 0.8, 1,
        { c: colors[(i + row * 3) % colors.length] });
    }
  });

  // --- structures ---------------------------------------------------------
  add(def.centre, 320, horizon + 6, 1, 2, { diffable: false, c: def.accent, c2: def.accent2 });
  const stallXs = layout === 'stalls' ? [104, 536] : layout === 'plaza' ? [index % 2 ? 92 : 548] : [];
  stallXs.forEach((x) => add('stall', x, horizon + 4, 1, 2, { diffable: false, c: def.roof, c2: def.cream }));

  // signs: one on the centrepiece, one per stall / side post
  add('sign', 320, layout === 'roofs' ? horizon - 82 : horizon - 148, 1.05, 3, { text: def.signs[0], c: def.wood, c2: def.cream, flip: false });
  if (stallXs.length) stallXs.forEach((x, i) =>
    add('sign', x, horizon - 128, 0.78, 3, { text: def.signs[(i + 1) % def.signs.length], c: def.wood, c2: def.cream, flip: false }));
  else {
    add('sign', 74, horizon - 96, 0.8, 3, { text: def.signs[1], c: def.wood, c2: def.cream, flip: false });
    add('sign', 566, horizon - 96, 0.8, 3, { text: def.signs[2], c: def.wood, c2: def.cream, flip: false });
  }

  // --- shelf / counter clutter ---------------------------------------------
  const shelfRows = [];
  stallXs.forEach((x) => {
    shelfRows.push({ y: horizon - 78, xs: [-54, -27, 0, 27, 54].map((d) => x + d), s: 0.72 });
    shelfRows.push({ y: horizon - 30, xs: [-56, -28, 0, 28, 56].map((d) => x + d), s: 0.85 });
  });
  if (layout === 'front') {
    shelfRows.push({ y: horizon - 92, xs: [70, 130, 510, 570], s: 0.8 });
    shelfRows.push({ y: horizon - 34, xs: [56, 116, 176, 464, 524, 584], s: 0.88 });
  } else if (layout === 'roofs') {
    shelfRows.push({ y: horizon - 66, xs: [66, 128, 512, 574], s: 0.8 });
    shelfRows.push({ y: horizon - 18, xs: [80, 150, 490, 560], s: 0.9 });
  } else {
    shelfRows.push({ y: horizon - 16, xs: [222, 262, 302, 342, 382, 422], s: 0.85 });
  }
  if (layout === 'plaza') shelfRows.push({ y: horizon - 70, xs: [196, 444], s: 0.8 });
  shelfRows.forEach((row) => row.xs.forEach((x) => {
    add(pick(rng, def.shelf), x + range(rng, -4, 4), row.y + range(rng, -2, 2), row.s * range(rng, 0.9, 1.1), 3);
  }));

  // window / ledge extras for depth
  for (let i = 0; i < 10; i++) {
    const x = 34 + i * 64 + range(rng, -16, 16);
    add(pick(rng, ['candle', 'flowers', 'lanternTall', 'jar', 'plant']), x, horizon - 118 + range(rng, -6, 10), 0.66, 3);
  }

  // --- ground crowd, animals and clutter ------------------------------------
  const groundY = water ? 500 : 478;
  const crowdXs = shuffled(rng, [70, 138, 206, 274, 342, 410, 478, 546, 596]).slice(0, def.crowd);
  crowdXs.forEach((x) => {
    add('person', x + range(rng, -10, 10), groundY + range(rng, -8, 26), range(rng, 0.95, 1.18), 4,
      { c: pick(rng, ROBES), c2: pick(rng, SKIN) });
  });
  const animalXs = shuffled(rng, [104, 240, 376, 512, 168, 444]).slice(0, Math.min(3, def.animals.length + 1));
  animalXs.forEach((x, i) => {
    add(def.animals[i % def.animals.length], x + range(rng, -12, 12), groundY + range(rng, 34, 50),
      range(rng, 0.8, 1.05), 4);
  });
  const clutterXs = shuffled(rng, [44, 118, 188, 258, 328, 398, 468, 538, 600]);
  clutterXs.slice(0, 8).forEach((x) => {
    add(pick(rng, def.groundPool), x + range(rng, -8, 8), groundY + range(rng, 36, 52), range(rng, 0.8, 1.1), 4);
  });
  // small scattered ground details (not diffable: pure density)
  for (let i = 0; i < 22; i++) {
    add(pick(rng, ['candle', 'flowers', 'jar', 'gift', 'mushroom', 'shoes']),
      range(rng, 30, 610), range(rng, groundY + 30, 548), range(rng, 0.42, 0.6), 4, { diffable: false });
  }
  // foreground framing pieces, half-cropped at the corners
  add('plant', 26, 548, 1.7, 5, { diffable: false });
  add('lanternTall', 618, 540, 1.55, 5, { diffable: false, c: def.accent });
  add('crate', 606, 552, 1.35, 5, { diffable: false });
  add('flowers', 44, 556, 1.3, 5, { diffable: false });

  props.sort((a, b) => a.layer - b.layer || a.y - b.y);

  // --- choose twelve well-spread differences --------------------------------
  const candidates = props.filter((p) => p.diffable && p.x > 54 && p.x < 586 && p.y > 56 && p.y < 534);
  const kinds = shuffled(rng, ['recolor', 'vanish', 'flip', 'grow', 'recolor', 'swap',
    'appear', 'recolor', 'shrink', 'flip', 'vanish', 'text']);
  const chosen = [];
  const pool = shuffled(rng, candidates);
  // greedy max-min distance so markers cover the whole panel
  while (chosen.length < DIFFS_PER_SCENE && pool.length) {
    let best = null, bestScore = -1;
    for (const p of pool) {
      const d = chosen.length
        ? Math.min(...chosen.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))
        : 999;
      if (chosen.length && d < 46) continue; // keep markers well spread
      const score = d + rng() * 26;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (!best) best = pool[0];
    chosen.push(best);
    pool.splice(pool.indexOf(best), 1);
  }

  const diffs = [];
  const spareSlots = [[150, horizon - 52], [490, horizon - 52], [320, groundY + 30], [212, horizon - 26], [428, horizon - 26]];
  const kindQueue = kinds.slice();
  chosen.forEach((p, i) => {
    // take the first queued kind this prop can actually perform, so the
    // twelve changes stay varied instead of collapsing into recolors
    let ki = kindQueue.findIndex((k) =>
      k === 'flip' ? FLIPPABLE.has(p.type)
      : k === 'swap' ? Boolean(SWAP_PAIRS[p.type])
      : k === 'text' ? p.type === 'sign' || props.some((q) => q.type === 'sign' && !q.alt)
      : true);
    if (ki === -1) ki = 0;
    let kind = kindQueue.splice(ki, 1)[0];
    if (kind === 'text' && p.type !== 'sign') {
      const sign = props.find((q) => q.type === 'sign' && !q.alt && !chosen.includes(q)
        && chosen.every((c) => c === p || Math.hypot(c.x - q.x, c.y - q.y) >= 66));
      if (sign) { p = sign; } else kind = 'recolor';
    }
    const label = TYPE_LABELS[p.type] ?? p.type;
    let text = '';
    if (kind === 'recolor') {
      let alt = pick(rng, colors);
      if (alt === p.c) alt = colors[(colors.indexOf(alt) + 5) % colors.length];
      p.alt = { c: alt };
      text = `The ${label} changed colour`;
    } else if (kind === 'vanish') {
      p.only = 'orig';
      text = `The ${label} vanished`;
    } else if (kind === 'appear' && Math.max(...spareSlots.map(([x, y]) =>
        Math.min(...chosen.map((c) => Math.hypot(c.x - x, c.y - y))))) < 58) {
      let alt = pick(rng, colors);
      if (alt === p.c) alt = colors[(colors.indexOf(alt) + 5) % colors.length];
      p.alt = { c: alt };
      text = `The ${label} changed colour`;
    } else if (kind === 'appear') {
      const [sx, sy] = spareSlots
        .map(([x, y]) => [x, y, Math.min(...chosen.map((c) => Math.hypot(c.x - x, c.y - y)))])
        .sort((a, b) => b[2] - a[2])[0];
      const extra = {
        type: pick(rng, def.shelf), x: sx + range(rng, -10, 10), y: sy, s: 0.9, layer: 3,
        c: pick(rng, colors), c2: pick(rng, colors), flip: rng() < 0.5, v: Math.floor(rng() * 4),
        text: null, label: '', diffable: false, only: 'alt', alt: null,
      };
      extra.label = TYPE_LABELS[extra.type] ?? extra.type;
      props.push(extra);
      props.sort((a, b) => a.layer - b.layer || a.y - b.y);
      diffs.push({ x: extra.x, y: extra.y, r: 34, kind, label: `A ${extra.label} appeared from nowhere`, prop: extra });
      return;
    } else if (kind === 'flip') {
      p.alt = { flip: !p.flip };
      text = `The ${label} turned around`;
    } else if (kind === 'grow') {
      p.alt = { s: p.s * 1.38 };
      text = `The ${label} grew bigger`;
    } else if (kind === 'shrink') {
      p.alt = { s: p.s * 0.62 };
      text = `The ${label} shrank`;
    } else if (kind === 'swap') {
      const to = SWAP_PAIRS[p.type];
      p.alt = { type: to };
      text = `The ${label} became a ${TYPE_LABELS[to] ?? to}`;
    } else if (kind === 'text') {
      const words = def.signs.filter((w) => w !== p.text);
      const altText = words.length ? pick(rng, words) : `${p.text}!`;
      p.alt = { text: altText };
      text = `The sign now reads “${altText}”`;
    }
    diffs.push({ x: p.x, y: p.y, r: Math.max(24, Math.min(46, 30 * p.s)), kind, label: text, prop: p });
  });

  return { index, def, props, diffs, horizon };
}

export function buildAllScenes() {
  return SCENES.map((_, i) => buildScene(i));
}
