// المستويات مبنية على rating بتاع Codeforces.
export const LEVELS = [
  { id: 'all', label: 'كل المستويات', short: 'الكل', min: null, max: null },
  { id: '800-1000', label: 'مبتدئ · 800–1000', short: 'مبتدئ', min: 800, max: 1000 },
  { id: '1100-1300', label: 'متوسط · 1100–1300', short: 'متوسط', min: 1100, max: 1300 },
  { id: '1400-1600', label: 'متقدم · 1400–1600', short: 'متقدم', min: 1400, max: 1600 },
  { id: '1700-3500', label: 'خبير · 1700+', short: 'خبير', min: 1700, max: 3500 },
];

export const DEFAULT_LEVEL = '800-1000';

export function getLevel(id) {
  return LEVELS.find((level) => level.id === id) || LEVELS[0];
}

export function levelRange(id) {
  const level = getLevel(id);
  return { min: level.min, max: level.max };
}
