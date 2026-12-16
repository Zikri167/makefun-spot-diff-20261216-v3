// A Thousand Lanterns — game shell: state, input, HUD, overlays, markers,
// magnifier, hints, confetti and the five modes. Scene art lives in
// paint.js, scene data in scenes.js, rules in logic.js.

import { buildAllScenes, PANEL_W, PANEL_H } from './scenes.js';
import { drawPanel, renderThumb } from './paint.js';
import { MODES, modeById, findScore, starsFor, formatClock, finaleTitle, DIFFS_PER_SCENE, SCENE_COUNT } from './logic.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const scenes = buildAllScenes();
const params = new URLSearchParams(location.search);
const shotMode = params.has('shot');

const store = {
  load() {
    try { return JSON.parse(localStorage.getItem('thousand-lanterns-v1')) ?? {}; }
    catch { return {}; }
  },
  save(data) {
    try { localStorage.setItem('thousand-lanterns-v1', JSON.stringify(data)); } catch { /* private mode */ }
  },
};
const progress = store.load();
progress.stars ??= {};
progress.best ??= {};

const state = {
  sceneIdx: Math.min(SCENE_COUNT - 1, Math.max(0, progress.scene ?? 0)),
  mode: modeById(progress.mode ?? 'classic'),
  found: new Set(),       // diff indices found, in find order via foundOrder
  foundOrder: [],
  score: 0,
  streak: 0,
  bestStreak: 0,
  wrong: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  timeLeft: 0,            // countdown modes
  timeUsed: 0,            // count-up / elapsed
  playing: false,
  paused: false,
  over: false,
  hintDiff: -1,
  hintUntil: 0,
  zoom: false,
  pointer: null,          // {side,x,y} in panel coords
  reticle: { side: 'alt', x: PANEL_W / 2, y: PANEL_H / 2, show: false },
  flashes: [],            // {side,x,y,kind,t0}
  floaters: [],           // {side,x,y,text,t0}
  confetti: [],
  marathon: null,         // {score,time,stars} while chaining
  animT: 0,
  lastTickSecond: -1,
};

const cv = { orig: $('cvOrig'), alt: $('cvAlt') };
const ctx2d = { orig: cv.orig.getContext('2d'), alt: cv.alt.getContext('2d') };
const SCALE = cv.orig.width / PANEL_W; // backing store is 2x panel coords

// ------------------------------------------------------------------ helpers
function toast(text, ms = 1900) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), ms);
}
function setLog(html) { $('log').innerHTML = html; }
function scene() { return scenes[state.sceneIdx]; }
function remaining() { return DIFFS_PER_SCENE - state.found.size; }

function saveProgress() {
  progress.mode = state.mode.id;
  progress.scene = state.sceneIdx;
  store.save(progress);
}

// ------------------------------------------------------------------ HUD
const pipsEl = $('counterPips');
for (let i = 0; i < DIFFS_PER_SCENE; i++) {
  const pip = document.createElement('span');
  pip.className = 'pip';
  pipsEl.appendChild(pip);
}
function refreshHud() {
  const found = state.found.size;
  $('counterFound').textContent = `${found} of ${DIFFS_PER_SCENE} found`;
  $('counterLeft').textContent = remaining() === 0 ? 'ALL FOUND!' : `${remaining()} LEFT TO FIND`;
  [...pipsEl.children].forEach((pip, i) => pip.classList.toggle('on', i < found));
  $('scoreVal').textContent = state.score.toLocaleString('en-US');
  $('streakVal').textContent = `×${state.streak}`;
  const def = scene().def;
  $('sceneName').textContent = def.name;
  $('sceneSub').textContent = `Scene ${state.sceneIdx + 1} of ${SCENE_COUNT} · ${state.mode.name} mode`;
  $('hintBadge').textContent = state.hintsLeft === Infinity ? '∞' : state.hintsLeft;
  $('btnHint').disabled = state.hintsLeft <= 0 || state.over;
  $('btnZoom').classList.toggle('on', state.zoom);
  refreshClock();
}
function refreshClock() {
  const mode = state.mode;
  if (mode.clock === 'none') {
    $('timeLabel').textContent = 'ZEN';
    $('timeVal').textContent = '∞';
    $('timeStat').classList.remove('warn');
    return;
  }
  const t = mode.clock === 'down' ? state.timeLeft : state.timeUsed;
  $('timeLabel').textContent = mode.clock === 'down' ? 'TIME LEFT' : 'TIME';
  $('timeVal').textContent = formatClock(t);
  $('timeStat').classList.toggle('warn', mode.clock === 'down' && state.timeLeft <= 15 && state.playing);
}

// mode buttons (footer + map)
function buildModeButtons(container, onPick) {
  container.innerHTML = '';
  MODES.forEach((m) => {
    const b = document.createElement('button');
    b.className = 'btn' + (m.id === state.mode.id ? ' on' : '');
    b.textContent = m.name;
    b.title = m.blurb;
    b.onclick = () => { sfx.click(); onPick(m); };
    container.appendChild(b);
  });
}
function refreshModeButtons() {
  buildModeButtons($('modes'), (m) => startScene(state.sceneIdx, m));
  buildModeButtons($('mapModes'), (m) => { state.mode = m; refreshModeButtons(); refreshHud(); saveProgress(); });
}

// ------------------------------------------------------------------ flow
function startScene(idx, mode = state.mode, keepMarathon = false) {
  state.sceneIdx = idx;
  state.mode = mode;
  state.found = new Set();
  state.foundOrder = [];
  state.score = keepMarathon && state.marathon ? state.marathon.score : 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.wrong = 0;
  state.hintsLeft = mode.hints;
  state.hintsUsed = 0;
  state.timeLeft = mode.startSeconds;
  state.timeUsed = keepMarathon && state.marathon ? state.marathon.time : 0;
  state.playing = true;
  state.paused = false;
  state.over = false;
  state.hintDiff = -1;
  state.flashes = [];
  state.floaters = [];
  state.confetti = [];
  if (!keepMarathon) state.marathon = mode.chainScenes ? { score: 0, time: 0, stars: 0 } : null;
  hideOverlays();
  refreshModeButtons();
  refreshHud();
  setLog(`<b>${scene().def.name}</b> — ${scene().def.sub}. Find the <b>12 differences</b>. ${mode.blurb}`);
  saveProgress();
}

function hideOverlays() {
  document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show'));
}
function showOverlay(id) {
  hideOverlays();
  $(id).classList.add('show');
}

function completeScene() {
  state.over = true;
  state.playing = false;
  const mode = state.mode;
  let bonus = 0;
  if (mode.clock === 'down' && mode.timeBonusPerSecondLeft) {
    bonus = Math.ceil(state.timeLeft) * mode.timeBonusPerSecondLeft;
    state.score += bonus;
  }
  const stars = starsFor(mode, state.timeUsed, state.wrong, state.hintsUsed);
  const prev = progress.stars[state.sceneIdx] ?? 0;
  if (stars > prev) progress.stars[state.sceneIdx] = stars;
  const bestKey = `${state.sceneIdx}:${mode.id}`;
  if (state.score > (progress.best[bestKey] ?? 0)) progress.best[bestKey] = state.score;
  saveProgress();
  sfx.win();
  burstConfetti();
  refreshHud();

  if (mode.chainScenes && state.marathon) {
    state.marathon.score = state.score;
    state.marathon.time = state.timeUsed;
    state.marathon.stars += stars;
    if (state.sceneIdx < SCENE_COUNT - 1) {
      toast(`Scene ${state.sceneIdx + 1} clear! Next lantern…`, 1600);
      setTimeout(() => { if (!shotMode) startScene(state.sceneIdx + 1, mode, true); }, 1700);
      return;
    }
    // marathon finished all sixteen
    $('finaleTitle').textContent = finaleTitle(state.score, state.timeUsed);
    $('finaleSub').textContent = `Marathon complete — all 192 differences across 16 scenes. The whole market glows because of you.`;
    $('finaleScore').textContent = state.score.toLocaleString('en-US');
    $('finaleTime').textContent = formatClock(state.timeUsed);
    $('finaleStars').textContent = `${state.marathon.stars} / 48`;
    setTimeout(() => showOverlay('finaleOverlay'), 900);
    return;
  }

  const totalStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const scenesDone = Object.keys(progress.stars).length;
  $('winStars').innerHTML = '★'.repeat(stars) + `<span class="dim">${'★'.repeat(3 - stars)}</span>`;
  $('winTitle').textContent = `${scene().def.name} — complete!`;
  $('winSub').textContent = bonus
    ? `All 12 found, with ${formatClock(state.timeLeft)} to spare (+${bonus} time bonus). Market progress: ${scenesDone}/16 scenes, ${totalStars}/48 stars.`
    : `All 12 differences found. Market progress: ${scenesDone}/16 scenes, ${totalStars}/48 stars.`;
  $('winTime').textContent = formatClock(state.timeUsed);
  $('winScore').textContent = state.score.toLocaleString('en-US');
  $('winWrong').textContent = state.wrong;
  $('winStreak').textContent = `×${state.bestStreak}`;
  $('winNext').textContent = state.sceneIdx < SCENE_COUNT - 1 ? 'Next scene ▶' : '🗺 Market map';
  setTimeout(() => { if (!shotMode) showOverlay('winOverlay'); }, 950);
}

function loseScene() {
  state.over = true;
  state.playing = false;
  sfx.lose();
  $('loseTitle').textContent = state.mode.id === 'ember' ? 'The lantern went out' : 'Out of time';
  $('loseSub').textContent = `You found ${state.found.size} of 12 in ${scene().def.name} — ${remaining()} still hide in the crowd.`;
  showOverlay('loseOverlay');
  refreshHud();
}

// ------------------------------------------------------------------ tapping
function tap(side, x, y) {
  if (!state.playing || state.paused || state.over) return;
  const diffs = scene().diffs;
  let hit = -1, hitDist = Infinity;
  diffs.forEach((d, i) => {
    if (state.found.has(i)) return;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r + 8 && dist < hitDist) { hit = i; hitDist = dist; }
  });
  if (hit >= 0) {
    state.found.add(hit);
    state.foundOrder.push(hit);
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const gained = findScore(state.mode, state.streak);
    state.score += gained;
    if (state.mode.findAddsSeconds) state.timeLeft += state.mode.findAddsSeconds;
    if (state.hintDiff === hit) state.hintDiff = -1;
    const d = diffs[hit];
    state.floaters.push({ side, x: d.x, y: d.y - d.r - 8, text: `+${gained}`, t0: state.animT });
    sfx.find(state.streak);
    setLog(`✓ <b>${d.label}.</b> ${remaining() === 0 ? 'That was the last one!' : `${remaining()} left to find.`}${state.streak >= 3 ? ` 🔥 Streak ×${state.streak}!` : ''}`);
    refreshHud();
    if (remaining() === 0) completeScene();
  } else {
    state.wrong += 1;
    state.streak = 0;
    const mode = state.mode;
    state.score = Math.max(0, state.score - mode.wrongPenaltyScore);
    if (mode.clock === 'down') state.timeLeft = Math.max(0, state.timeLeft - mode.wrongPenaltySeconds);
    if (mode.clock === 'up') state.timeUsed += mode.wrongPenaltySeconds;
    state.flashes.push({ side, x, y, t0: state.animT });
    const wrap = side === 'orig' ? $('wrapOrig') : $('wrapAlt');
    wrap.classList.remove('shake');
    void wrap.offsetWidth;
    wrap.classList.add('shake');
    sfx.wrong();
    const cost = mode.id === 'zen' ? 'Zen forgives you.' :
      `−${mode.wrongPenaltySeconds}s${mode.wrongPenaltyScore ? `, −${mode.wrongPenaltyScore} pts` : ''}. Streak broken.`;
    setLog(`✗ Nothing different there. ${cost} <b>${remaining()} left.</b>`);
    refreshHud();
    if (mode.clock === 'down' && state.timeLeft <= 0) loseScene();
  }
}

function useHint() {
  if (!state.playing || state.paused || state.over) return;
  if (state.hintsLeft <= 0) { toast('No hints left in this mode'); return; }
  const open = scene().diffs.map((d, i) => i).filter((i) => !state.found.has(i));
  if (!open.length) return;
  state.hintDiff = open[Math.floor(Math.random() * open.length)];
  state.hintUntil = state.animT + 3.2;
  if (state.hintsLeft !== Infinity) state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.streak = 0;
  sfx.hint();
  setLog('💡 A lantern glows near something that changed…');
  refreshHud();
}

// ------------------------------------------------------------------ drawing
function drawMarker(ctx, d, number, t, pop) {
  const r = d.r * (pop ? 1 + 0.35 * Math.max(0, 1 - pop * 3) : 1);
  ctx.save();
  ctx.strokeStyle = 'rgba(20,8,28,0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -t * 14;
  ctx.beginPath(); ctx.arc(d.x, d.y, r - 5, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // number badge at upper right of the ring
  const bx = d.x + r * 0.74, by = d.y - r * 0.74;
  ctx.beginPath(); ctx.arc(bx, by, 13.5, 0, Math.PI * 2);
  ctx.fillStyle = '#e8452c'; ctx.fill();
  ctx.strokeStyle = '#fff3da'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '900 14px "Avenir Next","Segoe UI",sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(number), bx, by + 0.5);
  ctx.restore();
}

function drawPanelWithOverlays(side) {
  const ctx = ctx2d[side];
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  drawPanel(ctx, scene(), side, state.animT);

  // hint glow
  if (state.hintDiff >= 0 && state.animT < state.hintUntil && !state.found.has(state.hintDiff)) {
    const d = scene().diffs[state.hintDiff];
    const pulse = 0.62 + 0.38 * Math.sin(state.animT * 6);
    const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r + 34);
    g.addColorStop(0, `rgba(255,220,130,${0.5 * pulse})`);
    g.addColorStop(0.65, `rgba(255,190,90,${0.26 * pulse})`);
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,224,150,${0.85 * pulse})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -state.animT * 26;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 13, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  // found markers on both panels
  state.foundOrder.forEach((diffIdx, order) => {
    drawMarker(ctx, scene().diffs[diffIdx], order + 1, state.animT, 0);
  });

  // wrong-tap X flashes
  state.flashes = state.flashes.filter((f) => state.animT - f.t0 < 0.55);
  state.flashes.filter((f) => f.side === side).forEach((f) => {
    const a = 1 - (state.animT - f.t0) / 0.55;
    ctx.save();
    ctx.strokeStyle = `rgba(255,90,70,${a})`;
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    const r = 15;
    ctx.beginPath();
    ctx.moveTo(f.x - r, f.y - r); ctx.lineTo(f.x + r, f.y + r);
    ctx.moveTo(f.x + r, f.y - r); ctx.lineTo(f.x - r, f.y + r);
    ctx.stroke();
    ctx.restore();
  });

  // floating score text
  state.floaters = state.floaters.filter((f) => state.animT - f.t0 < 1.15);
  state.floaters.filter((f) => f.side === side).forEach((f) => {
    const age = state.animT - f.t0;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / 1.15);
    ctx.font = '900 25px "Avenir Next","Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(32,14,40,0.9)';
    const yy = f.y - age * 42;
    ctx.strokeText(f.text, f.x, yy);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(f.text, f.x, yy);
    ctx.restore();
  });

  // keyboard reticle
  if (state.reticle.show && state.reticle.side === side && state.playing && !state.paused) {
    const { x, y } = state.reticle;
    ctx.save();
    ctx.strokeStyle = 'rgba(20,8,28,0.8)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#7ad8d8'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    [[0, -30, 0, -13], [0, 13, 0, 30], [-30, 0, -13, 0], [13, 0, 30, 0]]
      .forEach(([x0, y0, x1, y1]) => { ctx.moveTo(x + x0, y + y0); ctx.lineTo(x + x1, y + y1); });
    ctx.stroke();
    ctx.fillStyle = '#7ad8d8';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // confetti
  state.confetti.forEach((c) => {
    if (c.side !== side) return;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  });

  // magnifier lens: snapshot the just-drawn panel first (drawing a canvas
  // onto itself can smear), then paint the sampled patch back enlarged,
  // brightened and saturated so the zoomed detail reads clearly.
  if (state.zoom && state.pointer && state.pointer.side === side && state.playing && !state.paused) {
    const { x, y } = state.pointer;
    const R = 104, zoomK = 2.6;
    if (!drawPanelWithOverlays._snap) drawPanelWithOverlays._snap = document.createElement('canvas');
    const snap = drawPanelWithOverlays._snap;
    if (snap.width !== cv[side].width || snap.height !== cv[side].height) {
      snap.width = cv[side].width;
      snap.height = cv[side].height;
    }
    snap.getContext('2d').drawImage(cv[side], 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const srcR = (R / zoomK) * SCALE;
    ctx.filter = 'brightness(1.22) saturate(1.18) contrast(1.05)';
    ctx.drawImage(snap,
      x * SCALE - srcR, y * SCALE - srcR, srcR * 2, srcR * 2,
      (x - R) * SCALE, (y - R) * SCALE, R * 2 * SCALE, R * 2 * SCALE);
    ctx.filter = 'none';
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    // warm glass glow: bright heart, gentle vignette at the rim
    const glow = ctx.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.1, x, y, R);
    glow.addColorStop(0, 'rgba(255,236,190,0.20)');
    glow.addColorStop(0.55, 'rgba(255,220,160,0.05)');
    glow.addColorStop(1, 'rgba(24,10,36,0.22)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save();
    // handle first so the rim overlaps its root
    ctx.strokeStyle = '#8a6428'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + R * 0.7, y + R * 0.7);
    ctx.lineTo(x + R * 0.7 + 46, y + R * 0.7 + 46);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,140,0.65)'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + R * 0.7 - 3, y + R * 0.7 + 3);
    ctx.lineTo(x + R * 0.7 + 40, y + R * 0.7 + 49);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,8,28,0.9)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(x, y, R + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f5b942'; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.arc(x, y, R + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, R - 13, Math.PI * 1.02, Math.PI * 1.42); ctx.stroke();
    // focal point marker at the exact centre being enlarged
    ctx.strokeStyle = 'rgba(255,243,218,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,243,218,0.9)';
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    // zoom badge on the lower-left rim
    const bx = x - R * 0.72, by = y + R * 0.72;
    ctx.beginPath(); ctx.arc(bx, by, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#2a1540'; ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 13px "Avenir Next","Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('×2.6', bx, by + 0.5);
    ctx.restore();
  }
}

function burstConfetti() {
  const colors = ['#f5b942', '#e8452c', '#2e8a8a', '#d65d8f', '#7ac74f', '#ffd166', '#8a5adf'];
  ['orig', 'alt'].forEach((side) => {
    for (let i = 0; i < 90; i++) {
      state.confetti.push({
        side,
        x: Math.random() * PANEL_W,
        y: -20 - Math.random() * 190,
        vx: (Math.random() - 0.5) * 46,
        vy: 66 + Math.random() * 96,
        w: 6 + Math.random() * 7,
        h: 9 + Math.random() * 9,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 7,
        color: colors[i % colors.length],
      });
    }
  });
}

// ------------------------------------------------------------------ map
let mapBuilt = false;
function buildMap() {
  const grid = $('mapGrid');
  grid.innerHTML = '';
  scenes.forEach((sc, i) => {
    const cell = document.createElement('button');
    cell.className = 'mapCell' + (i === state.sceneIdx ? ' current' : '');
    const thumb = renderThumb(sc, 320, 280);
    cell.appendChild(thumb);
    const stars = progress.stars[i] ?? 0;
    cell.insertAdjacentHTML('beforeend',
      `<span class="num">${i + 1}</span>` +
      `<span class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>` +
      `<span class="cap">${sc.def.name}</span>`);
    cell.onclick = () => { sfx.click(); startScene(i, state.mode); };
    grid.appendChild(cell);
  });
  const done = Object.keys(progress.stars).length;
  const totalStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  $('mapSub').textContent =
    `Sixteen scenes, twelve differences in each — 192 in all. Progress: ${done}/16 scenes cleared, ${totalStars}/48 stars.`;
  mapBuilt = true;
}
function openMap() {
  buildMap();
  refreshModeButtons();
  showOverlay('mapOverlay');
}

// ------------------------------------------------------------------ input
function panelPos(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * PANEL_W,
    y: ((ev.clientY - rect.top) / rect.height) * PANEL_H,
  };
}
['orig', 'alt'].forEach((side) => {
  const canvas = cv[side];
  canvas.addEventListener('pointermove', (ev) => {
    state.pointer = { side, ...panelPos(canvas, ev) };
  });
  canvas.addEventListener('pointerleave', () => {
    if (state.pointer?.side === side) state.pointer = null;
  });
  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const pos = panelPos(canvas, ev);
    state.pointer = { side, ...pos };
    state.reticle = { side, x: pos.x, y: pos.y, show: false };
    tap(side, pos.x, pos.y);
  });
});

document.addEventListener('keydown', (ev) => {
  const key = ev.key;
  if (key === 'Tab') {
    ev.preventDefault();
    state.reticle.side = state.reticle.side === 'orig' ? 'alt' : 'orig';
    state.reticle.show = true;
    return;
  }
  const step = ev.shiftKey ? 42 : 17;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[key]) {
    ev.preventDefault();
    state.reticle.show = true;
    state.reticle.x = Math.max(14, Math.min(PANEL_W - 14, state.reticle.x + moves[key][0]));
    state.reticle.y = Math.max(14, Math.min(PANEL_H - 14, state.reticle.y + moves[key][1]));
  } else if (key === 'Enter' || key === ' ') {
    if (state.reticle.show) {
      ev.preventDefault();
      tap(state.reticle.side, state.reticle.x, state.reticle.y);
    }
  } else if (key === 'h' || key === 'H') useHint();
  else if (key === 'z' || key === 'Z') toggleZoom();
  else if (key === 'p' || key === 'P' || key === 'Escape') togglePause();
  else if (key === 'm' || key === 'M') openMap();
});

function toggleZoom() {
  state.zoom = !state.zoom;
  sfx.click();
  toast(state.zoom ? '🔍 Magnifier on — point at a panel' : 'Magnifier off', 1300);
  refreshHud();
}
function togglePause() {
  if (state.over || !state.playing) return;
  state.paused = !state.paused;
  if (state.paused) showOverlay('pauseOverlay');
  else hideOverlays();
  sfx.click();
}

$('btnHint').onclick = useHint;
$('btnZoom').onclick = toggleZoom;
$('btnMap').onclick = () => { sfx.click(); openMap(); };
$('btnPause').onclick = togglePause;
$('btnRestart').onclick = () => { sfx.click(); startScene(state.sceneIdx, state.mode, !!state.marathon); };
$('btnSound').onclick = (ev) => { ev.currentTarget.textContent = sfx.toggle() ? '🔊' : '🔇'; };
$('mapClose').onclick = () => { sfx.click(); hideOverlays(); };
$('mapPlay').onclick = () => { sfx.click(); startScene(state.sceneIdx, state.mode); };
$('mapHow').onclick = () => { sfx.click(); showOverlay('howOverlay'); };
$('howClose').onclick = () => { sfx.click(); hideOverlays(); };
$('winNext').onclick = () => {
  sfx.click();
  if (state.sceneIdx < SCENE_COUNT - 1) startScene(state.sceneIdx + 1, state.mode);
  else openMap();
};
$('winReplay').onclick = () => { sfx.click(); startScene(state.sceneIdx, state.mode); };
$('winMap').onclick = () => { sfx.click(); openMap(); };
$('finaleAgain').onclick = () => { sfx.click(); startScene(0, state.mode); };
$('finaleMap').onclick = () => { sfx.click(); openMap(); };
$('pauseResume').onclick = togglePause;
$('pauseRestart').onclick = () => { sfx.click(); startScene(state.sceneIdx, state.mode, !!state.marathon); };
$('pauseMap').onclick = () => { sfx.click(); state.paused = false; openMap(); };
$('loseRetry').onclick = () => { sfx.click(); startScene(state.sceneIdx, state.mode, !!state.marathon); };
$('loseMap').onclick = () => { sfx.click(); openMap(); };

// ------------------------------------------------------------------ loop
let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (!shotMode) state.animT += dt;
  if (state.playing && !state.paused && !state.over && !shotMode) {
    const mode = state.mode;
    if (mode.clock === 'down') {
      state.timeLeft -= dt;
      state.timeUsed += dt;
      const whole = Math.ceil(state.timeLeft);
      if (whole <= 10 && whole >= 1 && whole !== state.lastTickSecond) {
        state.lastTickSecond = whole;
        sfx.tick();
      }
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        refreshClock();
        loseScene();
      }
    } else if (mode.clock === 'up') {
      state.timeUsed += dt;
    } else {
      state.timeUsed += dt;
    }
    refreshClock();
  }
  // confetti physics
  if (state.confetti.length) {
    state.confetti = state.confetti.filter((c) => c.y < PANEL_H + 30);
    state.confetti.forEach((c) => {
      c.x += c.vx * dt + Math.sin(state.animT * 3 + c.rot) * 22 * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    });
  }
  drawPanelWithOverlays('orig');
  drawPanelWithOverlays('alt');
  frame.count = (frame.count ?? 0) + 1;
  if (!shotMode || frame.count < 4) requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ boot / shots
function applyShotPreset(n) {
  state.animT = 2.35;
  const mark = (idx, count) => {
    // spread the pre-found markers across the panel for a lively cover
    const order = scene().diffs.map((d, i) => i)
      .sort((a, b) => (scene().diffs[a].x + scene().diffs[a].y * 0.7) - (scene().diffs[b].x + scene().diffs[b].y * 0.7));
    const chosen = [];
    for (let i = 0; i < count; i++) chosen.push(order[Math.floor((i * order.length) / count)]);
    chosen.forEach((i) => { state.found.add(i); state.foundOrder.push(i); });
  };
  if (n === 1) {
    startScene(0, modeById('classic'));
    mark(0, 5);
    state.score = 1475; state.streak = 3; state.bestStreak = 3; state.timeUsed = 84;
    state.hintsLeft = 3;
    setLog('✓ <b>The round lantern changed colour.</b> 7 left. 🔥 ×3');
  } else if (n === 2) {
    startScene(9, modeById('blitz'));
    mark(9, 4);
    state.score = 1150; state.streak = 2; state.bestStreak = 2;
    state.timeLeft = 57; state.timeUsed = 33; state.hintsLeft = 0; state.hintsUsed = 1;
    const open = scene().diffs.map((d, i) => i).filter((i) => !state.found.has(i));
    state.hintDiff = open[Math.floor(open.length / 2)];
    state.hintUntil = Infinity;
    setLog('💡 A lantern glows near a change… <b>8 left.</b>');
  } else if (n === 3) {
    startScene(14, modeById('classic'));
    // hand-picked finds, spread over the panel; the painted-sign difference
    // stays unfound so no marker ring covers the OBSERVATORY board — the
    // magnifier is hunting exactly that colour change.
    [4, 5, 0, 1, 6, 11, 7, 2].forEach((i) => { state.found.add(i); state.foundOrder.push(i); });
    state.score = 2380; state.streak = 5; state.bestStreak = 5; state.timeUsed = 132;
    state.hintsLeft = 2;
    state.zoom = true;
    // lens over the dome and OBSERVATORY board: dense, bright detail
    // (sign lettering, candles, jars) that visibly enlarges instead of
    // a flat dark facade.
    state.pointer = { side: 'alt', x: 322, y: 314 };
    setLog('✓ <b>The woven basket changed colour.</b> 4 left. 🔥 ×5');
  } else if (n === 4) {
    startScene(0, modeById('marathon'));
    [3, 3, 2, 3, 2, 3, 1, 3].forEach((s, i) => { progress.stars[i] = s; });
    state.score = 0;
    openMap();
  }
  state.playing = true;
  state.paused = false;
  refreshHud();
  refreshClock();
}

if (shotMode) {
  applyShotPreset(Number(params.get('shot')) || 1);
} else if (params.has('scene')) {
  startScene(Math.min(SCENE_COUNT - 1, Math.max(0, Number(params.get('scene')) || 0)),
    modeById(params.get('mode') ?? 'classic'));
  const preFound = Math.min(DIFFS_PER_SCENE, Number(params.get('found')) || 0);
  for (let i = 0; i < preFound; i++) { state.found.add(i); state.foundOrder.push(i); }
  refreshHud();
} else {
  startScene(state.sceneIdx, state.mode);
  if (!progress.seenHow) {
    progress.seenHow = true;
    saveProgress();
    showOverlay('howOverlay');
  }
}
requestAnimationFrame(frame);
