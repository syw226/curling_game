// Headless checks for physics, rules and the AI skip. Run: node tools/test.mjs
import assert from 'node:assert';
import { DIFFICULTIES, SHEET } from '../game/src/config.js';
import { makeStone, simulateShot } from '../game/src/physics.js';
import { applyHogLine, scoreEnd, throwOrder } from '../game/src/rules.js';
import { planShot } from '../game/src/ai.js';

function placed(team, x, y) {
  const s = makeStone(team, x, y);
  s.thrown = true;
  return s;
}

// A draw-weight stone reaches the house; guard weight stops in front of it.
const draw = simulateShot([], { team: 0, angle: 0, speed: 6.0, curl: 1 }, 0);
assert.ok(Math.abs(draw.delivered.x - SHEET.teeX) < 1.6, `draw stops near tee, got ${draw.delivered.x}`);
const guard = simulateShot([], { team: 0, angle: 0, speed: 5.5, curl: -1 }, 0);
assert.ok(guard.delivered.x > SHEET.farHogX && guard.delivered.x < SHEET.teeX - 1.9,
  `guard stops in front, got ${guard.delivered.x}`);

// Sweeping carries the same stone farther and straighter.
const plain = simulateShot([], { team: 0, angle: 0.02, speed: 5.8, curl: 1 }, 0);
const swept = simulateShot([], { team: 0, angle: 0.02, speed: 5.8, curl: 1 }, 1);
assert.ok(swept.delivered.x > plain.delivered.x + 0.8, 'sweeping adds distance');
assert.ok(Math.abs(swept.delivered.y) < Math.abs(plain.delivered.y), 'sweeping straightens');

// Curl breaks the stone sideways, direction follows the turn.
const inTurn = simulateShot([], { team: 0, angle: 0, speed: 6.0, curl: -1 }, 0);
assert.ok(draw.delivered.y > 0.25 && inTurn.delivered.y < -0.25, 'curl breaks both ways');

// A take-out removes the target stone from the house.
const target = placed(1, SHEET.teeX, 0);
const hit = simulateShot([target], { team: 0, angle: 0, speed: 8.1, curl: 0 }, 0);
const targetAfter = hit.stones.find((s) => s.team === 1);
assert.ok(targetAfter.removed || Math.hypot(targetAfter.x - SHEET.teeX, targetAfter.y) > 1.9,
  'take-out clears the shot stone');

// Scoring: closest team counts until the opponents' best stone.
const end = scoreEnd([
  placed(0, SHEET.teeX + 0.2, 0), placed(0, SHEET.teeX - 0.7, 0.4),
  placed(1, SHEET.teeX + 0.9, -0.5), placed(1, SHEET.teeX - 3.4, 0),
]);
assert.deepEqual({ team: end.team, points: end.points }, { team: 0, points: 2 });
assert.equal(scoreEnd([placed(0, SHEET.farHogX + 1, 0)]).team, -1, 'empty house is blank');

// Hog line and throwing order (hammer last).
const hogged = placed(0, SHEET.farHogX - 1, 0);
assert.equal(applyHogLine(hogged), true);
assert.equal(throwOrder(1).at(-1), 1);
assert.equal(throwOrder(1).length, 16);

// The AI finds a legal, sane shot on an empty sheet and against shot stone.
const opening = planShot(
  { stones: [], team: 1, stoneNumber: 1, hammerTeam: 1 }, DIFFICULTIES[1], () => 0.5);
assert.ok(opening.speed > 3.8 && opening.speed < 6.2, `opening weight sane, got ${opening.speed}`);
const reply = planShot(
  { stones: [placed(0, SHEET.teeX, 0)], team: 1, stoneNumber: 15, hammerTeam: 1 },
  DIFFICULTIES[2], () => 0.5);
assert.ok(reply.speed > 4.6, `hammer reply attacks or draws, got ${reply.speed} ${reply.label}`);

// A full AI-vs-AI match through the real rules must finish with a winner.
{
  const { applyFreeGuardZone, matchWinner, nextHammer, snapshotGuards } =
    await import('../game/src/rules.js');
  let hammer = 1;
  const scores = [];
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let end = 1; end <= 8 && matchWinner(scores, end - 1) < 0; end++) {
    let stones = [];
    const order = throwOrder(hammer);
    order.forEach((team, index) => {
      const guards = snapshotGuards(stones);
      const shot = planShot(
        { stones, team, stoneNumber: index + 1, hammerTeam: hammer },
        DIFFICULTIES[1], random);
      const result = simulateShot(stones, shot, shot.sweep);
      stones = result.stones;
      applyHogLine(result.delivered);
      applyFreeGuardZone(stones, result.delivered, guards, index + 1);
    });
    const result = scoreEnd(stones);
    scores.push(result);
    hammer = nextHammer(hammer, result);
  }
  assert.ok(matchWinner(scores, scores.length) >= 0, 'AI match produces a winner');
  console.log('ai match ends:', scores.map((s) => `${s.team}:${s.points}`).join(' '));
}

console.log('all Frostline logic checks passed');
console.log('draw x', draw.delivered.x.toFixed(2), 'guard x', guard.delivered.x.toFixed(2),
  'sweep gain', (swept.delivered.x - plain.delivered.x).toFixed(2),
  'ai opening', opening.label, opening.speed.toFixed(2),
  'ai reply', reply.label, reply.speed.toFixed(2));
