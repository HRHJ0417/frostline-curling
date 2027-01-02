// Deterministic showcase scenes for screenshots (?shot=cover|aim|takeout|score).
// Each scene is a real game state rendered by the normal renderer — the same
// sheet, stones, brush trail and scoreboard a player sees mid-match.
// One match throughout: E1 Crimson 2, E2 Gold 2, E3 Crimson 2 (4–2, hammer
// Gold in E4), E4 Gold 1 (4–3, hammer Crimson in E5), E5 Crimson 2 (6–3,
// hammer Gold). Only one team scores per end; hammer passes to the loser.

import { SHEET } from './config.js';
import { makeStone, simulateShot } from './physics.js';
import { scoreEnd } from './rules.js';

function stoneAt(team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  stone.id = `shot-${team}-${x}-${y}`;
  return stone;
}

// A swept path along a gentle curve, freshest at the stone. Ages span the
// trail's short life, so the tail is already cooling into the ice.
function brushTrail(fromX, fromY, controlX, controlY, toX, toY, strength = 1) {
  const points = [];
  const steps = 42;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * fromX + 2 * (1 - t) * t * controlX + t * t * toX;
    const y = (1 - t) * (1 - t) * fromY + 2 * (1 - t) * t * controlY + t * t * toY;
    points.push({ x, y, age: (1 - t) * 2.4, strength });
  }
  return points;
}

// Stones arranged for the title screen backdrop.
export function demoPosition(state) {
  state.stones = [
    stoneAt(1, 776, 366, 0.4),
    stoneAt(0, 750, 404, 1.9),
    stoneAt(1, 812, 402, 2.6),
    stoneAt(0, 728, 322, 0.9),
    stoneAt(0, 572, 352, 1.2),
    stoneAt(1, 608, 428, 2.1),
  ];
  state.trail = brushTrail(SHEET.hackX + 30, 372, 400, 330, 568, 350, 0.8);
  state.thrownCount = 0;
  state.stonesLeft = [8, 8];
}

// Gold-ring the stones that would count if the end stopped here.
function markCounting(state) {
  state.countingIds = scoreEnd(state.stones).counting.map((s) => s.id);
}

function base(state) {
  state.totalEnds = 6;
  state.particles = [];
  state.shockwaves = [];
  state.countingIds = [];
  state.banner = null;
  state.help = false;
  state.paused = false;
  state.sweepStamina = 0.72;
  state.sweeping = false;
  state.sweepHeld = false;
  state.sweepZone = 'idle';
  state.difficultyName = 'Pro';
  state.nextStone = null;
  state.slidingStone = null;
  state.previewPath = null;
  state.aimPoint = null;
}

// Cover: last stone of the end, sweepers driving a draw at the button while
// both teams crowd the house. End, hammer and score all on screen.
function coverScene(state) {
  base(state);
  state.phase = 'sliding';
  state.end = 5;
  state.hammer = 0;
  state.scores = [4, 3];
  state.endScores = [[2, 0, 2, 0], [0, 2, 0, 1]];
  state.thrownCount = 16;
  state.currentTeam = 0;
  state.stonesLeft = [0, 0];
  state.turnLabel = 'Crimson — last stone';
  state.shotCall = 'Skip calls: draw to the button';
  state.message = 'Last stone of the end — sweep it home!';
  state.power = 0.36;
  state.curlSpin = -1;
  const sliding = stoneAt(0, 526, 402, 2.4);
  sliding.vx = 176;
  sliding.vy = -14;
  sliding.spin = -1;
  sliding.moving = true;
  state.stones = [
    stoneAt(1, 777, 367, 0.4), // Gold lies shot
    stoneAt(0, 751, 405, 1.9),
    stoneAt(1, 810, 405, 2.7),
    stoneAt(0, 729, 321, 0.8),
    stoneAt(1, 834, 343, 1.5),
    stoneAt(0, 574, 350, 1.1), // Crimson centre guard
    stoneAt(1, 610, 430, 2.2), // Gold corner guard
    sliding,
  ];
  state.slidingStone = sliding;
  state.sweeping = true;
  state.sweepHeld = true;
  state.sweepZone = 'live';
  state.trail = brushTrail(SHEET.hackX + 26, 386, 350, 438, 552, 402, 1);
  markCounting(state);
}

// Aiming: the skip calls the line around a guard, weight meter in the draw
// zone, predicted curl path dotted toward the house.
function aimScene(state) {
  base(state);
  state.phase = 'aim';
  state.end = 4;
  state.hammer = 1;
  state.scores = [4, 2];
  state.endScores = [[2, 0, 2], [0, 2, 0]];
  state.thrownCount = 10;
  state.currentTeam = 0;
  state.stonesLeft = [3, 3];
  state.turnLabel = 'Crimson to throw';
  state.shotCall = 'Skip calls: draw around guard';
  state.message = 'Draw around the guard — weight is everything.';
  state.power = 0.31;
  state.curlSpin = 1;
  state.sweeping = false;
  state.stones = [
    stoneAt(1, 771, 374, 0.5),
    stoneAt(0, 798, 400, 2.0),
    stoneAt(1, 596, 398, 1.3),
    stoneAt(0, 554, 432, 0.7),
    stoneAt(1, 726, 328, 2.8),
    stoneAt(0, 822, 348, 1.6),
  ];
  state.nextStone = stoneAt(0, SHEET.hackX, SHEET.centerY, 0.3);
  state.aimPoint = { x: 650, y: 326 };
  const angle = Math.atan2(state.aimPoint.y - SHEET.centerY, state.aimPoint.x - SHEET.hackX);
  const sim = simulateShot(state.stones, { team: 0, angle, speed: 258, spin: 1 });
  state.previewPath = sim.path;
  state.trail = brushTrail(SHEET.hackX + 26, 374, 390, 420, 590, 396, 0.55);
  markCounting(state);
}

// Takeout: contact moment, Gold stone on its way out, banner up.
function takeoutScene(state) {
  base(state);
  state.phase = 'sliding';
  state.end = 5;
  state.hammer = 0;
  state.scores = [4, 3];
  state.endScores = [[2, 0, 2, 0], [0, 2, 0, 1]];
  state.thrownCount = 12;
  state.currentTeam = 0;
  state.stonesLeft = [2, 2];
  state.turnLabel = 'Crimson — takeout';
  state.shotCall = 'Skip calls: takeout and stay';
  state.message = 'Takeout weight — and the shooter stays!';
  state.power = 0.68;
  state.curlSpin = 1;
  const shooter = stoneAt(0, 736, 372, 1.1);
  shooter.vx = 92;
  shooter.vy = 26;
  shooter.moving = true;
  const target = stoneAt(1, 798, 398, 2.4);
  target.vx = 262;
  target.vy = 86;
  target.moving = true;
  state.stones = [
    stoneAt(0, 796, 330, 0.9),
    stoneAt(1, 726, 428, 1.8),
    stoneAt(0, 576, 344, 2.5),
    stoneAt(1, 616, 438, 0.6),
    shooter,
    target,
  ];
  state.slidingStone = shooter;
  state.sweeping = false;
  state.trail = brushTrail(SHEET.hackX + 26, 384, 410, 414, 734, 376, 0.9);
  state.shockwaves = [
    { x: 762, y: 382, age: 0.12 },
    { x: 762, y: 382, age: 0.24 },
  ];
  const shardColors = [
    'rgba(255,255,255,A)',
    'rgba(255,255,255,A)',
    'rgba(255,207,63,A)',
    'rgba(150,245,255,A)',
  ];
  state.particles = Array.from({ length: 34 }, (_, i) => {
    const ang = (i / 34) * Math.PI * 2 + (i % 3) * 0.07;
    const dist = 26 + (i % 5) * 13;
    const speed = 130 + (i % 5) * 45;
    return {
      x: 762 + Math.cos(ang) * dist,
      y: 382 + Math.sin(ang) * dist * 0.8,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed * 0.8,
      r: 3.6,
      age: 0.08,
      life: 0.8,
      color: shardColors[i % shardColors.length],
    };
  });
  state.banner = { text: 'TAKEOUT!', color: '#ffcf3f', startedAt: -10, until: 1e9, duration: 1e9 };
  markCounting(state);
}

// Scoring: end complete, counting stones ringed in gold, hammer passing over.
function scoreScene(state) {
  base(state);
  state.phase = 'endScore';
  state.end = 5;
  state.hammer = 1;
  state.scores = [6, 3];
  state.endScores = [[2, 0, 2, 0, 2], [0, 2, 0, 1, 0]];
  state.thrownCount = 16;
  state.currentTeam = 1;
  state.stonesLeft = [0, 0];
  state.turnLabel = 'End complete';
  state.shotCall = 'Crimson counts two';
  state.message = 'Crimson scores 2 — hammer passes to Gold.';
  state.power = 0;
  state.curlSpin = -1;
  state.sweeping = false;
  const shot1 = stoneAt(0, 772, 372, 0.5);
  const shot2 = stoneAt(0, 746, 406, 1.9);
  state.stones = [
    shot1,
    shot2,
    stoneAt(1, 812, 398, 2.6),
    stoneAt(1, 734, 326, 1.2),
    stoneAt(0, 572, 352, 0.8),
    stoneAt(1, 612, 434, 2.1),
    stoneAt(0, 838, 352, 1.4),
  ];
  state.countingIds = [shot1.id, shot2.id];
  state.endTitle = 'END 5 — CRIMSON SCORES 2';
  state.endDetail = 'Two Crimson stones closer than Gold\u2019s best.';
  state.trail = brushTrail(SHEET.hackX + 26, 380, 400, 424, 740, 404, 0.75);
}

export const SHOT_SCENES = {
  cover: coverScene,
  aim: aimScene,
  takeout: takeoutScene,
  score: scoreScene,
};

export function applyShotScene(state, name) {
  const scene = SHOT_SCENES[name];
  if (!scene) return false;
  scene(state);
  return true;
}
