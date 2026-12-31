// The AI skip: it reads the house, tries candidate draws, guards, freezes
// and takeouts through the real physics, and calls the shot whose simulated
// result leaves the best position. Difficulty adds execution error.

import { SHEET, STONE_RADIUS, clamp, distance } from './config.js';
import { canSweep, simulateShot, speedForDistance } from './physics.js';
import { distToButton, isFreeGuard, isInHouse, isOutOfPlay, scoreEnd } from './rules.js';

// How good a position is for `team`. Counting stones dominate; guards that
// shield the centre and stones buried behind them add quiet value.
export function evaluatePosition(stones, team, context) {
  const live = stones.filter((s) => s.inPlay && !isOutOfPlay(s));
  const result = scoreEnd(live);
  let value = 0;

  if (result.team === team) value += 2.3 * result.points;
  else if (result.team === 1 - team) value -= 2.5 * result.points;

  for (const stone of live) {
    const d = distToButton(stone);
    const mine = stone.team === team;
    if (isInHouse(stone)) {
      // Proximity value, steep near the button.
      const worth = 1.15 * Math.exp(-d / 62);
      value += mine ? worth : -worth * 1.08;
      // A stone behind the tee is hard to remove: bonus for burying it.
      if (stone.x > SHEET.teeX) value += mine ? 0.22 : -0.22;
    } else if (isFreeGuard(stone)) {
      const centreGuard = Math.abs(stone.y - SHEET.centerY) < 46;
      const worth = centreGuard ? 0.42 : 0.2;
      // Guards matter most to the team with hammer, building the end.
      const hammerBoost = context.hammer === team ? 1.35 : 0.8;
      value += mine ? worth * hammerBoost : -worth;
    }
  }

  // With the last stone still to come, a blank-ish house favours the hammer.
  if (context.stonesLeft > 0 && result.team === -1) {
    value += context.hammer === team ? 0.3 : -0.3;
  }
  return value;
}

function angleTo(x, y) {
  return Math.atan2(y - SHEET.centerY, x - SHEET.hackX);
}

// Candidate shots: each is an aim angle, release speed and curl direction,
// with a name the skip can call out loud.
export function candidateShots(stones, team, context) {
  const live = stones.filter((s) => s.inPlay && !isOutOfPlay(s));
  const opponents = live.filter((s) => s.team !== team);
  const shots = [];
  const drawSpeed = speedForDistance(SHEET.teeX - SHEET.hackX, context.iceFactor);

  const addDraw = (name, targetX, targetY, speedScale) => {
    for (const spin of [-1, 1]) {
      // Aim off by roughly the curl the stone will pick up on the way.
      const aimY = targetY - spin * 40;
      for (const off of [-0.006, 0, 0.006]) {
        shots.push({
          name,
          angle: angleTo(targetX, aimY) + off,
          speed: drawSpeed * speedScale,
          spin,
        });
      }
    }
  };

  // Draws: button, front of the four-foot, behind the tee, either side.
  addDraw('Draw to the button', SHEET.teeX, SHEET.centerY, 1.0);
  addDraw('Draw, front four-foot', SHEET.teeX - 34, SHEET.centerY, 0.965);
  addDraw('Draw behind the tee', SHEET.teeX + 40, SHEET.centerY, 1.04);
  addDraw('Draw, top side', SHEET.teeX - 12, SHEET.centerY - 52, 0.99);
  addDraw('Draw, bottom side', SHEET.teeX - 12, SHEET.centerY + 52, 0.99);

  // Guards: centre and corner, protecting the house.
  addDraw('Centre guard', SHEET.teeX - 190, SHEET.centerY, 0.82);
  addDraw('Corner guard', SHEET.teeX - 170, SHEET.centerY - 96, 0.84);
  addDraw('Corner guard', SHEET.teeX - 170, SHEET.centerY + 96, 0.84);

  // Takeouts on every opponent stone that matters, plus hit-and-roll angles.
  // Five-rock rule: while the first five stones are being thrown, peeling a
  // protected guard only gets it restored, so the AI never calls that shot.
  const shotNumber = 17 - context.stonesLeft;
  for (const target of opponents) {
    if (!isInHouse(target) && !isFreeGuard(target)) continue;
    if (shotNumber <= 5 && isFreeGuard(target)) continue;
    const dist = distance(SHEET.hackX, SHEET.centerY, target.x, target.y);
    const base = Math.max(speedForDistance(dist, context.iceFactor) * 1.55, 360);
    for (const spin of [-1, 1]) {
      for (const roll of [-14, 0, 14]) {
        shots.push({
          name: isInHouse(target) ? 'Takeout' : 'Peel the guard',
          angle: angleTo(target.x, target.y + roll - spin * 10),
          speed: clamp(base + Math.abs(roll) * 1.2, 340, 530),
          spin,
        });
      }
    }
    // Freeze: draw right up against the opponent stone.
    if (isInHouse(target)) {
      addDraw('Freeze', target.x - STONE_RADIUS * 2 - 2, target.y, 0.97);
    }
  }

  // Last stone with hammer and nothing to beat: a gentle draw wins the end.
  if (context.stonesLeft === 1 && context.hammer === team) {
    addDraw('Draw for the point', SHEET.teeX - 20, SHEET.centerY, 0.985);
  }
  return shots;
}

// Pick the AI's shot. Every candidate is simulated; the best resulting
// position wins, with a little choice noise at lower difficulties.
export function chooseAiShot(stones, team, context, difficulty, random = Math.random) {
  const candidates = candidateShots(stones, team, context);
  let best = null;
  for (const shot of candidates) {
    const sim = simulateShot(stones, { team, ...shot }, { iceFactor: context.iceFactor });
    // Stones knocked out or hogged in the simulation stop counting.
    for (const stone of sim.stones) {
      if (isOutOfPlay(stone)) stone.inPlay = false;
    }
    if (!sim.shooter.touched && sim.shooter.x - STONE_RADIUS < SHEET.hogX) {
      sim.shooter.inPlay = false;
    }
    const value =
      evaluatePosition(sim.stones, team, context) +
      (random() - 0.5) * difficulty.choiceNoise;
    if (!best || value > best.value) best = { ...shot, value };
  }

  // Execution error: the skip calls it right, the arm is human.
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  best.angle += gauss() * difficulty.aimError;
  best.speed *= 1 + gauss() * difficulty.powerError;
  return best;
}

// Should the AI's sweepers work this stone right now? Sweep a draw that is
// dying short of the house; leave takeouts and stones already home alone.
// The hog-to-tee zone gate is the same one the player obeys (canSweep).
export function aiShouldSweep(shotName, stone) {
  if (!stone.moving) return false;
  const isDraw = /draw|guard|freeze/i.test(shotName);
  if (!isDraw) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  return canSweep(stone) && speed < 190;
}
