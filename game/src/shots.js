// Deterministic showcase scenes for screenshots (?shot=cover|aim|takeout|score).
// Each scene is a real game state rendered by the normal renderer — the same
// sheet, stones, brush trail and scoreboard a player sees mid-match.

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
    stoneAt(1, 820, 366, 0.4),
    stoneAt(0, 794, 404, 1.9),
    stoneAt(1, 856, 402, 2.6),
    stoneAt(0, 772, 322, 0.9),
    stoneAt(0, 616, 352, 1.2),
    stoneAt(1, 652, 428, 2.1),
  ];
  state.trail = brushTrail(SHEET.hackX + 30, 372, 420, 330, 612, 350, 0.8);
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
  state.endScores = [[2, 0, 1, 1], [0, 2, 0, 1]];
  state.thrownCount = 16;
  state.currentTeam = 0;
  state.stonesLeft = [0, 0];
  state.turnLabel = 'Crimson — last stone';
  state.shotCall = 'Skip calls: draw to the button';
  state.message = 'Last stone of the end — sweep it home!';
  state.power = 0.36;
  state.curlSpin = -1;
  const sliding = stoneAt(0, 566, 402, 2.4);
  sliding.vx = 176;
  sliding.vy = -14;
  sliding.spin = -1;
  sliding.moving = true;
  state.stones = [
    stoneAt(1, 821, 367, 0.4), // Gold lies shot
    stoneAt(0, 795, 405, 1.9),
    stoneAt(1, 854, 405, 2.7),
    stoneAt(0, 773, 321, 0.8),
    stoneAt(1, 878, 343, 1.5),
    stoneAt(0, 618, 350, 1.1), // Crimson centre guard
    stoneAt(1, 654, 430, 2.2), // Gold corner guard
    sliding,
  ];
  state.slidingStone = sliding;
  state.sweeping = true;
  state.sweepHeld = true;
  state.sweepZone = 'live';
  state.trail = brushTrail(SHEET.hackX + 26, 386, 360, 438, 592, 402, 1);
  markCounting(state);
}

// Aiming: the skip calls the line around a guard, weight meter in the draw
// zone, predicted curl path dotted toward the house.
function aimScene(state) {
  base(state);
  state.phase = 'aim';
  state.end = 3;
  state.hammer = 1;
  state.scores = [2, 2];
  state.endScores = [[2, 0], [0, 2]];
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
    stoneAt(1, 815, 374, 0.5),
    stoneAt(0, 842, 400, 2.0),
    stoneAt(1, 640, 398, 1.3),
    stoneAt(0, 598, 432, 0.7),
    stoneAt(1, 770, 328, 2.8),
    stoneAt(0, 866, 348, 1.6),
  ];
  state.nextStone = stoneAt(0, SHEET.hackX, SHEET.centerY, 0.3);
  state.aimPoint = { x: 694, y: 326 };
  const angle = Math.atan2(state.aimPoint.y - SHEET.centerY, state.aimPoint.x - SHEET.hackX);
  const sim = simulateShot(state.stones, { team: 0, angle, speed: 252, spin: 1 });
  state.previewPath = sim.path;
  state.trail = brushTrail(SHEET.hackX + 26, 374, 400, 420, 634, 396, 0.55);
  markCounting(state);
}

// Takeout: contact moment, Gold stone on its way out, banner up.
function takeoutScene(state) {
  base(state);
  state.phase = 'sliding';
  state.end = 4;
  state.hammer = 0;
  state.scores = [3, 4];
  state.endScores = [[1, 0, 2], [0, 3, 1]];
  state.thrownCount = 12;
  state.currentTeam = 0;
  state.stonesLeft = [2, 2];
  state.turnLabel = 'Crimson to throw';
  state.shotCall = 'Skip calls: takeout and stay';
  state.message = 'Takeout weight — and the shooter stays!';
  state.power = 0.68;
  state.curlSpin = 1;
  const shooter = stoneAt(0, 784, 374, 1.1);
  shooter.vx = 92;
  shooter.vy = 26;
  shooter.moving = true;
  const target = stoneAt(1, 822, 386, 2.4);
  target.vx = 238;
  target.vy = 74;
  target.moving = true;
  state.stones = [
    stoneAt(0, 840, 330, 0.9),
    stoneAt(1, 770, 428, 1.8),
    stoneAt(0, 620, 344, 2.5),
    stoneAt(1, 660, 438, 0.6),
    shooter,
    target,
  ];
  state.slidingStone = shooter;
  state.sweeping = false;
  state.trail = brushTrail(SHEET.hackX + 26, 384, 430, 414, 778, 376, 0.9);
  state.shockwaves = [{ x: 804, y: 380, age: 0.16 }];
  state.particles = Array.from({ length: 26 }, (_, i) => {
    const ang = (i / 26) * Math.PI * 2;
    const dist = 18 + (i % 5) * 9;
    return {
      x: 804 + Math.cos(ang) * dist,
      y: 380 + Math.sin(ang) * dist * 0.8,
      r: 2.6,
      age: 0.1,
      life: 0.7,
      color: 'rgba(255,255,255,A)',
    };
  });
  state.banner = { text: 'TAKEOUT!', color: '#ffcf3f', startedAt: -10, until: 1e9, duration: 1e9 };
  markCounting(state);
}

// Scoring: end complete, counting stones ringed in gold, hammer passing over.
function scoreScene(state) {
  base(state);
  state.phase = 'endScore';
  state.end = 3;
  state.hammer = 1;
  state.scores = [4, 2];
  state.endScores = [[2, 0, 2], [0, 2, 0]];
  state.thrownCount = 16;
  state.currentTeam = 1;
  state.stonesLeft = [0, 0];
  state.turnLabel = 'End complete';
  state.shotCall = 'Crimson counts two';
  state.message = 'Crimson scores 2 — hammer passes to Gold.';
  state.power = 0;
  state.curlSpin = -1;
  state.sweeping = false;
  const shot1 = stoneAt(0, 816, 372, 0.5);
  const shot2 = stoneAt(0, 790, 406, 1.9);
  state.stones = [
    shot1,
    shot2,
    stoneAt(1, 856, 398, 2.6),
    stoneAt(1, 778, 326, 1.2),
    stoneAt(0, 616, 352, 0.8),
    stoneAt(1, 656, 434, 2.1),
    stoneAt(0, 882, 352, 1.4),
  ];
  state.countingIds = [shot1.id, shot2.id];
  state.endTitle = 'END 3 — CRIMSON SCORES 2';
  state.endDetail = 'Two Crimson stones closer than Gold\u2019s best.';
  state.trail = brushTrail(SHEET.hackX + 26, 380, 420, 424, 784, 404, 0.75);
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
