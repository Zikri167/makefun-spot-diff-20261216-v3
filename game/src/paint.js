// Procedural canvas painting for A Thousand Lanterns. No image assets:
// every lantern, stall, guest and goat is drawn from gradients, patterns
// and outlines at render time, so both panels are crisp at any size and
// the game works fully offline.

import { rngFrom, range } from './rng.js';
import { PANEL_W, PANEL_H } from './scenes.js';

const INK = 'rgba(32,16,38,0.62)';

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function ell(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function fillStroke(ctx, fill, lw = 1.6) {
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke();
}
function line(ctx, x0, y0, x1, y1, color, lw = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
function shadow(ctx, y, rx) {
  ctx.fillStyle = 'rgba(16,6,24,0.30)';
  ell(ctx, 0, y, rx, rx * 0.24); ctx.fill();
}
function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = g; circ(ctx, x, y, r); ctx.fill();
}
function stripes(ctx, x, y, w, h, c1, c2, n = 6) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? c1 : c2;
    ctx.fillRect(x + (w / n) * i, y, w / n + 0.5, h);
  }
}
function dots(ctx, cx, cy, r, color, n = 7) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    circ(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 2.1); ctx.fill();
  }
}
function face(ctx, x, y, r, skin, opts = {}) {
  circ(ctx, x, y, r); fillStroke(ctx, grad(ctx, x, y - r, x, y + r, [[0, shade(skin.startsWith('#') ? skin : '#f2c49b', 0.14)], [1, skin]]));
  ctx.fillStyle = '#33202e';
  circ(ctx, x - r * 0.36, y - r * 0.08, r * 0.11); ctx.fill();
  circ(ctx, x + r * 0.36, y - r * 0.08, r * 0.11); ctx.fill();
  ctx.strokeStyle = '#7a3a44'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y + r * 0.22, r * 0.38, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = 'rgba(240,120,130,0.5)';
  ell(ctx, x - r * 0.62, y + r * 0.3, r * 0.24, r * 0.15); ctx.fill();
  ell(ctx, x + r * 0.62, y + r * 0.3, r * 0.24, r * 0.15); ctx.fill();
  if (opts.moustache) {
    ctx.strokeStyle = '#4a3226'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y + r * 0.34, r * 0.42, 0.5, Math.PI - 0.5); ctx.stroke();
  }
}

// ---------------------------------------------------------------- backdrop
export function drawBackdrop(ctx, scene, time) {
  const { def, horizon } = scene;
  const rng = rngFrom(`sky:${def.name}`);
  ctx.fillStyle = grad(ctx, 0, 0, 0, PANEL_H, [[0, def.sky[0]], [0.62, def.sky[1]], [1, def.ground2]]);
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  // stars + moon with halo
  for (let i = 0; i < 90; i++) {
    const x = rng() * PANEL_W, y = rng() * 300, r = range(rng, 0.6, 1.9);
    const tw = 0.55 + 0.45 * Math.sin(time * 1.6 + i * 1.7);
    ctx.fillStyle = `rgba(255,244,214,${0.75 * tw})`;
    circ(ctx, x, y, r); ctx.fill();
  }
  glow(ctx, 566, 62, 74, 'rgba(255,236,190,0.5)');
  circ(ctx, 566, 62, 25); fillStroke(ctx, grad(ctx, 546, 40, 590, 86, [[0, '#fff6da'], [1, '#f0d492']]), 1.2);
  ctx.fillStyle = 'rgba(214,182,120,0.55)';
  circ(ctx, 556, 54, 5); ctx.fill(); circ(ctx, 576, 70, 4); ctx.fill(); circ(ctx, 566, 78, 3); ctx.fill();

  // far roofline silhouette with lit windows and chimneys
  ctx.fillStyle = shade(def.far, 0.22);
  let x = -10;
  const rng2 = rngFrom(`roofs:${def.name}`);
  const windows = [];
  while (x < PANEL_W + 10) {
    const w = range(rng2, 58, 104), top = horizon - range(rng2, 128, 196);
    ctx.fillRect(x, top + 26, w, horizon - top);
    poly(ctx, [[x - 5, top + 28], [x + w / 2, top], [x + w + 5, top + 28]]);
    ctx.fill();
    if (rng2() < 0.6) ctx.fillRect(x + w * 0.68, top - 12, 11, 26);
    for (let wy = top + 44; wy < horizon - 26; wy += 30)
      for (let wx = x + 10; wx < x + w - 12; wx += 24)
        if (rng2() < 0.62) windows.push([wx, wy, rng2()]);
    x += w + range(rng2, 2, 12);
  }
  windows.forEach(([wx, wy, r]) => {
    ctx.fillStyle = r < 0.75 ? 'rgba(255,196,96,0.92)' : 'rgba(170,220,255,0.8)';
    rr(ctx, wx, wy, 11, 15, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,28,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    line(ctx, wx + 5.5, wy, wx + 5.5, wy + 15, 'rgba(20,10,28,0.45)', 1);
  });

  if (def.layout === 'water') {
    // river band with lantern reflections, then the dock boards
    ctx.fillStyle = grad(ctx, 0, horizon - 34, 0, horizon + 96, [[0, shade(def.ground, 0.12)], [1, def.ground2]]);
    ctx.fillRect(0, horizon - 34, PANEL_W, 130);
    const rng3 = rngFrom(`water:${def.name}`);
    for (let i = 0; i < 46; i++) {
      const wx = rng3() * PANEL_W, wy = horizon - 22 + rng3() * 108, len = range(rng3, 12, 44);
      ctx.fillStyle = `rgba(255,${170 + (rng3() * 60) | 0},90,${range(rng3, 0.14, 0.4)})`;
      rr(ctx, wx, wy, len, 2.6, 1.3); ctx.fill();
    }
    ctx.fillStyle = grad(ctx, 0, horizon + 92, 0, PANEL_H, [[0, shade(def.wood, 0.08)], [1, shade(def.wood, -0.3)]]);
    ctx.fillRect(0, horizon + 92, PANEL_W, PANEL_H - horizon - 92);
    ctx.strokeStyle = 'rgba(30,16,10,0.5)'; ctx.lineWidth = 2;
    for (let px = 0; px <= PANEL_W; px += 64) line(ctx, px, horizon + 92, px - 18, PANEL_H, 'rgba(30,16,10,0.45)', 2);
    line(ctx, 0, horizon + 92, PANEL_W, horizon + 92, 'rgba(255,220,160,0.35)', 2.5);
  } else {
    // festival ground: warm boards / packed earth with a patterned runner rug
    ctx.fillStyle = grad(ctx, 0, horizon, 0, PANEL_H, [[0, shade(def.ground, 0.1)], [1, def.ground2]]);
    ctx.fillRect(0, horizon, PANEL_W, PANEL_H - horizon);
    ctx.strokeStyle = 'rgba(24,10,26,0.34)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 10; i++) {
      const gx = (PANEL_W / 10) * i;
      line(ctx, gx + (gx - 320) * -0.06, horizon, gx + (gx - 320) * 0.16, PANEL_H, 'rgba(24,10,26,0.30)', 2);
    }
    for (let i = 1; i < 4; i++) {
      const gy = horizon + (PANEL_H - horizon) * (i / 4) ** 1.35;
      line(ctx, 0, gy, PANEL_W, gy, 'rgba(24,10,26,0.26)', 2);
    }
    // central patterned rug
    const rugY = horizon + 66;
    poly(ctx, [[196, rugY], [444, rugY], [486, PANEL_H - 4], [154, PANEL_H - 4]]);
    fillStroke(ctx, grad(ctx, 0, rugY, 0, PANEL_H, [[0, shade(def.accent, -0.08)], [1, shade(def.accent, -0.34)]]), 2);
    ctx.save();
    poly(ctx, [[196, rugY], [444, rugY], [486, PANEL_H - 4], [154, PANEL_H - 4]]); ctx.clip();
    ctx.strokeStyle = 'rgba(255,232,194,0.75)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const yy = rugY + 14 + i * 22;
      ctx.beginPath();
      for (let xx = 150; xx <= 490; xx += 34) {
        ctx.moveTo(xx, yy); ctx.lineTo(xx + 17, yy + 10); ctx.lineTo(xx + 34, yy);
      }
      ctx.stroke();
    }
    dots(ctx, 320, rugY + 52, 44, 'rgba(255,214,140,0.8)', 9);
    ctx.restore();
    // glowing paper lanterns and confetti scattered on the ground
    const rngG = rngFrom(`ground:${def.name}`);
    for (let i = 0; i < 30; i++) {
      const gx = rngG() * PANEL_W, gy = horizon + 16 + rngG() * (PANEL_H - horizon - 26);
      const sc = 0.5 + (gy - horizon) / (PANEL_H - horizon);
      if (i % 3 === 0) {
        glow(ctx, gx, gy, 17 * sc, 'rgba(255,196,96,0.4)');
        ell(ctx, gx, gy, 6.5 * sc, 8 * sc);
        fillStroke(ctx, [def.accent, def.accent2, def.cream][i % 3], 1.1);
      } else {
        ctx.fillStyle = ['rgba(245,185,66,0.75)', 'rgba(214,93,143,0.7)', 'rgba(122,216,216,0.65)'][i % 3];
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(rngG() * 3);
        ctx.fillRect(-4 * sc, -2 * sc, 8 * sc, 4 * sc);
        ctx.restore();
      }
    }
  }

  // bunting swags strung across the mid-sky for festival density
  {
    const rngB = rngFrom(`bunting:${def.name}`);
    const flagCols = [def.accent, def.accent2, def.cream, '#2e8a8a', '#d65d8f'];
    [[-20, 168, 330, 196], [310, 188, 660, 158]].forEach(([x0, y0, x1, y1], sw) => {
      ctx.strokeStyle = 'rgba(18,10,26,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 58, x1, y1);
      ctx.stroke();
      for (let i = 0; i < 11; i++) {
        const t = (i + 0.5) / 11;
        const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
        const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (Math.max(y0, y1) + 58) + t * t * y1;
        poly(ctx, [[bx - 11, by], [bx + 11, by], [bx, by + 25]]);
        fillStroke(ctx, flagCols[(i + sw * 2 + Math.floor(rngB() * 2)) % flagCols.length], 1.3);
      }
    });
  }

  // wires for the hanging lantern strings (props sit on these curves)
  const rows = def.layout === 'front' ? [64, 118] : [52, 108];
  rows.forEach((topY, row) => {
    ctx.strokeStyle = 'rgba(18,10,26,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const wx = 36 + t * (PANEL_W - 72);
      const wy = topY + Math.sin(t * Math.PI) * 34 + (row ? 6 : 0) - 16;
      i ? ctx.lineTo(wx, wy) : ctx.moveTo(wx, wy);
    }
    ctx.stroke();
  });

  // soft vignette to seat the scene
  const vg = ctx.createRadialGradient(320, 270, 240, 320, 300, 520);
  vg.addColorStop(0, 'rgba(10,4,18,0)'); vg.addColorStop(1, 'rgba(10,4,18,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
}

// ---------------------------------------------------------------- structures
function awning(ctx, x, y, w, h, c1, c2) {
  ctx.save();
  poly(ctx, [[x - w / 2 - 8, y + h], [x - w / 2 + 14, y], [x + w / 2 - 14, y], [x + w / 2 + 8, y + h]]);
  ctx.clip();
  stripes(ctx, x - w / 2 - 8, y - 2, w + 16, h + 4, c1, c2, 9);
  ctx.restore();
  poly(ctx, [[x - w / 2 - 8, y + h], [x - w / 2 + 14, y], [x + w / 2 - 14, y], [x + w / 2 + 8, y + h]]);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  // scalloped fringe
  ctx.fillStyle = c2;
  for (let i = 0; i < 9; i++) {
    const fx = x - w / 2 - 2 + (w + 4) * (i / 8);
    circ(ctx, fx, y + h, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  }
}
function woodBox(ctx, x, y, w, h, wood) {
  rr(ctx, x, y, w, h, 4);
  fillStroke(ctx, grad(ctx, x, y, x, y + h, [[0, shade(wood, 0.14)], [1, shade(wood, -0.22)]]), 2);
  ctx.strokeStyle = 'rgba(40,20,8,0.4)'; ctx.lineWidth = 1.4;
  for (let i = 1; i < 3; i++) line(ctx, x + 3, y + (h / 3) * i, x + w - 3, y + (h / 3) * i, 'rgba(40,20,8,0.35)', 1.4);
}

const STRUCTURES = {
  stall(ctx, def) {
    shadow(ctx, 8, 84);
    woodBox(ctx, -72, -64, 144, 70, def.wood);                 // counter body
    ctx.fillStyle = shade(def.wood, 0.24); ctx.fillRect(-76, -70, 152, 10);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(-76, -70, 152, 10);
    woodBox(ctx, -66, -118, 132, 8, def.wood);                 // top shelf board
    line(ctx, -68, -64, -68, -150, shade(def.wood, -0.2), 6);
    line(ctx, 68, -64, 68, -150, shade(def.wood, -0.2), 6);
    // patterned cloth on the counter front
    ctx.save(); rr(ctx, -60, -52, 120, 44, 3); ctx.clip();
    stripes(ctx, -60, -52, 120, 44, def.accent, def.cream, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(-60, -16, 120, 8);
    ctx.restore();
    rr(ctx, -60, -52, 120, 44, 3); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    awning(ctx, 0, -178, 158, 34, def.roof, def.cream);
  },
  gate(ctx, def) {
    shadow(ctx, 10, 150);
    [-118, 118].forEach((px) => {
      rr(ctx, px - 17, -196, 34, 202, 5);
      fillStroke(ctx, grad(ctx, px - 17, 0, px + 17, 0, [[0, shade(def.accent, -0.28)], [0.5, def.accent], [1, shade(def.accent, -0.34)]]), 2.2);
      ctx.fillStyle = def.accent2; ctx.fillRect(px - 17, -150, 34, 10); ctx.fillRect(px - 17, -66, 34, 10);
      circ(ctx, px, -208, 13); fillStroke(ctx, def.accent2, 2);
    });
    rr(ctx, -152, -196, 304, 30, 6);
    fillStroke(ctx, grad(ctx, 0, -196, 0, -166, [[0, shade(def.roof, 0.16)], [1, shade(def.roof, -0.2)]]), 2.2);
    rr(ctx, -128, -152, 256, 18, 5); fillStroke(ctx, shade(def.accent, -0.1), 2);
    // tiled cap
    poly(ctx, [[-166, -196], [0, -238], [166, -196]]);
    fillStroke(ctx, grad(ctx, 0, -238, 0, -196, [[0, shade(def.roof, 0.3)], [1, shade(def.roof, -0.12)]]), 2.2);
    ctx.strokeStyle = 'rgba(30,10,20,0.4)'; ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i++) line(ctx, i * 24, -200 - (6 - Math.abs(i)) * 4.6, i * 24 + 8, -198, 'rgba(30,10,20,0.35)', 2);
    dots(ctx, 0, -181, 92, def.accent2, 11);
    // hanging tassel lanterns under the beam
    [-84, -42, 42, 84].forEach((lx, i) => {
      line(ctx, lx, -134, lx, -116, INK, 2);
      ell(ctx, lx, -102, 13, 16); fillStroke(ctx, i % 2 ? def.accent2 : def.accent, 1.8);
      line(ctx, lx, -86, lx, -72, def.accent2, 3);
    });
    woodBox(ctx, -96, -44, 192, 50, def.wood);                 // offering table
    ctx.fillStyle = shade(def.wood, 0.24); ctx.fillRect(-100, -50, 200, 9);
  },
  stallBig(ctx, def) { bigStall(ctx, def, 'spice'); },
  bookstall(ctx, def) { bigStall(ctx, def, 'books'); },
  bench(ctx, def) { bigStall(ctx, def, 'fire'); },
  cart(ctx, def) {
    shadow(ctx, 12, 140);
    woodBox(ctx, -118, -92, 236, 84, def.wood);
    ctx.fillStyle = shade(def.wood, 0.26); ctx.fillRect(-124, -100, 248, 12);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.strokeRect(-124, -100, 248, 12);
    [-84, 84].forEach((wx) => {
      circ(ctx, wx, 6, 27); fillStroke(ctx, shade(def.wood, -0.18), 2.4);
      circ(ctx, wx, 6, 17); ctx.strokeStyle = def.cream; ctx.lineWidth = 2.4; ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        line(ctx, wx - Math.cos(a) * 16, 6 - Math.sin(a) * 16, wx + Math.cos(a) * 16, 6 + Math.sin(a) * 16, def.cream, 2.4);
      }
      circ(ctx, wx, 6, 5); fillStroke(ctx, def.accent, 1.6);
    });
    line(ctx, -112, -92, -112, -196, shade(def.wood, -0.2), 7);
    line(ctx, 112, -92, 112, -196, shade(def.wood, -0.2), 7);
    awning(ctx, 0, -232, 262, 42, def.accent, def.cream);
    // big steaming pot + menu board
    ell(ctx, -58, -112, 34, 13); fillStroke(ctx, '#9aa4b2', 2);
    rr(ctx, -92, -112, 68, 26, 8); fillStroke(ctx, grad(ctx, 0, -112, 0, -86, [[0, '#c3ccd8'], [1, '#7c8798']]), 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    [-72, -58, -44].forEach((sx, i) => {
      ctx.beginPath();
      ctx.moveTo(sx, -124);
      ctx.bezierCurveTo(sx - 7, -140, sx + 7, -150, sx - 3, -166 - i * 4);
      ctx.stroke();
    });
    rr(ctx, 34, -156, 66, 52, 4); fillStroke(ctx, '#2e3a34', 2.2);
    ctx.strokeStyle = 'rgba(255,240,200,0.85)'; ctx.lineWidth = 2.4;
    [0, 1, 2].forEach((i) => line(ctx, 44, -140 + i * 15, 90 - i * 12, -140 + i * 15, 'rgba(255,240,200,0.8)', 2.4));
    // hanging lanterns from awning corners
    [-118, 118].forEach((lx) => {
      line(ctx, lx, -196, lx, -178, INK, 2);
      ell(ctx, lx, -164, 14, 17); fillStroke(ctx, def.accent2, 1.8);
      glow(ctx, lx, -164, 34, 'rgba(255,190,90,0.35)');
    });
  },
  stage(ctx, def) {
    shadow(ctx, 10, 190);
    rr(ctx, -196, -238, 392, 244, 8);
    fillStroke(ctx, grad(ctx, 0, -238, 0, 6, [[0, shade(def.wood, 0.1)], [1, shade(def.wood, -0.3)]]), 2.4);
    // lit screen
    rr(ctx, -132, -212, 264, 150, 6);
    fillStroke(ctx, grad(ctx, 0, -212, 0, -62, [[0, '#ffe9bb'], [1, '#f5c877']]), 2.4);
    glow(ctx, 0, -140, 150, 'rgba(255,214,140,0.4)');
    // shadow-puppet silhouettes on the screen
    ctx.fillStyle = 'rgba(58,26,40,0.88)';
    puppetShape(ctx, -58, -96, 1.15); puppetShape(ctx, 52, -92, -1.0);
    circ(ctx, 0, -188, 17); ctx.fill(); // screen moon
    // curtains
    [-1, 1].forEach((side) => {
      ctx.save();
      poly(ctx, [[side * 196, -238], [side * 128, -238], [side * 150, -60], [side * 196, -52]]);
      ctx.clip();
      stripes(ctx, side > 0 ? 120 : -200, -240, 84, 196, def.accent, shade(def.accent, -0.3), 6);
      ctx.restore();
      poly(ctx, [[side * 196, -238], [side * 128, -238], [side * 150, -60], [side * 196, -52]]);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      circ(ctx, side * 152, -64, 9); fillStroke(ctx, def.accent2, 1.8);
    });
    poly(ctx, [[-210, -238], [0, -272], [210, -238]]);
    fillStroke(ctx, grad(ctx, 0, -272, 0, -238, [[0, shade(def.roof, 0.28)], [1, def.roof]]), 2.2);
    woodBox(ctx, -170, -46, 340, 52, def.wood);
    dots(ctx, 0, -20, 130, def.accent2, 13);
  },
  pen(ctx, def) {
    shadow(ctx, 10, 170);
    // fenced paddock with hay, trough and a ribbon arch
    ctx.fillStyle = 'rgba(233,201,120,0.5)';
    ell(ctx, 0, -6, 168, 34); ctx.fill();
    for (let i = 0; i <= 10; i++) {
      const fx = -168 + i * 33.6;
      rr(ctx, fx - 5, -86, 10, 88, 3); fillStroke(ctx, shade(def.wood, i % 2 ? 0.05 : -0.08), 1.8);
      circ(ctx, fx, -90, 7); fillStroke(ctx, def.accent2, 1.4);
    }
    line(ctx, -172, -66, 172, -66, shade(def.wood, -0.16), 7);
    line(ctx, -172, -30, 172, -30, shade(def.wood, -0.16), 7);
    // hay bales + trough
    [[-104, -18], [96, -14]].forEach(([hx, hy]) => {
      circ(ctx, hx, hy, 24); fillStroke(ctx, grad(ctx, hx, hy - 24, hx, hy + 24, [[0, '#f0d488'], [1, '#c9a24e']]), 2);
      ctx.strokeStyle = 'rgba(140,100,30,0.6)'; ctx.lineWidth = 2;
      circ(ctx, hx, hy, 15); ctx.stroke(); circ(ctx, hx, hy, 7); ctx.stroke();
    });
    woodBox(ctx, -44, -26, 88, 26, def.wood);
    ctx.fillStyle = '#7ac7d8'; ell(ctx, 0, -26, 40, 7); ctx.fill();
    // arch with bunting
    ctx.strokeStyle = shade(def.wood, -0.1); ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -70, 128, Math.PI, 0); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      const bx = Math.cos(a) * 128, by = -70 + Math.sin(a) * 128;
      poly(ctx, [[bx - 11, by], [bx + 11, by], [bx, by + 24]]);
      fillStroke(ctx, i % 2 ? def.accent : def.accent2, 1.4);
    }
    woodBox(ctx, -90, -8, 180, 16, def.wood);
  },
  shop(ctx, def) { shopFront(ctx, def, 'mask'); },
  boat(ctx, def) {
    // hull on the water with a lantern canopy
    glow(ctx, 0, -120, 190, 'rgba(255,190,90,0.30)');
    poly(ctx, [[-176, -58], [176, -58], [128, 2], [-128, 2]]);
    fillStroke(ctx, grad(ctx, 0, -58, 0, 4, [[0, shade(def.wood, 0.16)], [1, shade(def.wood, -0.34)]]), 2.4);
    ctx.strokeStyle = 'rgba(40,20,8,0.45)'; ctx.lineWidth = 2;
    line(ctx, -158, -36, 158, -36, 'rgba(40,20,8,0.4)', 2);
    line(ctx, -142, -16, 142, -16, 'rgba(40,20,8,0.4)', 2);
    ctx.fillStyle = def.accent; ctx.fillRect(-176, -66, 352, 10);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.strokeRect(-176, -66, 352, 10);
    // cabin with glowing windows
    rr(ctx, -92, -150, 184, 86, 6);
    fillStroke(ctx, grad(ctx, 0, -150, 0, -64, [[0, shade(def.cream, -0.05)], [1, shade(def.cream, -0.3)]]), 2.2);
    [-58, 0, 58].forEach((wx) => {
      rr(ctx, wx - 20, -136, 40, 44, 8); fillStroke(ctx, '#ffcf7a', 2);
      line(ctx, wx, -136, wx, -92, INK, 1.6);
      circ(ctx, wx, -114, 9); ctx.fillStyle = 'rgba(120,60,30,0.65)'; ctx.fill();
    });
    poly(ctx, [[-116, -150], [0, -196], [116, -150]]);
    fillStroke(ctx, grad(ctx, 0, -196, 0, -150, [[0, shade(def.roof, 0.3)], [1, def.roof]]), 2.2);
    // mast + lantern strings to bow and stern
    line(ctx, 0, -196, 0, -252, shade(def.wood, -0.2), 6);
    circ(ctx, 0, -260, 12); fillStroke(ctx, def.accent2, 2);
    glow(ctx, 0, -260, 44, 'rgba(255,200,100,0.5)');
    [[-168, -70], [168, -70]].forEach(([ex, ey]) => {
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -248);
      ctx.quadraticCurveTo(ex / 2, -196, ex, ey); ctx.stroke();
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        const lx = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * (ex / 2) + t * t * ex;
        const ly = (1 - t) * (1 - t) * -248 + 2 * (1 - t) * t * -196 + t * t * ey;
        ell(ctx, lx, ly + 13, 10, 13); fillStroke(ctx, i % 2 ? def.accent : def.accent2, 1.6);
      }
    });
    // prow curl + reflection shimmer
    ctx.strokeStyle = def.accent; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(184, -74, 16, Math.PI * 0.4, Math.PI * 1.7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,100,0.35)';
    for (let i = 0; i < 7; i++) { rr(ctx, -130 + i * 40, 14 + (i % 3) * 9, 26, 3.4, 1.7); ctx.fill(); }
  },
  chimneys(ctx, def) { rooftops(ctx, def, false); },
  dome(ctx, def) { rooftops(ctx, def, true); },
  teahouse(ctx, def) {
    shadow(ctx, 10, 160);
    rr(ctx, -150, -158, 300, 164, 6);
    fillStroke(ctx, grad(ctx, 0, -158, 0, 6, [[0, shade(def.cream, -0.02)], [1, shade(def.cream, -0.32)]]), 2.4);
    // sliding doors with lattice
    [-96, 0, 96].forEach((dx) => {
      rr(ctx, dx - 42, -132, 84, 128, 4); fillStroke(ctx, '#ffe3ae', 2);
      ctx.strokeStyle = 'rgba(90,58,30,0.7)'; ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) line(ctx, dx - 42 + i * 21, -132, dx - 42 + i * 21, -4, 'rgba(90,58,30,0.55)', 2);
      for (let i = 1; i < 5; i++) line(ctx, dx - 42, -132 + i * 26, dx + 42, -132 + i * 26, 'rgba(90,58,30,0.55)', 2);
      circ(ctx, dx, -76, 15); ctx.fillStyle = 'rgba(150,90,50,0.5)'; ctx.fill();
    });
    poly(ctx, [[-178, -158], [0, -216], [178, -158]]);
    fillStroke(ctx, grad(ctx, 0, -216, 0, -158, [[0, shade(def.roof, 0.3)], [1, def.roof]]), 2.4);
    ctx.strokeStyle = 'rgba(20,40,26,0.45)'; ctx.lineWidth = 2;
    for (let i = -7; i <= 7; i++) line(ctx, i * 23, -162 - (7 - Math.abs(i)) * 3.4, i * 23 + 6, -160, 'rgba(20,40,26,0.4)', 2);
    circ(ctx, 0, -222, 10); fillStroke(ctx, def.accent2, 2);
    // cherry branches framing the roof
    [[-168, -196, 1], [168, -188, -1]].forEach(([bx, by, dir]) => {
      ctx.strokeStyle = '#4a2e2e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx - dir * 44, by - 26, bx - dir * 92, by - 12); ctx.stroke();
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const fx = bx - dir * (10 + t * 82), fy = by - 8 - Math.sin(t * Math.PI) * 20 + (i % 3) * 7;
        circ(ctx, fx, fy, 10 - t * 3); fillStroke(ctx, i % 2 ? def.accent : shade(def.accent, 0.3), 1.2);
      }
    });
    woodBox(ctx, -110, -16, 220, 22, def.wood);
  },
  zooarch(ctx, def) {
    shadow(ctx, 10, 170);
    [-140, 140].forEach((px) => {
      rr(ctx, px - 24, -168, 48, 174, 6);
      fillStroke(ctx, grad(ctx, px - 24, 0, px + 24, 0, [[0, shade(def.wood, -0.2)], [0.5, shade(def.wood, 0.14)], [1, shade(def.wood, -0.26)]]), 2.2);
      // carved animal medallions
      circ(ctx, px, -120, 17); fillStroke(ctx, def.cream, 2);
      circ(ctx, px - 6, -124, 3); ctx.fillStyle = '#33202e'; ctx.fill();
      circ(ctx, px + 6, -124, 3); ctx.fill();
      ctx.strokeStyle = '#7a3a44'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, -114, 7, 0.3, Math.PI - 0.3); ctx.stroke();
      circ(ctx, px, -64, 13); fillStroke(ctx, def.accent2, 2);
    });
    ctx.strokeStyle = shade(def.roof, -0.05); ctx.lineWidth = 26; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -58, 140, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -58, 153, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -58, 127, Math.PI, 0); ctx.stroke();
    for (let i = 0; i < 11; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      circ(ctx, Math.cos(a) * 140, -58 + Math.sin(a) * 140, 8);
      fillStroke(ctx, i % 2 ? def.accent : def.accent2, 1.6);
    }
    // bunting + prize table
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-140, -150); ctx.quadraticCurveTo(0, -104, 140, -150); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) / 8;
      const bx = -140 + t * 280, by = -150 + Math.sin(t * Math.PI) * 40;
      poly(ctx, [[bx - 12, by], [bx + 12, by], [bx, by + 26]]);
      fillStroke(ctx, i % 2 ? def.accent2 : def.accent, 1.4);
    }
    woodBox(ctx, -96, -34, 192, 40, def.wood);
  },
  dock(ctx, def) {
    // crane, stacked cargo and a moored dinghy
    line(ctx, -128, 0, -128, -216, shade(def.wood, -0.14), 12);
    line(ctx, -128, -216, 96, -248, shade(def.wood, -0.14), 10);
    line(ctx, -128, -150, 40, -240, shade(def.wood, -0.3), 5);
    line(ctx, 72, -244, 72, -168, INK, 2.4);
    woodBox(ctx, 38, -168, 68, 56, def.wood);
    line(ctx, 38, -168, 106, -112, 'rgba(40,20,8,0.55)', 3);
    line(ctx, 106, -168, 38, -112, 'rgba(40,20,8,0.55)', 3);
    circ(ctx, -128, -224, 12); fillStroke(ctx, def.accent, 2);
    // cargo stacks
    woodBox(ctx, -196, -64, 76, 64, def.wood);
    woodBox(ctx, -182, -118, 60, 54, shade(def.wood, 0.08));
    woodBox(ctx, 118, -56, 82, 56, def.wood);
    [[-158, -140], [150, -78], [196, -34]].forEach(([bx, by]) => {
      rr(ctx, bx - 17, by - 26, 34, 52, 9);
      fillStroke(ctx, grad(ctx, bx - 17, 0, bx + 17, 0, [[0, shade(def.wood, -0.24)], [0.5, shade(def.wood, 0.16)], [1, shade(def.wood, -0.3)]]), 2);
      ctx.fillStyle = '#4a4a55'; ctx.fillRect(bx - 17, by - 14, 34, 6); ctx.fillRect(bx - 17, by + 10, 34, 6);
    });
    // dinghy bobbing at the edge
    poly(ctx, [[-70, -18], [92, -18], [62, 12], [-42, 12]]);
    fillStroke(ctx, grad(ctx, 0, -18, 0, 12, [[0, shade(def.accent, 0.1)], [1, shade(def.accent, -0.3)]]), 2.2);
    line(ctx, 10, -18, 10, -84, shade(def.wood, -0.2), 5);
    poly(ctx, [[14, -82], [14, -26], [52, -26]]);
    fillStroke(ctx, def.cream, 1.8);
    ell(ctx, 10, -96, 11, 14); fillStroke(ctx, def.accent2, 1.8);
    glow(ctx, 10, -96, 36, 'rgba(255,200,100,0.45)');
    woodBox(ctx, -88, -6, 196, 14, def.wood);
  },
  rig(ctx, def) {
    shadow(ctx, 10, 190);
    rr(ctx, -198, -246, 396, 252, 8);
    fillStroke(ctx, grad(ctx, 0, -246, 0, 6, [[0, shade(def.far, 0.34)], [1, shade(def.far, 0.05)]]), 2.4);
    // starfield backdrop cloth
    const rng = rngFrom('rig-cloth');
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = `rgba(255,240,200,${range(rng, 0.3, 0.9)})`;
      circ(ctx, range(rng, -186, 186), range(rng, -236, -70), range(rng, 1, 2.6)); ctx.fill();
    }
    // trapeze bars + ropes
    [[-96, -196], [96, -196]].forEach(([tx, ty]) => {
      line(ctx, tx - 30, -246, tx - 30, ty, 'rgba(255,240,210,0.8)', 2.4);
      line(ctx, tx + 30, -246, tx + 30, ty, 'rgba(255,240,210,0.8)', 2.4);
      line(ctx, tx - 36, ty, tx + 36, ty, def.accent2, 6);
    });
    // aerial hoop with a performer silhouette
    ctx.strokeStyle = def.accent2; ctx.lineWidth = 6;
    circ(ctx, 0, -150, 46); ctx.stroke();
    line(ctx, 0, -246, 0, -196, 'rgba(255,240,210,0.85)', 2.6);
    ctx.strokeStyle = '#ffe9d2'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -188); ctx.quadraticCurveTo(26, -162, 12, -122); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -122); ctx.quadraticCurveTo(-16, -104, -34, -120); ctx.stroke();
    circ(ctx, -2, -196, 10); fillStroke(ctx, '#f2c49b', 1.6);
    // safety net + stage boards
    ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.lineWidth = 1.6;
    for (let i = 0; i <= 10; i++) line(ctx, -170 + i * 34, -66, -150 + i * 30, -40, 'rgba(255,240,210,0.5)', 1.6);
    for (let i = 0; i <= 10; i++) line(ctx, -170 + i * 34, -40, -150 + i * 30, -66, 'rgba(255,240,210,0.5)', 1.6);
    woodBox(ctx, -186, -38, 372, 44, def.wood);
    dots(ctx, 0, -16, 150, def.accent, 13);
    poly(ctx, [[-212, -246], [0, -280], [212, -246]]);
    fillStroke(ctx, grad(ctx, 0, -280, 0, -246, [[0, shade(def.roof, 0.28)], [1, def.roof]]), 2.2);
  },
  float(ctx, def) {
    shadow(ctx, 14, 180);
    // parade float: tiered platform, giant lantern, dragon curl
    woodBox(ctx, -168, -54, 336, 58, def.wood);
    ctx.save(); rr(ctx, -168, -54, 336, 34, 4); ctx.clip();
    stripes(ctx, -168, -54, 336, 34, def.accent, def.accent2, 14);
    ctx.restore();
    rr(ctx, -168, -54, 336, 34, 4); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    [-118, 118].forEach((wx) => {
      circ(ctx, wx, 12, 24); fillStroke(ctx, shade(def.wood, -0.2), 2.4);
      circ(ctx, wx, 12, 9); fillStroke(ctx, def.accent2, 1.8);
    });
    rr(ctx, -104, -104, 208, 52, 6);
    fillStroke(ctx, grad(ctx, 0, -104, 0, -52, [[0, shade(def.roof, 0.2)], [1, shade(def.roof, -0.18)]]), 2.2);
    dots(ctx, 0, -78, 76, def.cream, 11);
    // the thousandth lantern, huge and glowing
    glow(ctx, 0, -196, 150, 'rgba(255,190,90,0.5)');
    ell(ctx, 0, -196, 74, 88);
    fillStroke(ctx, grad(ctx, -74, -196, 74, -196, [[0, shade(def.accent, -0.3)], [0.5, shade(def.accent2, 0.24)], [1, shade(def.accent, -0.3)]]), 2.6);
    ctx.strokeStyle = 'rgba(120,40,20,0.55)'; ctx.lineWidth = 2.2;
    [-52, -26, 0, 26, 52].forEach((rx) => {
      ctx.beginPath(); ctx.ellipse(0, -196, Math.abs(rx) + 6, 88, 0, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.fillStyle = def.wood; ctx.fillRect(-30, -292, 60, 12); ctx.fillRect(-30, -112, 60, 12);
    ctx.strokeStyle = def.accent2; ctx.lineWidth = 3.4;
    for (let i = -3; i <= 3; i++) line(ctx, i * 8, -100, i * 10, -72, def.accent2, 3);
    ctx.fillStyle = '#7c2434';
    ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('1000', 0, -194);
    // dragon curls either side
    [-1, 1].forEach((side) => {
      ctx.strokeStyle = '#3a9a6e'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 96, -70);
      ctx.bezierCurveTo(side * 150, -96, side * 128, -150, side * 158, -178);
      ctx.stroke();
      circ(ctx, side * 160, -186, 17); fillStroke(ctx, '#3a9a6e', 2);
      circ(ctx, side * 154, -192, 4); ctx.fillStyle = '#fff'; ctx.fill();
      circ(ctx, side * 154, -192, 2); ctx.fillStyle = '#222'; ctx.fill();
      poly(ctx, [[side * 148, -200], [side * 136, -220], [side * 160, -206]]);
      fillStroke(ctx, def.accent2, 1.6);
      ctx.strokeStyle = def.accent; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(side * 174, -180); ctx.quadraticCurveTo(side * 190, -172, side * 186, -160); ctx.stroke();
    });
  },
};

function bigStall(ctx, def, kind) {
  shadow(ctx, 10, 160);
  woodBox(ctx, -142, -58, 284, 64, def.wood);
  ctx.fillStyle = shade(def.wood, 0.26); ctx.fillRect(-148, -66, 296, 11);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.strokeRect(-148, -66, 296, 11);
  // back shelves with rows of tiny stock
  rr(ctx, -138, -196, 276, 132, 6);
  fillStroke(ctx, grad(ctx, 0, -196, 0, -64, [[0, shade(def.far, 0.42)], [1, shade(def.far, 0.16)]]), 2.2);
  const rng = rngFrom(`stock:${def.name}`);
  [-168, -128, -88].forEach((sy) => {
    ctx.fillStyle = shade(def.wood, 0.18); ctx.fillRect(-132, sy + 16, 264, 7);
    for (let sx = -122; sx < 122; sx += 21) {
      const h = range(rng, 13, 22), w = range(rng, 9, 15);
      const cols = [def.accent, def.accent2, def.cream, '#2e8a8a', '#d65d8f', '#7ac74f'];
      rr(ctx, sx, sy + 16 - h, w, h, 3);
      fillStroke(ctx, cols[Math.floor(rng() * cols.length)], 1.1);
      if (kind === 'books') line(ctx, sx + 2, sy + 16 - h + 4, sx + w - 2, sy + 16 - h + 4, 'rgba(255,255,255,0.7)', 1.6);
    }
  });
  line(ctx, -142, -58, -142, -208, shade(def.wood, -0.2), 8);
  line(ctx, 142, -58, 142, -208, shade(def.wood, -0.2), 8);
  awning(ctx, 0, -248, 316, 44, def.roof, def.cream);
  // cloth front with motif
  ctx.save(); rr(ctx, -128, -46, 256, 42, 3); ctx.clip();
  stripes(ctx, -128, -46, 256, 42, def.accent, shade(def.accent, -0.26), 12);
  ctx.restore();
  rr(ctx, -128, -46, 256, 42, 3); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  dots(ctx, 0, -25, 96, def.cream, 13);
  if (kind === 'spice') {
    // mounded spice cones on the counter
    [-96, -48, 48, 96].forEach((mx, i) => {
      poly(ctx, [[mx - 20, -66], [mx, -96], [mx + 20, -66]]);
      fillStroke(ctx, ['#e8762e', '#c9372c', '#f2c14e', '#7a4a8a'][i], 1.8);
      ell(ctx, mx, -66, 21, 5); fillStroke(ctx, shade(def.wood, -0.1), 1.4);
    });
  }
  if (kind === 'fire') {
    [-110, 110].forEach((lx) => {
      line(ctx, lx, -208, lx, -188, INK, 2);
      ell(ctx, lx, -174, 13, 16); fillStroke(ctx, def.accent, 1.8);
      glow(ctx, lx, -174, 36, 'rgba(255,150,90,0.4)');
    });
  }
}

function shopFront(ctx, def, kind) {
  shadow(ctx, 10, 196);
  rr(ctx, -198, -240, 396, 246, 8);
  fillStroke(ctx, grad(ctx, 0, -240, 0, 6, [[0, shade(def.far, 0.4)], [1, shade(def.far, 0.12)]]), 2.4);
  // display windows full of masks
  [-104, 104].forEach((wx) => {
    rr(ctx, wx - 78, -208, 156, 128, 8);
    fillStroke(ctx, grad(ctx, 0, -208, 0, -80, [[0, '#ffe0ae'], [1, '#e8a86e']]), 2.4);
    glow(ctx, wx, -144, 96, 'rgba(255,206,130,0.4)');
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      maskShape(ctx, wx - 46 + c * 46, -172 + r * 58, 0.92,
        [def.accent, def.accent2, '#2e8a8a', '#d65d8f', '#f2c14e', '#7ac74f'][(r * 3 + c + (wx > 0 ? 2 : 0)) % 6], r * 3 + c);
    }
    line(ctx, wx - 78, -144, wx + 78, -144, shade(def.wood, -0.1), 5);
  });
  // door in the middle
  rr(ctx, -30, -168, 60, 174, 26);
  fillStroke(ctx, grad(ctx, -30, 0, 30, 0, [[0, shade(def.wood, -0.24)], [0.5, shade(def.wood, 0.12)], [1, shade(def.wood, -0.3)]]), 2.4);
  circ(ctx, 0, -128, 15); fillStroke(ctx, '#ffcf7a', 2);
  circ(ctx, 18, -76, 5); fillStroke(ctx, def.accent2, 1.6);
  poly(ctx, [[-212, -240], [0, -276], [212, -240]]);
  fillStroke(ctx, grad(ctx, 0, -276, 0, -240, [[0, shade(def.roof, 0.3)], [1, def.roof]]), 2.2);
  woodBox(ctx, -186, -34, 372, 40, def.wood);
  dots(ctx, 0, -14, 150, def.accent2, 13);
}

function rooftops(ctx, def, withDome) {
  shadow(ctx, 12, 190);
  // near roof plane the guests stand on
  poly(ctx, [[-210, 6], [-210, -56], [210, -56], [210, 6]]);
  fillStroke(ctx, grad(ctx, 0, -56, 0, 6, [[0, shade(def.roof, 0.12)], [1, shade(def.roof, -0.3)]]), 2.2);
  ctx.strokeStyle = 'rgba(30,12,26,0.4)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) line(ctx, -210, -44 + i * 15, 210, -44 + i * 15, 'rgba(30,12,26,0.35)', 2);
  for (let i = -8; i <= 8; i++) line(ctx, i * 25, -56, i * 25 + 10, 6, 'rgba(30,12,26,0.3)', 2);
  // terrace railing with planters and a string of small lanterns
  line(ctx, -208, -34, 208, -34, shade(def.wood, -0.05), 5);
  for (let i = 0; i <= 12; i++) line(ctx, -204 + i * 34, -34, -204 + i * 34, -6, shade(def.wood, -0.18), 3.4);
  [-168, -84, 84, 168].forEach((px) => {
    poly(ctx, [[px - 15, -6], [px + 15, -6], [px + 11, 8], [px - 11, 8]]);
    fillStroke(ctx, shade(def.accent, -0.08), 1.7);
    for (let k = 0; k < 5; k++) {
      circ(ctx, px - 12 + k * 6, -11 - (k % 2) * 5, 5.6);
      fillStroke(ctx, k % 2 ? '#4e9a5e' : def.accent2, 1.1);
    }
  });
  ctx.strokeStyle = 'rgba(18,10,26,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-208, -52);
  ctx.quadraticCurveTo(0, -18, 208, -52); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const lx = -208 + t * 416, ly = -52 + Math.sin(t * Math.PI) * 30;
    ell(ctx, lx, ly + 11, 8, 10);
    fillStroke(ctx, i % 2 ? def.accent2 : def.accent, 1.5);
    glow(ctx, lx, ly + 11, 22, 'rgba(255,196,96,0.38)');
  }
  if (withDome) {
    // observatory dome with an open slit and telescope
    rr(ctx, -96, -128, 192, 74, 6);
    fillStroke(ctx, grad(ctx, 0, -128, 0, -54, [[0, shade(def.cream, -0.14)], [1, shade(def.cream, -0.42)]]), 2.2);
    [-56, 0, 56].forEach((wx) => { rr(ctx, wx - 15, -112, 30, 38, 12); fillStroke(ctx, '#ffcf7a', 2); });
    ctx.beginPath(); ctx.arc(0, -128, 104, Math.PI, 0); ctx.closePath();
    fillStroke(ctx, grad(ctx, -104, -128, 104, -128, [[0, shade(def.roof, -0.3)], [0.5, shade(def.roof, 0.34)], [1, shade(def.roof, -0.36)]]), 2.4);
    ctx.strokeStyle = 'rgba(16,26,48,0.5)'; ctx.lineWidth = 2;
    [-66, -33, 33, 66].forEach((rx) => {
      ctx.beginPath(); ctx.ellipse(0, -128, Math.abs(rx) + 8, 104, 0, Math.PI, Math.PI * 2); ctx.stroke();
    });
    poly(ctx, [[-13, -128], [13, -128], [30, -226], [2, -232]]);
    fillStroke(ctx, '#101c38', 2);
    ctx.save(); ctx.translate(16, -216); ctx.rotate(-0.62);
    rr(ctx, -58, -11, 116, 22, 10);
    fillStroke(ctx, grad(ctx, 0, -11, 0, 11, [[0, '#e8c877'], [0.5, '#b98a3a'], [1, '#8a6428']]), 2);
    rr(ctx, 44, -14, 20, 28, 6); fillStroke(ctx, '#8a6428', 2);
    ctx.restore();
    circ(ctx, 0, -240, 9); fillStroke(ctx, def.accent2, 2);
  } else {
    // chimneys with curling smoke, dormers, laundry line
    [[-148, 120], [-44, 152], [66, 132], [156, 104]].forEach(([cx, h], i) => {
      rr(ctx, cx - 19, -56 - h, 38, h, 4);
      fillStroke(ctx, grad(ctx, cx - 19, 0, cx + 19, 0, [[0, shade('#9a5a4e', -0.24)], [0.5, '#b06a56'], [1, shade('#9a5a4e', -0.3)]]), 2.2);
      ctx.fillStyle = shade('#9a5a4e', 0.24); ctx.fillRect(cx - 24, -64 - h, 48, 12);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.strokeRect(cx - 24, -64 - h, 48, 12);
      ctx.strokeStyle = 'rgba(40,18,16,0.4)'; ctx.lineWidth = 1.6;
      for (let by = -56 - h + 22; by < -66; by += 20) line(ctx, cx - 19, by, cx + 19, by, 'rgba(40,18,16,0.35)', 1.6);
      // smoke puffs
      for (let s = 0; s < 3; s++) {
        ctx.fillStyle = `rgba(240,230,240,${0.5 - s * 0.13})`;
        circ(ctx, cx + 8 + s * 15, -84 - h - s * 22, 11 + s * 6); ctx.fill();
      }
      if (i % 2 === 0) { ell(ctx, cx, -70 - h, 10, 13); fillStroke(ctx, def.accent2, 1.6); }
    });
    // dormer windows
    [-96, 112].forEach((dx) => {
      rr(ctx, dx - 26, -116, 52, 60, 4); fillStroke(ctx, shade(def.cream, -0.18), 2);
      rr(ctx, dx - 17, -106, 34, 40, 10); fillStroke(ctx, '#ffcf7a', 2);
      poly(ctx, [[dx - 34, -116], [dx, -142], [dx + 34, -116]]);
      fillStroke(ctx, def.roof, 2);
    });
    // laundry / bunting line between chimneys
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-148, -196); ctx.quadraticCurveTo(0, -152, 156, -182); ctx.stroke();
    const cloth = [def.accent, def.cream, def.accent2, '#2e8a8a', '#d65d8f'];
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const bx = -148 + t * 304, by = -196 + Math.sin(t * Math.PI) * 34 + t * 14;
      rr(ctx, bx - 15, by, 30, 36, 3); fillStroke(ctx, cloth[i % cloth.length], 1.6);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx - 15, by + 24, 30, 5);
    }
  }
}

function puppetShape(ctx, x, y, dir) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  circ(ctx, 0, -52, 13); ctx.fill();
  poly(ctx, [[-6, -40], [10, -40], [20, 8], [-16, 8]]); ctx.fill();
  ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4, -32); ctx.quadraticCurveTo(30, -44, 44, -30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, -30); ctx.quadraticCurveTo(-26, -18, -38, -28); ctx.stroke();
  line(ctx, 0, -65, 0, -96, 'rgba(58,26,40,0.6)', 2);
  ctx.restore();
}
function maskShape(ctx, x, y, s, color, v) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ell(ctx, 0, 0, 17, 21);
  fillStroke(ctx, grad(ctx, 0, -21, 0, 21, [[0, shade(color.startsWith('#') ? color : '#d65d8f', 0.22)], [1, shade(color.startsWith('#') ? color : '#d65d8f', -0.18)]]), 1.8);
  ctx.fillStyle = '#2a1626';
  ell(ctx, -6.5, -4, 3.6, 2.4); ctx.fill();
  ell(ctx, 6.5, -4, 3.6, 2.4); ctx.fill();
  ctx.strokeStyle = '#2a1626'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath();
  if (v % 3 === 0) ctx.arc(0, 6, 7, 0.3, Math.PI - 0.3);
  else if (v % 3 === 1) ctx.arc(0, 14, 6, Math.PI + 0.4, -0.4);
  else { ctx.moveTo(-6, 10); ctx.lineTo(6, 10); }
  ctx.stroke();
  dots(ctx, 0, -12, 10, 'rgba(255,240,200,0.9)', 5);
  ctx.restore();
}

// ---------------------------------------------------------------- small props
const PROPS = {
  lantern(ctx, p) {
    glow(ctx, 0, 0, 44, 'rgba(255,196,96,0.38)');
    line(ctx, 0, -30, 0, -19, INK, 2);
    ell(ctx, 0, 0, 19, 23);
    fillStroke(ctx, grad(ctx, -19, 0, 19, 0, [[0, shade(p.c, -0.34)], [0.5, shade(p.c, 0.34)], [1, shade(p.c, -0.34)]]), 2);
    ctx.strokeStyle = 'rgba(90,30,20,0.5)'; ctx.lineWidth = 1.6;
    [-12, -6, 6, 12].forEach((rx) => { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(rx), 23, 0, 0, Math.PI * 2); ctx.stroke(); });
    ctx.fillStyle = '#6e4630'; ctx.fillRect(-9, -27, 18, 6); ctx.fillRect(-9, 21, 18, 6);
    ctx.strokeStyle = p.c2; ctx.lineWidth = 2.6;
    [-5, 0, 5].forEach((tx) => line(ctx, tx, 27, tx * 1.5, 40, p.c2, 2.4));
    circ(ctx, 0, 0, 6); ctx.fillStyle = 'rgba(255,244,200,0.95)'; ctx.fill();
  },
  lanternTall(ctx, p) {
    glow(ctx, 0, 0, 40, 'rgba(255,196,96,0.34)');
    rr(ctx, -13, -28, 26, 56, 11);
    fillStroke(ctx, grad(ctx, -13, 0, 13, 0, [[0, shade(p.c, -0.3)], [0.5, shade(p.c, 0.36)], [1, shade(p.c, -0.3)]]), 2);
    ctx.strokeStyle = 'rgba(90,30,20,0.5)'; ctx.lineWidth = 1.6;
    [-16, 0, 16].forEach((yy) => line(ctx, -13, yy, 13, yy, 'rgba(90,30,20,0.45)', 1.6));
    ctx.fillStyle = '#6e4630'; ctx.fillRect(-8, -35, 16, 7); ctx.fillRect(-8, 28, 16, 7);
    line(ctx, 0, 35, 0, 46, p.c2, 3);
    circ(ctx, 0, 0, 5); ctx.fillStyle = 'rgba(255,244,200,0.95)'; ctx.fill();
  },
  bulb(ctx, p) {
    glow(ctx, 0, 2, 30, 'rgba(255,210,120,0.45)');
    line(ctx, 0, -22, 0, -9, INK, 2.4);
    ctx.fillStyle = '#4a4a55'; ctx.fillRect(-5, -11, 10, 7);
    circ(ctx, 0, 4, 12);
    fillStroke(ctx, grad(ctx, -6, -6, 8, 14, [[0, '#fff3cf'], [0.55, shade(p.c, 0.3)], [1, p.c]]), 1.8);
    ctx.strokeStyle = 'rgba(140,80,20,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-4, 10); ctx.lineTo(-2, 0); ctx.lineTo(2, 6); ctx.lineTo(4, -2); ctx.stroke();
  },
  jar(ctx, p) {
    shadow(ctx, 24, 17);
    rr(ctx, -15, -14, 30, 38, 7);
    fillStroke(ctx, grad(ctx, -15, 0, 15, 0, [[0, shade(p.c, -0.26)], [0.45, shade(p.c, 0.28)], [1, shade(p.c, -0.3)]]), 2);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; rr(ctx, -11, -9, 6, 28, 3); ctx.fill();
    rr(ctx, -11, -23, 22, 10, 4); fillStroke(ctx, shade(p.c2, -0.1), 1.8);
    circ(ctx, 0, -26, 4.5); fillStroke(ctx, p.c2, 1.4);
    rr(ctx, -10, 0, 20, 13, 2); fillStroke(ctx, '#fdf3da', 1.2);
    dots(ctx, 0, 6, 5.5, p.c, 5);
  },
  bottle(ctx, p) {
    shadow(ctx, 25, 14);
    poly(ctx, [[-6, -26], [6, -26], [6, -12], [13, 0], [13, 24], [-13, 24], [-13, 0], [-6, -12]]);
    fillStroke(ctx, grad(ctx, -13, 0, 13, 0, [[0, shade(p.c, -0.3)], [0.45, shade(p.c, 0.34)], [1, shade(p.c, -0.34)]]), 2);
    ctx.fillStyle = 'rgba(255,255,255,0.42)'; rr(ctx, -9, -4, 5, 24, 2.5); ctx.fill();
    rr(ctx, -5, -33, 10, 9, 2); fillStroke(ctx, '#c9a24e', 1.6);
    rr(ctx, -9, 4, 18, 13, 2); fillStroke(ctx, '#fdf3da', 1.2);
    circ(ctx, 0, 10, 4); ctx.fillStyle = p.c2; ctx.fill();
  },
  basket(ctx, p) {
    shadow(ctx, 22, 24);
    poly(ctx, [[-24, -8], [24, -8], [17, 22], [-17, 22]]);
    fillStroke(ctx, grad(ctx, 0, -8, 0, 22, [[0, '#c98d4e'], [1, '#96632e']]), 2);
    ctx.strokeStyle = 'rgba(90,54,20,0.65)'; ctx.lineWidth = 2;
    [-1, 7, 15].forEach((yy) => line(ctx, -22 + (yy + 8) * 0.22, yy, 22 - (yy + 8) * 0.22, yy, 'rgba(90,54,20,0.6)', 2));
    [-14, -5, 5, 14].forEach((xx) => line(ctx, xx, -8, xx * 0.72, 22, 'rgba(90,54,20,0.55)', 2));
    // contents: fruit / bread peeking out
    [[-13, -13, p.c], [0, -17, p.c2], [13, -13, p.c]].forEach(([fx, fy, fc]) => {
      circ(ctx, fx, fy, 9); fillStroke(ctx, grad(ctx, fx, fy - 9, fx, fy + 9, [[0, shade(fc, 0.3)], [1, shade(fc, -0.2)]]), 1.6);
      line(ctx, fx, fy - 9, fx + 3, fy - 15, '#4a7a3a', 2.4);
    });
    ctx.strokeStyle = '#96632e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -8, 23, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  },
  crate(ctx, p) {
    shadow(ctx, 22, 26);
    woodBox(ctx, -25, -20, 50, 42, '#8a5f36');
    line(ctx, -25, -20, 25, 22, 'rgba(60,36,14,0.6)', 4);
    line(ctx, 25, -20, -25, 22, 'rgba(60,36,14,0.6)', 4);
    rr(ctx, -25, -20, 50, 42, 3); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    circ(ctx, 0, 1, 8); fillStroke(ctx, p.c, 1.6);
    circ(ctx, 0, 1, 3.4); ctx.fillStyle = '#fdf3da'; ctx.fill();
  },
  books(ctx, p) {
    shadow(ctx, 22, 24);
    const cols = [p.c, p.c2, '#2e8a8a', '#c9372c'];
    let y = 22;
    for (let i = 0; i < 4; i++) {
      const w = 46 - i * 5, h = 11;
      rr(ctx, -w / 2 + (i % 2 ? 3 : -2), y - h, w, h, 2.5);
      fillStroke(ctx, grad(ctx, 0, y - h, 0, y, [[0, shade(cols[i], 0.2)], [1, shade(cols[i], -0.24)]]), 1.8);
      ctx.fillStyle = 'rgba(253,243,218,0.9)';
      ctx.fillRect(-w / 2 + (i % 2 ? 3 : -2) + 4, y - h + 2.5, w - 12, 2.2);
      y -= h + 1.5;
    }
    // spectacles resting on top
    ctx.strokeStyle = '#4a3226'; ctx.lineWidth = 1.8;
    circ(ctx, -8, y - 3, 6.5); ctx.stroke();
    circ(ctx, 8, y - 3, 6.5); ctx.stroke();
    line(ctx, -1.5, y - 4, 1.5, y - 4, '#4a3226', 1.8);
  },
  mask(ctx, p) { shadow(ctx, 24, 16); maskShape(ctx, 0, -2, 1.25, p.c, p.v); 
    ctx.strokeStyle = p.c2; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-16, -18); ctx.quadraticCurveTo(0, -34, 16, -18); ctx.stroke(); },
  fan(ctx, p) {
    shadow(ctx, 24, 18);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.78 + i * 0.073);
      poly(ctx, [[0, 18], [Math.cos(a) * 34, 18 + Math.sin(a) * 34], [Math.cos(a + 0.07) * 34, 18 + Math.sin(a + 0.07) * 34]]);
      fillStroke(ctx, i % 2 ? shade(p.c, 0.18) : p.c, 1.3);
    }
    ctx.beginPath(); ctx.arc(0, 18, 34, Math.PI * 0.78, Math.PI * 1.22); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    dots(ctx, 0, -4, 15, p.c2, 6);
    circ(ctx, 0, 18, 5); fillStroke(ctx, '#8a5a2b', 1.6);
  },
  teapot(ctx, p) {
    shadow(ctx, 20, 24);
    ell(ctx, 0, 2, 25, 19);
    fillStroke(ctx, grad(ctx, -25, -14, 25, 20, [[0, shade(p.c, 0.32)], [0.55, p.c], [1, shade(p.c, -0.3)]]), 2);
    poly(ctx, [[20, -6], [40, -20], [36, -4], [22, 6]]);
    fillStroke(ctx, shade(p.c, -0.08), 1.8);
    ctx.strokeStyle = shade(p.c, -0.24); ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-27, 0, 13, Math.PI * 0.55, Math.PI * 1.5); ctx.stroke();
    ell(ctx, 0, -16, 12, 5.5); fillStroke(ctx, shade(p.c, -0.14), 1.8);
    circ(ctx, 0, -22, 5); fillStroke(ctx, p.c2, 1.6);
    dots(ctx, 0, 3, 13, 'rgba(255,244,214,0.9)', 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(38, -24); ctx.bezierCurveTo(32, -34, 42, -40, 37, -50); ctx.stroke();
  },
  cup(ctx, p) {
    shadow(ctx, 18, 18);
    ell(ctx, 0, 16, 22, 6); fillStroke(ctx, shade(p.c2, 0.1), 1.8);
    poly(ctx, [[-16, -12], [16, -12], [11, 14], [-11, 14]]);
    fillStroke(ctx, grad(ctx, -16, 0, 16, 0, [[0, shade(p.c, -0.22)], [0.5, shade(p.c, 0.3)], [1, shade(p.c, -0.26)]]), 2);
    ell(ctx, 0, -12, 16, 5); fillStroke(ctx, '#8a5a2b', 1.6);
    ell(ctx, -3, -13, 7, 2.4); ctx.fillStyle = 'rgba(255,236,200,0.8)'; ctx.fill();
    ctx.strokeStyle = shade(p.c, -0.2); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(19, 0, 8, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    dots(ctx, 0, 2, 8, 'rgba(255,244,214,0.9)', 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-4, -20); ctx.bezierCurveTo(-9, -28, 1, -32, -3, -40); ctx.stroke();
  },
  cake(ctx, p) {
    shadow(ctx, 22, 26);
    ell(ctx, 0, 20, 28, 6.5); fillStroke(ctx, '#e8e2f2', 1.8);
    rr(ctx, -23, -2, 46, 22, 4); fillStroke(ctx, grad(ctx, 0, -2, 0, 20, [[0, shade(p.c, 0.24)], [1, shade(p.c, -0.2)]]), 2);
    rr(ctx, -17, -20, 34, 19, 4); fillStroke(ctx, grad(ctx, 0, -20, 0, -2, [[0, shade(p.c2, 0.26)], [1, shade(p.c2, -0.18)]]), 2);
    ctx.fillStyle = '#fff6ea';
    for (let i = 0; i < 6; i++) { circ(ctx, -19 + i * 7.6, -1, 4.4); ctx.fill(); }
    for (let i = 0; i < 5; i++) { circ(ctx, -14 + i * 7, -19, 4); ctx.fill(); }
    [[-9, -26], [0, -29], [9, -26]].forEach(([cx, cy]) => {
      circ(ctx, cx, cy, 5.4); fillStroke(ctx, '#c9372c', 1.4);
      line(ctx, cx, cy - 5, cx + 3, cy - 10, '#4a7a3a', 2);
    });
  },
  drum(ctx, p) {
    shadow(ctx, 22, 24);
    rr(ctx, -24, -16, 48, 38, 7);
    fillStroke(ctx, grad(ctx, -24, 0, 24, 0, [[0, shade(p.c, -0.3)], [0.5, shade(p.c, 0.26)], [1, shade(p.c, -0.32)]]), 2);
    ell(ctx, 0, -16, 24, 7.5); fillStroke(ctx, '#fdf0d0', 2);
    ctx.strokeStyle = 'rgba(253,240,208,0.9)'; ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      const xx = -20 + i * 10;
      line(ctx, xx, -12, xx + 5, 18, 'rgba(253,240,208,0.85)', 2.2);
      line(ctx, xx + 5, -12, xx, 18, 'rgba(253,240,208,0.85)', 2.2);
    }
    line(ctx, -30, -34, -8, -18, '#c9a24e', 4);
    circ(ctx, -32, -36, 5); fillStroke(ctx, p.c2, 1.4);
    line(ctx, 30, -30, 10, -17, '#c9a24e', 4);
    circ(ctx, 32, -32, 5); fillStroke(ctx, p.c2, 1.4);
  },
  kite(ctx, p, def, time) {
    const sway = Math.sin(time * 1.3 + p.v) * 3;
    ctx.save(); ctx.translate(sway, Math.sin(time * 1.7 + p.v * 2) * 2.5);
    poly(ctx, [[0, -34], [25, -4], [0, 30], [-25, -4]]);
    fillStroke(ctx, grad(ctx, -25, -34, 25, 30, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.22)]]), 2);
    poly(ctx, [[0, -34], [25, -4], [0, -4]]);
    fillStroke(ctx, shade(p.c2, 0.08), 1.6);
    poly(ctx, [[0, 30], [-25, -4], [0, -4]]);
    fillStroke(ctx, shade(p.c2, -0.14), 1.6);
    circ(ctx, 0, -4, 5.5); fillStroke(ctx, '#fdf3da', 1.4);
    ctx.strokeStyle = 'rgba(255,244,214,0.8)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 30);
    ctx.bezierCurveTo(-14, 48, 12, 58, -4, 76); ctx.stroke();
    [[-8, 44], [4, 58], [-4, 72]].forEach(([bx, by], i) => {
      poly(ctx, [[bx - 7, by], [bx, by + 5], [bx + 7, by], [bx, by - 5]]);
      fillStroke(ctx, i % 2 ? p.c2 : p.c, 1.2);
    });
    ctx.restore();
  },
  balloon(ctx, p, def, time) {
    const bob = Math.sin(time * 0.9 + p.v * 1.6) * 3;
    ctx.save(); ctx.translate(0, bob);
    ell(ctx, 0, -18, 27, 32);
    fillStroke(ctx, grad(ctx, -27, -18, 27, -18, [[0, shade(p.c, -0.3)], [0.5, shade(p.c, 0.3)], [1, shade(p.c, -0.32)]]), 2);
    ctx.save(); ell(ctx, 0, -18, 27, 32); ctx.clip();
    stripes(ctx, -27, -52, 54, 68, 'transparent', p.c2, 6);
    ctx.restore();
    ell(ctx, 0, -18, 27, 32); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    line(ctx, -14, 10, -10, 24, INK, 1.8); line(ctx, 14, 10, 10, 24, INK, 1.8);
    rr(ctx, -12, 24, 24, 17, 3); fillStroke(ctx, '#96632e', 1.8);
    circ(ctx, 0, 20, 6); fillStroke(ctx, '#f2c49b', 1.4);
    ctx.restore();
  },
  plant(ctx, p) {
    shadow(ctx, 24, 20);
    poly(ctx, [[-15, 2], [15, 2], [11, 24], [-11, 24]]);
    fillStroke(ctx, grad(ctx, -15, 0, 15, 0, [[0, shade('#b5563a', -0.24)], [0.5, '#c96a48'], [1, shade('#b5563a', -0.3)]]), 2);
    ctx.fillStyle = shade('#b5563a', 0.18); ctx.fillRect(-17, -4, 34, 8);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(-17, -4, 34, 8);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (1.08 + i * 0.12);
      const len = 30 + (i % 3) * 9;
      ctx.strokeStyle = i % 2 ? '#3a7a4e' : '#4e9a5e'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(Math.cos(a) * len * 0.6, -2 + Math.sin(a) * len * 0.7,
        Math.cos(a) * len, -2 + Math.sin(a) * len);
      ctx.stroke();
      circ(ctx, Math.cos(a) * len, -2 + Math.sin(a) * len, 4.6);
      ctx.fillStyle = i % 2 ? '#4e9a5e' : '#67b877'; ctx.fill();
    }
  },
  flowers(ctx, p) {
    shadow(ctx, 24, 19);
    poly(ctx, [[-14, 4], [14, 4], [10, 24], [-10, 24]]);
    fillStroke(ctx, grad(ctx, -14, 0, 14, 0, [[0, shade(p.c2, -0.26)], [0.5, shade(p.c2, 0.24)], [1, shade(p.c2, -0.3)]]), 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-15, -1, 30, 6);
    [[-15, -14], [0, -24], [15, -14], [-7, -6], [8, -7]].forEach(([fx, fy], i) => {
      line(ctx, 0, 2, fx, fy + 6, '#3a7a4e', 2.6);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        circ(ctx, fx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 5.2);
        fillStroke(ctx, i % 2 ? shade(p.c, 0.22) : p.c, 1.1);
      }
      circ(ctx, fx, fy, 4.2); fillStroke(ctx, '#ffd166', 1.2);
    });
  },
  umbrella(ctx, p) {
    shadow(ctx, 30, 22);
    ctx.beginPath(); ctx.arc(0, 2, 36, Math.PI, 0); ctx.closePath();
    fillStroke(ctx, grad(ctx, -36, 0, 36, 0, [[0, shade(p.c, -0.26)], [0.5, shade(p.c, 0.3)], [1, shade(p.c, -0.28)]]), 2);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 2, 36, Math.PI, 0); ctx.closePath(); ctx.clip();
    stripes(ctx, -36, -36, 72, 40, 'transparent', p.c2, 7);
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 2, 36, Math.PI, 0);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      circ(ctx, Math.cos(a) * 36, 2 + Math.sin(a) * 36, 4.6);
      fillStroke(ctx, i % 2 ? p.c2 : p.c, 1.2);
    }
    line(ctx, 0, -34, 0, -44, '#8a5a2b', 3.4);
    line(ctx, 0, 2, 0, 34, '#8a5a2b', 3.6);
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(6, 34, 6, Math.PI, Math.PI * 2.4); ctx.stroke();
    dots(ctx, 0, -16, 17, 'rgba(255,244,214,0.9)', 6);
  },
  sign(ctx, p) {
    shadow(ctx, 30, 30);
    line(ctx, -24, 28, -24, -6, '#5e4630', 5);
    line(ctx, 24, 28, 24, -6, '#5e4630', 5);
    rr(ctx, -52, -30, 104, 36, 6);
    fillStroke(ctx, grad(ctx, 0, -30, 0, 6, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.24)]]), 2.2);
    rr(ctx, -46, -24, 92, 24, 4);
    ctx.strokeStyle = p.c2; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = p.c2;
    ctx.font = `bold ${p.text && p.text.length > 8 ? 13 : 16}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.text ?? 'SIGN', 0, -11);
    circ(ctx, -44, -22, 3); fillStroke(ctx, '#ffd166', 1);
    circ(ctx, 44, -22, 3); fillStroke(ctx, '#ffd166', 1);
    // little hanging lantern under the board
    line(ctx, 0, 6, 0, 13, INK, 2);
    ell(ctx, 0, 21, 8, 10); fillStroke(ctx, '#e8452c', 1.6);
    glow(ctx, 0, 21, 22, 'rgba(255,170,90,0.4)');
  },
  clock(ctx, p) {
    shadow(ctx, 26, 18);
    circ(ctx, 0, -4, 25);
    fillStroke(ctx, grad(ctx, -18, -26, 18, 18, [[0, '#fff8e6'], [1, '#ecd9ae']]), 2.4);
    circ(ctx, 0, -4, 25); ctx.strokeStyle = shade(p.c, -0.1); ctx.lineWidth = 5; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      line(ctx, Math.cos(a) * 18, -4 + Math.sin(a) * 18, Math.cos(a) * 21.5, -4 + Math.sin(a) * 21.5, '#4a3226', i % 3 ? 1.6 : 2.8);
    }
    const ha = (p.v * 2.1) % (Math.PI * 2), ma = (p.v * 4.7 + 1) % (Math.PI * 2);
    line(ctx, 0, -4, Math.cos(ha) * 12, -4 + Math.sin(ha) * 12, '#33202e', 3.6);
    line(ctx, 0, -4, Math.cos(ma) * 17, -4 + Math.sin(ma) * 17, '#33202e', 2.6);
    circ(ctx, 0, -4, 3.4); fillStroke(ctx, p.c, 1.2);
    line(ctx, -12, 22, -16, 30, '#5e4630', 4);
    line(ctx, 12, 22, 16, 30, '#5e4630', 4);
  },
  mirror(ctx, p) {
    shadow(ctx, 28, 16);
    ell(ctx, 0, -10, 19, 25);
    fillStroke(ctx, grad(ctx, -19, -32, 19, 12, [[0, '#d8ecf7'], [0.55, '#a8cfe4'], [1, '#7fb2cc']]), 2);
    ell(ctx, 0, -10, 19, 25); ctx.strokeStyle = p.c; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, -26); ctx.lineTo(4, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(-4, -2); ctx.stroke();
    rr(ctx, -4, 14, 8, 18, 3.5); fillStroke(ctx, shade(p.c, -0.16), 1.8);
    circ(ctx, 0, 34, 4.5); fillStroke(ctx, p.c2, 1.4);
    dots(ctx, 0, -10, 24, p.c2, 8);
  },
  puppet(ctx, p) {
    shadow(ctx, 26, 16);
    ctx.fillStyle = shade(p.c, -0.06);
    puppetShape(ctx, 0, 14, 1);
    circ(ctx, 0, -38, 12);
    fillStroke(ctx, grad(ctx, 0, -50, 0, -26, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.2)]]), 1.8);
    ctx.fillStyle = '#2a1626';
    circ(ctx, -4, -40, 2.2); ctx.fill(); circ(ctx, 4, -40, 2.2); ctx.fill();
    ctx.strokeStyle = '#2a1626'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -34, 5, 0.3, Math.PI - 0.3); ctx.stroke();
    poly(ctx, [[-12, -46], [0, -64], [12, -46]]);
    fillStroke(ctx, p.c2, 1.6);
    circ(ctx, 0, -66, 4.4); fillStroke(ctx, '#ffd166', 1.2);
  },
  scroll(ctx, p) {
    shadow(ctx, 20, 24);
    rr(ctx, -26, -20, 52, 38, 4);
    fillStroke(ctx, grad(ctx, 0, -20, 0, 18, [[0, '#fdf3da'], [1, '#e8d3a4']]), 2);
    ctx.strokeStyle = 'rgba(120,84,40,0.75)'; ctx.lineWidth = 2.2;
    [0, 1, 2].forEach((i) => line(ctx, -18, -10 + i * 10, 14 - i * 6, -10 + i * 10, 'rgba(120,84,40,0.7)', 2.2));
    circ(ctx, 14, 9, 6); fillStroke(ctx, '#c9372c', 1.4);
    ell(ctx, -26, -1, 6, 19); fillStroke(ctx, shade(p.c, -0.08), 1.8);
    ell(ctx, 26, -1, 6, 19); fillStroke(ctx, shade(p.c, -0.08), 1.8);
    circ(ctx, -26, -22, 4.6); fillStroke(ctx, p.c2, 1.2);
    circ(ctx, 26, -22, 4.6); fillStroke(ctx, p.c2, 1.2);
  },
  telescope(ctx, p) {
    shadow(ctx, 30, 24);
    line(ctx, 0, 2, -20, 30, '#5e4630', 5);
    line(ctx, 0, 2, 20, 30, '#5e4630', 5);
    line(ctx, 0, 2, 0, 30, '#6e5236', 5);
    ctx.save(); ctx.translate(0, -6); ctx.rotate(-0.5);
    rr(ctx, -38, -10, 76, 20, 9);
    fillStroke(ctx, grad(ctx, 0, -10, 0, 10, [[0, '#e8c877'], [0.5, '#b98a3a'], [1, '#8a6428']]), 2);
    rr(ctx, 26, -13, 18, 26, 6); fillStroke(ctx, shade(p.c, -0.1), 2);
    rr(ctx, -46, -6, 12, 12, 4); fillStroke(ctx, '#6e4a1e', 1.8);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-34, -8, 62, 4);
    ctx.restore();
    circ(ctx, 0, -4, 7); fillStroke(ctx, p.c2, 1.8);
  },
  globe(ctx, p) {
    shadow(ctx, 28, 20);
    circ(ctx, 0, -8, 24);
    fillStroke(ctx, grad(ctx, -20, -30, 20, 14, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.3)]]), 2);
    ctx.save(); circ(ctx, 0, -8, 24); ctx.clip();
    ctx.strokeStyle = 'rgba(255,240,200,0.75)'; ctx.lineWidth = 1.6;
    [-14, 0, 14].forEach((yy) => { ctx.beginPath(); ctx.ellipse(0, -8 + yy, 24, 8, 0, 0, Math.PI * 2); ctx.stroke(); });
    [-14, 0, 14].forEach((xx) => { ctx.beginPath(); ctx.ellipse(xx, -8, 8, 24, 0, 0, Math.PI * 2); ctx.stroke(); });
    dots(ctx, 0, -8, 15, '#ffd166', 7);
    ctx.restore();
    circ(ctx, 0, -8, 24); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#b98a3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -8, 28, Math.PI * 0.15, Math.PI * 0.95); ctx.stroke();
    poly(ctx, [[-16, 28], [16, 28], [7, 16], [-7, 16]]);
    fillStroke(ctx, '#6e4630', 1.8);
  },
  fishbowl(ctx, p) {
    shadow(ctx, 24, 22);
    circ(ctx, 0, 0, 25);
    fillStroke(ctx, grad(ctx, -20, -22, 20, 22, [[0, 'rgba(190,228,245,0.92)'], [1, 'rgba(110,180,215,0.92)']]), 2);
    ctx.save(); circ(ctx, 0, 0, 25); ctx.clip();
    ctx.fillStyle = 'rgba(90,160,200,0.55)';
    ctx.fillRect(-25, -8, 50, 33);
    // fish
    ell(ctx, -4, 4, 12, 7); fillStroke(ctx, p.c, 1.6);
    poly(ctx, [[7, 4], [18, -4], [18, 12]]); fillStroke(ctx, shade(p.c, -0.16), 1.6);
    circ(ctx, -11, 2, 2.2); ctx.fillStyle = '#222'; ctx.fill();
    ctx.strokeStyle = '#3a7a4e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14, 22); ctx.quadraticCurveTo(8, 8, 15, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-16, 22); ctx.quadraticCurveTo(-20, 10, -14, 2); ctx.stroke();
    [[-8, -14], [4, -18], [12, -10]].forEach(([bx, by]) => {
      circ(ctx, bx, by, 3); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    });
    ctx.restore();
    circ(ctx, 0, 0, 25); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ell(ctx, 0, -23, 13, 4.5); fillStroke(ctx, 'rgba(220,242,252,0.95)', 1.6);
  },
  birdcage(ctx, p) {
    shadow(ctx, 26, 20);
    rr(ctx, -20, 16, 40, 9, 3); fillStroke(ctx, shade(p.c, -0.14), 1.8);
    ctx.strokeStyle = shade(p.c, -0.05); ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 16, 21, Math.PI, 0); ctx.stroke();
    [-15, -8, 0, 8, 15].forEach((xx) => {
      ctx.beginPath();
      ctx.moveTo(xx, 16);
      ctx.quadraticCurveTo(xx * 1.06, -16, xx * 0.4, -24);
      ctx.stroke();
    });
    line(ctx, -21, -2, 21, -2, shade(p.c, -0.05), 2.4);
    // bird inside
    ell(ctx, 1, 4, 10, 8); fillStroke(ctx, p.c2, 1.6);
    circ(ctx, 9, -3, 6.4); fillStroke(ctx, shade(p.c2, 0.16), 1.6);
    poly(ctx, [[15, -3], [22, -1], [15, 2]]); fillStroke(ctx, '#f2a13b', 1.2);
    circ(ctx, 10, -4, 1.8); ctx.fillStyle = '#222'; ctx.fill();
    poly(ctx, [[-8, 6], [-19, 13], [-7, 13]]); fillStroke(ctx, shade(p.c2, -0.2), 1.4);
    line(ctx, -14, 13, 14, 13, '#8a5a2b', 3);
    circ(ctx, 0, -30, 5.5); ctx.strokeStyle = shade(p.c, -0.05); ctx.lineWidth = 2.6; ctx.stroke();
  },
  hat(ctx, p) {
    shadow(ctx, 28, 18);
    line(ctx, 0, -6, 0, 26, '#6e4630', 5);
    poly(ctx, [[-16, 28], [16, 28], [6, 20], [-6, 20]]); fillStroke(ctx, '#5e4630', 1.8);
    ell(ctx, 0, -8, 27, 8); fillStroke(ctx, grad(ctx, -27, 0, 27, 0, [[0, shade(p.c, -0.3)], [0.5, shade(p.c, 0.24)], [1, shade(p.c, -0.32)]]), 2);
    rr(ctx, -15, -34, 30, 27, 7);
    fillStroke(ctx, grad(ctx, -15, 0, 15, 0, [[0, shade(p.c, -0.28)], [0.5, shade(p.c, 0.3)], [1, shade(p.c, -0.3)]]), 2);
    ctx.fillStyle = p.c2; ctx.fillRect(-15, -16, 30, 8);
    circ(ctx, 11, -12, 5); fillStroke(ctx, '#ffd166', 1.4);
    ctx.strokeStyle = '#4e9a5e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(13, -30); ctx.quadraticCurveTo(26, -44, 34, -40); ctx.stroke();
  },
  fruit(ctx, p) {
    shadow(ctx, 20, 26);
    ell(ctx, 0, 16, 29, 8); fillStroke(ctx, '#96632e', 2);
    const cols = [p.c, p.c2, '#f2a13b', '#c9372c', '#7ac74f'];
    [[-16, 4], [0, 6], [16, 4], [-8, -7], [8, -7], [0, -16]].forEach(([fx, fy], i) => {
      circ(ctx, fx, fy, 10.5);
      fillStroke(ctx, grad(ctx, fx - 6, fy - 8, fx + 8, fy + 10, [[0, shade(cols[i % 5], 0.36)], [1, shade(cols[i % 5], -0.22)]]), 1.7);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; circ(ctx, fx - 3.5, fy - 4, 2.6); ctx.fill();
      line(ctx, fx, fy - 10, fx + 3, fy - 16, '#4a7a3a', 2.2);
    });
  },
  bread(ctx, p) {
    shadow(ctx, 20, 26);
    woodBox(ctx, -28, 8, 56, 12, '#96632e');
    [[-14, -2, -0.16], [13, -4, 0.14], [0, -16, 0]].forEach(([bx, by, rot]) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
      ell(ctx, 0, 0, 19, 11);
      fillStroke(ctx, grad(ctx, 0, -11, 0, 11, [[0, '#eec27e'], [1, '#c98d4e']]), 2);
      ctx.strokeStyle = 'rgba(140,90,40,0.75)'; ctx.lineWidth = 2.2;
      [-9, 0, 9].forEach((xx) => line(ctx, xx - 3, -6, xx + 3, 1, 'rgba(140,90,40,0.7)', 2.2));
      ctx.restore();
    });
  },
  cheese(ctx, p) {
    shadow(ctx, 20, 26);
    poly(ctx, [[-28, 14], [28, 14], [28, -6], [-28, -20]]);
    fillStroke(ctx, grad(ctx, 0, -20, 0, 14, [[0, '#ffd76e'], [1, '#e8a83b']]), 2);
    poly(ctx, [[-28, -20], [28, -6], [28, -14], [-28, -28]]);
    fillStroke(ctx, '#ffe89a', 2);
    [[-14, 2, 5], [6, 6, 6.5], [17, -1, 4], [-2, -8, 3.6]].forEach(([hx, hy, hr]) => {
      circ(ctx, hx, hy, hr); fillStroke(ctx, '#d98a2b', 1.2);
    });
    // mouse peeking
    ell(ctx, 24, 16, 9, 6.5); fillStroke(ctx, '#b8b0c4', 1.6);
    circ(ctx, 18, 9, 4.6); fillStroke(ctx, '#c9c2d8', 1.4);
    circ(ctx, 17, 8, 1.7); ctx.fillStyle = '#222'; ctx.fill();
    ctx.strokeStyle = '#d89aa8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(32, 18); ctx.quadraticCurveTo(42, 14, 40, 6); ctx.stroke();
  },
  flask(ctx, p) {
    shadow(ctx, 24, 16);
    glow(ctx, 0, 6, 34, 'rgba(150,230,190,0.30)');
    circ(ctx, 0, 8, 17);
    fillStroke(ctx, grad(ctx, -14, -6, 14, 24, [[0, shade(p.c, 0.4)], [1, shade(p.c, -0.26)]]), 2);
    rr(ctx, -6, -22, 12, 20, 4);
    fillStroke(ctx, grad(ctx, -6, 0, 6, 0, [[0, shade(p.c, -0.1)], [0.5, shade(p.c, 0.36)], [1, shade(p.c, -0.16)]]), 2);
    rr(ctx, -7, -29, 14, 9, 3); fillStroke(ctx, '#c9a24e', 1.6);
    ctx.save(); circ(ctx, 0, 8, 17); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    [[-7, 14, 3.4], [3, 18, 2.6], [8, 8, 3], [-2, 4, 2.2]].forEach(([bx, by, br]) => { circ(ctx, bx, by, br); ctx.fill(); });
    ctx.restore();
    circ(ctx, 0, 8, 17); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    dots(ctx, 0, -14, 9, p.c2, 4);
  },
  candle(ctx, p, def, time) {
    glow(ctx, 0, -22, 36, 'rgba(255,196,96,0.5)');
    shadow(ctx, 24, 15);
    rr(ctx, -9, -12, 18, 36, 4);
    fillStroke(ctx, grad(ctx, -9, 0, 9, 0, [[0, shade(p.c, -0.24)], [0.5, shade(p.c, 0.3)], [1, shade(p.c, -0.28)]]), 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ell(ctx, -5, -8, 3.4, 7); ctx.fill(); ell(ctx, 6, -6, 2.8, 5); ctx.fill();
    ell(ctx, 0, 25, 16, 5); fillStroke(ctx, '#8a6428', 1.8);
    const fl = Math.sin(time * 9 + p.v * 3) * 1.6;
    ell(ctx, fl, -24, 6, 11);
    fillStroke(ctx, grad(ctx, 0, -36, 0, -13, [[0, '#fff3cf'], [0.6, '#ffb84e'], [1, '#f0762e']]), 1.2);
    ell(ctx, fl, -20, 2.6, 5.4); ctx.fillStyle = '#fffbe8'; ctx.fill();
  },
  gift(ctx, p) {
    shadow(ctx, 22, 22);
    rr(ctx, -21, -6, 42, 28, 3);
    fillStroke(ctx, grad(ctx, -21, 0, 21, 0, [[0, shade(p.c, -0.26)], [0.5, shade(p.c, 0.24)], [1, shade(p.c, -0.3)]]), 2);
    rr(ctx, -24, -16, 48, 12, 3); fillStroke(ctx, shade(p.c, -0.12), 2);
    ctx.fillStyle = p.c2; ctx.fillRect(-4.5, -16, 9, 38);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(-4.5, -16, 9, 38);
    ell(ctx, -10, -23, 10, 6.5); fillStroke(ctx, p.c2, 1.7);
    ell(ctx, 10, -23, 10, 6.5); fillStroke(ctx, shade(p.c2, -0.12), 1.7);
    circ(ctx, 0, -21, 5); fillStroke(ctx, shade(p.c2, 0.16), 1.5);
    dots(ctx, 0, 8, 15, 'rgba(255,244,214,0.85)', 6);
  },
  horse(ctx, p) {
    shadow(ctx, 28, 24);
    ctx.strokeStyle = shade(p.c, -0.3); ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 16, 30, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
    ell(ctx, 0, -4, 24, 14);
    fillStroke(ctx, grad(ctx, 0, -18, 0, 10, [[0, shade(p.c, 0.28)], [1, shade(p.c, -0.24)]]), 2);
    poly(ctx, [[16, -14], [32, -30], [38, -18], [24, -2]]);
    fillStroke(ctx, shade(p.c, 0.1), 2);
    circ(ctx, 30, -24, 2.4); ctx.fillStyle = '#222'; ctx.fill();
    poly(ctx, [[24, -32], [28, -42], [34, -30]]); fillStroke(ctx, shade(p.c, -0.16), 1.6);
    ctx.strokeStyle = p.c2; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(14, -18); ctx.quadraticCurveTo(24, -30, 30, -38); ctx.stroke();
    ctx.strokeStyle = shade(p.c, -0.2); ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(-22, -8); ctx.quadraticCurveTo(-36, 2, -32, 14); ctx.stroke();
    rr(ctx, -11, -16, 22, 13, 4); fillStroke(ctx, p.c2, 1.8);
    line(ctx, -14, 8, -18, 24, shade(p.c, -0.14), 6);
    line(ctx, 14, 8, 20, 22, shade(p.c, -0.14), 6);
  },
  abacus(ctx, p) {
    shadow(ctx, 24, 24);
    rr(ctx, -27, -24, 54, 46, 4);
    fillStroke(ctx, grad(ctx, 0, -24, 0, 22, [[0, '#a87848'], [1, '#7a5228']]), 2.2);
    rr(ctx, -21, -18, 42, 34, 3); fillStroke(ctx, '#fdf3da', 1.6);
    const cols = [p.c, p.c2, '#2e8a8a', '#c9372c'];
    for (let r = 0; r < 3; r++) {
      const yy = -10 + r * 12;
      line(ctx, -21, yy, 21, yy, '#8a6428', 2);
      for (let i = 0; i < 5; i++) {
        const xx = -16 + i * 8 + (r === 1 && i > 2 ? 5 : 0);
        ell(ctx, xx, yy, 4.6, 5.4);
        fillStroke(ctx, cols[(r + i) % 4], 1.2);
      }
    }
  },
  anchor(ctx, p) {
    shadow(ctx, 28, 22);
    ctx.strokeStyle = '#4a5568'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    line(ctx, 0, -24, 0, 22, '#4a5568', 7);
    line(ctx, -17, -12, 17, -12, '#4a5568', 6);
    ctx.beginPath(); ctx.arc(0, 4, 21, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
    poly(ctx, [[-27, 2], [-14, 6], [-21, 18]]); fillStroke(ctx, '#4a5568', 1.6);
    poly(ctx, [[27, 2], [14, 6], [21, 18]]); fillStroke(ctx, '#4a5568', 1.6);
    circ(ctx, 0, -31, 8); ctx.strokeStyle = '#5e6a80'; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.strokeStyle = '#c9a24e'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(6, -26); ctx.quadraticCurveTo(24, -8, 16, 12); ctx.stroke();
    ell(ctx, 0, -12, 6, 4); fillStroke(ctx, p.c, 1.2);
  },
  pumpkin(ctx, p) {
    shadow(ctx, 22, 24);
    glow(ctx, 0, 2, 38, 'rgba(255,170,70,0.32)');
    ell(ctx, 0, 2, 26, 21);
    fillStroke(ctx, grad(ctx, -26, 0, 26, 0, [[0, shade('#e8762e', -0.3)], [0.5, '#f59a4e'], [1, shade('#e8762e', -0.32)]]), 2);
    ctx.strokeStyle = 'rgba(150,70,20,0.6)'; ctx.lineWidth = 2;
    [-16, -8, 8, 16].forEach((rx) => { ctx.beginPath(); ctx.ellipse(0, 2, Math.abs(rx), 21, 0, 0, Math.PI * 2); ctx.stroke(); });
    rr(ctx, -4, -28, 9, 12, 3); fillStroke(ctx, '#4a7a3a', 1.8);
    ctx.fillStyle = '#ffe9a8';
    poly(ctx, [[-14, -6], [-6, -6], [-10, 2]]); ctx.fill();
    poly(ctx, [[6, -6], [14, -6], [10, 2]]); ctx.fill();
    poly(ctx, [[-13, 9], [-6, 14], [0, 9], [6, 14], [13, 9], [9, 17], [-9, 17]]); ctx.fill();
    ctx.strokeStyle = 'rgba(120,50,10,0.7)'; ctx.lineWidth = 1.4;
    poly(ctx, [[-13, 9], [-6, 14], [0, 9], [6, 14], [13, 9], [9, 17], [-9, 17]]); ctx.stroke();
  },
  mushroom(ctx, p) {
    shadow(ctx, 22, 22);
    rr(ctx, -9, -2, 18, 24, 7);
    fillStroke(ctx, grad(ctx, -9, 0, 9, 0, [[0, '#e8dcc4'], [0.5, '#fdf6e2'], [1, '#d8c8a4']]), 2);
    ctx.beginPath(); ctx.arc(0, 0, 27, Math.PI, 0); ctx.closePath();
    fillStroke(ctx, grad(ctx, -27, 0, 27, 0, [[0, shade(p.c, -0.3)], [0.5, shade(p.c, 0.28)], [1, shade(p.c, -0.32)]]), 2);
    ctx.fillStyle = 'rgba(255,250,238,0.92)';
    [[-14, -14, 4.6], [2, -21, 5.4], [15, -11, 4], [-4, -9, 3.2]].forEach(([sx, sy, sr]) => { circ(ctx, sx, sy, sr); ctx.fill(); });
    circ(ctx, -5, 9, 2); ctx.fillStyle = '#33202e'; ctx.fill();
    circ(ctx, 5, 9, 2); ctx.fill();
    ctx.strokeStyle = '#7a3a44'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 12, 4.4, 0.3, Math.PI - 0.3); ctx.stroke();
    ctx.fillStyle = 'rgba(240,120,130,0.55)';
    ell(ctx, -10, 13, 3.6, 2.4); ctx.fill(); ell(ctx, 10, 13, 3.6, 2.4); ctx.fill();
  },
  crystal(ctx, p) {
    glow(ctx, 0, -8, 42, 'rgba(170,150,255,0.4)');
    shadow(ctx, 26, 20);
    circ(ctx, 0, -8, 24);
    fillStroke(ctx, grad(ctx, -20, -30, 20, 14, [[0, shade(p.c, 0.46)], [0.55, shade(p.c, 0.1)], [1, shade(p.c, -0.34)]]), 2);
    ctx.save(); circ(ctx, 0, -8, 24); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, 2); ctx.bezierCurveTo(-8, -10, 8, 8, 24, -4); ctx.stroke();
    dots(ctx, 0, -10, 14, 'rgba(255,255,255,0.9)', 7);
    circ(ctx, -9, -20, 5); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    ctx.restore();
    circ(ctx, 0, -8, 24); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    poly(ctx, [[-18, 26], [18, 26], [10, 14], [-10, 14]]);
    fillStroke(ctx, grad(ctx, 0, 14, 0, 26, [[0, '#b98a3a'], [1, '#7a5620']]), 1.8);
    circ(ctx, 0, 20, 4); fillStroke(ctx, p.c2, 1.2);
  },
  pot(ctx, p) {
    shadow(ctx, 22, 26);
    rr(ctx, -26, -14, 52, 36, 9);
    fillStroke(ctx, grad(ctx, -26, 0, 26, 0, [[0, '#6a7280'], [0.45, '#aab4c2'], [1, '#5a626e']]), 2);
    ell(ctx, 0, -14, 26, 8); fillStroke(ctx, '#e8762e', 2);
    ell(ctx, -6, -15, 10, 3.4); ctx.fillStyle = 'rgba(255,220,160,0.85)'; ctx.fill();
    [[-14, -16], [4, -12], [15, -17]].forEach(([bx, by]) => { circ(ctx, bx, by, 3.6); fillStroke(ctx, '#f59a4e', 1.1); });
    ctx.strokeStyle = '#4a505c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-29, 2, 8, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(29, 2, 8, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    line(ctx, 10, -16, 30, -40, '#c9a24e', 4.4);
    ell(ctx, 33, -44, 7, 9); fillStroke(ctx, '#c9a24e', 1.6);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
    [-12, 2].forEach((sx) => {
      ctx.beginPath(); ctx.moveTo(sx, -26);
      ctx.bezierCurveTo(sx - 6, -38, sx + 6, -44, sx - 2, -56); ctx.stroke();
    });
    dots(ctx, 0, 6, 15, p.c, 6);
  },
  skewers(ctx, p) {
    shadow(ctx, 24, 20);
    rr(ctx, -20, 8, 40, 16, 4); fillStroke(ctx, '#96632e', 2);
    ctx.fillStyle = 'rgba(60,36,14,0.5)'; ctx.fillRect(-20, 14, 40, 3);
    [-14, -5, 5, 14].forEach((xx, i) => {
      line(ctx, xx, 10, xx + (i - 1.5) * 3, -38, '#c9a24e', 2.6);
      for (let k = 0; k < 3; k++) {
        const yy = -30 + k * 13, ox = xx + (i - 1.5) * 3 * (1 - k * 0.28);
        rr(ctx, ox - 7, yy - 6, 14, 12, 4);
        fillStroke(ctx, [p.c, p.c2, '#7ac74f'][(i + k) % 3], 1.5);
      }
    });
    glow(ctx, 0, -16, 36, 'rgba(255,170,90,0.28)');
  },
  noodles(ctx, p) {
    shadow(ctx, 20, 24);
    poly(ctx, [[-27, -8], [27, -8], [17, 18], [-17, 18]]);
    fillStroke(ctx, grad(ctx, -27, 0, 27, 0, [[0, shade(p.c, -0.28)], [0.5, shade(p.c, 0.26)], [1, shade(p.c, -0.3)]]), 2);
    ell(ctx, 0, -8, 27, 8); fillStroke(ctx, '#f5c877', 2);
    ctx.strokeStyle = '#e8a83b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-12 + i * 8, -10, 5.5, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    circ(ctx, -13, -11, 6); fillStroke(ctx, '#fdf6e2', 1.4);
    circ(ctx, -13, -11, 2.8); fillStroke(ctx, '#f2a13b', 1);
    circ(ctx, 14, -10, 5); fillStroke(ctx, '#7ac74f', 1.3);
    line(ctx, 8, -12, 34, -42, '#8a5a2b', 3.4);
    line(ctx, 15, -10, 42, -36, '#8a5a2b', 3.4);
    ctx.strokeStyle = '#f5c877'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(30, -38); ctx.quadraticCurveTo(24, -24, 18, -14); ctx.stroke();
    dots(ctx, 0, 6, 13, 'rgba(255,244,214,0.9)', 6);
  },
  rocket(ctx, p) {
    shadow(ctx, 26, 16);
    rr(ctx, -11, -16, 22, 40, 6);
    fillStroke(ctx, grad(ctx, -11, 0, 11, 0, [[0, shade(p.c, -0.28)], [0.5, shade(p.c, 0.3)], [1, shade(p.c, -0.3)]]), 2);
    poly(ctx, [[-11, -16], [0, -40], [11, -16]]);
    fillStroke(ctx, shade(p.c2, -0.05), 2);
    ctx.save(); rr(ctx, -11, -16, 22, 40, 6); ctx.clip();
    stripes(ctx, -11, -16, 22, 40, 'transparent', 'rgba(255,244,214,0.85)', 3);
    ctx.restore();
    circ(ctx, 0, 2, 6); fillStroke(ctx, '#fdf3da', 1.6);
    circ(ctx, 0, 2, 3); ctx.fillStyle = p.c2; ctx.fill();
    line(ctx, 0, 24, 0, 34, '#8a5a2b', 3.4);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    [[-7, 38], [0, 42], [7, 38]].forEach(([sx, sy]) => line(ctx, 0, 34, sx, sy, '#ffd166', 2.4));
  },
  firework(ctx, p, def, time) {
    const tw = 0.8 + 0.2 * Math.sin(time * 2.4 + p.v * 2);
    glow(ctx, 0, 0, 52, 'rgba(255,200,110,0.35)');
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + p.v;
      const r0 = 8, r1 = 34 * tw + (i % 3) * 5;
      line(ctx, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1,
        i % 2 ? p.c : p.c2, 3);
      circ(ctx, Math.cos(a) * (r1 + 4), Math.sin(a) * (r1 + 4), 3.2);
      ctx.fillStyle = i % 2 ? p.c2 : '#fff3cf'; ctx.fill();
    }
    circ(ctx, 0, 0, 6); fillStroke(ctx, '#fff3cf', 1.4);
  },
  ribbon(ctx, p) {
    shadow(ctx, 24, 20);
    line(ctx, -26, -30, 26, -30, '#5e4630', 4);
    for (let i = 0; i < 5; i++) {
      const xx = -21 + i * 10.5;
      poly(ctx, [[xx - 5, -30], [xx + 5, -30], [xx + 3, 16 + (i % 2) * 8], [xx, 8], [xx - 3, 16 + (i % 2) * 8]]);
      fillStroke(ctx, i % 2 ? p.c2 : p.c, 1.5);
    }
    circ(ctx, -26, -30, 4.6); fillStroke(ctx, '#ffd166', 1.2);
    circ(ctx, 26, -30, 4.6); fillStroke(ctx, '#ffd166', 1.2);
  },
  shoes(ctx, p) {
    shadow(ctx, 16, 24);
    [[-14, 2, 0], [13, -3, 0.1]].forEach(([sx, sy, rot]) => {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot);
      poly(ctx, [[-16, 10], [-16, -6], [-4, -10], [6, 0], [17, 4], [17, 10]]);
      fillStroke(ctx, grad(ctx, 0, -10, 0, 10, [[0, shade(p.c, 0.28)], [1, shade(p.c, -0.24)]]), 2);
      ctx.fillStyle = '#fdf3da'; ctx.fillRect(-16, 7, 33, 5);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(-16, 7, 33, 5);
      ctx.strokeStyle = p.c2; ctx.lineWidth = 2.4;
      line(ctx, -6, -6, 2, 0, p.c2, 2.4); line(ctx, -2, -8, 6, -1, p.c2, 2.4);
      circ(ctx, 12, -2, 3.4); fillStroke(ctx, p.c2, 1.1);
      ctx.restore();
    });
  },
  star(ctx, p, def, time) {
    glow(ctx, 0, 0, 40, 'rgba(255,220,140,0.4)');
    line(ctx, 0, -38, 0, -22, INK, 2);
    ctx.save(); ctx.rotate(Math.sin(time * 1.1 + p.v) * 0.07);
    poly(ctx, starPts(0, 0, 26, 12, 5));
    fillStroke(ctx, grad(ctx, 0, -26, 0, 24, [[0, shade(p.c, 0.36)], [1, shade(p.c, -0.2)]]), 2);
    poly(ctx, starPts(0, 0, 15, 7.5, 5));
    fillStroke(ctx, shade(p.c2, 0.14), 1.4);
    circ(ctx, -4, -2, 2.2); ctx.fillStyle = '#33202e'; ctx.fill();
    circ(ctx, 5, -2, 2.2); ctx.fill();
    ctx.strokeStyle = '#7a3a44'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 3, 4.6, 0.3, Math.PI - 0.3); ctx.stroke();
    ctx.restore();
  },
  moon(ctx, p) {
    glow(ctx, 0, 0, 42, 'rgba(255,230,170,0.4)');
    line(ctx, 2, -40, 2, -26, INK, 2);
    ctx.beginPath(); ctx.arc(0, 0, 26, Math.PI * 0.32, Math.PI * 1.68);
    ctx.quadraticCurveTo(16, 0, 0, 26);
    ctx.closePath();
    fillStroke(ctx, grad(ctx, -24, -24, 16, 24, [[0, '#fff3cf'], [1, shade(p.c, -0.12)]]), 2);
    circ(ctx, -13, -6, 2.4); ctx.fillStyle = '#33202e'; ctx.fill();
    ctx.strokeStyle = '#7a3a44'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-12, 2, 4.6, 0.4, Math.PI - 0.6); ctx.stroke();
    poly(ctx, starPts(16, -18, 10, 4.6, 5));
    fillStroke(ctx, p.c2, 1.4);
    circ(ctx, 12, 16, 4.6); fillStroke(ctx, p.c2, 1.2);
  },
  boat(ctx, p) {
    shadow(ctx, 22, 26);
    poly(ctx, [[-30, 2], [30, 2], [19, 20], [-19, 20]]);
    fillStroke(ctx, grad(ctx, 0, 2, 0, 20, [[0, shade(p.c, 0.18)], [1, shade(p.c, -0.3)]]), 2);
    line(ctx, 0, 2, 0, -38, '#6e4630', 4);
    poly(ctx, [[3, -36], [3, -4], [26, -4]]);
    fillStroke(ctx, grad(ctx, 3, -36, 26, -4, [[0, '#fff6e2'], [1, shade(p.c2, 0.1)]]), 1.8);
    poly(ctx, [[-3, -30], [-3, -4], [-21, -4]]);
    fillStroke(ctx, shade(p.c2, -0.06), 1.8);
    poly(ctx, [[0, -38], [16, -33], [0, -28]]);
    fillStroke(ctx, p.c, 1.4);
    dots(ctx, 0, 11, 13, 'rgba(255,244,214,0.9)', 5);
  },
  wheel(ctx, p) {
    shadow(ctx, 30, 22);
    line(ctx, 0, 0, -18, 30, '#6e4630', 5);
    line(ctx, 0, 0, 18, 30, '#6e4630', 5);
    circ(ctx, 0, -12, 30);
    fillStroke(ctx, grad(ctx, -28, -40, 28, 16, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.26)]]), 2.2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      poly(ctx, [[0, -12], [Math.cos(a) * 30, -12 + Math.sin(a) * 30], [Math.cos(a + 0.39) * 30, -12 + Math.sin(a + 0.39) * 30]]);
      fillStroke(ctx, i % 2 ? p.c2 : shade(p.c, 0.16), 1.4);
      circ(ctx, Math.cos(a + 0.2) * 22, -12 + Math.sin(a + 0.2) * 22, 3.4);
      ctx.fillStyle = '#fdf3da'; ctx.fill();
    }
    circ(ctx, 0, -12, 7); fillStroke(ctx, '#ffd166', 1.8);
    poly(ctx, [[0, -48], [9, -36], [-9, -36]]); fillStroke(ctx, '#c9372c', 1.6);
  },
  bell(ctx, p) {
    shadow(ctx, 24, 18);
    line(ctx, -20, -26, 20, -26, '#6e4630', 5);
    line(ctx, 0, -26, 0, -18, INK, 2.6);
    ctx.beginPath();
    ctx.moveTo(-7, -18);
    ctx.quadraticCurveTo(-16, 2, -19, 14);
    ctx.lineTo(19, 14);
    ctx.quadraticCurveTo(16, 2, 7, -18);
    ctx.closePath();
    fillStroke(ctx, grad(ctx, -19, 0, 19, 0, [[0, '#a87c2e'], [0.45, '#f0d488'], [1, '#96702a']]), 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; rr(ctx, -11, -12, 6, 22, 3); ctx.fill();
    ell(ctx, 0, 15, 20, 5); fillStroke(ctx, '#c9a24e', 1.8);
    circ(ctx, 0, 23, 5.4); fillStroke(ctx, shade(p.c, -0.06), 1.6);
    dots(ctx, 0, 0, 12, 'rgba(122,84,20,0.8)', 6);
  },
  key(ctx, p) {
    shadow(ctx, 20, 20);
    ctx.save(); ctx.rotate(0.5);
    circ(ctx, -14, 0, 13);
    ctx.strokeStyle = '#c9a24e'; ctx.lineWidth = 7; ctx.stroke();
    circ(ctx, -14, 0, 13); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    line(ctx, -2, 0, 30, 0, '#c9a24e', 7);
    line(ctx, 20, 0, 20, 12, '#c9a24e', 6);
    line(ctx, 30, 0, 30, 15, '#c9a24e', 6);
    circ(ctx, -14, 0, 5); fillStroke(ctx, p.c, 1.6);
    ctx.restore();
    poly(ctx, starPts(16, -18, 8, 3.6, 4)); fillStroke(ctx, '#ffe9a8', 1.1);
  },
};

function starPts(cx, cy, rO, rI, n) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? rI : rO;
    const a = -Math.PI / 2 + (i / (n * 2)) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

// ---------------------------------------------------------------- creatures
const CREATURES = {
  person(ctx, p) {
    shadow(ctx, 34, 20);
    // robe with patterned trim
    poly(ctx, [[-13, -16], [13, -16], [21, 34], [-21, 34]]);
    fillStroke(ctx, grad(ctx, -18, -16, 18, 34, [[0, shade(p.c, 0.26)], [0.55, p.c], [1, shade(p.c, -0.3)]]), 2);
    ctx.save();
    poly(ctx, [[-13, -16], [13, -16], [21, 34], [-21, 34]]); ctx.clip();
    ctx.fillStyle = 'rgba(255,240,210,0.85)';
    ctx.fillRect(-21, 24, 42, 6);
    dots(ctx, 0, 6, 11, 'rgba(255,240,210,0.75)', 6);
    ctx.strokeStyle = 'rgba(255,240,210,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, -16); ctx.lineTo(0, -2); ctx.lineTo(9, -16); ctx.stroke();
    ctx.restore();
    poly(ctx, [[-13, -16], [13, -16], [21, 34], [-21, 34]]);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    // sash + arms, one holding a little lantern or fan
    ctx.fillStyle = shade(p.c, -0.34); ctx.fillRect(-15, 8, 30, 6);
    ctx.strokeStyle = shade(p.c, -0.18); ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -10); ctx.quadraticCurveTo(-24, 4, -19, 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -10); ctx.quadraticCurveTo(25, 0, 24, 12); ctx.stroke();
    circ(ctx, -19, 18, 5); fillStroke(ctx, p.c2, 1.4);
    circ(ctx, 24, 14, 5); fillStroke(ctx, p.c2, 1.4);
    if (p.v % 2 === 0) {
      line(ctx, 24, 14, 24, 22, INK, 2);
      ell(ctx, 24, 30, 8, 10); fillStroke(ctx, '#f5b942', 1.6);
      glow(ctx, 24, 30, 24, 'rgba(255,196,96,0.45)');
    } else {
      ctx.save(); ctx.translate(24, 12); ctx.rotate(0.5); ctx.scale(0.55, 0.55);
      PROPS.fan(ctx, { c: '#d65d8f', c2: '#ffd166', v: p.v });
      ctx.restore();
    }
    face(ctx, 0, -30, 14.5, p.c2, { moustache: p.v === 3 });
    // hair / hat variants
    if (p.v === 0) {
      ctx.beginPath(); ctx.arc(0, -33, 15, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath();
      fillStroke(ctx, '#3a2a34', 1.6);
      circ(ctx, 0, -47, 6.4); fillStroke(ctx, '#3a2a34', 1.6);
      circ(ctx, 0, -47, 2.8); fillStroke(ctx, '#ffd166', 1.1);
    } else if (p.v === 1) {
      ell(ctx, 0, -42, 24, 6.5); fillStroke(ctx, '#d8b46e', 1.8);
      ctx.beginPath(); ctx.arc(0, -42, 14, Math.PI, 0); ctx.closePath();
      fillStroke(ctx, '#e8c877', 1.8);
      ctx.fillStyle = shade(p.c, -0.1); ctx.fillRect(-14, -46, 28, 5);
    } else if (p.v === 2) {
      ctx.beginPath(); ctx.arc(0, -32, 15.5, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath();
      fillStroke(ctx, '#6e4630', 1.6);
      circ(ctx, -15, -36, 6); fillStroke(ctx, '#6e4630', 1.4);
      circ(ctx, 15, -36, 6); fillStroke(ctx, '#6e4630', 1.4);
      circ(ctx, -15, -36, 2.6); fillStroke(ctx, '#d65d8f', 1);
      circ(ctx, 15, -36, 2.6); fillStroke(ctx, '#d65d8f', 1);
    } else {
      rr(ctx, -13, -52, 26, 14, 5); fillStroke(ctx, shade(p.c, -0.24), 1.8);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-13, -42, 26, 4.5);
    }
    // shoes
    ell(ctx, -9, 36, 8, 4); fillStroke(ctx, '#4a3226', 1.4);
    ell(ctx, 9, 36, 8, 4); fillStroke(ctx, '#4a3226', 1.4);
  },
  cat(ctx, p) {
    shadow(ctx, 20, 22);
    ctx.strokeStyle = shade(p.c, -0.14); ctx.lineWidth = 6.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, 10); ctx.quadraticCurveTo(-34, 2, -30, -18); ctx.stroke();
    circ(ctx, -30, -20, 5); fillStroke(ctx, shade(p.c, 0.14), 1.4);
    ell(ctx, 0, 8, 21, 14);
    fillStroke(ctx, grad(ctx, 0, -6, 0, 22, [[0, shade(p.c, 0.28)], [1, shade(p.c, -0.24)]]), 2);
    ctx.strokeStyle = 'rgba(40,20,30,0.4)'; ctx.lineWidth = 3;
    [-8, 1, 10].forEach((xx) => line(ctx, xx, -3, xx - 2, 9, 'rgba(40,20,30,0.35)', 3));
    circ(ctx, 17, -8, 13);
    fillStroke(ctx, grad(ctx, 8, -20, 26, 4, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.18)]]), 2);
    poly(ctx, [[7, -17], [9, -29], [16, -19]]); fillStroke(ctx, shade(p.c, 0.06), 1.7);
    poly(ctx, [[19, -19], [26, -29], [28, -15]]); fillStroke(ctx, shade(p.c, 0.06), 1.7);
    poly(ctx, [[9.5, -19], [10.5, -25], [14, -19]]); ctx.fillStyle = '#f2a8b8'; ctx.fill();
    poly(ctx, [[22, -19], [25.5, -25], [26, -17]]); ctx.fill();
    ctx.fillStyle = '#26303a';
    ell(ctx, 13, -9, 2.4, 3.4); ctx.fill(); ell(ctx, 22, -9, 2.4, 3.4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    circ(ctx, 13.8, -10.4, 1); ctx.fill(); circ(ctx, 22.8, -10.4, 1); ctx.fill();
    poly(ctx, [[16, -4], [19.5, -4], [17.7, -1.4]]); ctx.fillStyle = '#d65d7a'; ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,30,0.65)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(17.7, 0.5, 3.6, 0.3, Math.PI - 0.3); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3;
    line(ctx, 24, -4, 33, -6, 'rgba(255,255,255,0.8)', 1.3);
    line(ctx, 24, -1, 33, 0, 'rgba(255,255,255,0.8)', 1.3);
    ell(ctx, -11, 21, 8, 4.4); fillStroke(ctx, shade(p.c, -0.1), 1.5);
    ell(ctx, 12, 21, 8, 4.4); fillStroke(ctx, shade(p.c, -0.1), 1.5);
    circ(ctx, 17, 6, 4.4); fillStroke(ctx, '#ffd166', 1.4); // collar bell
  },
  dog(ctx, p) {
    shadow(ctx, 20, 23);
    ctx.strokeStyle = shade(p.c, -0.16); ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-20, 2); ctx.quadraticCurveTo(-34, -8, -30, -20); ctx.stroke();
    ell(ctx, 0, 8, 22, 14);
    fillStroke(ctx, grad(ctx, 0, -6, 0, 22, [[0, shade(p.c, 0.28)], [1, shade(p.c, -0.26)]]), 2);
    circ(ctx, -6, 4, 8); ctx.fillStyle = 'rgba(255,246,230,0.55)'; ctx.fill();
    circ(ctx, 18, -8, 13.5);
    fillStroke(ctx, grad(ctx, 8, -20, 28, 4, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.18)]]), 2);
    ell(ctx, 8, -12, 6, 12); fillStroke(ctx, shade(p.c, -0.3), 1.8); // floppy ear
    ell(ctx, 27, -3, 8.5, 6.5); fillStroke(ctx, shade(p.c, 0.34), 1.8);
    circ(ctx, 33, -6, 3.8); fillStroke(ctx, '#33202e', 1.3);
    ctx.strokeStyle = '#7a3a44'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(26, 1, 5, 0.2, Math.PI - 0.6); ctx.stroke();
    ell(ctx, 27, 5, 4.6, 6); fillStroke(ctx, '#e88ca0', 1.3); // tongue
    circ(ctx, 17, -12, 2.8); ctx.fillStyle = '#26303a'; ctx.fill();
    circ(ctx, 18, -13, 1.1); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = '#c9372c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(14, -2, 11, Math.PI * 0.25, Math.PI * 0.95); ctx.stroke();
    circ(ctx, 12, 9, 4.2); fillStroke(ctx, '#ffd166', 1.4);
    ell(ctx, -12, 21, 8.5, 4.6); fillStroke(ctx, shade(p.c, -0.12), 1.5);
    ell(ctx, 13, 21, 8.5, 4.6); fillStroke(ctx, shade(p.c, -0.12), 1.5);
  },
  rabbit(ctx, p) {
    shadow(ctx, 20, 20);
    ell(ctx, -2, 9, 19, 13);
    fillStroke(ctx, grad(ctx, 0, -4, 0, 22, [[0, shade(p.c, 0.34)], [1, shade(p.c, -0.14)]]), 2);
    circ(ctx, -19, 2, 7); fillStroke(ctx, '#fff8ee', 1.6); // tail
    circ(ctx, 15, -4, 12);
    fillStroke(ctx, grad(ctx, 6, -15, 24, 6, [[0, shade(p.c, 0.36)], [1, shade(p.c, -0.1)]]), 2);
    ell(ctx, 9, -28, 5.5, 17); fillStroke(ctx, shade(p.c, 0.14), 1.8);
    ell(ctx, 20, -27, 5.5, 16); fillStroke(ctx, shade(p.c, 0.2), 1.8);
    ell(ctx, 9, -28, 2.6, 12); ctx.fillStyle = '#f2a8b8'; ctx.fill();
    ell(ctx, 20, -27, 2.6, 11); ctx.fill();
    circ(ctx, 18, -6, 2.7); ctx.fillStyle = '#26303a'; ctx.fill();
    circ(ctx, 19, -7, 1); ctx.fillStyle = '#fff'; ctx.fill();
    poly(ctx, [[25, -2], [28, -2], [26.5, 1]]); ctx.fillStyle = '#d65d7a'; ctx.fill();
    rr(ctx, 23.5, 2, 5.5, 6, 1.5); fillStroke(ctx, '#fff', 1.1);
    ctx.fillStyle = 'rgba(240,140,150,0.55)';
    ell(ctx, 11, 2, 4.6, 3); ctx.fill();
    ell(ctx, 4, 21, 11, 4.8); fillStroke(ctx, shade(p.c, -0.06), 1.5);
    // carrot
    poly(ctx, [[16, 14], [30, 20], [15, 22]]); fillStroke(ctx, '#f0762e', 1.6);
    ctx.strokeStyle = '#4a7a3a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    line(ctx, 15, 15, 9, 8, '#4a7a3a', 2.6); line(ctx, 15, 17, 8, 14, '#4a7a3a', 2.6);
  },
  owl(ctx, p) {
    shadow(ctx, 24, 18);
    ell(ctx, 0, 2, 20, 24);
    fillStroke(ctx, grad(ctx, -18, -20, 18, 24, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.3)]]), 2);
    ell(ctx, 0, 10, 13, 15); fillStroke(ctx, shade(p.c, 0.42), 1.6);
    ctx.strokeStyle = 'rgba(90,58,30,0.55)'; ctx.lineWidth = 2;
    [2, 10, 18].forEach((yy) => {
      ctx.beginPath(); ctx.arc(-6, yy, 5, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(6, yy, 5, 0.2, Math.PI - 0.2); ctx.stroke();
    });
    ell(ctx, -19, 4, 7, 15); fillStroke(ctx, shade(p.c, -0.2), 1.8);
    ell(ctx, 19, 4, 7, 15); fillStroke(ctx, shade(p.c, -0.2), 1.8);
    circ(ctx, -8.5, -13, 8.6); fillStroke(ctx, '#fdf3da', 1.7);
    circ(ctx, 8.5, -13, 8.6); fillStroke(ctx, '#fdf3da', 1.7);
    circ(ctx, -8.5, -13, 4.4); fillStroke(ctx, '#f2a13b', 1.3);
    circ(ctx, 8.5, -13, 4.4); fillStroke(ctx, '#f2a13b', 1.3);
    circ(ctx, -8.5, -13, 2.2); ctx.fillStyle = '#1c1420'; ctx.fill();
    circ(ctx, 8.5, -13, 2.2); ctx.fill();
    circ(ctx, -7.4, -14.4, 0.9); ctx.fillStyle = '#fff'; ctx.fill();
    circ(ctx, 9.6, -14.4, 0.9); ctx.fill();
    poly(ctx, [[-4, -6], [4, -6], [0, 0]]); fillStroke(ctx, '#e8762e', 1.4);
    poly(ctx, [[-16, -20], [-19, -32], [-8, -24]]); fillStroke(ctx, shade(p.c, -0.12), 1.6);
    poly(ctx, [[16, -20], [19, -32], [8, -24]]); fillStroke(ctx, shade(p.c, -0.12), 1.6);
    line(ctx, -8, 26, -8, 31, '#e8a83b', 3.4); line(ctx, 8, 26, 8, 31, '#e8a83b', 3.4);
  },
  parrot(ctx, p) {
    shadow(ctx, 26, 17);
    line(ctx, -18, 26, 18, 26, '#8a5a2b', 4.6);
    poly(ctx, [[-6, 8], [-20, 34], [-8, 36], [2, 14]]);
    fillStroke(ctx, shade(p.c2, -0.1), 1.8);
    ell(ctx, 0, -2, 15, 20);
    fillStroke(ctx, grad(ctx, -14, -20, 14, 16, [[0, shade(p.c, 0.32)], [1, shade(p.c, -0.26)]]), 2);
    ell(ctx, 3, 3, 9, 13); fillStroke(ctx, shade(p.c, 0.44), 1.5);
    ell(ctx, -11, -2, 7, 14); fillStroke(ctx, shade(p.c, -0.24), 1.8);
    circ(ctx, 6, -24, 11.5);
    fillStroke(ctx, grad(ctx, -4, -34, 16, -14, [[0, shade(p.c, 0.36)], [1, shade(p.c, -0.1)]]), 2);
    poly(ctx, [[15, -28], [28, -22], [16, -15]]);
    fillStroke(ctx, '#f2e3c8', 1.7);
    poly(ctx, [[15, -17], [23, -14], [15, -10]]);
    fillStroke(ctx, '#d8c8a4', 1.4);
    circ(ctx, 8, -26, 3); ctx.fillStyle = '#1c1420'; ctx.fill();
    circ(ctx, 9.2, -27.2, 1.1); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = p.c2; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -34); ctx.quadraticCurveTo(-4, -46, -12, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -35); ctx.quadraticCurveTo(4, -48, -4, -50); ctx.stroke();
    line(ctx, -4, 17, -4, 26, '#8a8a96', 3.4); line(ctx, 7, 17, 7, 26, '#8a8a96', 3.4);
  },
  turtle(ctx, p) {
    shadow(ctx, 18, 26);
    ell(ctx, -16, 14, 8, 5.5); fillStroke(ctx, '#7ab88a', 1.6);
    ell(ctx, 14, 14, 8, 5.5); fillStroke(ctx, '#7ab88a', 1.6);
    ctx.beginPath(); ctx.arc(0, 12, 27, Math.PI, 0); ctx.closePath();
    fillStroke(ctx, grad(ctx, -27, -14, 27, 12, [[0, shade(p.c, 0.3)], [1, shade(p.c, -0.3)]]), 2.2);
    ctx.strokeStyle = 'rgba(30,60,36,0.6)'; ctx.lineWidth = 2;
    [-16, 0, 16].forEach((xx) => {
      ctx.beginPath(); ctx.ellipse(xx * 0.7, 12, 9, 24, 0, Math.PI, Math.PI * 2); ctx.stroke();
    });
    ctx.beginPath(); ctx.ellipse(0, 12, 27, 13, 0, Math.PI, Math.PI * 2); ctx.stroke();
    circ(ctx, 0, -6, 7); fillStroke(ctx, shade(p.c, 0.22), 1.6);
    circ(ctx, 30, 2, 9.5);
    fillStroke(ctx, grad(ctx, 22, -6, 38, 10, [[0, '#a8d8ae'], [1, '#6ea878']]), 2);
    circ(ctx, 33, -1, 2.5); ctx.fillStyle = '#1c2a1e'; ctx.fill();
    circ(ctx, 34, -2, 0.95); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = '#3a5a3e'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(33, 4, 4, 0.3, Math.PI - 0.8); ctx.stroke();
    ctx.fillStyle = 'rgba(240,140,150,0.5)';
    ell(ctx, 27, 5, 3.8, 2.6); ctx.fill();
    // tiny lantern on the shell
    line(ctx, -14, -12, -14, -19, INK, 2);
    ell(ctx, -14, -27, 7.5, 9.5); fillStroke(ctx, '#e8452c', 1.5);
    glow(ctx, -14, -27, 22, 'rgba(255,170,90,0.45)');
  },
  goat(ctx, p) {
    shadow(ctx, 22, 24);
    line(ctx, -14, 10, -15, 22, shade(p.c, -0.24), 6);
    line(ctx, 13, 10, 14, 22, shade(p.c, -0.24), 6);
    ell(ctx, 0, 2, 24, 15);
    fillStroke(ctx, grad(ctx, 0, -13, 0, 17, [[0, shade(p.c, 0.34)], [1, shade(p.c, -0.14)]]), 2);
    ctx.fillStyle = 'rgba(255,250,240,0.65)';
    [-14, -4, 7, 16].forEach((xx) => { circ(ctx, xx, 12, 6.5); ctx.fill(); });
    circ(ctx, 24, -12, 12);
    fillStroke(ctx, grad(ctx, 14, -22, 34, -2, [[0, shade(p.c, 0.36)], [1, shade(p.c, -0.1)]]), 2);
    ell(ctx, 33, -6, 7.5, 6); fillStroke(ctx, shade(p.c, 0.44), 1.7);
    circ(ctx, 36, -8, 1.9); ctx.fillStyle = '#4a3226'; ctx.fill();
    circ(ctx, 24, -15, 2.7); ctx.fillStyle = '#26303a'; ctx.fill();
    circ(ctx, 25, -16, 1); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = '#c9b8a4'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(16, -22, 10, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
    ell(ctx, 13, -14, 5, 9); fillStroke(ctx, shade(p.c, -0.08), 1.6);
    poly(ctx, [[27, 0], [34, 0], [30, 12]]); fillStroke(ctx, shade(p.c, 0.2), 1.5); // beard
    circ(ctx, 17, 2, 4.4); fillStroke(ctx, '#ffd166', 1.4);
    ctx.strokeStyle = '#c9372c'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.arc(19, -4, 10, Math.PI * 0.3, Math.PI * 0.9); ctx.stroke();
  },
};

const ALL_PAINTERS = { ...PROPS, ...CREATURES };

/** Draw one panel: backdrop, then every prop in layer order. */
export function drawPanel(ctx, scene, side, time) {
  drawBackdrop(ctx, scene, time);
  for (const p of scene.props) {
    if (p.only && p.only !== side) continue;
    const eff = side === 'alt' && p.alt ? { ...p, ...p.alt } : p;
    ctx.save();
    ctx.translate(eff.x, eff.y);
    ctx.scale(eff.s * (eff.flip ? -1 : 1), eff.s);
    const structure = STRUCTURES[eff.type];
    if (structure) structure(ctx, scene.def);
    else if (ALL_PAINTERS[eff.type]) ALL_PAINTERS[eff.type](ctx, eff, scene.def, time);
    ctx.restore();
  }
}

/** Small offscreen render used for map thumbnails. */
export function renderThumb(scene, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.scale(w / PANEL_W, h / PANEL_H);
  drawPanel(ctx, scene, 'orig', 1.2);
  return c;
}
