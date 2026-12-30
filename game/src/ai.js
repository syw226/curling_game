// The AI skip: it plans like a curler, not a dice roll. It builds candidate
// shots — draws, guards, take-outs, freezes, peels — simulates each one with
// the real physics, scores the resulting position, and plays the best.
// Difficulty is execution error on top of the chosen shot, so a World skip
// reads the same ice and simply misses by less.

import { MATCH, SHEET } from './config.js';
import { simulateShot } from './physics.js';
import { countingStones, distanceToTee, inHouse, isGuard, scoreEnd } from './rules.js';

// How good is this sheet for `team`? Points on the board dominate, then
// holding shot, guards in front of counting stones, and stones in the house.
export function evaluatePosition(stones, team, context = {}) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 3.2 + result.points * 2.4;
  if (result.team === 1 - team) value -= 3.2 + result.points * 2.4;

  const counting = countingStones(stones);
  counting.forEach((stone, index) => {
    const closeness = Math.max(0, 1.6 - distanceToTee(stone));
    const worth = closeness * (index === 0 ? 1.5 : 0.55);
    value += stone.team === team ? worth : -worth;
  });

  for (const stone of stones) {
    if (stone.removed) continue;
    if (isGuard(stone)) {
      // A centre guard in front of our shot stone is gold; a loose guard less.
      const protects = counting.length && counting[0].team === stone.team
        && Math.abs(stone.y - counting[0].y) < 0.55;
      const worth = protects ? 1.15 : 0.42;
      value += stone.team === team ? worth : -worth;
    }
  }

  // Late in the end with the hammer, keeping the house clean has value;
  // without it, clutter in front is how you steal.
  const stonesLeft = context.stonesLeft ?? 8;
  if (stonesLeft <= 2 && context.hammerTeam === team && result.team === -1) value += 0.8;
  return value;
}

function drawCandidates(team) {
  const targets = [
    { x: SHEET.teeX, y: 0, label: 'draw to the button' },
    { x: SHEET.teeX - 0.9, y: 0.55, label: 'draw to the four-foot' },
    { x: SHEET.teeX - 0.9, y: -0.55, label: 'draw to the four-foot' },
    { x: SHEET.teeX + 0.85, y: 0.4, label: 'draw behind the tee' },
    { x: SHEET.teeX + 0.85, y: -0.4, label: 'draw behind the tee' },
  ];
  const shots = [];
  for (const target of targets) {
    for (const curl of [-1, 1]) {
      shots.push(aimAt(team, target.x, target.y, curl, 'draw', target.label));
    }
  }
  return shots;
}

function guardCandidates(team) {
  const spots = [
    { x: SHEET.farHogX + 1.15, y: 0, label: 'centre guard' },
    { x: SHEET.farHogX + 1.7, y: 0.95, label: 'corner guard' },
    { x: SHEET.farHogX + 1.7, y: -0.95, label: 'corner guard' },
    { x: SHEET.teeX - 2.6, y: 0, label: 'tight guard' },
  ];
  const shots = [];
  for (const spot of spots) {
    for (const curl of [-1, 1]) shots.push(aimAt(team, spot.x, spot.y, curl, 'guard', spot.label));
  }
  return shots;
}

function takeoutCandidates(stones, team) {
  const shots = [];
  const opponents = stones.filter((s) => !s.removed && s.team !== team
    && (inHouse(s) || isGuard(s)));
  for (const target of opponents) {
    for (const curl of [-1, 1]) {
      for (const speed of [7.3, 8.2]) {
        shots.push({
          team, curl, speed, kind: isGuard(target) ? 'peel' : 'takeout',
          label: isGuard(target) ? 'peel the guard' : 'take-out',
          angle: angleTo(target.x, target.y) + curl * 0.012,
        });
      }
      // Hit and roll: softer weight, aim a touch wide of the stone.
      shots.push({
        team, curl, speed: 6.8, kind: 'hit-roll', label: 'hit and roll',
        angle: angleTo(target.x, target.y + curl * 0.16),
      });
      // Freeze: draw weight onto the shot stone and sit on it.
      if (inHouse(target)) {
        shots.push(aimAt(team, target.x - 0.44, target.y, curl, 'freeze', 'freeze on shot stone'));
      }
    }
  }
  return shots;
}

function angleTo(x, y) {
  return Math.atan2(y, x - SHEET.hackX);
}

// Speed that stops a stone at distance d under ice friction, with the small
// extra the curl path eats. Angle is nudged against the curl so the stone
// breaks back onto the target line.
function aimAt(team, x, y, curl, kind, label) {
  const distance = Math.hypot(x - SHEET.hackX, y);
  const speed = Math.sqrt(2 * 0.92 * distance) * 1.015;
  return { team, curl, speed, kind, label, angle: angleTo(x, y) - curl * 0.021 };
}

// Skip temperaments: a bias on shot kinds, so an aggressive skip reaches
// for the take-out, a patient one builds behind guards, and a balanced
// skip plays the percentages. The physics evaluation still decides.
export const PERSONA_BIAS = {
  aggressive: { takeout: 0.85, peel: 0.7, 'hit-roll': 0.45, draw: -0.25, guard: -0.55, freeze: -0.2 },
  patient: { guard: 0.8, freeze: 0.55, draw: 0.35, takeout: -0.5, peel: -0.45, 'hit-roll': -0.1 },
  balanced: { draw: 0.15, 'hit-roll': 0.15 },
};

// Choose a shot. `state` carries the sheet and match context; difficulty adds
// execution error after the choice, never before it.
export function planShot(state, difficulty, random = Math.random, persona = 'balanced') {
  const { stones, team, stoneNumber, hammerTeam } = state;
  let candidates = [
    ...drawCandidates(team),
    ...guardCandidates(team),
    ...takeoutCandidates(stones, team),
  ];
  // Respect the free-guard zone: no peeling guards in the first four stones.
  if (stoneNumber <= MATCH.freeGuardStones) {
    candidates = candidates.filter((c) => c.kind !== 'peel');
  }
  const context = { stonesLeft: MATCH.stonesPerEnd * 2 - stoneNumber, hammerTeam };
  let best = null;
  for (const candidate of candidates) {
    // A small fan around each idea finds the line the ice actually gives.
    for (const dAngle of [-0.006, 0, 0.006]) {
      for (const dSpeed of [-0.05, 0, 0.05]) {
        const shot = { ...candidate, angle: candidate.angle + dAngle, speed: candidate.speed + dSpeed };
        const { stones: after, delivered } = simulateShot(stones, shot, 0.35);
        let value = evaluatePosition(after, team, context)
          + (PERSONA_BIAS[persona]?.[shot.kind] ?? 0);
        if (delivered.removed) value -= 1.4;               // hogged or through
        if (shot.kind === 'guard' && !isGuard(delivered)) value -= 0.5;
        if (!best || value > best.value) best = { shot, value };
      }
    }
  }
  const chosen = best.shot;
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  return {
    ...chosen,
    angle: chosen.angle + gauss() * difficulty.aimError * 0.045,
    speed: chosen.speed * (1 + gauss() * difficulty.weightError),
    sweep: 0.35 + random() * 0.4,
  };
}
