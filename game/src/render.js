// All drawing: arena, ice, house, stones, brush trail, aim guide, scoreboard.
// Canvas 2D only, every texture generated from seeded points — no images.

import {
  BUTTONS, DIFFICULTIES, PANEL, SHEET, SHOT, STAGE, STONE_RADIUS, TEAMS, seededRandom,
} from './config.js';

const FONT = '"Avenir Next","Segoe UI",system-ui,sans-serif';
const INK = '#eef4fb';
const DIM = '#9db4cc';

// Pebble texture and skate scratches, fixed by seed so the ice is stable.
const rng = seededRandom(20261228);
const PEBBLES = Array.from({ length: 2600 }, () => ({
  x: SHEET.left + rng() * (SHEET.right - SHEET.left),
  y: SHEET.top + rng() * (SHEET.bottom - SHEET.top),
  r: 0.6 + rng() * 1.5,
  a: 0.05 + rng() * 0.16,
}));
const SCRATCHES = Array.from({ length: 46 }, () => ({
  x: SHEET.left + 40 + rng() * (SHEET.right - SHEET.left - 80),
  y: SHEET.top + 24 + rng() * (SHEET.bottom - SHEET.top - 48),
  len: 26 + rng() * 90,
  ang: (rng() - 0.5) * 0.5,
  a: 0.05 + rng() * 0.1,
}));

export const TITLE_BUTTONS = [
  { id: 'ends4', label: '4 ends', x: 150, y: 430, w: 104, h: 40 },
  { id: 'ends6', label: '6 ends', x: 266, y: 430, w: 104, h: 40 },
  { id: 'ends8', label: '8 ends', x: 382, y: 430, w: 104, h: 40 },
  { id: 'difficulty', label: 'Difficulty', x: 150, y: 484, w: 160, h: 40 },
  { id: 'start', label: '▶  Start match', x: 322, y: 484, w: 164, h: 40 },
];
export const NEXT_BUTTON = { id: 'next', label: 'Next end ▸', x: 100, y: 428, w: 170, h: 44 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Like text(), but shrinks the font until the string fits maxWidth, so
// panel copy can never spill past the panel edge.
function fitText(ctx, str, x, y, maxWidth, size, color, weight = 600, align = 'left') {
  let fitted = size;
  ctx.font = `${weight} ${fitted}px ${FONT}`;
  while (fitted > 10 && ctx.measureText(str).width > maxWidth) {
    fitted -= 0.5;
    ctx.font = `${weight} ${fitted}px ${FONT}`;
  }
  text(ctx, str, x, y, fitted, color, weight, align);
}

export function drawScene(ctx, state, time) {
  ctx.clearRect(0, 0, STAGE.width, STAGE.height);
  drawArena(ctx);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  drawAimGuide(ctx, state, time);
  drawStones(ctx, state, time);
  drawBrooms(ctx, state, time);
  drawParticles(ctx, state);
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state, time);
  drawMessageBar(ctx, state);
  if (state.banner && time < state.banner.until) drawBanner(ctx, state, time);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endScore' || state.phase === 'matchEnd') drawEndCard(ctx, state);
  if (state.help) drawHelp(ctx, state);
  if (state.paused && !state.help) drawPaused(ctx);
}

function drawArena(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  grad.addColorStop(0, '#0a1424');
  grad.addColorStop(0.55, '#0e1d33');
  grad.addColorStop(1, '#081020');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Faint crowd speckle in the dark above and below the sheet.
  const crowd = seededRandom(77);
  ctx.fillStyle = 'rgba(160,190,225,0.16)';
  for (let i = 0; i < 420; i++) {
    const top = crowd() < 0.5;
    const x = crowd() * STAGE.width;
    const y = top ? crowd() * 78 : 668 + crowd() * 44;
    ctx.fillRect(x, y, 2.4, 2.4);
  }
}

export function drawSheet(ctx, state) {
  const { left, top, right, bottom, centerY } = SHEET;
  // Boards and frame around the ice.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, left - 12, top - 12, right - left + 24, bottom - top + 24, 18);
  ctx.fillStyle = '#17365c';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, left - 12, top - 12, right - left + 24, bottom - top + 24, 18);
  ctx.strokeStyle = '#2d5b8f';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ice surface: cold blue-grey, lighter toward the house, never pure white.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#b7d0e6');
  ice.addColorStop(0.45, '#d3e5f2');
  ice.addColorStop(1, '#aecbe4');
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.clip();

  // Lane shading bands, like a freshly pebbled sheet.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(90,140,190,0.05)';
    ctx.fillRect(left, top + (i * (bottom - top)) / 6, right - left, (bottom - top) / 6);
  }
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 1;
  for (const s of SCRATCHES) {
    ctx.strokeStyle = `rgba(255,255,255,${s.a})`;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len);
    ctx.stroke();
  }

  drawHouse(ctx);
  drawSheetLines(ctx, state);
  // Arena watermark frozen into the ice, kept faint and clear of the hog
  // line so it never fights the lines that matter.
  ctx.save();
  ctx.translate(172, centerY);
  ctx.rotate(-Math.PI / 2);
  text(ctx, 'FROSTLINE ARENA', 0, 0, 26, 'rgba(70,120,175,0.06)', 900, 'center');
  ctx.restore();
  text(ctx, 'AURORA ICE', left + 58, bottom - 22, 12, 'rgba(70,120,175,0.55)', 800, 'center');
  ctx.restore();

  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.strokeStyle = 'rgba(70,120,175,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHouse(ctx) {
  const { teeX, centerY, ringRadii } = SHEET;
  const ringColors = ['#2456c8', '#f4f8fc', '#a8122a', '#f4f8fc'];
  // Soft shadow under the painted rings.
  ctx.beginPath();
  ctx.arc(teeX, centerY + 5, ringRadii[0] + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,80,130,0.20)';
  ctx.fill();
  for (let i = 0; i < ringRadii.length; i++) {
    const grad = ctx.createRadialGradient(
      teeX - 30, centerY - 34, 10, teeX, centerY, ringRadii[i],
    );
    grad.addColorStop(0, ringColors[i]);
    grad.addColorStop(1, shade(ringColors[i], -14));
    ctx.beginPath();
    ctx.arc(teeX, centerY, ringRadii[i], 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,45,80,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // Signature aurora rim: one teal ring outside the painted house, the
  // mark that makes a Frostline sheet recognisable at thumbnail size.
  ctx.beginPath();
  ctx.arc(teeX, centerY, ringRadii[0] + 7, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(24,184,196,0.78)';
  ctx.lineWidth = 4.2;
  ctx.stroke();
  // The button itself: a bright pin at the exact centre, labelled below
  // the house so a first-time viewer knows what everyone is aiming at.
  ctx.beginPath();
  ctx.arc(teeX, centerY, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#2456c8';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(teeX, centerY, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = '#2456c8';
  ctx.fill();
  const labelY = centerY + ringRadii[0] + 22;
  roundRect(ctx, teeX - 52, labelY - 12, 104, 24, 12);
  ctx.fillStyle = 'rgba(23,54,92,0.88)';
  ctx.fill();
  text(ctx, '◎ BUTTON', teeX, labelY + 1, 13, '#ffffff', 800, 'center');
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawSheetLines(ctx, state) {
  const { left, top, right, bottom, centerY, hackX, hogX, teeX, backX } = SHEET;
  ctx.lineWidth = 2;
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(36,86,200,0.5)';
  ctx.beginPath();
  ctx.moveTo(left + 8, centerY);
  ctx.lineTo(right - 8, centerY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(teeX, top + 10);
  ctx.lineTo(teeX, bottom - 10);
  ctx.stroke();
  // Hog line: thick red, the stone must fully cross it.
  ctx.fillStyle = 'rgba(200,31,54,0.85)';
  ctx.fillRect(hogX - 3, top + 8, 6, bottom - top - 16);
  // Back line.
  ctx.fillStyle = 'rgba(36,86,200,0.75)';
  ctx.fillRect(backX - 2, top + 8, 4, bottom - top - 16);
  // Free guard zone shading while five-rock protection is live: stones
  // 1-5 of the end (thrownCount lags by one while a stone is sliding).
  const fgzLive = state.phase !== 'title' &&
    (state.thrownCount < 5 ||
      (state.thrownCount === 5 && ['sliding', 'settle'].includes(state.phase)));
  if (fgzLive) {
    ctx.fillStyle = 'rgba(46,160,140,0.10)';
    ctx.fillRect(hogX + 3, top + 8, teeX - SHEET.houseRadius - hogX, bottom - top - 16);
    text(ctx, 'FREE GUARD ZONE · FIVE-ROCK', (hogX + teeX - SHEET.houseRadius) / 2, top + 26, 13, 'rgba(18,110,95,0.85)', 800, 'center');
  }
  text(ctx, 'HOG LINE', hogX - 10, bottom - 24, 12, 'rgba(160,25,45,0.9)', 800, 'right');
  text(ctx, 'BACK LINE', backX - 8, top + 26, 12, 'rgba(36,86,200,0.9)', 800, 'right');
  text(ctx, 'THE HOUSE', teeX, bottom - 24, 12, 'rgba(30,60,110,0.85)', 800, 'center');

  // The hack: two rubber footholds the thrower pushes from.
  ctx.fillStyle = '#22364f';
  for (const dy of [-26, 26]) {
    roundRect(ctx, hackX - 16, centerY + dy - 9, 34, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#314e6e';
    roundRect(ctx, hackX - 12, centerY + dy - 5, 26, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#22364f';
  }
  text(ctx, 'HACK', hackX, centerY + 62, 12, 'rgba(30,60,110,0.8)', 800, 'center');
}

// The swept path: a tapered, layered mist — a teal edge that closes the
// shape, a white body, and a bright fresh core near the stone — with short
// broom strokes across it. Width and alpha step down fast with age and the
// whole trail is gone in TRAIL_LIFE seconds: freshly worked ice cooling
// behind the stone, never a permanent ribbon painted on the sheet.
export function drawBrushTrail(ctx, state) {
  if (!state.trail || state.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bands = [
    { maxAge: 0.5, width: 34, alpha: 0.95 },
    { maxAge: 1.0, width: 31, alpha: 0.8 },
    { maxAge: 1.5, width: 27, alpha: 0.6 },
    { maxAge: 2.0, width: 23, alpha: 0.42 },
    { maxAge: 2.4, width: 19, alpha: 0.26 },
    { maxAge: 2.8, width: 15, alpha: 0.14 },
  ];
  for (const band of bands) {
    const pts = state.trail.filter((p) => p.age < band.maxAge);
    if (pts.length < 2) continue;
    const strength = pts.reduce((sum, p) => sum + p.strength, 0) / pts.length;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    // Teal edge closes the trail against the pale ice.
    ctx.strokeStyle = `rgba(10,190,210,${band.alpha * 0.95 * strength})`;
    ctx.lineWidth = band.width + 7;
    trace();
    ctx.strokeStyle = `rgba(255,255,255,${band.alpha * strength})`;
    ctx.lineWidth = band.width;
    trace();
  }
  // Bright core along the freshest ice, plus a glow at the brooms' head.
  const fresh = state.trail.filter((p) => p.age < 0.9);
  if (fresh.length >= 2) {
    // Aurora halo under a near-white core: the swept line stays the cover's
    // signature hook even at contact-sheet thumbnail size.
    const traceFresh = () => {
      ctx.beginPath();
      ctx.moveTo(fresh[0].x, fresh[0].y);
      for (const p of fresh.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    ctx.strokeStyle = 'rgba(64,224,255,0.38)';
    ctx.lineWidth = 21;
    traceFresh();
    ctx.strokeStyle = 'rgba(190,252,255,1)';
    ctx.lineWidth = 13;
    traceFresh();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 5.5;
    traceFresh();
    const head = fresh[fresh.length - 1];
    const glow = ctx.createRadialGradient(head.x, head.y, 2, head.x, head.y, 38);
    glow.addColorStop(0, 'rgba(255,255,255,0.9)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.beginPath();
    ctx.arc(head.x, head.y, 38, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();
  }
  // Broom strokes: short ticks angled across the trail, alternating sides.
  ctx.lineWidth = 2;
  for (let i = 2; i < state.trail.length; i += 3) {
    const p = state.trail[i];
    const fade = Math.max(0, 1 - p.age / 2.8);
    if (fade <= 0) continue;
    const side = i % 4 === 0 ? 1 : -1;
    ctx.strokeStyle = `rgba(120,190,225,${0.32 * fade * p.strength})`;
    ctx.beginPath();
    ctx.moveTo(p.x - 3, p.y - side * 10 * p.strength);
    ctx.lineTo(p.x + 5, p.y + side * 10 * p.strength);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStone(ctx, stone, time, highlighted) {
  const team = TEAMS[stone.team];
  const r = STONE_RADIUS;
  // Soft shadow gives the granite thickness above the ice.
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 7, r + 2, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25,50,85,0.35)';
  ctx.fill();

  // Motion ghosts behind a fast stone: a takeout reads as impact, not a
  // static arrangement, even in a single still frame.
  const speed = Math.hypot(stone.vx || 0, stone.vy || 0);
  if (stone.moving && speed > 130) {
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    for (let i = 3; i >= 1; i--) {
      ctx.beginPath();
      ctx.arc(stone.x - ux * i * 15, stone.y - uy * i * 15, r - i * 1.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.1 - i * 0.02})`;
      ctx.fill();
      ctx.strokeStyle = team.handle + '55';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, r);
  body.addColorStop(0, '#f2f5f8');
  body.addColorStop(0.55, '#c3ccd6');
  body.addColorStop(1, '#79868f');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  // Hard dark outline plus a white rim: a red stone on the red ring (or a
  // gold stone on white) still reads instantly at thumbnail size.
  ctx.strokeStyle = '#16283e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 2.6, 0, Math.PI * 2);
  ctx.strokeStyle = stone.team === 0 ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = stone.team === 0 ? 2.8 : 1.8;
  ctx.stroke();

  // Granite speckle, stable per stone.
  const speck = seededRandom(hashCode(stone.id));
  ctx.fillStyle = 'rgba(70,85,100,0.5)';
  for (let i = 0; i < 16; i++) {
    const ang = speck() * Math.PI * 2;
    const rad = 4 + speck() * (r - 6);
    ctx.fillRect(stone.x + Math.cos(ang) * rad, stone.y + Math.sin(ang) * rad, 1.6, 1.6);
  }

  // Coloured top plate and the handle bar, turning with the stone's rotation.
  const plate = ctx.createRadialGradient(stone.x - 3, stone.y - 4, 2, stone.x, stone.y, r * 0.72);
  plate.addColorStop(0, team.handleLight);
  plate.addColorStop(0.6, team.handle);
  plate.addColorStop(1, team.handleDark);
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = plate;
  ctx.fill();
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  // Slate handle bar with a team-coloured grip in the middle.
  ctx.fillStyle = '#33424f';
  roundRect(ctx, -r * 0.58, -3, r * 1.16, 6, 3);
  ctx.fill();
  ctx.fillStyle = team.handleLight;
  roundRect(ctx, -r * 0.3, -3, r * 0.6, 6, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  roundRect(ctx, -r * 0.58, -3, r * 1.16, 2, 1);
  ctx.fill();
  for (const px of [-r * 0.5, r * 0.5]) {
    ctx.beginPath();
    ctx.arc(px, 0, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#2c3a48';
    ctx.fill();
  }
  ctx.restore();

  if (highlighted) {
    // Counting stones wear a double gold ring, pulsing gently.
    const pulse = 1 + Math.sin(time * 4) * 0.05;
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,40,0.9)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, (r + 7) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffcf3f';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, (r + 12) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,207,63,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawStones(ctx, state, time) {
  const counting = new Set(state.countingIds || []);
  for (const stone of state.stones) {
    if (!stone.inPlay) continue;
    drawStone(ctx, stone, time, counting.has(stone.id));
  }
  // The stone about to be thrown sits in the hack.
  if ((state.phase === 'aim' || state.phase === 'charging' || state.phase === 'aiAim') && state.nextStone) {
    drawStone(ctx, state.nextStone, time, false);
  }
}

// Two brooms working the ice in front of a swept stone: heads well clear
// of the stone's leading edge, handles reaching back and out to the sides
// where the sweepers run. Nothing sweeps from behind the stone.
function drawBrooms(ctx, state, time) {
  const stone = state.slidingStone;
  if (!stone || !state.sweeping) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const px = -uy;
  const py = ux;
  const team = TEAMS[stone.team];
  for (const side of [-1, 1]) {
    const sweepPhase = Math.sin(time * 17 + (side > 0 ? 0 : Math.PI));
    const hx = stone.x + ux * 42 + px * (side * 15 + sweepPhase * 8);
    const hy = stone.y + uy * 42 + py * (side * 15 + sweepPhase * 8);
    // Handle reaching back and out, head across the line of travel.
    ctx.strokeStyle = '#6b5138';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - ux * 36 + px * side * 36, hy - uy * 36 + py * side * 36);
    ctx.stroke();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = team.handle;
    roundRect(ctx, -5.5, -16, 11, 32, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = -12; i <= 12; i += 4) ctx.fillRect(3, i, 4, 2);
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const p of state.particles || []) {
    const fade = Math.max(0, 1 - p.age / p.life);
    if (p.vx || p.vy) {
      // Ice-shard streak along the particle's flight, so the burst has
      // direction at thumbnail size, not just dots.
      ctx.beginPath();
      ctx.moveTo(p.x - (p.vx || 0) * 0.045, p.y - (p.vy || 0) * 0.045);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = p.color.replace('A', String(1 * fade));
      ctx.lineWidth = Math.max(1.9, p.r * 1.05 * fade);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * fade + 0.6, 0, Math.PI * 2);
    ctx.fillStyle = p.color.replace('A', String(1 * fade));
    ctx.fill();
  }
  for (const ring of state.shockwaves || []) {
    const fade = Math.max(0, 1 - ring.age / 0.55);
    const radius = 12 + ring.age * 190;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.shadowColor = 'rgba(255,255,255,0.85)';
    ctx.shadowBlur = 9;
    ctx.strokeStyle = `rgba(255,255,255,${0.95 * fade})`;
    ctx.lineWidth = 5.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius * 0.62, 0, Math.PI * 2);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(255,207,63,${0.7 * fade})`;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  ctx.restore();
}

// Aim line, predicted curl path and the ghost of where the stone should rest.
function drawAimGuide(ctx, state, time) {
  if (!['aim', 'charging', 'aiAim'].includes(state.phase)) return;
  const aim = state.aimPoint;
  if (!aim) return;
  const team = TEAMS[state.currentTeam];
  ctx.save();
  ctx.setLineDash([10, 7]);
  ctx.strokeStyle = 'rgba(14,52,104,0.9)';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(SHEET.hackX, SHEET.centerY);
  ctx.lineTo(aim.x, aim.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Broom target marker where the skip is calling the line.
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 11 + Math.sin(time * 5) * 1.6, 0, Math.PI * 2);
  ctx.strokeStyle = team.handle;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aim.x - 16, aim.y);
  ctx.lineTo(aim.x + 16, aim.y);
  ctx.moveTo(aim.x, aim.y - 16);
  ctx.lineTo(aim.x, aim.y + 16);
  ctx.stroke();

  // Predicted path dots, fading with distance: line is called, weight is felt.
  if (state.previewPath && state.previewPath.length > 2) {
    const pts = state.previewPath;
    for (let i = 2; i < pts.length; i += 2) {
      const fade = 1 - i / pts.length;
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 5.6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(8,150,200,${0.45 + 0.55 * fade})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    const rest = pts[pts.length - 1];
    // Resting ghost in the aurora signature colour over a dark backing
    // ring, so it survives the red/blue house boundary at small sizes.
    ctx.beginPath();
    ctx.arc(rest.x, rest.y, STONE_RADIUS + 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(10,40,80,0.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rest.x, rest.y, STONE_RADIUS + 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(24,216,232,0.98)';
    ctx.lineWidth = 3.8;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(rest.x, rest.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24,216,232,0.95)';
    ctx.fill();
  }

  // Curl direction arrow beside the hack.
  const spin = state.curlSpin;
  ctx.strokeStyle = team.handle;
  ctx.fillStyle = team.handle;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(SHEET.hackX + 6, SHEET.centerY - 58, 17, spin > 0 ? -2.4 : 0.7, spin > 0 ? 0.7 : -2.4, spin < 0);
  ctx.stroke();
  text(ctx, spin > 0 ? 'curl ↻' : 'curl ↺', SHEET.hackX + 34, SHEET.centerY - 58, 15, '#17365c', 800);
  ctx.restore();
}

function hammerIcon(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.6);
  ctx.fillStyle = color;
  roundRect(ctx, -3, -2, 6, 22, 3);
  ctx.fill();
  roundRect(ctx, -11, -12, 22, 11, 3);
  ctx.fill();
  ctx.restore();
}

function drawTopBar(ctx, state) {
  // Brand left.
  drawStone(ctx, { team: 0, x: 52, y: 44, angle: 0.6, id: 'logo' }, 0, false);
  text(ctx, 'FROSTLINE', 82, 34, 27, INK, 900);
  text(ctx, 'CHAMPIONSHIP CURLING', 83, 60, 12.5, DIM, 700);

  // End and hammer in the middle: the three facts a glance must catch.
  const hammerTeam = TEAMS[state.hammer];
  roundRect(ctx, 430, 14, 420, 60, 14);
  ctx.fillStyle = 'rgba(16,34,58,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,160,215,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, `END ${state.end} OF ${state.totalEnds}`, 640, 33, 21, INK, 900, 'center');
  hammerIcon(ctx, 528, 56, 0.85, hammerTeam.handle);
  text(ctx, `HAMMER: ${hammerTeam.name.toUpperCase()}`, 652, 57, 16.5, hammerTeam.ink, 800, 'center');

  // Score right, team-coloured.
  text(ctx, TEAMS[0].name.toUpperCase(), 1006, 30, 15, TEAMS[0].handleLight, 800, 'right');
  text(ctx, String(state.scores[0]), 1046, 46, 44, INK, 900, 'center');
  text(ctx, '—', 1082, 46, 30, DIM, 700, 'center');
  text(ctx, String(state.scores[1]), 1118, 46, 44, INK, 900, 'center');
  text(ctx, TEAMS[1].name.toUpperCase(), 1158, 30, 15, TEAMS[1].handleLight, 800, 'left');
  text(ctx, state.phase === 'title' ? 'vs the AI skip' : `Stone ${Math.min(state.thrownCount + (['sliding', 'settle'].includes(state.phase) ? 0 : 1), 16)} of 16`, 1158, 58, 13, DIM, 600, 'left');
}

function drawSidePanel(ctx, state, time) {
  const x = PANEL.x;
  const w = PANEL.width;
  roundRect(ctx, x, SHEET.top, w, SHEET.bottom - SHEET.top, 16);
  ctx.fillStyle = 'rgba(13,28,48,0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,160,215,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Score by end, no heading — the table speaks for itself.
  drawScoreTable(ctx, state, x + 14, SHEET.top + 34);

  // Stones remaining for each team.
  let y = SHEET.top + 124;
  for (const team of TEAMS) {
    text(ctx, team.name, x + 16, y, 15, team.ink, 800);
    if (state.hammer === team.id) hammerIcon(ctx, x + 96, y, 0.62, team.handle);
    const left = state.stonesLeft[team.id];
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(x + 132 + i * 13.5, y, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? team.handle : 'rgba(255,255,255,0.14)';
      ctx.fill();
    }
    y += 26;
  }

  // The decision card: whose stone, which stone, and the skip's call —
  // the one thing the panel exists to shout.
  y += 8;
  const turnTeam = TEAMS[state.currentTeam];
  roundRect(ctx, x + 14, y, w - 28, 66, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.fillStyle = turnTeam.handle;
  roundRect(ctx, x + 14, y, 7, 66, 3);
  ctx.fill();
  fitText(ctx, state.turnLabel, x + 32, y + 21, w - 104, 17, turnTeam.ink, 800);
  const stoneNo = Math.min(state.thrownCount + (['sliding', 'settle'].includes(state.phase) ? 0 : 1), 16);
  text(ctx, `${stoneNo}/16`, x + w - 26, y + 21, 14, DIM, 800, 'right');
  fitText(ctx, state.shotCall || '', x + 32, y + 46, w - 58, 14.5, '#ffffff', 700);
  y += 78;

  drawPowerMeter(ctx, state, x + 16, y, w - 32);
  y += 80;

  // Curl choice and sweep stamina on two quiet rows; the stamina bar
  // changes colour as the sweepers tire and pulses while sweeping.
  text(ctx, `Curl ${state.curlSpin > 0 ? '↻ down-sheet' : '↺ up-sheet'}`, x + 16, y, 14.5, '#c7d6e8', 700);
  text(ctx, 'A / D', x + w - 16, y, 12.5, 'rgba(157,180,204,0.55)', 600, 'right');
  y += 26;
  text(ctx, 'Sweep', x + 16, y, 14.5, '#c7d6e8', 700);
  const stamina = Math.max(0, Math.min(1, state.sweepStamina));
  const barX = x + 72;
  const barW = w - 124;
  roundRect(ctx, barX, y - 8, barW, 16, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const staminaColor = stamina > 0.55 ? '#2fd4a7' : stamina > 0.28 ? '#ffb35c' : '#ff5c6e';
  if (stamina > 0) {
    roundRect(ctx, barX, y - 8, Math.max(14, barW * stamina), 16, 8);
    ctx.fillStyle = staminaColor;
    ctx.fill();
  }
  if (state.sweeping) {
    ctx.strokeStyle = `rgba(127,212,193,${0.55 + 0.4 * Math.sin(time * 10)})`;
    ctx.lineWidth = 2.2;
    roundRect(ctx, barX - 2, y - 10, barW + 4, 20, 10);
    ctx.stroke();
  }
  text(ctx, `${Math.round(stamina * 100)}%`, x + w - 16, y, 13.5, staminaColor, 800, 'right');
  y += 28;
  // Sweeping rights are hog-to-tee only; the note names the boundary the
  // stone is in so a held SPACE never feels silently ignored.
  const sliding = state.phase === 'sliding' && state.slidingStone;
  let sweepNote = 'SPACE sweeps hog-to-tee only';
  let sweepNoteColor = 'rgba(157,180,204,0.6)';
  if (state.sweeping) {
    sweepNote = 'SWEEPING — faster, straighter';
    sweepNoteColor = '#7fd4c1';
  } else if (sliding && state.sweepZone === 'past-tee') {
    sweepNote = 'Past the tee — sweeping off';
    sweepNoteColor = state.sweepHeld ? '#ffb35c' : DIM;
  } else if (sliding && state.sweepZone === 'before-hog' && state.sweepHeld) {
    sweepNote = 'Sweeping opens at the hog line';
    sweepNoteColor = '#ffb35c';
  } else if (sliding && stamina <= 0 && state.sweepHeld) {
    sweepNote = 'Sweepers spent — no sweep left';
    sweepNoteColor = '#ff8a96';
  } else if (sliding && stamina <= 0.28) {
    sweepNote = 'Sweepers are tiring…';
  }
  fitText(ctx, sweepNote, x + 16, y, w - 32, 12.5, sweepNoteColor, 700);
  y += 28;

  // Who is counting right now, and which AI you are facing.
  const counting = (state.countingIds || [])
    .map((id) => state.stones.find((s) => s.id === id))
    .filter(Boolean);
  roundRect(ctx, x + 14, y, w - 28, 36, 10);
  ctx.fillStyle = 'rgba(255,207,63,0.19)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,63,0.8)';
  ctx.lineWidth = 1.9;
  ctx.stroke();
  const countingText = counting.length
    ? `◎ Counting: ${TEAMS[counting[0].team].name} ×${counting.length}`
    : '◎ Counting: nobody yet';
  fitText(ctx, countingText, x + 26, y + 18, w - 118, 15.5, '#ffd94d', 900);
  text(ctx, `AI ${state.difficultyName}`, x + w - 26, y + 18, 12.5, 'rgba(157,180,204,0.6)', 700, 'right');

  for (const button of BUTTONS) {
    const active =
      (button.id === 'curlLeft' && state.curlSpin < 0) ||
      (button.id === 'curlRight' && state.curlSpin > 0) ||
      (button.id === 'sweep' && state.sweeping) ||
      (button.id === 'sound' && !state.muted);
    roundRect(ctx, button.x, button.y, button.w, button.h, 9);
    ctx.fillStyle = active ? 'rgba(36,86,200,0.68)' : 'rgba(255,255,255,0.035)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,185,235,0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const label = button.id === 'sound' ? (state.muted ? 'Muted' : 'Sound') : button.label;
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2, 13.5, active ? INK : '#aebfd4', 700, 'center');
  }
}

function drawScoreTable(ctx, state, x, y) {
  const ends = Math.max(state.totalEnds, state.endScores[0].length);
  const colW = Math.min(24, (PANEL.width - 78) / ends);
  text(ctx, '', x, y, 12, DIM);
  for (let e = 0; e < ends; e++) {
    const cx = x + 44 + e * colW + colW / 2;
    if (e + 1 === state.end) {
      roundRect(ctx, cx - colW / 2 + 1, y - 12, colW - 2, 66, 6);
      ctx.fillStyle = 'rgba(36,86,200,0.35)';
      ctx.fill();
    }
    text(ctx, String(e + 1), cx, y, 12, DIM, 700, 'center');
  }
  text(ctx, 'TOT', x + 44 + ends * colW + 16, y, 12.5, INK, 900, 'center');
  TEAMS.forEach((team, row) => {
    const ry = y + 24 + row * 24;
    text(ctx, team.short, x + 4, ry, 13.5, team.ink, 800);
    for (let e = 0; e < ends; e++) {
      const v = state.endScores[row][e];
      text(ctx, v === undefined ? '·' : String(v), x + 44 + e * colW + colW / 2, ry, 14.5, '#dceaf8', 800, 'center');
    }
    text(ctx, String(state.scores[row]), x + 44 + ends * colW + 16, ry, 17.5, '#ffffff', 900, 'center');
  });
}

// Weight meter with the named shot zones a skip calls.
function drawPowerMeter(ctx, state, x, y, w) {
  text(ctx, state.phase === 'charging' ? 'WEIGHT — release to throw!' : 'WEIGHT — hold & release', x, y, 13.5, INK, 900);
  const barY = y + 16;
  const barH = 26;
  roundRect(ctx, x, barY, w, barH, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  SHOT.zones.forEach((zone, i) => {
    ctx.fillStyle = zone.color + '55';
    ctx.fillRect(x + zone.from * w, barY + 2, (zone.to - zone.from) * w, barH - 4);
    text(ctx, zone.name, x + ((zone.from + zone.to) / 2) * w + [-5, 7, 0, 0][i], barY + barH + 14, 10.5, zone.color, 800, 'center');
  });
  const power = Math.max(0, Math.min(1, state.power));
  if (power > 0) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7fd4c1');
    grad.addColorStop(0.45, '#8ecbff');
    grad.addColorStop(0.75, '#ffb35c');
    grad.addColorStop(1, '#ff5c6e');
    roundRect(ctx, x, barY, Math.max(10, power * w), barH, 8);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + power * w - 2, barY - 4, 4, barH + 8);
}

function drawMessageBar(ctx, state) {
  // One broadcast line only. The full controls list lives in Help (H);
  // as 11px footer text it was pure noise at thumbnail size.
  text(ctx, state.message || '', SHEET.left + 4, 692, 20, INK, 700);
}

function drawBanner(ctx, state, time) {
  const fadeIn = Math.min(1, (time - (state.banner.startedAt ?? 0)) / 0.18);
  const fadeOut = Math.min(1, (state.banner.until - time) / 0.4);
  const alpha = Math.min(fadeIn, fadeOut);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const cx = (SHEET.left + SHEET.right) / 2;
  ctx.font = `900 44px ${FONT}`;
  const w = ctx.measureText(state.banner.text).width + 64;
  roundRect(ctx, cx - w / 2, 126, w, 62, 18);
  ctx.fillStyle = 'rgba(10,24,44,0.88)';
  ctx.fill();
  ctx.strokeStyle = state.banner.color || '#ffcf3f';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  text(ctx, state.banner.text, cx, 158, 44, state.banner.color || '#ffcf3f', 900, 'center');
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,14,26,0.52)';
  ctx.fillRect(SHEET.left - 12, SHEET.top - 12, SHEET.right - SHEET.left + 24, SHEET.bottom - SHEET.top + 24);
  roundRect(ctx, 118, 150, 420, 420, 22);
  ctx.fillStyle = 'rgba(11,25,45,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,185,235,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'FROSTLINE', 150, 196, 44, INK, 900);
  text(ctx, 'Championship curling vs the AI skip', 150, 232, 16.5, DIM, 600);
  const lines = [
    'Call the line with your mouse, hold and',
    'release to throw at the weight you want.',
    'Sweep with SPACE to carry the stone farther',
    'and hold its line. Closest to the button',
    'scores — last stone (the hammer) is king.',
  ];
  lines.forEach((line, i) => text(ctx, line, 150, 272 + i * 24, 15.5, '#cfe0f2', 500));
  text(ctx, 'Match length', 150, 408, 13, DIM, 800);
  for (const button of TITLE_BUTTONS) {
    const selected =
      (button.id === `ends${state.totalEnds}`) || button.id === 'start';
    roundRect(ctx, button.x, button.y, button.w, button.h, 11);
    ctx.fillStyle = button.id === 'start' ? '#c81f36' : selected ? '#2456c8' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,200,240,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const label = button.id === 'difficulty' ? `AI: ${state.difficultyName}` : button.label;
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2, 15.5, '#ffffff', 800, 'center');
  }
  const difficulty = DIFFICULTIES.find((d) => d.name === state.difficultyName);
  if (difficulty) text(ctx, difficulty.blurb, 150, 548, 13.5, DIM, 600);
}

function drawEndCard(ctx, state) {
  const matchOver = state.phase === 'matchEnd';
  // Compact card parked over the empty hack end of the sheet, so the
  // house and its gold-ringed counting stones stay fully in frame.
  roundRect(ctx, 68, 196, 372, matchOver ? 330 : 292, 22);
  ctx.fillStyle = 'rgba(11,25,45,0.94)';
  ctx.fill();
  ctx.strokeStyle = '#ffcf3f';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  fitText(ctx, state.endTitle, 100, 240, 322, 26, INK, 900);
  fitText(ctx, state.endDetail, 100, 276, 322, 15.5, '#cfe0f2', 600);
  text(ctx, `Crimson ${state.scores[0]}  —  ${state.scores[1]} Gold`, 100, 320, 25, '#ffcf3f', 900);
  if (!matchOver) {
    const hammerTeam = TEAMS[state.hammer];
    hammerIcon(ctx, 112, 362, 0.9, hammerTeam.handle);
    text(ctx, `Hammer next end: ${hammerTeam.name}`, 136, 364, 16.5, hammerTeam.ink, 800);
    text(ctx, 'Gold rings mark the counting stones.', 100, 396, 14.5, DIM, 600);
  } else {
    fitText(ctx, state.endDetail2 || '', 100, 364, 356, 15.5, '#cfe0f2', 600);
  }
  const label = matchOver ? 'Play again ▸' : NEXT_BUTTON.label;
  roundRect(ctx, NEXT_BUTTON.x, NEXT_BUTTON.y, NEXT_BUTTON.w, NEXT_BUTTON.h, 12);
  ctx.fillStyle = '#c81f36';
  ctx.fill();
  text(ctx, label, NEXT_BUTTON.x + NEXT_BUTTON.w / 2, NEXT_BUTTON.y + NEXT_BUTTON.h / 2, 17, '#ffffff', 800, 'center');
  text(ctx, 'or press Enter', NEXT_BUTTON.x + NEXT_BUTTON.w + 16, NEXT_BUTTON.y + NEXT_BUTTON.h / 2, 13, DIM, 600);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(5,11,20,0.72)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  roundRect(ctx, 290, 96, 700, 528, 22);
  ctx.fillStyle = 'rgba(11,25,45,0.98)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,185,235,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'How to play Frostline', 330, 140, 30, INK, 900);
  const rows = [
    ['Aim', 'Move the mouse (or ← →) to call the line. The dotted path shows the curl.'],
    ['Curl', 'A / D (or the Curl buttons) choose which way the stone bends.'],
    ['Throw', 'Hold mouse or SPACE: the weight meter fills. Release to deliver.'],
    ['Sweep', 'Hold SPACE (or mouse) while it slides: faster ice, straighter line,'],
    ['', 'but only between hog line and tee line, and your sweepers tire.'],
    ['', 'Past the tee sweeping stops. Let go to let the stone curl.'],
    ['Scoring', 'Only the team closest to the button scores, one per stone inside'],
    ['', 'the opponent\u2019s best. Blank end: hammer stays put.'],
    ['Rules', 'Stones must cross the hog line; through the back line is out.'],
    ['', 'Free guard zone (five-rock): guards cannot be removed by the'],
    ['', 'first five stones of an end. From the sixth, peel away.'],
    ['Keys', 'P pause · H help · M mute · R restart match · Enter confirm.'],
  ];
  rows.forEach(([key, line], i) => {
    text(ctx, key, 330, 188 + i * 33, 16, '#ffcf3f', 800);
    text(ctx, line, 430, 188 + i * 33, 15.5, '#dbe8f6', 500);
  });
  text(ctx, 'Press H or click anywhere to close', 640, 592, 14, DIM, 600, 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5,11,20,0.55)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  text(ctx, 'PAUSED', STAGE.width / 2, STAGE.height / 2 - 14, 46, INK, 900, 'center');
  text(ctx, 'Press P to resume', STAGE.width / 2, STAGE.height / 2 + 30, 17, DIM, 600, 'center');
}
