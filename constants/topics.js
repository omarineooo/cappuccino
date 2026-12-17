// The id must match the Codeforces tag exactly, so API filtering works.
export const TOPICS = [
  { id: 'all', label: 'All topics', short: 'All' },
  { id: 'implementation', label: 'Implementation', short: 'Impl' },
  { id: 'math', label: 'Math', short: 'Math' },
  { id: 'strings', label: 'Strings', short: 'Strings' },
  { id: 'greedy', label: 'Greedy', short: 'Greedy' },
  { id: 'brute force', label: 'Brute Force', short: 'Brute' },
  { id: 'sortings', label: 'Sortings', short: 'Sort' },
  { id: 'binary search', label: 'Binary Search', short: 'Bin search' },
  { id: 'dp', label: 'Dynamic Programming', short: 'DP' },
  { id: 'graphs', label: 'Graphs', short: 'Graphs' },
  { id: 'data structures', label: 'Data Structures', short: 'Data struct' },
  { id: 'number theory', label: 'Number Theory', short: 'Numbers' },
  { id: 'geometry', label: 'Geometry', short: 'Geometry' },
];

export const DEFAULT_TOPIC = 'all';

export function getTopic(id) {
  return TOPICS.find((topic) => topic.id === id) || TOPICS[0];
}
