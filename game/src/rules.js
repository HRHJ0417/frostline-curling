// Curling rules: what counts, what is out, who holds the hammer.
// Distances are stage pixels; the house is the set of rings around the tee.

import { SHEET, STONE_RADIUS, distance } from './config.js';

export function distToButton(stone) {
  return distance(stone.x, stone.y, SHEET.teeX, SHEET.centerY);
}

// A stone counts if any part of it touches the house rings.
export function isInHouse(stone) {
  return distToButton(stone) <= SHEET.houseRadius + STONE_RADIUS;
}

// The free guard zone: between the hog line and the tee line, outside the
// house. Early opponent guards there may not be removed from play.
export function isFreeGuard(stone) {
  return (
    stone.x > SHEET.hogX &&
    stone.x < SHEET.teeX &&
    !isInHouse(stone) &&
    Math.abs(stone.y - SHEET.centerY) < (SHEET.bottom - SHEET.top) / 2
  );
}

export function isOutOfPlay(stone) {
  // Fully past the back line, or touching either side line.
  if (stone.x - STONE_RADIUS > SHEET.backX) return true;
  if (stone.y - STONE_RADIUS < SHEET.top + 6) return true;
  if (stone.y + STONE_RADIUS > SHEET.bottom - 6) return true;
  return false;
}

// Stones still live at the end of a shot, nearest the button first.
export function liveStones(stones) {
  return stones
    .filter((s) => s.inPlay && !isOutOfPlay(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
}

// The team lying shot stone (closest to the button), or -1 for an empty house.
export function shotStoneTeam(stones) {
  const inHouse = liveStones(stones).filter(isInHouse);
  return inHouse.length ? inHouse[0].team : -1;
}

// Score an end: only the team with the closest stone scores, one point for
// each of its stones nearer the button than the opponent's best.
export function scoreEnd(stones) {
  const inHouse = liveStones(stones).filter(isInHouse);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const counting = [];
  for (const stone of inHouse) {
    if (stone.team !== winner) break;
    counting.push(stone);
  }
  return { team: winner, points: counting.length, counting };
}

// Hammer for the next end: the team that did not score throws last.
// A blank end (nobody scores) leaves the hammer where it was.
export function hammerAfterEnd(currentHammer, scoringTeam) {
  if (scoringTeam === -1) return currentHammer;
  return 1 - scoringTeam;
}

// After a shot settles, decide which stones leave play. Returns a list of
// { stone, reason } so the caller can announce hogged / through stones.
export function settleShot(stones, thrownStone, shotNumber) {
  const removed = [];
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    if (isOutOfPlay(stone)) {
      stone.inPlay = false;
      removed.push({ stone, reason: stone.x > SHEET.backX ? 'through the house' : 'out the side' });
    }
  }
  // Hog line: the thrown stone must fully cross it, unless it struck a
  // stone already in play on the way.
  if (
    thrownStone &&
    thrownStone.inPlay &&
    !thrownStone.touched &&
    thrownStone.x - STONE_RADIUS < SHEET.hogX
  ) {
    thrownStone.inPlay = false;
    removed.push({ stone: thrownStone, reason: 'hogged — never crossed the hog line' });
  }
  return removed;
}

// Free guard zone ruling (the current five-rock rule). `before` is a
// snapshot of stone positions taken before the shot. If an opponent guard
// that was protected has been knocked out of play by any of the first five
// stones of the end, it is restored and the thrown stone is removed
// instead. From the sixth stone on, guards may be peeled freely.
// Returns a message, or null.
export function applyFreeGuardRule(stones, before, thrownStone, shotNumber) {
  if (shotNumber > 5) return null; // five-rock protection: stones 1-5
  for (const stone of stones) {
    if (stone === thrownStone || stone.team === thrownStone.team) continue;
    const was = before.get(stone.id);
    if (!was || !was.inPlay) continue;
    const wasGuard = isFreeGuard({ ...stone, x: was.x, y: was.y });
    if (wasGuard && !stone.inPlay) {
      stone.x = was.x;
      stone.y = was.y;
      stone.vx = 0;
      stone.vy = 0;
      stone.inPlay = true;
      thrownStone.inPlay = false;
      return 'Free guard zone: the guard is restored and the thrown stone comes off.';
    }
  }
  return null;
}

export function snapshotPositions(stones) {
  const snap = new Map();
  for (const stone of stones) {
    snap.set(stone.id, { x: stone.x, y: stone.y, inPlay: stone.inPlay });
  }
  return snap;
}

// One-line commentary on how a shot finished, for the message bar.
export function describeShot(stones, thrownStone, removed, teamName) {
  if (removed.some((r) => r.stone === thrownStone)) {
    const why = removed.find((r) => r.stone === thrownStone).reason;
    return `${teamName} stone ${why}.`;
  }
  const knockedOut = removed.filter((r) => r.stone.team !== thrownStone.team).length;
  if (knockedOut >= 2) return `Double takeout! ${teamName} clears ${knockedOut} stones.`;
  if (knockedOut === 1) return `Takeout — ${teamName} removes the stone and stays.`;
  if (isInHouse(thrownStone)) {
    const lying = shotStoneTeam(stones);
    if (lying === thrownStone.team && liveStones(stones)[0] === thrownStone) {
      return `${teamName} draws in and lies shot stone.`;
    }
    return `${teamName} stone settles in the house.`;
  }
  if (isFreeGuard(thrownStone)) return `${teamName} puts up a guard in front of the house.`;
  return `${teamName} stone comes to rest short of the house.`;
}
