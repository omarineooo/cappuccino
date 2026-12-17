/**
 * بيانات تجريبية: الموقع بيشتغل كامل من غير سيرفر ولا مفاتيح.
 * نفس شكل البيانات اللي جاي من Codeforces + الـstatement والـtests من Supabase،
 * عشان لما توصّل الـAPI ما تغيّرش أي مكوّن.
 */

export const MOCK_PROBLEMS = [
  {
    id: '4A',
    name: 'Watermelon',
    rating: 800,
    tags: ['math', 'brute force'],
    timeLimit: 1,
    memoryLimit: 64,
    url: 'https://codeforces.com/problemset/problem/4/A',
    statement:
      'Petya and Pete bought a watermelon that weighs w kilos. They want to split it into two parts, each part weighing a whole positive number of kilos, and the two parts must weigh the same.\n\nThey do not care about the shape of the pieces, only the weight. Can they split it the way they want?',
    inputFormat: 'One integer w (1 <= w <= 100) — the weight of the watermelon.',
    outputFormat: 'Print YES if they can split it, otherwise NO.',
    samples: [
      { input: '8\n', output: 'YES\n' },
      { input: '5\n', output: 'NO\n' },
    ],
    tests: [
      { input: '8\n', expected: 'YES\n' },
      { input: '5\n', expected: 'NO\n' },
      { input: '2\n', expected: 'NO\n' },
      { input: '100\n', expected: 'YES\n' },
    ],
  },
  {
    id: '71A',
    name: 'Way Too Long Words',
    rating: 800,
    tags: ['strings'],
    timeLimit: 1,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/71/A',
    statement:
      'Sometimes a word is too long to be written many times. Call a word too long if its length is strictly more than 10 characters. Every too long word is replaced with an abbreviation: the first letter, then the number of characters between the first and the last letter, then the last letter.\n\nSo "localization" becomes "l10n", and "internationalization" becomes "i18n". Short words stay as they are.',
    inputFormat:
      'The first line contains an integer n (1 <= n <= 100) — the number of words. Each of the next n lines contains one word of lowercase Latin letters, at most 100 characters.',
    outputFormat: 'Print n lines: each word, abbreviated if it is too long.',
    samples: [
      {
        input:
          '4\nword\nlocalization\ninternationalization\npneumonoultramicroscopicsilicovolcanoconiosis\n',
        output: 'word\nl10n\ni18n\np43s\n',
      },
    ],
    tests: [
      {
        input:
          '4\nword\nlocalization\ninternationalization\npneumonoultramicroscopicsilicovolcanoconiosis\n',
        expected: 'word\nl10n\ni18n\np43s\n',
      },
      { input: '1\nword\n', expected: 'word\n' },
      { input: '1\nabcdefghijk\n', expected: 'a9k\n' },
    ],
  },
  {
    id: '231A',
    name: 'Team',
    rating: 800,
    tags: ['brute force', 'greedy'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/231/A',
    statement:
      'Three friends give their opinion on each problem in a contest. 1 means they are sure it is a good problem, 0 means they are not.\n\nThey will solve a problem only if at least two of them are sure about it. Given their opinions on n problems, count how many problems they will solve.',
    inputFormat:
      'The first line contains an integer n (1 <= n <= 1000). Each of the next n lines contains three integers, each 0 or 1 — the opinions of the three friends on one problem.',
    outputFormat: 'Print one integer — the number of problems the friends will solve.',
    samples: [{ input: '3\n1 1 0\n1 1 1\n1 0 0\n', output: '2\n' }],
    tests: [
      { input: '3\n1 1 0\n1 1 1\n1 0 0\n', expected: '2\n' },
      { input: '1\n1 0 0\n', expected: '0\n' },
      { input: '2\n1 1 1\n0 1 1\n', expected: '2\n' },
    ],
  },
  {
    id: '50A',
    name: 'Domino piling',
    rating: 800,
    tags: ['math', 'greedy'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/50/A',
    statement:
      'You have a board of size m x n and an unlimited supply of 2 x 1 dominoes. One domino covers exactly two neighbouring cells, it can be rotated, and dominoes may not overlap.\n\nFind the maximum number of dominoes you can place on the board.',
    inputFormat: 'Two integers m and n (1 <= m, n <= 16).',
    outputFormat: 'Print one integer — the maximum number of dominoes.',
    samples: [{ input: '2 4\n', output: '4\n' }],
    tests: [
      { input: '2 4\n', expected: '4\n' },
      { input: '3 3\n', expected: '4\n' },
      { input: '1 1\n', expected: '0\n' },
    ],
  },
  {
    id: '158A',
    name: 'Next Round',
    rating: 800,
    tags: ['implementation'],
    timeLimit: 3,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/158/A',
    statement:
      'There are n participants in a contest. A participant advances to the next round if their score is positive and not less than the score of the participant in k-th place.\n\nGiven the scores sorted in non-increasing order, count how many participants advance.',
    inputFormat:
      'The first line contains n and k (1 <= k <= n <= 50). The second line contains n integers a_1..a_n (0 <= a_i <= 100), sorted in non-increasing order.',
    outputFormat: 'Print one integer — the number of participants who advance.',
    samples: [{ input: '8 5\n10 9 8 7 7 7 5 5\n', output: '6\n' }],
    tests: [
      { input: '8 5\n10 9 8 7 7 7 5 5\n', expected: '6\n' },
      { input: '4 2\n0 0 0 0\n', expected: '0\n' },
      { input: '3 1\n5 5 5\n', expected: '3\n' },
    ],
  },
  {
    id: '282A',
    name: 'Bit++',
    rating: 800,
    tags: ['implementation'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/282/A',
    statement:
      'Bit++ is a language with exactly one variable x, which starts at 0, and two statements.\n\nThe statement "++X" or "X++" increases x by one. The statement "--X" or "X--" decreases x by one. Given n statements executed in order, find the final value of x.',
    inputFormat:
      'The first line contains an integer n (1 <= n <= 150). Each of the next n lines contains one statement: ++X, X++, --X or X--.',
    outputFormat: 'Print one integer — the final value of x.',
    samples: [{ input: '1\n++X\n', output: '1\n' }],
    tests: [
      { input: '1\n++X\n', expected: '1\n' },
      { input: '2\nX++\n--X\n', expected: '0\n' },
      { input: '3\nX--\nX--\n++X\n', expected: '-1\n' },
    ],
  },
  {
    id: '263A',
    name: 'Beautiful Matrix',
    rating: 800,
    tags: ['implementation'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/263/A',
    statement:
      'You are given a 5 x 5 matrix that contains 24 zeros and exactly one 1.\n\nIn one move you may swap two neighbouring rows, or two neighbouring columns. Find the minimum number of moves needed to bring the 1 to the center of the matrix (row 3, column 3).',
    inputFormat:
      'Five lines, each containing five integers separated by spaces. Exactly one of them is 1, the rest are 0.',
    outputFormat: 'Print one integer — the minimum number of moves.',
    samples: [
      {
        input: '0 0 0 0 0\n0 0 0 0 1\n0 0 0 0 0\n0 0 0 0 0\n0 0 0 0 0\n',
        output: '3\n',
      },
    ],
    tests: [
      {
        input: '0 0 0 0 0\n0 0 0 0 1\n0 0 0 0 0\n0 0 0 0 0\n0 0 0 0 0\n',
        expected: '3\n',
      },
      {
        input: '0 0 0 0 0\n0 0 0 0 0\n0 0 1 0 0\n0 0 0 0 0\n0 0 0 0 0\n',
        expected: '0\n',
      },
      {
        input: '1 0 0 0 0\n0 0 0 0 0\n0 0 0 0 0\n0 0 0 0 0\n0 0 0 0 0\n',
        expected: '4\n',
      },
    ],
  },
  {
    id: '116A',
    name: 'Tram',
    rating: 800,
    tags: ['implementation'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/116/A',
    statement:
      'A tram makes n stops. At stop i, a_i passengers get off and b_i passengers get on. The tram starts empty and always has enough seats for everyone inside.\n\nFind the minimum capacity the tram needs so that the number of passengers on board is never more than the capacity.',
    inputFormat:
      'The first line contains n (2 <= n <= 1000). Each of the next n lines contains a_i and b_i (0 <= a_i, b_i <= 1000).',
    outputFormat: 'Print one integer — the minimum capacity.',
    samples: [{ input: '4\n0 3\n2 5\n4 2\n4 0\n', output: '6\n' }],
    tests: [
      { input: '4\n0 3\n2 5\n4 2\n4 0\n', expected: '6\n' },
      { input: '2\n0 5\n3 0\n', expected: '5\n' },
    ],
  },
  {
    id: '318A',
    name: 'Even Odds',
    rating: 900,
    tags: ['math'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/318/A',
    statement:
      'The numbers from 1 to n are written in a row: first all odd numbers in increasing order, then all even numbers in increasing order.\n\nPrint the k-th number in this row.',
    inputFormat: 'Two integers n and k (1 <= k <= n <= 10^12).',
    outputFormat: 'Print one integer — the k-th number in the row.',
    samples: [
      { input: '10 3\n', output: '5\n' },
      { input: '7 7\n', output: '6\n' },
    ],
    tests: [
      { input: '10 3\n', expected: '5\n' },
      { input: '7 7\n', expected: '6\n' },
      { input: '1 1\n', expected: '1\n' },
      { input: '1000000000000 1000000000000\n', expected: '1000000000000\n' },
    ],
  },
  {
    id: '451A',
    name: 'Game With Sticks',
    rating: 900,
    tags: ['implementation', 'math'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/451/A',
    statement:
      'After a hard day at ICPC, n horizontal and m vertical sticks are left on the table. Two players take turns.\n\nIn one turn a player removes one horizontal and one vertical stick that intersect. The player who cannot move loses. Akshat moves first and both play optimally. Who wins?',
    inputFormat: 'Two integers n and m (1 <= n, m <= 100).',
    outputFormat: 'Print "Akshat" or "Malvika".',
    samples: [
      { input: '2 2\n', output: 'Malvika\n' },
      { input: '2 3\n', output: 'Malvika\n' },
      { input: '3 3\n', output: 'Akshat\n' },
    ],
    tests: [
      { input: '2 2\n', expected: 'Malvika\n' },
      { input: '2 3\n', expected: 'Malvika\n' },
      { input: '3 3\n', expected: 'Akshat\n' },
      { input: '1 1\n', expected: 'Akshat\n' },
    ],
  },
  {
    id: '230A',
    name: 'Dragons',
    rating: 1000,
    tags: ['greedy', 'sortings'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/230/A',
    statement:
      'Kirito is at level s and there are n dragons. Dragon i has strength x_i and gives y_i bonus level when defeated.\n\nKirito can fight a dragon only if his current level is strictly greater than the dragon strength. After winning, his level increases by the bonus. He may fight the dragons in any order. Can he defeat all of them?',
    inputFormat:
      'The first line contains s and n (1 <= s <= 10^4, 1 <= n <= 10^3). Each of the next n lines contains x_i and y_i (1 <= x_i <= 10^4, 0 <= y_i <= 10^4).',
    outputFormat: 'Print YES if Kirito can defeat all dragons, otherwise NO.',
    samples: [
      { input: '2 2\n1 99\n100 99\n', output: 'YES\n' },
      { input: '10 1\n100 100\n', output: 'NO\n' },
    ],
    tests: [
      { input: '2 2\n1 99\n100 99\n', expected: 'YES\n' },
      { input: '10 1\n100 100\n', expected: 'NO\n' },
      { input: '2 1\n2 1\n', expected: 'NO\n' },
    ],
  },
  {
    id: '327A',
    name: 'Flipping Game',
    rating: 1000,
    tags: ['dp', 'brute force', 'implementation'],
    timeLimit: 1,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/327/A',
    statement:
      'You are given n integers a_1..a_n, each of them 0 or 1.\n\nYou must choose exactly one segment [l, r] and flip every number in it: 0 becomes 1 and 1 becomes 0. Find the maximum possible number of 1s in the array after the flip.',
    inputFormat:
      'The first line contains n (1 <= n <= 100). The second line contains n integers a_1..a_n (a_i is 0 or 1).',
    outputFormat: 'Print one integer — the maximum number of 1s.',
    samples: [{ input: '5\n1 0 0 1 0\n', output: '4\n' }],
    tests: [
      { input: '5\n1 0 0 1 0\n', expected: '4\n' },
      { input: '1\n1\n', expected: '0\n' },
      { input: '3\n0 0 0\n', expected: '3\n' },
    ],
  },
  {
    id: '492B',
    name: 'Vanya and Lanterns',
    rating: 1200,
    tags: ['binary search', 'implementation', 'math'],
    timeLimit: 2,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/492/B',
    statement:
      'Vanya walks along a street of length l at night. There are n lanterns on the street at positions a_i.\n\nA lantern lights the segment within distance d in both directions. Find the minimum d so that the whole street, from 0 to l, is lit.',
    inputFormat:
      'The first line contains n and l (1 <= n <= 1000, 1 <= l <= 10^9). The second line contains n integers a_i (0 <= a_i <= l).',
    outputFormat:
      'Print one number — the minimum d. An absolute or relative error up to 1e-9 is accepted.',
    samples: [{ input: '7 15\n15 5 3 7 9 14 0\n', output: '2.5000000000\n' }],
    tests: [
      { input: '7 15\n15 5 3 7 9 14 0\n', expected: '2.5000000000\n' },
      { input: '2 10\n0 10\n', expected: '5.0000000000\n' },
    ],
  },
  {
    id: '706B',
    name: 'Interesting drink',
    rating: 1100,
    tags: ['binary search', 'implementation'],
    timeLimit: 3,
    memoryLimit: 256,
    url: 'https://codeforces.com/problemset/problem/706/B',
    statement:
      'Vasiliy wants to buy a drink. There are n shops in the city, and the i-th shop sells the bottle for x_i burles.\n\nHe plans q days. On day j he has m_j burles. For each day, count how many shops he can buy the bottle from that day.',
    inputFormat:
      'The first line contains n (1 <= n <= 10^5). The second line contains n integers x_i (1 <= x_i <= 10^5). The third line contains q (1 <= q <= 10^5). Each of the next q lines contains one integer m_j (1 <= m_j <= 10^9).',
    outputFormat: 'Print q lines, one number per day.',
    samples: [{ input: '5\n3 10 8 6 11\n4\n1\n10\n3\n11\n', output: '0\n4\n1\n5\n' }],
    tests: [
      { input: '5\n3 10 8 6 11\n4\n1\n10\n3\n11\n', expected: '0\n4\n1\n5\n' },
      { input: '1\n5\n1\n5\n', expected: '1\n' },
    ],
  },
];

export function getMockProblem(id) {
  if (!id) return null;
  const clean = decodeURIComponent(String(id)).trim().toUpperCase();
  return MOCK_PROBLEMS.find((problem) => problem.id.toUpperCase() === clean) || null;
}

/** فلترة محلية بنفس منطق الـAPI، عشان وضع الديمو يبقى متطابق. */
export function filterMockProblems({ min = null, max = null, topic = 'all', count = 5 } = {}) {
  const filtered = MOCK_PROBLEMS.filter((problem) => {
    if (min !== null && problem.rating < min) return false;
    if (max !== null && problem.rating > max) return false;
    if (topic !== 'all' && !problem.tags.includes(topic)) return false;
    return true;
  }).sort((a, b) => a.rating - b.rating || a.id.localeCompare(b.id));

  return filtered.slice(0, count);
}
