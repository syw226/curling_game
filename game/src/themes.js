// Ice-sheet themes: one broadcast arena, three moods. A theme is pure
// palette — arena gradient, boards, ice tint, house rings, accent — so the
// sheet can change costume without touching geometry or physics.

export const THEMES = [
  {
    id: 'classic', label: 'Championship Ice',
    arena: ['#0a1626', '#0d2138', '#081222'],
    board: '#123a5e', boardText: 'rgba(234,244,255,0.75)',
    ice: ['#dceefb', '#f2f9ff', '#d4e8f8'],
    rings: ['#2e7fd9', '#f4f9ff', '#e33f4e', '#f4f9ff'],
    accent: '#7fe7dc', glow: 'rgba(140,200,255,0.13)',
    watermark: 'rgba(46,110,180,0.13)', crowd: 'rgba(160,195,235,0.20)',
  },
  {
    id: 'aurora', label: 'Aurora Night',
    arena: ['#04140f', '#07231c', '#030d12'],
    board: '#112d3b', boardText: 'rgba(190,255,225,0.8)',
    ice: ['#d8f2e8', '#eefbf4', '#cfe9de'],
    rings: ['#12a37c', '#f2fff8', '#7d49c9', '#f2fff8'],
    accent: '#5ef2b8', glow: 'rgba(94,242,184,0.16)',
    watermark: 'rgba(18,140,105,0.14)', crowd: 'rgba(150,255,210,0.22)',
    aurora: true,
  },
  {
    id: 'neon', label: 'Neon Showdown',
    arena: ['#12041f', '#1d0a33', '#0a0218'],
    board: '#1a1033', boardText: 'rgba(255,190,250,0.85)',
    ice: ['#dde4ff', '#f4f6ff', '#d2d9fb'],
    rings: ['#5b3df0', '#f6f2ff', '#ff3df0', '#f6f2ff'],
    accent: '#ff3df0', glow: 'rgba(255,61,240,0.15)',
    watermark: 'rgba(120,60,220,0.15)', crowd: 'rgba(255,170,245,0.24)',
    neon: true,
  },
];

export function themeById(id) {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function nextTheme(id) {
  const index = THEMES.findIndex((t) => t.id === id);
  return THEMES[(index + 1) % THEMES.length];
}
