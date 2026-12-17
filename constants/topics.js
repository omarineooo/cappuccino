// الـid لازم يطابق الـtag بتاع Codeforces بالحرف، عشان الفلترة من الـAPI تشتغل.
export const TOPICS = [
  { id: 'all', label: 'كل المواضيع', short: 'الكل' },
  { id: 'implementation', label: 'تنفيذ', short: 'تنفيذ' },
  { id: 'math', label: 'رياضيات', short: 'رياضة' },
  { id: 'strings', label: 'نصوص', short: 'نصوص' },
  { id: 'greedy', label: 'Greedy', short: 'Greedy' },
  { id: 'brute force', label: 'Brute Force', short: 'Brute' },
  { id: 'sortings', label: 'ترتيب', short: 'ترتيب' },
  { id: 'binary search', label: 'Binary Search', short: 'بحث ثنائي' },
  { id: 'dp', label: 'Dynamic Programming', short: 'DP' },
  { id: 'graphs', label: 'Graphs', short: 'Graphs' },
  { id: 'data structures', label: 'Data Structures', short: 'Data Struct' },
  { id: 'number theory', label: 'Number Theory', short: 'أعداد' },
  { id: 'geometry', label: 'Geometry', short: 'هندسة' },
];

export const DEFAULT_TOPIC = 'all';

export function getTopic(id) {
  return TOPICS.find((topic) => topic.id === id) || TOPICS[0];
}
