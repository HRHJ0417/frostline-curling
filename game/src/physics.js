// Stone physics: sliding friction, rotational curl, sweeping and collisions.
// Pure functions over plain stone objects, so the AI can simulate shots with
// exactly the same model the live game uses.

import { ICE, SHEET, STONE_RADIUS, clamp } from './config.js';

export function makeStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1 curls up-screen, +1 curls down-screen
    angle: 0, // handle orientation, for drawing
    moving: false,
    inPlay: true,
    touched: false, // has made contact this shot
    id: Math.random().toString(36).slice(2, 8),
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

// Where a stone sits for sweeping rights. Sweepers may only work their own
// moving stone between the hog line and the tee line: before the hog line
// the stone is still in the thrower's hands, past the tee line sweeping
// rights pass to the other team, so here it simply stops.
export function sweepZone(stone) {
  if (!stone || !stone.inPlay) return 'out';
  if (stoneSpeed(stone) <= 24) return 'stopped';
  if (stone.x <= SHEET.hogX) return 'before-hog';
  if (stone.x >= SHEET.teeX) return 'past-tee';
  return 'live';
}

// The one gate every sweeper obeys — player, AI and simulations alike:
// live zone, stone actually travelling, sweepers not spent.
export function canSweep(stone, stamina = 1) {
  return stamina > 0 && sweepZone(stone) === 'live';
}

// Sideways acceleration from rotation. A real stone curls more as it slows,
// which is what lets a draw bend around a guard late in its travel.
export function curlAcceleration(speed, sweeping) {
  const lateBend = clamp(1.28 - speed / 310, 0.16, 1);
  const sweepCalm = sweeping ? ICE.sweepCurlFactor : 1;
  return ICE.curlStrength * lateBend * sweepCalm;
}

// Advance one stone by dt. `sweeping` is true while brooms work the ice in
// front of this stone; `iceFactor` is the sheet speed for the current end.
export function stepStone(stone, dt, sweeping, iceFactor = 1) {
  const speed = stoneSpeed(stone);
  if (speed <= 0) {
    stone.moving = false;
    return;
  }
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;

  // Curl acts at right angles to travel, on the side the stone rotates to.
  const curl = curlAcceleration(speed, sweeping) * stone.spin;
  stone.vx += -uy * curl * dt;
  stone.vy += ux * curl * dt;

  // Friction opposes travel; sweeping cuts it hard, so the stone runs on.
  const friction = ICE.friction * iceFactor * (sweeping ? ICE.sweepFrictionFactor : 1);
  const newSpeed = Math.max(0, speed - friction * dt);
  if (newSpeed <= ICE.restSpeed && speed < 26) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
  } else {
    const scale = newSpeed / speed;
    stone.vx *= scale;
    stone.vy *= scale;
    stone.moving = true;
  }

  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * (0.55 + speed / 240) * dt;
}

// Equal-mass stone collision with a little energy loss. Returns the impact
// strength (closing speed) so the caller can play a clack and spawn sparks.
export function collideStones(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = STONE_RADIUS * 2;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq === 0) return 0;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;

  // Separate the overlap so stones never sit inside each other.
  const push = (minDist - dist) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;

  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return 0;
  const impulse = (closing * (1 + ICE.restitution)) / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  a.moving = stoneSpeed(a) > 0;
  b.moving = stoneSpeed(b) > 0;
  a.touched = true;
  b.touched = true;
  // A struck stone picks up a whisper of the shooter's rotation.
  b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
  return closing;
}

export function collideAll(stones) {
  let hardest = 0;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      if (!stones[i].inPlay || !stones[j].inPlay) continue;
      const hit = collideStones(stones[i], stones[j]);
      if (hit > hardest) hardest = hit;
    }
  }
  return hardest;
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

// Fast-forward a hypothetical shot to rest. Used for the aim preview and by
// the AI. Returns the final stones plus the shooter's path for drawing.
export function simulateShot(stones, shot, options = {}) {
  const sim = cloneStones(stones);
  const shooter = makeStone(shot.team, SHEET.hackX, SHEET.centerY);
  shooter.vx = Math.cos(shot.angle) * shot.speed;
  shooter.vy = Math.sin(shot.angle) * shot.speed;
  shooter.spin = shot.spin;
  shooter.moving = true;
  shooter.id = 'sim-shooter';
  sim.push(shooter);

  const dt = options.dt ?? 1 / 60;
  const iceFactor = options.iceFactor ?? 1;
  const sweepPlan = options.sweepPlan ?? null; // (stone, t) => boolean
  const path = [{ x: shooter.x, y: shooter.y }];
  let contact = null;
  let t = 0;
  for (let step = 0; step < 60 * 14; step++) {
    t += dt;
    const sweeping = sweepPlan ? sweepPlan(shooter, t) && canSweep(shooter) : false;
    for (const stone of sim) {
      if (stone.inPlay && stoneSpeed(stone) > 0) {
        stepStone(stone, dt, stone === shooter && sweeping, iceFactor);
      }
    }
    const hit = collideAll(sim);
    if (hit > 0 && !contact) contact = { x: shooter.x, y: shooter.y, strength: hit };
    if (step % 3 === 0) path.push({ x: shooter.x, y: shooter.y });
    if (sim.every((s) => stoneSpeed(s) === 0)) break;
    if (shooter.x > SHEET.right + 80) break;
  }
  path.push({ x: shooter.x, y: shooter.y });
  return { stones: sim, shooter, path, contact };
}

// How far a stone released at `speed` travels on this ice, ignoring curl.
export function slideDistance(speed, iceFactor = 1) {
  return (speed * speed) / (2 * ICE.friction * iceFactor);
}

// Release speed that stops after travelling `dist` pixels.
export function speedForDistance(dist, iceFactor = 1) {
  return Math.sqrt(2 * ICE.friction * iceFactor * Math.max(0, dist));
}
