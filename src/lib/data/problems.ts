import type { Problem } from "@/lib/types";

/**
 * PLACEHOLDER PROBLEMS — written for the UI prototype only.
 * They are original texts, not copies of Codeforces statements.
 * In production this list comes from Supabase, imported from the
 * open-r1/codeforces dataset (statement, samples, tests, rating, tags).
 */

type Seed = Omit<Problem, "source" | "timeLimitSec" | "memoryLimitMb"> &
  Partial<Pick<Problem, "timeLimitSec" | "memoryLimitMb">>;

const seeds: Seed[] = [
  {
    id: "cf-800-a",
    title: "Two Cups",
    rating: 800,
    tags: ["implementation", "math"],
    statement:
      "A café sells cups of size a and b milliliters. You want exactly n milliliters using any number of the two cups. Print YES if it is possible, otherwise NO.",
    inputFormat: "One line with three integers n, a, b (1 ≤ n, a, b ≤ 1000).",
    outputFormat: "Print YES or NO.",
    samples: [
      { input: "7 2 3", output: "YES" },
      { input: "5 4 6", output: "NO" },
    ],
    steps: {
      hint: "n is small. Can you just try every count of the first cup?",
      idea: "Loop i from 0 while i·a ≤ n and check if (n − i·a) is divisible by b.",
      approach: "One loop up to n/a, constant work per step: O(n/a).",
    },
    pitfall: "edge",
  },
  {
    id: "cf-800-b",
    title: "Queue at the Counter",
    rating: 800,
    tags: ["implementation"],
    statement:
      "n students stand in a queue. Each one needs t_i seconds to order. Print the second at which every student finishes ordering.",
    inputFormat: "First line n (1 ≤ n ≤ 100). Second line n integers t_i (1 ≤ t_i ≤ 100).",
    outputFormat: "Print n integers: the finishing time of each student.",
    samples: [{ input: "3\n2 5 1", output: "2 7 8" }],
    steps: {
      hint: "Each finishing time depends on the previous one.",
      idea: "Keep a running sum and print it after adding each t_i.",
      approach: "Prefix sums in one pass: O(n).",
    },
  },
  {
    id: "cf-900-a",
    title: "Even Split",
    rating: 900,
    tags: ["math", "greedy"],
    statement:
      "You have n coffee beans. Split them into two non-empty piles so both piles have an even count. Print YES if possible, otherwise NO.",
    inputFormat: "One integer n (1 ≤ n ≤ 100).",
    outputFormat: "Print YES or NO.",
    samples: [
      { input: "8", output: "YES" },
      { input: "2", output: "NO" },
    ],
    steps: {
      hint: "What is the smallest even, non-empty pile?",
      idea: "Both piles need at least 2, so n must be even and at least 4.",
      approach: "One condition: n % 2 == 0 and n > 2. O(1).",
    },
    pitfall: "edge",
  },
  {
    id: "cf-900-b",
    title: "Brackets Count",
    rating: 900,
    tags: ["strings", "implementation"],
    statement:
      "Given a string of '<' and '>' characters, count the pairs where a '<' appears somewhere before a '>'.",
    inputFormat: "One string s (1 ≤ |s| ≤ 2·10^5).",
    outputFormat: "Print the number of pairs.",
    samples: [{ input: "<><>", output: "3" }],
    steps: {
      hint: "Checking every pair is too slow for 2·10^5.",
      idea: "Walk left to right and count how many '<' you have seen. Each '>' adds that count.",
      approach: "One pass with a counter. The answer can reach ~10^10, so use 64-bit integers.",
    },
    pitfall: "overflow",
  },
  {
    id: "cf-1000-a",
    title: "Sorted Orders",
    rating: 1000,
    tags: ["sorting", "greedy"],
    statement:
      "A barista has n orders with preparation times p_i. Serving order i makes its customer wait for the sum of all times served before it plus p_i. Minimize the total waiting time.",
    inputFormat: "First line n (1 ≤ n ≤ 2·10^5). Second line n integers p_i (1 ≤ p_i ≤ 10^9).",
    outputFormat: "Print the minimum total waiting time.",
    samples: [{ input: "3\n3 1 2", output: "10" }],
    steps: {
      hint: "Which order should go first so it delays everyone the least?",
      idea: "Serve shortest orders first, then add prefix sums.",
      approach: "Sort ascending, accumulate prefix sums. O(n log n). The total needs 64-bit integers.",
    },
    pitfall: "overflow",
  },
  {
    id: "cf-1000-b",
    title: "Palindrome Fix",
    rating: 1000,
    tags: ["strings", "greedy"],
    statement:
      "Change the minimum number of characters in string s to make it a palindrome. Print that minimum.",
    inputFormat: "One string s of lowercase letters (1 ≤ |s| ≤ 10^5).",
    outputFormat: "Print one integer.",
    samples: [{ input: "abca", output: "1" }],
    steps: {
      hint: "Compare characters that must be equal in a palindrome.",
      idea: "For each i in the first half, s[i] must equal s[n−1−i]. Count mismatches.",
      approach: "Two indices moving toward the center: O(n).",
    },
  },
  {
    id: "cf-1100-a",
    title: "Find the Roast",
    rating: 1100,
    tags: ["binary-search"],
    statement:
      "After k minutes in the roaster, the beans have k·(k+1)/2 heat units. Find the smallest k with at least h heat units.",
    inputFormat: "One integer h (1 ≤ h ≤ 10^18).",
    outputFormat: "Print the smallest k.",
    samples: [{ input: "10", output: "4" }],
    steps: {
      hint: "The heat grows with k. Can you search instead of looping?",
      idea: "Binary search on k in [0, 2·10^9].",
      approach: "O(log h). Compute k·(k+1)/2 with 64-bit integers or it overflows.",
    },
    pitfall: "overflow",
  },
  {
    id: "cf-1100-b",
    title: "Window of Beans",
    rating: 1100,
    tags: ["two-pointers"],
    statement:
      "Given n positive integers and a value s, find the length of the shortest contiguous segment whose sum is at least s, or -1 if none exists.",
    inputFormat: "First line n and s (1 ≤ n ≤ 2·10^5, 1 ≤ s ≤ 10^15). Second line n integers (1 ≤ a_i ≤ 10^9).",
    outputFormat: "Print the length or -1.",
    samples: [{ input: "5 7\n2 3 1 2 4", output: "3" }],
    steps: {
      hint: "All values are positive. What happens to the sum when the window grows?",
      idea: "Extend the right end; while the sum is at least s, record the length and move the left end.",
      approach: "Sliding window: each index enters and leaves once. O(n).",
    },
    pitfall: "complexity",
  },
  {
    id: "cf-1200-a",
    title: "Divisor Menu",
    rating: 1200,
    tags: ["number-theory", "math"],
    statement: "Count the divisors of n.",
    inputFormat: "One integer n (1 ≤ n ≤ 10^12).",
    outputFormat: "Print the number of divisors.",
    samples: [{ input: "12", output: "6" }],
    steps: {
      hint: "Divisors come in pairs (d, n/d).",
      idea: "Loop d up to √n. Count 2 per pair, 1 if d·d = n.",
      approach: "O(√n) ≈ 10^6 steps. Looping to n would time out.",
    },
    pitfall: "complexity",
  },
  {
    id: "cf-1200-b",
    title: "Stairs to the Roof",
    rating: 1200,
    tags: ["dp"],
    statement:
      "You climb n stairs taking 1 or 2 steps at a time. Some stairs are broken and cannot be stepped on. Count the ways modulo 10^9+7.",
    inputFormat: "First line n and m. Second line m broken stair numbers.",
    outputFormat: "Print the number of ways modulo 10^9+7.",
    samples: [{ input: "4 1\n2", output: "1" }],
    steps: {
      hint: "Ways to reach stair i depend only on stairs i−1 and i−2.",
      idea: "dp[i] = dp[i−1] + dp[i−2], and dp[i] = 0 for broken stairs.",
      approach: "One pass, O(n), take the modulo at every step.",
    },
    pitfall: "overflow",
  },
  {
    id: "cf-1300-a",
    title: "Café Network",
    rating: 1300,
    tags: ["graphs"],
    statement:
      "n cafés are connected by m two-way roads. Count how many separate groups of connected cafés there are.",
    inputFormat: "First line n and m (1 ≤ n, m ≤ 2·10^5). Next m lines: u v.",
    outputFormat: "Print the number of groups.",
    samples: [{ input: "5 2\n1 2\n3 4", output: "3" }],
    steps: {
      hint: "Start from any unvisited café and mark everything reachable.",
      idea: "Each new BFS/DFS start is a new group.",
      approach: "BFS or DSU, O(n + m). Recursive DFS can overflow the stack on long chains.",
    },
    pitfall: "edge",
  },
  {
    id: "cf-1300-b",
    title: "Balanced Tags",
    rating: 1300,
    tags: ["data-structures", "strings"],
    statement: "Check whether a string of brackets ()[]{}<> is balanced.",
    inputFormat: "One string (1 ≤ |s| ≤ 10^5).",
    outputFormat: "Print YES or NO.",
    samples: [
      { input: "<{[]}>", output: "YES" },
      { input: "(]", output: "NO" },
    ],
    steps: {
      hint: "The last opened bracket must close first.",
      idea: "Push openers on a stack; each closer must match the top.",
      approach: "One pass with a stack, O(n). An empty stack on a closer means NO.",
    },
    pitfall: "edge",
  },
  {
    id: "cf-1400-a",
    title: "Coins for Change",
    rating: 1400,
    timeLimitSec: 3,
    tags: ["dp"],
    statement: "Given coin values c_1..c_k, find the minimum number of coins that sum to x, or -1.",
    inputFormat: "First line k and x (1 ≤ k ≤ 100, 1 ≤ x ≤ 10^6). Second line k coin values.",
    outputFormat: "Print the minimum count or -1.",
    samples: [{ input: "3 11\n1 5 7", output: "3" }],
    steps: {
      hint: "Greedy fails here: try 11 with coins 1, 5, 7.",
      idea: "dp[v] = 1 + min(dp[v − c]) over all coins c ≤ v.",
      approach: "O(k·x) = 10^8 simple operations, fine in C++.",
    },
    pitfall: "complexity",
  },
  {
    id: "cf-1400-b",
    title: "Build the Permutation",
    rating: 1400,
    tags: ["constructive", "math"],
    statement:
      "Build a permutation of 1..n where no two neighbors differ by exactly 1. Print it, or NO SOLUTION.",
    inputFormat: "One integer n (1 ≤ n ≤ 10^6).",
    outputFormat: "Print the permutation or NO SOLUTION.",
    samples: [{ input: "5", output: "2 4 1 3 5" }],
    steps: {
      hint: "Try small n by hand: 1, 2, 3, 4.",
      idea: "Print all evens, then all odds. Only n = 2 and n = 3 fail.",
      approach: "O(n). Use fast output for 10^6 numbers.",
    },
    pitfall: "edge",
  },
  {
    id: "cf-1500-a",
    title: "Shortest Delivery",
    rating: 1500,
    tags: ["graphs"],
    statement:
      "A city has n points and m weighted one-way roads. Find the shortest delivery time from point 1 to every point.",
    inputFormat: "First line n and m (≤ 2·10^5). Next m lines: a b w (w ≤ 10^9).",
    outputFormat: "Print n distances.",
    samples: [{ input: "3 3\n1 2 4\n1 3 1\n3 2 1", output: "0 2 1" }],
    steps: {
      hint: "All weights are positive.",
      idea: "Dijkstra with a priority queue.",
      approach: "O((n + m) log n). Distances can exceed 2^31, so use 64-bit.",
    },
    pitfall: "overflow",
  },
  {
    id: "cf-1500-b",
    title: "Range Tasting",
    rating: 1500,
    tags: ["data-structures"],
    statement: "Given an array, answer q queries: the sum of values between positions l and r.",
    inputFormat: "First line n and q (≤ 2·10^5). Second line n values (≤ 10^9). Then q lines: l r.",
    outputFormat: "Print each answer on its own line.",
    samples: [{ input: "4 2\n1 2 3 4\n1 3\n2 4", output: "6\n9" }],
    steps: {
      hint: "Summing each range directly is O(n·q).",
      idea: "Precompute prefix sums so each query is one subtraction.",
      approach: "O(n + q) with 64-bit prefix sums.",
    },
    pitfall: "complexity",
  },
  {
    id: "cf-1600-a",
    title: "Longest Common Blend",
    rating: 1600,
    timeLimitSec: 3,
    tags: ["dp", "strings"],
    statement: "Find the length of the longest common subsequence of strings a and b.",
    inputFormat: "Two lines with strings a and b (1 ≤ |a|, |b| ≤ 5000).",
    outputFormat: "Print the length.",
    samples: [{ input: "espresso\ncappuccino", output: "2" }],
    steps: {
      hint: "Think about the last characters of both prefixes.",
      idea: "dp[i][j] = dp[i−1][j−1] + 1 if a[i] = b[j], else max(dp[i−1][j], dp[i][j−1]).",
      approach: "O(|a|·|b|) time. Keep two rows to save memory.",
    },
    pitfall: "complexity",
  },
  {
    id: "cf-1700-a",
    title: "Minimum Max Load",
    rating: 1700,
    tags: ["binary-search", "greedy"],
    statement:
      "Split an array of n positive values into k contiguous parts so that the largest part sum is as small as possible.",
    inputFormat: "First line n and k (≤ 2·10^5). Second line n values (≤ 10^9).",
    outputFormat: "Print the minimum possible largest sum.",
    samples: [{ input: "5 3\n2 4 7 3 5", output: "8" }],
    steps: {
      hint: "If a limit L works, does every bigger limit work too?",
      idea: "Binary search on L. Greedily count parts needed for a given L.",
      approach: "O(n log(sum)). The sum needs 64-bit.",
    },
    pitfall: "overflow",
  },
  {
    id: "cf-1800-a",
    title: "Tree of Branches",
    rating: 1800,
    tags: ["graphs", "dp"],
    statement: "Given a tree with n nodes, find the length of its longest path (diameter).",
    inputFormat: "First line n (≤ 2·10^5). Next n−1 lines: u v.",
    outputFormat: "Print the diameter in edges.",
    samples: [{ input: "5\n1 2\n1 3\n3 4\n3 5", output: "3" }],
    steps: {
      hint: "Start from any node. Where is the farthest node from it?",
      idea: "Two BFS runs: farthest from any node, then farthest from that one.",
      approach: "O(n). Iterative BFS avoids deep recursion.",
    },
    pitfall: "edge",
  },
];

export const PROBLEMS: Problem[] = seeds.map((s) => ({
  source: "codeforces",
  timeLimitSec: 1,
  memoryLimitMb: 256,
  ...s,
}));

export function getProblem(id: string) {
  return PROBLEMS.find((p) => p.id === id);
}

/** Placement pool: two problems per rating step, from 800 upward. */
/** Highest rating in the archive. The placement test never asks for more. */
export const ARCHIVE_MAX = Math.max(...PROBLEMS.map((p) => p.rating));

/**
 * Two placement problems: the one closest to `rating`, then the one closest to
 * `rating + 100`. Works for any rating, including ones the archive does not have.
 * Returned easiest first; the level is computed from the ratings actually served.
 */
export function placementPair(rating: number): [Problem, Problem] {
  const nearest = (target: number, exclude?: string) =>
    PROBLEMS.filter((p) => p.id !== exclude).sort(
      (a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target) || a.rating - b.rating,
    )[0];
  const first = nearest(rating);
  const second = nearest(first.rating + 100, first.id) ?? first;
  return first.rating <= second.rating ? [first, second] : [second, first];
}
