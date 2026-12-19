import { PROBLEMS } from "../data/problems.ts";

/**
 * Hidden tests for the 19 bundled problems. Their samples are printed on the page,
 * so judging on those alone accepted a program that only prints the answers.
 *
 * Nothing is stored: inputs come from a seeded generator (the same ones every
 * time) and answers from a reference solution below. Server only: an import from a
 * client component would ship the solutions to the browser.
 */

export interface BundledTest {
  input: string;
  output: string;
  /** Set when a problem has many right answers. `output` is then only one of them. */
  check?: (answer: string) => boolean;
}

type Random = (min: number, max: number) => number;

interface Recipe {
  solve: (input: string) => string;
  /** Inputs written by hand: the edges of the constraints. */
  edges: string[];
  /** size 0 is small and varied, size 1 is as large as the constraints allow. */
  make: (random: Random, size: 0 | 1) => string;
  check?: (input: string, answer: string) => boolean;
}

/** mulberry32: small, seeded, good enough for test data. */
function generator(seed: number): Random {
  let a = seed >>> 0;
  return (min, max) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return min + Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (max - min + 1));
  };
}

const numbers = (text: string) => text.split(/\s+/).filter(Boolean).map(Number);
const list = (n: number, make: (i: number) => number | string) => Array.from({ length: n }, (_, i) => make(i));
const word = (random: Random, n: number, letters: string) => list(n, () => letters[random(0, letters.length - 1)]).join("");
const yes = (value: boolean) => (value ? "YES" : "NO");

/** Edges of a graph as two linked lists, light enough for 200,000 of them. */
function adjacency(n: number, ends: number[]) {
  const head = new Int32Array(n + 1).fill(-1);
  const next = new Int32Array(ends.length);
  const to = new Int32Array(ends.length);
  for (let i = 0; i < ends.length; i += 2) {
    to[i] = ends[i + 1];
    next[i] = head[ends[i]];
    head[ends[i]] = i;
    to[i + 1] = ends[i];
    next[i + 1] = head[ends[i + 1]];
    head[ends[i + 1]] = i + 1;
  }
  return { head, next, to };
}

const RECIPES: Record<string, Recipe> = {
  // Two Cups
  "cf-800-a": {
    edges: ["1 1 1", "1 2 2", "1000 1000 999", "999 2 4", "1000 7 13", "6 4 6", "1 1000 1"],
    make: (r, size) => (size ? `${r(900, 1000)} ${r(2, 60)} ${r(2, 60)}` : `${r(1, 30)} ${r(1, 12)} ${r(1, 12)}`),
    solve: (input) => {
      const [n, a, b] = numbers(input);
      for (let i = 0; i <= n; i += a) if ((n - i) % b === 0) return "YES";
      return "NO";
    },
  },
  // Queue at the Counter
  "cf-800-b": {
    edges: ["1\n1", "1\n100", `100\n${list(100, () => 100).join(" ")}`],
    make: (r, size) => {
      const n = size ? 100 : r(1, 10);
      return `${n}\n${list(n, () => r(1, 100)).join(" ")}`;
    },
    solve: (input) => {
      let sum = 0;
      return numbers(input).slice(1).map((t) => (sum += t)).join(" ");
    },
  },
  // Even Split
  "cf-900-a": {
    edges: ["1", "2", "3", "4", "5", "6", "99", "100"],
    make: (r) => `${r(1, 100)}`,
    solve: (input) => yes(Number(input) > 2 && Number(input) % 2 === 0),
  },
  // Brackets Count
  "cf-900-b": {
    edges: ["<", ">", "<>", "><", ">>><<<", "<".repeat(100_000) + ">".repeat(100_000)],
    make: (r, size) => word(r, size ? 200_000 : r(1, 12), "<>"),
    solve: (input) => {
      let open = 0;
      let pairs = 0;
      for (const c of input) if (c === "<") open++; else pairs += open;
      return `${pairs}`;
    },
  },
  // Sorted Orders
  "cf-1000-a": {
    edges: ["1\n1", "1\n1000000000", "4\n5 5 5 5"],
    make: (r, size) => {
      const n = size ? 200_000 : r(2, 10);
      return `${n}\n${list(n, () => r(1, size ? 1_000_000_000 : 20)).join(" ")}`;
    },
    solve: (input) => {
      let sum = 0;
      let total = BigInt(0);
      for (const t of numbers(input).slice(1).sort((a, b) => a - b)) total += BigInt((sum += t));
      return `${total}`;
    },
  },
  // Palindrome Fix
  "cf-1000-b": {
    edges: ["a", "ab", "aa", "abcba", "abcdef"],
    make: (r, size) => word(r, size ? r(99_990, 100_000) : r(1, 12), size ? "abcdefghijklmnopqrstuvwxyz" : "abc"),
    solve: (input) => {
      let changes = 0;
      for (let i = 0, j = input.length - 1; i < j; i++, j--) if (input[i] !== input[j]) changes++;
      return `${changes}`;
    },
  },
  // Find the Roast
  "cf-1100-a": {
    edges: ["1", "2", "3", "4", "1000000000000000000", "999999999999999999", "500000000500000000", "500000000500000001"],
    make: (r, size) => (size ? `${BigInt(r(1, 999_999_999)) * BigInt(r(500_000_000, 1_000_000_000))}` : `${r(1, 200)}`),
    solve: (input) => {
      const heat = BigInt(input);
      let low = BigInt(0);
      let high = BigInt(2_000_000_000);
      while (low < high) {
        const k = (low + high) / BigInt(2);
        if ((k * (k + BigInt(1))) / BigInt(2) >= heat) high = k;
        else low = k + BigInt(1);
      }
      return `${low}`;
    },
  },
  // Window of Beans
  "cf-1100-b": {
    edges: ["1 1\n1", "1 2\n1", "3 6\n1 2 3", "3 7\n1 2 3", "4 1000000000\n1 1 1000000000 1"],
    make: (r, size) => {
      const n = size ? 200_000 : r(1, 10);
      const top = size ? 1_000_000_000 : 10;
      const s = size ? r(1, 9) * 10_000_000_000_000 : r(1, 40);
      return `${n} ${s}\n${list(n, () => r(1, top)).join(" ")}`;
    },
    solve: (input) => {
      const [n, s, ...a] = numbers(input);
      let best = Infinity;
      let sum = 0;
      for (let right = 0, left = 0; right < n; right++) {
        sum += a[right];
        while (sum >= s) {
          best = Math.min(best, right - left + 1);
          sum -= a[left++];
        }
      }
      return `${best === Infinity ? -1 : best}`;
    },
  },
  // Divisor Menu
  "cf-1200-a": {
    edges: ["1", "2", "36", "1000000000000", "999999999989", "963761198400", "999998000001"],
    make: (r, size) => `${size ? r(900_000, 1_000_000) * r(900_000, 1_000_000) : r(1, 500)}`,
    solve: (input) => {
      const n = Number(input);
      let count = 0;
      for (let k = 1; k * k <= n; k++) if (n % k === 0) count += k * k === n ? 1 : 2;
      return `${count}`;
    },
  },
  // Stairs to the Roof
  "cf-1200-b": {
    edges: ["1 1\n1", "2 1\n1", "2 1\n2", "5 2\n2 3", "100000 1\n50000"],
    make: (r, size) => {
      const n = size ? 100_000 : r(2, 12);
      const broken = new Set(list(size ? 20 : r(1, 2), () => r(1, n)));
      return `${n} ${broken.size}\n${[...broken].join(" ")}`;
    },
    solve: (input) => {
      const [n, , ...broken] = numbers(input);
      const bad = new Set(broken);
      let before = 0;
      let here = 1;
      for (let i = 1; i <= n; i++) [before, here] = [here, bad.has(i) ? 0 : (before + here) % 1_000_000_007];
      return `${here}`;
    },
  },
  // Café Network
  "cf-1300-a": {
    edges: ["1 1\n1 1", "2 1\n1 2", "3 1\n2 3", `200000 199999\n${list(199_999, (i) => `${i + 1} ${i + 2}`).join("\n")}`],
    make: (r, size) => {
      const n = size ? 200_000 : r(2, 10);
      const m = size ? 150_000 : r(1, 8);
      return `${n} ${m}\n${list(m, () => `${r(1, n)} ${r(1, n)}`).join("\n")}`;
    },
    solve: (input) => {
      const [n, , ...ends] = numbers(input);
      const parent = Int32Array.from({ length: n + 1 }, (_, i) => i);
      const root = (v: number) => {
        while (parent[v] !== v) v = parent[v] = parent[parent[v]];
        return v;
      };
      let groups = n;
      for (let i = 0; i < ends.length; i += 2) {
        const [a, b] = [root(ends[i]), root(ends[i + 1])];
        if (a !== b) groups--;
        parent[a] = b;
      }
      return `${groups}`;
    },
  },
  // Balanced Tags
  "cf-1300-b": {
    edges: ["(", ")", "()", ")(", "([)]", "((", "<>[]{}()", "(".repeat(50_000) + ")".repeat(50_000), "(".repeat(50_000) + ")".repeat(49_999) + "]"],
    make: (r, size) => {
      const open: number[] = [];
      let text = "";
      for (let left = size ? 50_000 : r(1, 6); left > 0 || open.length; ) {
        if (left > 0 && (!open.length || r(0, 1))) {
          open.push(r(0, 3));
          text += "([{<"[open[open.length - 1]];
          left--;
        } else text += ")]}>"[open.pop() as number];
      }
      // Half of them get one wrong character.
      const at = r(0, text.length - 1);
      return r(0, 1) ? text : text.slice(0, at) + "([{<)]}>"[r(0, 7)] + text.slice(at + 1);
    },
    solve: (input) => {
      const open: string[] = [];
      for (const c of input) {
        const at = ")]}>".indexOf(c);
        if (at < 0) open.push(c);
        else if (open.pop() !== "([{<"[at]) return "NO";
      }
      return yes(open.length === 0);
    },
  },
  // Coins for Change
  "cf-1400-a": {
    edges: ["1 1\n1", "1 3\n2", "2 6\n3 4", "3 6\n1 3 4", "2 1000000\n999999 2", "1 1000000\n1"],
    make: (r, size) => {
      const k = size ? 60 : r(1, 4);
      return `${k} ${size ? r(900_000, 1_000_000) : r(1, 40)}\n${list(k, () => r(2, size ? 5_000 : 12)).join(" ")}`;
    },
    solve: (input) => {
      const [, x, ...coins] = numbers(input);
      const best = new Int32Array(x + 1).fill(1e9);
      best[0] = 0;
      for (const c of new Set(coins)) for (let v = c; v <= x; v++) if (best[v - c] + 1 < best[v]) best[v] = best[v - c] + 1;
      return `${best[x] >= 1e9 ? -1 : best[x]}`;
    },
  },
  // Build the Permutation: any valid one counts
  "cf-1400-b": {
    edges: ["1", "2", "3", "4", "5", "6"],
    make: (r, size) => `${size ? r(90_000, 100_000) : r(7, 40)}`,
    solve: (input) => {
      const n = Number(input);
      if (n === 2 || n === 3) return "NO SOLUTION";
      return [...list(n >> 1, (i) => 2 * i + 2), ...list((n + 1) >> 1, (i) => 2 * i + 1)].join(" ");
    },
    check: (input, answer) => {
      const n = Number(input);
      if (n === 2 || n === 3) return answer.trim() === "NO SOLUTION";
      const p = numbers(answer);
      return p.length === n && new Set(p).size === n && p.every((v, i) => Number.isInteger(v) && v >= 1 && v <= n && (!i || Math.abs(v - p[i - 1]) !== 1));
    },
  },
  // Shortest Delivery: every point can be reached
  "cf-1500-a": {
    edges: ["1 1\n1 1 5", "2 2\n1 2 7\n1 2 3", `50000 49999\n${list(49_999, (i) => `${i + 1} ${i + 2} 1000000000`).join("\n")}`],
    make: (r, size) => {
      const n = size ? 50_000 : r(2, 8);
      const extra = size ? 150_000 : r(0, 10);
      const top = size ? 1_000_000_000 : 10;
      const roads = [...list(n - 1, (i) => `${r(Math.max(1, i - 20), i + 1)} ${i + 2} ${r(1, top)}`), ...list(extra, () => `${r(1, n)} ${r(1, n)} ${r(1, top)}`)];
      return `${n} ${roads.length}\n${roads.join("\n")}`;
    },
    solve: (input) => {
      const [n, m, ...roads] = numbers(input);
      const head = new Int32Array(n + 1).fill(-1);
      const next = new Int32Array(m);
      for (let i = 0; i < m; i++) {
        next[i] = head[roads[3 * i]];
        head[roads[3 * i]] = i;
      }
      const dist = new Array<number>(n + 1).fill(Infinity);
      dist[1] = 0;
      const heap: [number, number][] = [[0, 1]];
      while (heap.length) {
        const [d, u] = heap[0];
        const last = heap.pop() as [number, number];
        if (heap.length) {
          let i = 0;
          for (;;) {
            let child = 2 * i + 1;
            if (child >= heap.length) break;
            if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
            if (heap[child][0] >= last[0]) break;
            heap[i] = heap[child];
            i = child;
          }
          heap[i] = last;
        }
        if (d > dist[u]) continue;
        for (let e = head[u]; e !== -1; e = next[e]) {
          const v = roads[3 * e + 1];
          const far = d + roads[3 * e + 2];
          if (far >= dist[v]) continue;
          dist[v] = far;
          let i = heap.length;
          for (; i > 0 && heap[(i - 1) >> 1][0] > far; i = (i - 1) >> 1) heap[i] = heap[(i - 1) >> 1];
          heap[i] = [far, v];
        }
      }
      return dist.slice(1).join(" ");
    },
  },
  // Range Tasting
  "cf-1500-b": {
    edges: ["1 1\n5\n1 1", "3 2\n0 0 7\n1 2\n3 3"],
    make: (r, size) => {
      const n = size ? 50_000 : r(1, 8);
      const q = size ? 50_000 : r(1, 6);
      const queries = list(q, () => {
        const [a, b] = [r(1, n), r(1, n)];
        return `${Math.min(a, b)} ${Math.max(a, b)}`;
      });
      return `${n} ${q}\n${list(n, () => r(0, size ? 1_000_000_000 : 20)).join(" ")}\n${queries.join("\n")}`;
    },
    solve: (input) => {
      const [n, q, ...rest] = numbers(input);
      const sums = [0];
      for (let i = 0; i < n; i++) sums.push(sums[i] + rest[i]);
      return list(q, (i) => sums[rest[n + 2 * i + 1]] - sums[rest[n + 2 * i] - 1]).join("\n");
    },
  },
  // Longest Common Blend
  "cf-1600-a": {
    edges: ["a\na", "a\nb", "abc\ncba", "aaaa\naa"],
    make: (r, size) => {
      const n = () => (size ? r(4_900, 5_000) : r(1, 10));
      const letters = size ? "abcdefgh" : "abc";
      return `${word(r, n(), letters)}\n${word(r, n(), letters)}`;
    },
    solve: (input) => {
      const [a, b] = input.split("\n").map((line) => line.trim());
      const row = new Int32Array(b.length + 1);
      for (const c of a) {
        for (let j = 1, corner = 0; j <= b.length; j++) {
          const above = row[j];
          row[j] = c === b[j - 1] ? corner + 1 : Math.max(above, row[j - 1]);
          corner = above;
        }
      }
      return `${row[b.length]}`;
    },
  },
  // Minimum Max Load
  "cf-1700-a": {
    edges: ["1 1\n9", "4 4\n1 2 3 4", "4 1\n1 2 3 4", "3 2\n1000000000 1000000000 1000000000"],
    make: (r, size) => {
      const n = size ? 200_000 : r(1, 9);
      return `${n} ${r(1, size ? 1_000 : n)}\n${list(n, () => r(1, size ? 1_000_000_000 : 15)).join(" ")}`;
    },
    solve: (input) => {
      const [, k, ...a] = numbers(input);
      let low = a.reduce((x, y) => Math.max(x, y), 0);
      let high = a.reduce((x, y) => x + y, 0);
      while (low < high) {
        const limit = Math.floor((low + high) / 2);
        let parts = 1;
        let load = 0;
        for (const v of a) {
          if (load + v > limit) {
            parts++;
            load = 0;
          }
          load += v;
        }
        if (parts <= k) high = limit;
        else low = limit + 1;
      }
      return `${low}`;
    },
  },
  // Tree of Branches
  "cf-1800-a": {
    edges: ["2\n1 2", "4\n1 2\n1 3\n1 4", `200000\n${list(199_999, (i) => `${i + 1} ${i + 2}`).join("\n")}`],
    make: (r, size) => {
      const n = size ? 200_000 : r(2, 10);
      return `${n}\n${list(n - 1, (i) => (r(0, 1) ? `${r(Math.max(1, i - 3), i + 1)} ${i + 2}` : `${i + 2} ${r(Math.max(1, i - 3), i + 1)}`)).join("\n")}`;
    },
    solve: (input) => {
      const [n, ...ends] = numbers(input);
      const { head, next, to } = adjacency(n, ends);
      const farthest = (start: number): [number, number] => {
        const dist = new Int32Array(n + 1).fill(-1);
        const queue = new Int32Array(n);
        queue[0] = start;
        dist[start] = 0;
        let size = 1;
        for (let i = 0; i < size; i++)
          for (let e = head[queue[i]]; e !== -1; e = next[e])
            if (dist[to[e]] < 0) {
              dist[to[e]] = dist[queue[i]] + 1;
              queue[size++] = to[e];
            }
        return [queue[size - 1], dist[queue[size - 1]]];
      };
      return `${farthest(farthest(1)[0])[1]}`;
    },
  },
};

const made = new Map<string, BundledTest[]>();

/** Samples first, then the edges, small random inputs and two large ones. Empty for any other problem. */
export function bundledTests(id: string): BundledTest[] {
  const ready = made.get(id);
  if (ready) return ready;
  const recipe = Object.hasOwn(RECIPES, id) ? RECIPES[id] : undefined;
  const problem = PROBLEMS.find((p) => p.id === id);
  if (!recipe || !problem) return [];

  const random = generator([...id].reduce((hash, c) => Math.imul(hash, 31) + c.charCodeAt(0), 7));
  const inputs = [...problem.samples.map((s) => s.input), ...recipe.edges, ...list(5, () => recipe.make(random, 0)), recipe.make(random, 1), recipe.make(random, 1)] as string[];
  const tests = [...new Set(inputs)].map((input) => ({
    input,
    output: recipe.solve(input),
    ...(recipe.check ? { check: (answer: string) => recipe.check!(input, answer) } : {}),
  }));
  made.set(id, tests);
  return tests;
}
