// Staged match states for screenshots and the attract-mode sheet behind the
// menu. Each preset is a real position reached through the game's own state,
// rendered by the same code as live play — never a composed picture.

import { makeStone } from './physics.js';
import { ROSTER, createTournament, recordPlayerResult } from './tournament.js';
import { CHALLENGES } from './challenges.js';

function placed(team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.thrown = true;
  stone.angle = angle;
  return stone;
}

// End 4, late: Glacier holds shot behind a centre guard, Ember is sweeping a
// draw in to out-count it. Both teams in the house, brush trail on the ice.
export function coverScene(game) {
  // Theme is the player's choice; only the cover screenshot pins aurora.
  game.teams = [ROSTER[0], ROSTER[5]]; // Ember vs Sakura Cranes
  game.contextLabel = 'CUP SEMIFINAL';
  game.opponentSkip = { name: ROSTER[5].skip, style: ROSTER[5].style };
  game.end = 4;
  game.hammerTeam = 0;
  game.currentTeam = 0;
  game.endScores = [
    { team: 0, points: 2 }, { team: 1, points: 1 }, { team: 1, points: 2 },
  ];
  game.thrownCount = [6, 7];
  game.stones = [
    placed(1, 21.35, 0.28, 1.1),    // Glacier shot stone, four-foot
    placed(0, 20.95, -0.72, 2.2),   // Ember counting second
    placed(1, 22.35, -0.55, 0.4),   // Glacier back of the house
    placed(0, 22.15, 0.95, 2.9),    // Ember eight-foot
    placed(1, 19.55, 0.12, 1.7),    // Glacier centre guard
    placed(0, 18.65, -1.25, 0.2),   // Ember corner guard
    placed(1, 20.35, 1.35, 2.5),    // Glacier wide in the twelve-foot
  ];
  const delivered = placed(0, 15.9, -0.32, 0.9);
  delivered.vx = 2.35;
  delivered.vy = 0.16;
  delivered.spin = 1;
  delivered.moving = true;
  game.stones.push(delivered);
  game.delivered = delivered;
  game.phase = 'slide';
  game.sweepIntensity = 0.85;
  game.chargeSpeed = 6.0;
  game.curl = 1;
  game.message = 'Cup semifinal vs Sakura. Ember sweeps the draw in — curl around the centre guard and stop shot.';
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    game.brushTrail.push({
      x: 12.4 + t * 4.1, y: -0.78 + t * 0.5 + Math.sin(t * 22) * 0.13,
      angle: 0.12, alpha: 0.25 + t * 0.75,
    });
    delivered.trail.push({ x: 11.8 + t * 4.1, y: -0.85 + t * 0.53 });
  }
}

// Aiming the hammer stone of end 2: broom set, both lines previewed.
export function aimScene(game) {
  game.end = 2;
  game.hammerTeam = 0;
  game.currentTeam = 0;
  game.endScores = [{ team: 1, points: 2 }];
  game.thrownCount = [7, 8];
  game.stones = [
    placed(1, 21.5, -0.35, 1.4),
    placed(1, 21.95, 0.62, 2.6),
    placed(0, 20.75, 0.85, 0.8),
    placed(1, 19.35, -0.85, 1.9),
    placed(0, 18.9, 1.3, 2.1),
  ];
  game.phase = 'aim';
  game.aimPoint = { x: 21.6, y: 0.42 };
  game.chargeSpeed = 5.85;
  game.curl = -1;
  game.message = 'Last stone of the end, hammer in hand. Draw to the button for two — the gold line is the swept path.';
}

// The take-out that turned end 5: stone on its way, sweepers off, target set.
export function takeoutScene(game) {
  game.end = 5;
  game.hammerTeam = 1;
  game.currentTeam = 1;
  game.endScores = [
    { team: 0, points: 2 }, { team: 1, points: 1 },
    { team: 1, points: 2 }, { team: 0, points: 3 },
  ];
  game.thrownCount = [5, 4];
  game.stones = [
    placed(0, 21.45, 0.22, 1.2),
    placed(0, 20.9, -0.85, 2.4),
    placed(1, 22.3, 0.75, 0.5),
    placed(0, 19.7, 0.55, 1.8),
  ];
  const delivered = placed(1, 16.4, 0.05, 2.0);
  delivered.vx = 5.4;
  delivered.vy = 0.1;
  delivered.spin = -1;
  delivered.moving = true;
  game.stones.push(delivered);
  game.delivered = delivered;
  game.phase = 'slide';
  game.sweepIntensity = 0;
  game.chargeSpeed = 8.1;
  game.curl = -1;
  game.message = 'Take-out weight. Glacier is clearing the house before the hammer stones arrive.';
  for (let i = 0; i < 18; i++) {
    const t = i / 18;
    delivered.trail.push({ x: 12.6 + t * 3.8, y: -0.12 + t * 0.17 });
  }
}

// End 6 scored: counting stones ringed in gold, banner up, match decided.
export function scoreScene(game) {
  game.end = 6;
  game.hammerTeam = 0;
  game.currentTeam = 0;
  game.endScores = [
    { team: 0, points: 2 }, { team: 1, points: 1 }, { team: 1, points: 2 },
    { team: 0, points: 3 }, { team: 1, points: 2 }, { team: 0, points: 2 },
  ];
  game.thrownCount = [8, 8];
  game.stones = [
    placed(0, 21.5, 0.18, 1.0),
    placed(0, 21.05, -0.62, 2.3),
    placed(1, 22.25, -0.4, 0.7),
    placed(1, 20.6, 1.05, 1.6),
    placed(0, 19.45, -0.2, 2.8),
    placed(1, 18.8, 1.15, 0.3),
  ];
  game.phase = 'endScore';
  game.chargeSpeed = 6.0;
  game.message = 'Ember counts two with the hammer and takes the Frostline final 7–5.';
  game.banner = { title: 'EMBER SCORES 2', subtitle: 'Final score 7 – 5 · Ember Foxes win the Frostline', alpha: 1 };
}

// Puzzle end 1 staged for the shot: guards staggered, broom set, one stone.
export function challengeScene(game) {
  const challenge = CHALLENGES[0];
  game.themeId = 'classic';
  game.teams = undefined;
  game.challenge = challenge;
  game.challengeIndex = 0;
  game.challengeThrown = 0;
  game.challengeStars = { needle: 2, double: 3 };
  game.contextLabel = 'PUZZLE 1/6';
  game.end = 1;
  game.endScores = [];
  game.hammerTeam = 0;
  game.currentTeam = 0;
  game.thrownCount = [7, 8];
  game.stones = challenge.stones.map((spec, i) => placed(spec.team, spec.x, spec.y, 0.5 + i * 0.9));
  game.phase = 'aim';
  game.aimPoint = { x: 21.6, y: 0.1 };
  game.chargeSpeed = 5.95;
  game.curl = 1;
  game.message = `${challenge.title}: ${challenge.goal}`;
  game.banner = { title: 'THREAD THE NEEDLE', subtitle: 'Puzzle End 1 of 6 · one stone, three stars on offer', alpha: 1 };
}

// Cup bracket after the quarterfinal win: semifinal vs Sakura highlighted.
export function bracketScene(game) {
  game.themeId = 'classic';
  game.teams = [ROSTER[0], ROSTER[5]];
  game.contextLabel = 'CUP SEMIFINAL';
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const cup = createTournament(random);
  // Stage the other quarterfinals so Sakura's run to the semifinal is real.
  const staged = [[7, 4], [6, 4], [4, 6], [4, 7]];
  cup.rounds[0].forEach((match, i) => {
    if (i === 0) return;
    [match.scoreA, match.scoreB] = staged[i];
    match.winner = staged[i][0] > staged[i][1] ? match.a : match.b;
  });
  recordPlayerResult(cup, 7, 4);
  game.tournament = cup;
  game.tournamentOut = false;
  game.nextOpponent = ROSTER[5];
  game.end = 1;
  game.endScores = [];
  game.thrownCount = [0, 0];
  game.stones = [];
  game.phase = 'bracket';
  game.message = 'Quarterfinal won 7–4. Sakura Cranes await in the semifinal — Haruka Sato plays precision angles.';
}

// Neon final won: champions callout, confetti over the house, gold rings.
export function championScene(game) {
  scoreScene(game);
  game.themeId = 'neon';
  game.teams = [ROSTER[0], ROSTER[7]];
  game.contextLabel = 'CUP FINAL';
  game.phase = 'endScore';
  game.banner = null;
  game.fxText = { text: 'CHAMPIONS!', sub: 'Ember Foxes lift the Frostline Cup · 7 – 5', age: 0.4, life: 3 };
  game.crowd = 1;
  const colours = ['#ffb454', '#ff3df0', '#7fe7dc', '#ffffff', '#ff8a7a'];
  for (let i = 0; i < 110; i++) {
    const t = (i * 37 % 100) / 100;
    game.particles.push({
      x: 15 + t * 10, y: -2.8 + ((i * 53) % 56) / 10,
      vx: 0, vy: 0, size: 2 + (i % 3), alpha: 0.95,
      colour: colours[i % colours.length],
    });
  }
  game.message = 'Granite Ravens beaten in the final. Ember Foxes are Frostline Cup champions.';
}

export const SHOT_SCENES = {
  cover: (game) => { coverScene(game); game.themeId = 'aurora'; },
  aim: aimScene,
  takeout: takeoutScene,
  score: scoreScene,
  challenge: challengeScene,
  bracket: bracketScene,
  champion: championScene,
};
