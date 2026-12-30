// Puzzle ends: six staged positions, one or two stones in hand, a clear
// goal and a star rating. Each layout is a real curling problem — thread
// the guards, run the double, freeze, promote, hit and roll, steal —
// judged from the final sheet by the same scoring rules as a match.

import { SHEET } from './config.js';
import { countingStones, distanceToTee, inHouse, scoreEnd } from './rules.js';

// Titles and goal copy drafted with a Google model via the NAS
// Antigravity agent, then matched to these layouts.
export const CHALLENGES = [
  {
    id: 'needle', title: 'Thread the Needle', throws: 1,
    goal: 'Curl past the staggered centre guards and draw in for shot.',
    stones: [
      { team: 1, x: 19.35, y: 0.38 }, { team: 1, x: 20.15, y: -0.52 },
      { team: 1, x: 21.95, y: 0.55 }, { team: 0, x: 22.3, y: -0.85 },
    ],
    judge: (stones) => holdShot(stones),
  },
  {
    id: 'double', title: 'Double Trouble', throws: 1,
    goal: 'One stone, both blue counters gone from the house.',
    stones: [
      { team: 1, x: 21.25, y: 0.08 }, { team: 1, x: 22.2, y: 0.3 },
      { team: 0, x: 20.6, y: 1.25 },
    ],
    judge: (stones) => {
      const cleared = stones.filter((s) => s.team === 1 && (s.removed || !inHouse(s))).length;
      const ownIn = stones.some((s) => s.team === 0 && !s.removed && inHouse(s));
      return {
        success: cleared === 2,
        stars: cleared === 2 ? (ownIn ? 3 : 2) : cleared,
        detail: cleared === 2 ? 'Both counters cleared — a true double!' : `${cleared} of 2 counters cleared.`,
      };
    },
  },
  {
    id: 'freeze', title: 'Frozen Solid', throws: 1,
    goal: 'Freeze tight onto the blue shot stone so nothing can shift it.',
    stones: [
      { team: 1, x: SHEET.teeX, y: 0 }, { team: 1, x: 22.45, y: -0.7 },
      { team: 0, x: 20.75, y: 0.95 },
    ],
    judge: (stones) => {
      const target = stones.find((s) => s.team === 1 && !s.removed
        && Math.hypot(s.x - SHEET.teeX, s.y) < 0.3);
      const frozen = target && stones.some((s) => s.team === 0 && !s.removed
        && Math.hypot(s.x - target.x, s.y - target.y) < 0.62 && s.x < target.x);
      return {
        success: Boolean(frozen),
        stars: frozen ? 3 : (countingStones(stones)[0]?.team === 0 ? 1 : 0),
        detail: frozen ? 'Frozen solid to the shot stone.' : 'Not frozen — sit right on its nose.',
      };
    },
  },
  {
    id: 'promote', title: 'The Promote', throws: 1,
    goal: 'Tap your own centre guard into the house and take shot.',
    stones: [
      { team: 0, x: 19.85, y: 0.05 }, { team: 1, x: 21.85, y: 0.62 },
      { team: 1, x: 22.5, y: -0.55 },
    ],
    judge: (stones) => holdShot(stones, 'Promoted — the guard becomes the counter!'),
  },
  {
    id: 'hide', title: 'Hit and Hide', throws: 1,
    goal: 'Remove the blue counter and roll in behind your corner guard.',
    stones: [
      { team: 1, x: 20.95, y: -0.82 }, { team: 0, x: 19.55, y: -1.18 },
      { team: 1, x: 22.2, y: 0.45 },
    ],
    judge: (stones) => {
      const counterGone = !stones.some((s) => s.team === 1 && !s.removed
        && Math.hypot(s.x - 20.95, s.y + 0.82) < 0.55);
      const hidden = stones.some((s) => s.team === 0 && !s.removed
        && s.x > 19.7 && s.x < 20.9 && Math.abs(s.y + 1.18) < 0.62);
      return {
        success: counterGone && hidden,
        stars: counterGone && hidden ? 3 : (counterGone || hidden ? 1 : 0),
        detail: counterGone && hidden
          ? 'Hit, rolled and hidden — textbook.'
          : counterGone ? 'Counter gone, but you rolled into the open.' : 'The counter is still counting.',
      };
    },
  },
  {
    id: 'steal', title: 'Final Rock Steal', throws: 2,
    goal: 'Blue counts three. Two stones to steal the end without hammer.',
    stones: [
      { team: 1, x: 21.45, y: 0.22 }, { team: 1, x: 21.95, y: -0.5 },
      { team: 1, x: 22.35, y: 0.68 }, { team: 0, x: 20.7, y: -1.05 },
      { team: 1, x: 19.5, y: 0.3 },
    ],
    judge: (stones) => {
      const result = scoreEnd(stones);
      const points = result.team === 0 ? result.points : 0;
      return {
        success: points >= 1,
        stars: Math.min(3, points),
        detail: points >= 1 ? `Stolen! Ember counts ${points}.` : 'Blue still counts — no steal.',
      };
    },
  },
];

function holdShot(stones, detail = 'Shot stone is yours.') {
  const counting = countingStones(stones);
  const mine = counting.length > 0 && counting[0].team === 0;
  const dist = mine ? distanceToTee(counting[0]) : 9;
  return {
    success: mine,
    stars: mine ? (dist < 0.45 ? 3 : dist < 1.0 ? 2 : 1) : 0,
    detail: mine ? detail : 'Blue still holds shot.',
  };
}

export function judgeChallenge(challenge, stones) {
  return challenge.judge(stones);
}

// Star progress persists locally; storage may be unavailable (file://,
// privacy mode) so every access is guarded and failure means no memory.
const STORAGE_KEY = 'frostline-challenge-stars';

export function loadStars() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch { return {}; }
}

export function saveStars(stars) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stars)); } catch { /* no storage */ }
}
