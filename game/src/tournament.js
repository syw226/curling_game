// The Frostline Cup: eight teams, single elimination, three wins to lift
// the trophy. The player skips the Ember Foxes; every other rink is led by
// a named skip whose temperament bends the AI's shot choice (see ai.js).
// Matches the player is not in are simulated from team strength, so the
// bracket always tells a story by the time the final arrives.

import { TEAMS } from './config.js';

// Roster colours, skips and taglines drafted with a Google model via the
// NAS Antigravity agent, then curated here.
export const ROSTER = [
  { ...TEAMS[0], skip: 'You', style: 'balanced', strength: 0.62, tagline: 'Home ice, home crowd' },
  {
    id: 'pinecrest', name: 'PINECREST', mascot: 'Stags', short: 'PIN',
    stone: '#1c9b5e', stoneDark: '#0f6b3e', stoneLight: '#7fe0ae',
    accent: '#8ff0bd', ink: '#eafff2', skip: 'Callum Reid', style: 'patient',
    strength: 0.55, tagline: 'Guards first, steals on the last rock',
  },
  {
    id: 'solstice', name: 'SOLSTICE', mascot: 'Falcons', short: 'SOL',
    stone: '#d69814', stoneDark: '#96690a', stoneLight: '#ffd97a',
    accent: '#ffd97a', ink: '#fff8e6', skip: 'Freja Lindholm', style: 'aggressive',
    strength: 0.66, tagline: 'Heavy weight and wide-open houses',
  },
  {
    id: 'thistle', name: 'THISTLE', mascot: 'Hounds', short: 'THI',
    stone: '#7d49c9', stoneDark: '#532e8f', stoneLight: '#c4a5f5',
    accent: '#c4a5f5', ink: '#f4efff', skip: 'Fiona MacLeod', style: 'balanced',
    strength: 0.6, tagline: 'Classic draws with quiet steel',
  },
  {
    id: 'fjord', name: 'FJORD', mascot: 'Otters', short: 'FJO',
    stone: '#1394a1', stoneDark: '#0a5f68', stoneLight: '#7fe0ea',
    accent: '#7fe0ea', ink: '#e8fbff', skip: 'Henrik Solberg', style: 'patient',
    strength: 0.58, tagline: 'Soft touch that freezes to the pin',
  },
  {
    id: 'sakura', name: 'SAKURA', mascot: 'Cranes', short: 'SAK',
    stone: '#bf4291', stoneDark: '#842a64', stoneLight: '#ffb3dd',
    accent: '#ffb3dd', ink: '#fff0f8', skip: 'Haruka Sato', style: 'balanced',
    strength: 0.7, tagline: 'Precision angles, surgical doubles',
  },
  {
    id: 'tundra', name: 'TUNDRA', mascot: 'Wolves', short: 'TUN',
    stone: '#6d941c', stoneDark: '#48640f', stoneLight: '#cde88a',
    accent: '#cde88a', ink: '#f6ffe8', skip: 'Devon Pelletier', style: 'aggressive',
    strength: 0.64, tagline: 'Relentless peels until the rings clear',
  },
  {
    id: 'granite', name: 'GRANITE', mascot: 'Ravens', short: 'GRA',
    stone: '#5b6b82', stoneDark: '#36435a', stoneLight: '#b9c8dd',
    accent: '#b9c8dd', ink: '#eef3fa', skip: 'Nadia Kowalski', style: 'balanced',
    strength: 0.74, tagline: 'Cold nerves under final-end hammer',
  },
];

export const ROUND_NAMES = ['QUARTERFINAL', 'SEMIFINAL', 'THE FINAL'];

// Difficulty ramps with the round: the final is a World-class skip.
export const ROUND_DIFFICULTY = ['club', 'national', 'world'];

// Bracket state: rounds[0] has 4 matches, rounds[1] two, rounds[2] one.
// A match is { a, b, scoreA, scoreB, winner } with team indexes into
// ROSTER; winner is -1 while unplayed.
export function createTournament(random = Math.random) {
  const seeds = [0, 1, 5, 6, 4, 3, 2, 7]; // player path meets rising strength
  const quarter = [];
  for (let i = 0; i < 4; i++) {
    quarter.push({ a: seeds[i * 2], b: seeds[i * 2 + 1], scoreA: 0, scoreB: 0, winner: -1 });
  }
  const cup = { rounds: [quarter, [], []], round: 0, champion: -1, random };
  simulateOthers(cup);
  return cup;
}

export function playerMatch(cup) {
  return cup.rounds[cup.round].find((m) => m.a === 0 || m.b === 0) ?? null;
}

export function playerOpponent(cup) {
  const match = playerMatch(cup);
  if (!match) return null;
  return ROSTER[match.a === 0 ? match.b : match.a];
}

// Record the player's match result, advance the bracket, and simulate the
// other semifinal/final so the next opponent is known immediately.
export function recordPlayerResult(cup, playerScore, opponentScore) {
  const match = playerMatch(cup);
  if (!match || match.winner >= 0) return cup;
  if (match.a === 0) { match.scoreA = playerScore; match.scoreB = opponentScore; }
  else { match.scoreA = opponentScore; match.scoreB = playerScore; }
  match.winner = playerScore > opponentScore ? 0 : (match.a === 0 ? match.b : match.a);
  if (match.winner !== 0) return cup; // knocked out; bracket freezes here
  if (cup.round === 2) { cup.champion = 0; return cup; }
  simulateOthers(cup); // the other match in this round resolves now
  cup.round++;
  buildNextRound(cup);
  return cup;
}

function buildNextRound(cup) {
  const previous = cup.rounds[cup.round - 1];
  const next = [];
  for (let i = 0; i < previous.length; i += 2) {
    next.push({
      a: previous[i].winner, b: previous[i + 1].winner,
      scoreA: 0, scoreB: 0, winner: -1,
    });
  }
  cup.rounds[cup.round] = next;
}

// Off-sheet matches resolve from strength with a plausible scoreline.
function simulateOthers(cup) {
  for (const match of cup.rounds[cup.round]) {
    if (match.a === 0 || match.b === 0 || match.winner >= 0) continue;
    const edge = ROSTER[match.a].strength - ROSTER[match.b].strength;
    const aWins = cup.random() < 0.5 + edge * 0.9;
    const loser = 2 + Math.floor(cup.random() * 4);
    const winnerScore = loser + 1 + Math.floor(cup.random() * 3);
    match.scoreA = aWins ? winnerScore : loser;
    match.scoreB = aWins ? loser : winnerScore;
    match.winner = aWins ? match.a : match.b;
  }
}
