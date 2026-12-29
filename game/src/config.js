// Frostline Curling — sheet geometry, teams and tuning in one place.
// World units are metres on a compressed broadcast sheet: hack on the left,
// house on the right, the whole sheet always in frame.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  length: 26,          // x: 0 .. 26
  width: 6.4,          // y: -3.2 .. 3.2 (centre line is y = 0)
  hackX: 2.1,
  nearHogX: 6.3,
  farHogX: 17.2,
  teeX: 21.6,
  backX: 23.9,
  houseRadius: 1.83,   // the 12-foot ring
  rings: [1.83, 1.22, 0.61, 0.15],
};

export const STONE = {
  radius: 0.21,
  friction: 0.92,        // m/s^2 of ice deceleration at rest weight
  curlAccel: 0.16,       // peak lateral acceleration from rotation
  restitution: 0.94,     // stone-on-stone bounciness
  stopSpeed: 0.045,      // below this a stone is at rest
  sweepFrictionCut: 0.12,// sweeping removes this share of friction
  sweepCurlCut: 0.45,    // ... and this share of curl, straightening the line
};

export const MATCH = {
  ends: 6,
  stonesPerEnd: 8,       // per team
  freeGuardStones: 4,    // guards are protected for the first four stones
};

export const TEAMS = [
  {
    id: 'ember', name: 'EMBER', mascot: 'Foxes', short: 'EMB',
    stone: '#e33f4e', stoneDark: '#9e1f30', stoneLight: '#ff8a7a',
    accent: '#ffb454', ink: '#fff3e4',
  },
  {
    id: 'glacier', name: 'GLACIER', mascot: 'Owls', short: 'GLA',
    stone: '#2e7fd9', stoneDark: '#174f8f', stoneLight: '#8fd0ff',
    accent: '#7fe7dc', ink: '#eaf6ff',
  },
];

export const DIFFICULTIES = [
  { id: 'club', label: 'Club', aimError: 0.055, weightError: 0.075, thinkMs: 650 },
  { id: 'national', label: 'National', aimError: 0.028, weightError: 0.042, thinkMs: 900 },
  { id: 'world', label: 'World', aimError: 0.013, weightError: 0.022, thinkMs: 1150 },
];

// Weight is thrown as a speed; these bands label the power meter.
export const WEIGHT_BANDS = [
  { upTo: 5.65, label: 'GUARD' },
  { upTo: 6.25, label: 'DRAW' },
  { upTo: 6.95, label: 'HIT & ROLL' },
  { upTo: 9.5, label: 'TAKEOUT' },
];

export const MIN_SPEED = 4.6;
export const MAX_SPEED = 9.2;
export const DRAW_SPEED = 6.0;

export function weightLabel(speed) {
  for (const band of WEIGHT_BANDS) if (speed <= band.upTo) return band.label;
  return 'PEEL';
}
