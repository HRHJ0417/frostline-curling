// Frostline Curling — game flow, input and the turn state machine.
// You are Crimson; the AI skip plays Gold. Eight stones each per end,
// hammer to the team that did not score, blank ends keep the hammer.

import {
  BUTTONS, DIFFICULTIES, SHEET, SHOT, STAGE, TEAMS, TRAIL_LIFE,
  clamp, powerForSpeed, speedForPower,
} from './config.js';
import {
  canSweep, collideAll, makeStone, simulateShot, stepStone, stoneSpeed, sweepZone,
} from './physics.js';
import {
  applyFreeGuardRule, describeShot, hammerAfterEnd, scoreEnd,
  settleShot, snapshotPositions,
} from './rules.js';
import { aiShouldSweep, chooseAiShot } from './ai.js';
import { drawScene, NEXT_BUTTON, TITLE_BUTTONS } from './render.js';
import { applyShotScene, demoPosition } from './shots.js';
import { RinkAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new RinkAudio();

const state = {
  phase: 'title',
  end: 1,
  totalEnds: 6,
  hammer: 0,
  scores: [0, 0],
  endScores: [[], []],
  stones: [],
  thrownCount: 0,
  currentTeam: 0,
  stonesLeft: [8, 8],
  aimPoint: { x: SHEET.teeX - 80, y: SHEET.centerY },
  curlSpin: -1,
  power: 0,
  chargeDir: 1,
  sweeping: false,
  sweepHeld: false, // sweepers called for, whether the zone allows it or not
  sweepZone: 'idle',
  sweepStamina: 1,
  trail: [],
  particles: [],
  shockwaves: [],
  countingIds: [],
  message: 'Welcome to Frostline Arena.',
  turnLabel: 'Crimson to throw',
  shotCall: '',
  banner: null,
  paused: false,
  help: false,
  muted: false,
  iceFactor: 1,
  difficultyIndex: 1,
  difficultyName: DIFFICULTIES[1].name,
  nextStone: null,
  slidingStone: null,
  previewPath: null,
  endTitle: '',
  endDetail: '',
  endDetail2: '',
};

let firstTeam = 1;
let phaseTimer = 0;
let aiShot = null;
let beforeShot = null;
let trailTimer = 0;
let frozen = false; // screenshot scenes hold still until the player clicks
let previewKey = '';
const held = { sweep: false, charge: false };
let timeNow = 0;

window.__frostline = state;
window.addEventListener('error', (event) => {
  statusEl.textContent = `error: ${event.message}`;
});

// ---------- match flow ----------

function newMatch() {
  state.scores = [0, 0];
  state.endScores = [[], []];
  state.end = 1;
  state.hammer = 0; // Crimson throws last in the first end
  state.difficultyName = DIFFICULTIES[state.difficultyIndex].name;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrownCount = 0;
  state.stonesLeft = [8, 8];
  state.countingIds = [];
  state.trail = [];
  state.particles = [];
  state.shockwaves = [];
  firstTeam = 1 - state.hammer;
  state.iceFactor = 0.98 + Math.random() * 0.045;
  const iceNote = state.iceFactor < 0.995 ? 'ice running keen and fast'
    : state.iceFactor > 1.015 ? 'ice a touch heavy today' : 'ice true and even';
  state.message = `End ${state.end} — ${TEAMS[state.hammer].name} has the hammer, ${iceNote}.`;
  setupTurn();
}

function setupTurn() {
  if (state.thrownCount >= 16) {
    finishEnd();
    return;
  }
  state.currentTeam = state.thrownCount % 2 === 0 ? firstTeam : 1 - firstTeam;
  state.power = 0;
  state.sweeping = false;
  state.sweepHeld = false;
  state.sweepZone = 'idle';
  state.sweepStamina = 1;
  state.slidingStone = null;
  const team = TEAMS[state.currentTeam];
  const lastStone = state.thrownCount === 15;
  state.turnLabel = lastStone
    ? `${team.name} — last stone`
    : `${team.name} to throw`;
  state.nextStone = makeStone(state.currentTeam, SHEET.hackX, SHEET.centerY);

  if (state.currentTeam === 0) {
    state.phase = 'aim';
    state.shotCall = 'Your call: draw, guard or takeout?';
    state.aimPoint = { x: SHEET.teeX - 84, y: SHEET.centerY - state.curlSpin * 38 };
    updatePreview(true);
  } else {
    state.phase = 'aiAim';
    phaseTimer = 1.25;
    aiShot = chooseAiShot(
      state.stones,
      1,
      { hammer: state.hammer, stonesLeft: 16 - state.thrownCount, iceFactor: state.iceFactor },
      DIFFICULTIES[state.difficultyIndex],
    );
    state.curlSpin = aiShot.spin;
    state.power = clamp(powerForSpeed(aiShot.speed), 0, 1);
    state.aimPoint = {
      x: SHEET.hackX + Math.cos(aiShot.angle) * 580,
      y: SHEET.centerY + Math.sin(aiShot.angle) * 580,
    };
    state.shotCall = `AI calls: ${aiShot.name}`;
    updatePreview(true);
  }
  statusEl.textContent = `${state.turnLabel}. End ${state.end}, score ${state.scores[0]}-${state.scores[1]}.`;
}

function throwStone(team, angle, speed, spin, callName) {
  beforeShot = snapshotPositions(state.stones);
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.callName = callName;
  state.stones.push(stone);
  state.slidingStone = stone;
  state.nextStone = null;
  state.thrownCount += 1;
  state.stonesLeft[team] -= 1;
  state.trail = [];
  state.phase = 'sliding';
  state.previewPath = null;
  phaseTimer = 0;
  audio.release();
}

function finishShot() {
  const thrown = state.slidingStone;
  const removed = settleShot(state.stones, thrown, state.thrownCount);
  const guardRuling = applyFreeGuardRule(state.stones, beforeShot, thrown, state.thrownCount);
  // Counting stones wear their gold rings live, not just at end scoring,
  // so the next decision is made against the position as it stands.
  state.countingIds = scoreEnd(state.stones).counting.map((s) => s.id);
  const teamName = TEAMS[thrown.team].name;
  state.message = guardRuling || describeShot(state.stones, thrown, removed, teamName);
  state.sweeping = false;
  state.sweepHeld = false;
  state.sweepZone = 'idle';
  audio.updateSlide(0, false);

  const knockedOut = removed.filter((r) => r.stone.team !== thrown.team).length;
  if (knockedOut >= 2) showBanner('DOUBLE TAKEOUT!', '#ffcf3f');
  else if (knockedOut === 1 && thrown.inPlay) showBanner('TAKEOUT!', '#ffcf3f');
  else if (removed.some((r) => r.stone === thrown && /hogged/.test(r.reason))) {
    showBanner('HOGGED', '#ff7a8a');
  }
  state.phase = 'settle';
  phaseTimer = 1.15;
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.countingIds = result.counting.map((s) => s.id);
  state.endScores[0].push(result.team === 0 ? result.points : 0);
  state.endScores[1].push(result.team === 1 ? result.points : 0);
  if (result.team >= 0) state.scores[result.team] += result.points;
  const previousHammer = state.hammer;
  state.hammer = hammerAfterEnd(state.hammer, result.team);
  state.slidingStone = null;
  state.nextStone = null;

  const tied = state.scores[0] === state.scores[1];
  if (state.end >= state.totalEnds && !tied) {
    const winner = state.scores[0] > state.scores[1] ? 0 : 1;
    state.phase = 'matchEnd';
    state.endTitle = winner === 0 ? 'CRIMSON WINS THE MATCH' : 'GOLD WINS THE MATCH';
    state.endDetail = result.team === -1
      ? `Final end blanked.`
      : `${TEAMS[result.team].name} scored ${result.points} in the last end.`;
    state.endDetail2 = winner === 0
      ? 'The Frostline trophy is yours, skip.'
      : 'The AI skip takes it — run it back?';
    state.message = state.endTitle;
    if (winner === 0) audio.scoreChime(3);
  } else {
    state.phase = 'endScore';
    if (result.team === -1) {
      state.endTitle = `END ${state.end} — BLANKED`;
      state.endDetail = `No score. ${TEAMS[previousHammer].name} keeps the hammer.`;
    } else {
      state.endTitle = `END ${state.end} — ${TEAMS[result.team].name.toUpperCase()} SCORES ${result.points}`;
      state.endDetail = result.points === 1
        ? 'One counting stone in the house.'
        : `${result.points} counting stones in the house.`;
      if (result.team === 0) audio.scoreChime(result.points);
    }
    if (state.end >= state.totalEnds && tied) {
      state.endDetail += ' Tied — extra end!';
      state.totalEnds += 1;
    }
    state.message = state.endTitle;
  }
  statusEl.textContent = state.endTitle;
}

function nextAfterEnd() {
  audio.click();
  if (state.phase === 'matchEnd') {
    newMatch();
  } else {
    state.end += 1;
    startEnd();
  }
}

function showBanner(textValue, color) {
  state.banner = { text: textValue, color, startedAt: timeNow, until: timeNow + 1.7 };
}

// ---------- aiming preview ----------

function aimAngle() {
  return Math.atan2(state.aimPoint.y - SHEET.centerY, state.aimPoint.x - SHEET.hackX);
}

function updatePreview(force = false) {
  if (!['aim', 'charging', 'aiAim'].includes(state.phase)) return;
  const speed = state.phase === 'aiAim' && aiShot
    ? aiShot.speed
    : speedForPower(Math.max(state.power, 0.3));
  const key = `${aimAngle().toFixed(4)}|${speed.toFixed(0)}|${state.curlSpin}|${state.thrownCount}`;
  if (!force && key === previewKey) return;
  previewKey = key;
  const sim = simulateShot(
    state.stones,
    { team: state.currentTeam, angle: aimAngle(), speed, spin: state.curlSpin },
    { iceFactor: state.iceFactor },
  );
  state.previewPath = sim.path;
}

// ---------- per-frame update ----------

function update(dt) {
  timeNow += dt;
  if (frozen) return; // showcase scenes hold their pose, trail and all
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  for (const ring of state.shockwaves) ring.age += dt;
  state.shockwaves = state.shockwaves.filter((r) => r.age < 0.6);
  for (const point of state.trail) point.age += dt;
  state.trail = state.trail.filter((p) => p.age < TRAIL_LIFE);

  if (state.paused || state.help) return;

  if (state.phase === 'charging') {
    state.power += state.chargeDir * SHOT.chargeRate * dt;
    if (state.power >= 1) {
      state.power = 1;
      state.chargeDir = -1;
    } else if (state.power <= 0.04) {
      state.power = 0.04;
      state.chargeDir = 1;
    }
    const zone = SHOT.zones.find((z) => state.power >= z.from && state.power <= z.to);
    state.shotCall = zone ? `Weight: ${zone.name} zone` : 'Weight: between calls…';
    updatePreview();
  } else if (state.phase === 'aim') {
    updatePreview();
  } else if (state.phase === 'aiAim') {
    phaseTimer -= dt;
    if (phaseTimer <= 0 && aiShot) {
      throwStone(1, aiShot.angle, aiShot.speed, aiShot.spin, aiShot.name);
    }
  } else if (state.phase === 'sliding') {
    updateSliding(dt);
  } else if (state.phase === 'settle') {
    phaseTimer -= dt;
    if (phaseTimer <= 0) setupTurn();
  }
}

function updateSliding(dt) {
  const thrown = state.slidingStone;
  // Sweeping rights: only between hog line and tee line, only while the
  // stone travels, only while the sweepers have legs. Outside that the
  // call is heard (the panel says why) but the ice does not change.
  state.sweepZone = sweepZone(thrown);
  const wantSweep = thrown.team === 0
    ? held.sweep
    : aiShouldSweep(thrown.callName || '', thrown);
  state.sweepHeld = wantSweep;
  state.sweeping = wantSweep && canSweep(thrown, state.sweepStamina);
  if (state.sweeping) {
    state.sweepStamina = Math.max(0, state.sweepStamina - dt * 0.3);
    trailTimer -= dt;
    if (trailTimer <= 0) {
      trailTimer = 0.035;
      state.trail.push({
        x: thrown.x, y: thrown.y, age: 0,
        strength: 0.45 + 0.55 * state.sweepStamina,
      });
    }
  }

  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) {
    for (const stone of state.stones) {
      if (stone.inPlay && stoneSpeed(stone) > 0) {
        stepStone(stone, sub, stone === thrown && state.sweeping, state.iceFactor);
      }
    }
    const hit = collideAll(state.stones);
    if (hit > 55) {
      audio.clack(hit);
      spawnImpact(thrown.x, thrown.y, hit);
    } else if (hit > 18) {
      audio.clack(hit * 0.7);
    }
  }
  audio.updateSlide(stoneSpeed(thrown), state.sweeping);

  phaseTimer += dt;
  const allStopped = state.stones.every((s) => !s.inPlay || stoneSpeed(s) === 0);
  if ((allStopped && phaseTimer > 0.4) || phaseTimer > 16) finishShot();
}

function spawnImpact(x, y, strength) {
  state.shockwaves.push({ x, y, age: 0 });
  const count = Math.min(36, 12 + Math.round(strength / 12));
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 150;
    state.particles.push({
      x, y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.8,
      r: 2.0 + Math.random() * 2.6,
      age: 0,
      life: 0.45 + Math.random() * 0.35,
      color: 'rgba(255,255,255,A)',
    });
  }
}

// ---------- input ----------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * STAGE.width,
    y: ((event.clientY - rect.top) / rect.height) * STAGE.height,
  };
}

function hitButton(point, buttons) {
  return buttons.find(
    (b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h,
  );
}

function startCharge() {
  if (state.phase !== 'aim') return;
  state.phase = 'charging';
  state.power = 0.1;
  state.chargeDir = 1;
  held.charge = true;
}

function releaseCharge() {
  if (state.phase !== 'charging') return;
  held.charge = false;
  const speed = speedForPower(state.power) * (1 + (Math.random() - 0.5) * 0.014);
  const angle = aimAngle() + (Math.random() - 0.5) * 0.0032;
  const zone = SHOT.zones.find((z) => state.power >= z.from && state.power <= z.to);
  throwStone(0, angle, speed, state.curlSpin, zone ? zone.name : 'Draw');
}

canvas.addEventListener('pointermove', (event) => {
  if (frozen || state.phase !== 'aim') return;
  const point = canvasPoint(event);
  state.aimPoint = {
    x: clamp(point.x, SHEET.hogX + 30, SHEET.right - 16),
    y: clamp(point.y, SHEET.top + 18, SHEET.bottom - 18),
  };
});

canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  const point = canvasPoint(event);
  if (frozen) {
    frozen = false;
    toTitle();
    return;
  }
  if (state.help) {
    state.help = false;
    return;
  }
  if (state.phase === 'title') {
    const button = hitButton(point, TITLE_BUTTONS);
    if (button) titleAction(button.id);
    return;
  }
  if (state.phase === 'endScore' || state.phase === 'matchEnd') {
    if (hitButton(point, [NEXT_BUTTON])) nextAfterEnd();
    return;
  }
  const button = hitButton(point, BUTTONS);
  if (button) {
    panelAction(button.id, true);
    return;
  }
  if (state.phase === 'aim') startCharge();
  else if (state.phase === 'sliding') held.sweep = true;
});

window.addEventListener('pointerup', () => {
  if (state.phase === 'charging') releaseCharge();
  held.sweep = false;
});

function panelAction(id, pressed) {
  audio.click();
  if (id === 'curlLeft' || id === 'curlRight') {
    state.curlSpin = id === 'curlLeft' ? -1 : 1;
    previewKey = '';
    updatePreview(true);
  } else if (id === 'sweep' && pressed) {
    held.sweep = true;
  } else if (id === 'pause') {
    state.paused = !state.paused;
  } else if (id === 'help') {
    state.help = !state.help;
  } else if (id === 'sound') {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
  }
}

function titleAction(id) {
  audio.click();
  if (id.startsWith('ends')) state.totalEnds = Number(id.slice(4));
  else if (id === 'difficulty') {
    state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
    state.difficultyName = DIFFICULTIES[state.difficultyIndex].name;
  } else if (id === 'start') newMatch();
}

function toTitle() {
  state.phase = 'title';
  state.end = 1;
  state.totalEnds = 6;
  state.hammer = 0;
  state.scores = [0, 0];
  state.endScores = [[], []];
  state.currentTeam = 0;
  state.turnLabel = 'Crimson to throw';
  state.shotCall = 'Eight stones each. Hammer throws last.';
  state.message = 'Welcome to Frostline Arena.';
  state.power = 0;
  state.sweeping = false;
  state.sweepHeld = false;
  state.sweepZone = 'idle';
  state.banner = null;
  state.countingIds = [];
  demoPosition(state);
}

window.addEventListener('keydown', (event) => {
  audio.unlock();
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    event.preventDefault();
  }
  if (frozen) {
    frozen = false;
    toTitle();
    return;
  }
  if (key === 'h') state.help = !state.help;
  else if (key === 'p') state.paused = !state.paused;
  else if (key === 'm') {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
  } else if (key === 'r' && state.phase !== 'title') newMatch();
  else if (key === 'enter') {
    if (state.phase === 'title') newMatch();
    else if (state.phase === 'endScore' || state.phase === 'matchEnd') nextAfterEnd();
  } else if (key === 'a' || key === 'q') {
    state.curlSpin = -1;
    previewKey = '';
    updatePreview(true);
  } else if (key === 'd' || key === 'e') {
    state.curlSpin = 1;
    previewKey = '';
    updatePreview(true);
  } else if (key === 'arrowleft') state.aimPoint.x = clamp(state.aimPoint.x - 14, SHEET.hogX + 30, SHEET.right - 16);
  else if (key === 'arrowright') state.aimPoint.x = clamp(state.aimPoint.x + 14, SHEET.hogX + 30, SHEET.right - 16);
  else if (key === 'arrowup') state.aimPoint.y = clamp(state.aimPoint.y - 10, SHEET.top + 18, SHEET.bottom - 18);
  else if (key === 'arrowdown') state.aimPoint.y = clamp(state.aimPoint.y + 10, SHEET.top + 18, SHEET.bottom - 18);
  else if (key === ' ' && !event.repeat) {
    if (state.phase === 'aim') startCharge();
    else if (state.phase === 'sliding') held.sweep = true;
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    if (state.phase === 'charging') releaseCharge();
    held.sweep = false;
  }
});

// ---------- boot ----------

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName && applyShotScene(state, shotName)) {
  frozen = true;
  statusEl.textContent = `Frostline Curling showcase: ${shotName}`;
} else {
  toTitle();
  statusEl.textContent = 'Frostline Curling ready. Press Enter or Start match.';
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  update(dt);
  drawScene(ctx, state, timeNow);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
