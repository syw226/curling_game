// Stone physics: ice friction, rotational curl, sweeping and collisions.
// Pure functions over plain stone objects so the AI can simulate whole shots
// with exactly the model the live game steps.

import { SHEET, STONE } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y,
    vx: 0, vy: 0, spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, removed: false, thrown: false, touchedStone: false,
    trail: [],
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && speedOf(s) > STONE.stopSpeed);
}

// Advance every stone by dt seconds. `sweep` is 0..1 for the delivered stone:
// sweeping polishes the ice ahead of it, cutting friction (it runs farther)
// and curl (it holds a straighter line). Returns collision events for sound
// and particles: [{ x, y, power }].
export function stepStones(stones, dt, deliveredId = -1, sweep = 0) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (s.removed) continue;
      const speed = speedOf(s);
      if (speed <= STONE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      s.moving = true;
      const sweeping = s.id === deliveredId ? sweep : 0;
      const friction = STONE.friction * (1 - STONE.sweepFrictionCut * sweeping);
      // Curl grows as the stone slows: the classic late break.
      const curl = STONE.curlAccel * s.spin * (1 - STONE.sweepCurlCut * sweeping)
        * Math.min(1, 1.6 / (0.55 + speed));
      const ux = s.vx / speed, uy = s.vy / speed;
      s.vx += (-ux * friction - uy * curl) * h;
      s.vy += (-uy * friction + ux * curl) * h;
      if (speedOf(s) <= STONE.stopSpeed && speed <= friction * h + STONE.stopSpeed) {
        s.vx = 0; s.vy = 0;
      }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 0.9;
    }
    collideStones(stones, events);
  }
  return events;
}

function collideStones(stones, events) {
  const minDist = STONE.radius * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist, ny = dy / dist;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue;
      const impulse = -(1 + STONE.restitution) * relNormal / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit trades a little spin between the stones.
      const spinTrade = ((b.vx - a.vx) * -ny + (b.vy - a.vy) * nx) * 0.04;
      a.spin = clampSpin(a.spin + spinTrade);
      b.spin = clampSpin(b.spin - spinTrade);
      a.touchedStone = true; b.touchedStone = true;
      events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.abs(relNormal) });
    }
  }
}

function clampSpin(spin) {
  return Math.max(-1.4, Math.min(1.4, spin));
}

// Stones that leave the sheet of play are out: fully past a side line or the
// back line. The hog-line rule lives in rules.js because it needs shot state.
export function markOutOfPlay(stones) {
  const half = SHEET.width / 2;
  for (const s of stones) {
    if (s.removed) continue;
    if (Math.abs(s.y) - STONE.radius > half || s.x - STONE.radius > SHEET.backX
      || s.x + STONE.radius < 0) {
      s.removed = true; s.vx = 0; s.vy = 0; s.moving = false;
    }
  }
}

// Run a delivered stone to rest on a cloned sheet. The AI plans with this,
// and the aim preview draws its path. `sweepAt` optionally sweeps the whole
// way so the preview can show the swept line beside the natural one.
export function simulateShot(stones, shot, sweepAt = 0) {
  const sim = cloneStones(stones.filter((s) => !s.removed));
  const delivered = makeStone(shot.team, SHEET.hackX, 0);
  delivered.vx = Math.cos(shot.angle) * shot.speed;
  delivered.vy = Math.sin(shot.angle) * shot.speed;
  delivered.spin = shot.curl;
  delivered.thrown = true;
  sim.push(delivered);
  const path = [{ x: delivered.x, y: delivered.y }];
  let guard = 0;
  while (anyMoving(sim) && guard++ < 60 * 30) {
    stepStones(sim, 1 / 60, delivered.id, sweepAt);
    markOutOfPlay(sim);
    if (guard % 4 === 0) path.push({ x: delivered.x, y: delivered.y });
  }
  path.push({ x: delivered.x, y: delivered.y });
  return { stones: sim, delivered, path };
}
