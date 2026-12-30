// Curling rules: who throws, the hog line, the free-guard zone, scoring an
// end, hammer rotation and deciding the match. Kept separate from physics so
// the state machine in main.js stays readable.

import { MATCH, SHEET, STONE } from './config.js';

export function distanceToTee(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y);
}

export function inHouse(stone) {
  return !stone.removed && distanceToTee(stone) <= SHEET.houseRadius + STONE.radius;
}

export function isGuard(stone) {
  return !stone.removed && stone.x > SHEET.farHogX && !inHouse(stone)
    && Math.abs(stone.y) < SHEET.width / 2;
}

// Stones still counting, best first. Only stones in the house can score.
export function countingStones(stones) {
  return stones.filter(inHouse).sort((a, b) => distanceToTee(a) - distanceToTee(b));
}

// The team holding shot right now, or -1 for an empty house.
export function shotTeam(stones) {
  const counting = countingStones(stones);
  return counting.length ? counting[0].team : -1;
}

// Score an end: the closest stone's team counts every stone nearer the tee
// than the opponents' best. Returns { team, points } with team -1 for blank.
export function scoreEnd(stones) {
  const counting = countingStones(stones);
  if (!counting.length) return { team: -1, points: 0, counting };
  const team = counting[0].team;
  let points = 0;
  for (const stone of counting) {
    if (stone.team !== team) break;
    points++;
  }
  return { team, points, counting };
}

// Throwing order for one end: the hammer team throws last, teams alternate.
export function throwOrder(hammerTeam) {
  const order = [];
  const first = 1 - hammerTeam;
  for (let i = 0; i < MATCH.stonesPerEnd; i++) order.push(first, hammerTeam);
  return order;
}

// A delivered stone whose back edge has not fully crossed the far hog line
// without touching another stone is hogged and removed. Stones travel from
// the hack (x = 2.1) toward the house (positive x), so the back edge is the
// lower-x edge: delivered.x - radius.
export function applyHogLine(delivered) {
  if (delivered.removed || delivered.touchedStone) return false;
  if (delivered.x - STONE.radius <= SHEET.farHogX) {
    delivered.removed = true;
    return true;
  }
  return false;
}

// Free-guard zone: during the first four stones, an opponent guard between
// the hog line and the house may not be removed from play. If it is, the
// delivered stone is taken off and the guard is restored where it stood.
// `before` is a snapshot of { id, x, y } for guards before the shot.
export function applyFreeGuardZone(stones, delivered, before, stoneNumber) {
  if (stoneNumber > MATCH.freeGuardStones) return false;
  let violated = false;
  for (const guard of before) {
    const now = stones.find((s) => s.id === guard.id);
    if (now && now.team !== delivered.team && (now.removed || !isGuard(now))) {
      now.removed = false;
      now.x = guard.x; now.y = guard.y;
      now.vx = 0; now.vy = 0;
      violated = true;
    }
  }
  if (violated) delivered.removed = true;
  return violated;
}

export function snapshotGuards(stones) {
  return stones.filter(isGuard).map((s) => ({ id: s.id, x: s.x, y: s.y }));
}

// After an end: the scoring team gives up the hammer; a blank end keeps it.
export function nextHammer(hammerTeam, endResult) {
  if (endResult.team === -1) return hammerTeam;
  return 1 - endResult.team;
}

export function matchTotals(endScores) {
  const totals = [0, 0];
  for (const end of endScores) if (end.team >= 0) totals[end.team] += end.points;
  return totals;
}

// -1 while the match is live, otherwise the winning team. A tie after the
// last end goes to an extra end, so this only decides on a clear lead.
export function matchWinner(endScores, endsPlayed) {
  if (endsPlayed < MATCH.ends) return -1;
  const [a, b] = matchTotals(endScores);
  if (a === b) return -1;
  return a > b ? 0 : 1;
}

export function isExtraEnd(endScores, endsPlayed) {
  if (endsPlayed < MATCH.ends) return false;
  const [a, b] = matchTotals(endScores);
  return a === b;
}
