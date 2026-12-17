// Levels are built on the Codeforces rating scale.
export const LEVELS = [
  { id: 'all', label: 'All levels', short: 'All', min: null, max: null },
  { id: '800-1000', label: 'Newbie · 800–1000', short: 'Newbie', min: 800, max: 1000 },
  { id: '1100-1300', label: 'Intermediate · 1100–1300', short: 'Intermediate', min: 1100, max: 1300 },
  { id: '1400-1600', label: 'Advanced · 1400–1600', short: 'Advanced', min: 1400, max: 1600 },
  { id: '1700-3500', label: 'Expert · 1700+', short: 'Expert', min: 1700, max: 3500 },
];

export const DEFAULT_LEVEL = '800-1000';

export function getLevel(id) {
  return LEVELS.find((level) => level.id === id) || LEVELS[0];
}

export function levelRange(id) {
  const level = getLevel(id);
  return { min: level.min, max: level.max };
}
