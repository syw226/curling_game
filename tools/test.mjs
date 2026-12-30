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

// Tournament: eight teams, player path advances round by round to champion.
{
  const { ROSTER, createTournament, playerOpponent, recordPlayerResult } =
    await import('../game/src/tournament.js');
  assert.equal(ROSTER.length, 8);
  let seed = 3;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const cup = createTournament(random);
  assert.equal(cup.rounds[0].length, 4);
  assert.ok(cup.rounds[0].every((m) => m.a === 0 || m.b === 0 || m.winner >= 0),
    'other quarterfinals simulated');
  assert.equal(playerOpponent(cup).id, 'pinecrest');
  recordPlayerResult(cup, 7, 4);
  assert.equal(cup.round, 1);
  assert.equal(cup.rounds[1].length, 2);
  assert.ok(playerOpponent(cup), 'semifinal opponent known');
  recordPlayerResult(cup, 6, 5);
  assert.equal(cup.round, 2);
  recordPlayerResult(cup, 8, 6);
  assert.equal(cup.champion, 0, 'three wins lift the Cup');
  const cup2 = createTournament(random);
  recordPlayerResult(cup2, 3, 7);
  assert.equal(cup2.champion, -1, 'a loss knocks the player out');
  console.log('tournament bracket checks passed');
}

// Challenges: six layouts, judges reward the intended solution, and at
// least the double and the draw are physically makeable with real shots.
{
  const { CHALLENGES, judgeChallenge } = await import('../game/src/challenges.js');
  assert.equal(CHALLENGES.length, 6);
  for (const challenge of CHALLENGES) {
    const stones = challenge.stones.map((s) => placed(s.team, s.x, s.y));
    const before = judgeChallenge(challenge, stones);
    assert.equal(before.success, false, `${challenge.id} not pre-solved`);
  }
  // Double Trouble: search a small fan of take-out lines for a makeable double.
  const double = CHALLENGES[1];
  let madeDouble = false;
  for (let angle = -0.03; angle <= 0.03 && !madeDouble; angle += 0.004) {
    for (const speed of [7.6, 8.0, 8.4, 8.8]) {
      for (const curl of [-1, 1]) {
        const stones = double.stones.map((s) => placed(s.team, s.x, s.y));
        const result = simulateShot(stones, { team: 0, angle, speed, curl }, 0);
        if (judgeChallenge(double, result.stones).success) madeDouble = true;
      }
    }
  }
  assert.ok(madeDouble, 'double takeout is makeable');
  // Thread the Needle: a draw-weight fan finds shot stone past the guards.
  const needle = CHALLENGES[0];
  let threaded = false;
  for (let angle = -0.05; angle <= 0.05 && !threaded; angle += 0.004) {
    for (const speed of [5.85, 5.95, 6.05, 6.15]) {
      for (const curl of [-1, 1]) {
        const stones = needle.stones.map((s) => placed(s.team, s.x, s.y));
        const result = simulateShot(stones, { team: 0, angle, speed, curl }, 0.5);
        if (judgeChallenge(needle, result.stones).success) threaded = true;
      }
    }
  }
  assert.ok(threaded, 'needle draw is makeable');
  console.log('challenge checks passed');
}

// Personas bend shot choice without breaking legality.
{
  const { PERSONA_BIAS } = await import('../game/src/ai.js');
  assert.ok(PERSONA_BIAS.aggressive.takeout > 0 && PERSONA_BIAS.patient.guard > 0);
  for (const persona of ['aggressive', 'patient', 'balanced']) {
    const shot = planShot(
      { stones: [placed(0, SHEET.teeX, 0)], team: 1, stoneNumber: 9, hammerTeam: 1 },
      DIFFICULTIES[1], () => 0.5, persona);
    assert.ok(shot.speed > 4 && shot.speed < 9.5, `${persona} shot sane: ${shot.label}`);
  }
  console.log('persona checks passed');
}

console.log('all Frostline logic checks passed');
console.log('draw x', draw.delivered.x.toFixed(2), 'guard x', guard.delivered.x.toFixed(2),
  'sweep gain', (swept.delivered.x - plain.delivered.x).toFixed(2),
  'ai opening', opening.label, opening.speed.toFixed(2),
  'ai reply', reply.label, reply.speed.toFixed(2));
