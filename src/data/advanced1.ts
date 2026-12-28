import type { Lesson, Pointer, Tone, TraceStep, VarItem } from "../types";
import {
  bars,
  defineLesson,
  gridScene,
  isqrt,
  parseInts,
  parts,
  primesUpTo,
} from "../lib/engine";

const minus = "\u2212";
const fmt = (x: number | string): string => (typeof x === "string" ? x : String(x).replace(/-/g, minus));
const numsText = (a: number[]): string => `[${a.join(", ")}]`;

function out(line: number, title: string, detail: string, scene: TraceStep["scene"], vars?: VarItem[], output?: string): TraceStep {
  return { line, title, detail, scene, vars, output };
}

/* ================================================================== */
/*  A01 — Segmented Sieve                                              */
/* ================================================================== */

const segmentedSieve = defineLesson(
  {
    id: "segmented-sieve",
    title: "Segmented Sieve",
    level: "Advanced",
    group: "Mathematics",
    blurb:
      "To find primes in a narrow interval far from zero, do not sieve all the way up to high. Sieve only with base primes up to √high, and cross out their multiples directly inside the segment.",
    problem: "Primes in [low, high] using a segmented sieve",
    time: "O((high − low + 1) log log high)",
    space: "O(√high + segment length)",
    pattern: "Segmented sieve",
    input: {
      default: "20 42",
      hint: "low high with 2 ≤ low ≤ high ≤ 500 and a segment of at most 24 numbers.",
    },
    points: [
      "Every composite in [low, high] has a prime factor ≤ √high, so base primes suffice.",
      "For each base prime p, the first multiple to cross out is max(p², ⌈low / p⌉ · p).",
      "The segment only stores booleans for the numbers you care about.",
    ],
    pitfall: "Do not mark 0 or 1 as prime, and keep p² when it lies above low — smaller multiples were already handled by smaller primes.",
  },
  `
from math import isqrt
def segmented_sieve(low, high):
    limit = isqrt(high)
    base = simple_sieve(limit)          # primes up to √high
    segment = [True] * (high - low + 1)
    for p in base:
        start = max(p * p, ((low + p - 1) // p) * p)
        for m in range(start, high + 1, p):
            segment[m - low] = False
    return [low + i for i, ok in enumerate(segment) if ok]
`,
  (input, at) => {
    const v = parseInts(input, "low and high");
    if (v.length !== 2) throw new Error("Give two whole numbers: low high.");
    const [low, high] = v;
    if (low < 2 || high < low || high > 500) throw new Error("Use 2 ≤ low ≤ high ≤ 500.");
    const length = high - low + 1;
    if (length < 2 || length > 24) throw new Error("Keep the segment between 2 and 24 numbers wide so each bar stays readable.");
    const limit = isqrt(high);
    const base = primesUpTo(limit);
    const nums = Array.from({ length }, (_, i) => low + i);
    const heights = nums.map((_, i) => 0.26 + (0.64 * i) / Math.max(1, length - 1));
    const composite = new Set<number>();
    const steps: TraceStep[] = [];
    const markedCount = () => composite.size;

    const view = (pointers: Pointer[] = [], caption?: string, final = false) =>
      bars(
        nums,
        nums.map((x) => (final ? (composite.has(x) ? "muted" : "found") : composite.has(x) ? "bad" : "idle")),
        pointers,
        { heights, hideFloor: true, caption: caption ?? `segment [${low}, ${high}] · only √high is sieved` }
      );
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "low", value: low },
      { label: "high", value: high },
      { label: "base", value: `[${base.join(", ")}]` },
      ...extra,
    ];

    steps.push(
      out(
        at("limit = isqrt(high)"),
        `Only sieve up to √${high}`,
        `limit = ⌊√${high}⌋ = ${limit}. The segment has ${length} numbers, from ${low} to ${high}. Instead of sieving every number up to ${high}, the segmented sieve only needs base primes up to ${limit}.`,
        view([], "the segment before sieving"),
        vars([{ label: "size", value: length }])
      )
    );
    steps.push(
      out(
        at("base = simple_sieve(limit)"),
        "Build the small base primes",
        `A tiny ordinary sieve up to ${limit} gives base primes [${base.join(", ")}]. Any composite in the segment must be divisible by one of these.`,
        view(),
        vars()
      )
    );
    for (let p of base) {
      const start = Math.max(p * p, Math.ceil(low / p) * p);
      const startIdx = start - low;
      steps.push(
        out(
          at("start = max(p * p, ((low + p - 1) // p) * p)"),
          `Base prime p = ${p}`,
          `First multiple of ${p} in the segment: max(p² = ${p * p}, ⌈${low}/${p}⌉·${p} = ${Math.ceil(low / p) * p}) = ${start}. Starting at p² avoids redoing smaller multiples.`,
          view(start <= high ? [{ label: "start", index: startIdx, tone: "compare" }] : [], `p = ${p} · first multiple ${start}`),
          vars([{ label: "p", value: p, tone: "compare" }, { label: "start", value: start, tone: "special" }])
        )
      );
      for (let m = start; m <= high; m += p) {
        const was = composite.has(m);
        composite.add(m);
        steps.push(
          out(
            at("segment[m - low] = False"),
            was ? `${m} was already crossed out` : `Cross out ${m}`,
            was
              ? `${m} is also a multiple of ${p}; its segment entry is already False. The loop still visits it.`
              : `${m} = ${p} × ${m / p}, so it is composite. Mark segment[${m - low}] = False. The segment index is the number minus low.`,
            view([{ label: "m", index: m - low, tone: "compare" }], `sieving by ${p}`),
            vars([{ label: "p", value: p }, { label: "m", value: m, tone: "compare" }, { label: "crossed out", value: markedCount(), tone: "bad" }])
          )
        );
      }
      void startIdx;
    }
    const primes = nums.filter((x) => !composite.has(x));
    const result = primes.length ? primes.join(", ") : "[]";
    steps.push(
      out(
        at("return [low + i for i, ok in enumerate(segment) if ok]"),
        `${primes.length} prime${primes.length === 1 ? "" : "s"} in the segment`,
        `Every composite in [${low}, ${high}] had a prime factor ≤ ${limit} and was crossed out. The unticked numbers are ${result}.`,
        view([], `primes in [${low}, ${high}]`, true),
        [
          { label: "primes", value: primes.length, tone: "found" },
          { label: "crossed out", value: composite.size, tone: "bad" },
          { label: "answer", value: result, tone: "found" },
        ],
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A02 — Square Root Decomposition                                    */
/* ================================================================== */

const sqrtDecomposition = defineLesson(
  {
    id: "sqrt-decomposition",
    title: "Square Root Decomposition",
    level: "Advanced",
    group: "Range queries",
    blurb:
      "Split the array into blocks of about √n. A range query adds whole blocks in one step and walks only the two boundary fringes element by element, giving O(√n) per query with almost no code.",
    problem: "Range sum with √n blocks",
    time: "O(√n) per query · O(n) build",
    space: "O(n)",
    pattern: "Block decomposition",
    input: {
      default: "2, 1, 4, 3, 5, 7, 6, 8, 9, 1 | 2 8",
      hint: "array | l r, with 0-based inclusive range l ≤ r. 2–14 integers, n ≥ 2.",
    },
    points: [
      "Choose block size B = ⌊√n⌋ + 1; the number of blocks is about √n.",
      "A block is added in O(1) only when all B of its positions fit inside the query.",
      "At most two partial blocks are scanned element by element, so the total is O(B + n/B) = O(√n).",
    ],
    pitfall: "The first and last blocks are usually only partially covered — never add their block sum unless all B entries are inside [l, r].",
  },
  `
from math import isqrt
def sqrt_query(arr, l, r):
    n = len(arr)
    B = isqrt(n) + 1
    blocks = [0] * ((n + B - 1) // B)
    for i, x in enumerate(arr):
        blocks[i // B] += x
    total = 0
    while l <= r and l % B != 0:
        total += arr[l]
        l += 1
    while l + B - 1 <= r:
        total += blocks[l // B]
        l += B
    while l <= r:
        total += arr[l]
        l += 1
    return total
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: array | l r.");
    const arr = parseInts(p[0], "array");
    const q = parseInts(p[1], "query");
    if (q.length !== 2) throw new Error("Put two inclusive indices l r after the '|'.");
    const [l0, r0] = q;
    const n = arr.length;
    if (n < 2 || n > 14) throw new Error("Keep the array between 2 and 14 values.");
    if (l0 < 0 || r0 >= n || l0 > r0 || !Number.isInteger(l0) || !Number.isInteger(r0)) throw new Error(`Query indices must satisfy 0 ≤ l ≤ r < ${n}.`);
    const B = isqrt(n) + 1;
    const blockCount = Math.ceil(n / B);
    const blocks = Array<number>(blockCount).fill(0);
    const steps: TraceStep[] = [];

    steps.push(
      out(
        at("B = isqrt(n) + 1"),
        `Choose a block size: B = ${B}`,
        `n = ${n} → B = ⌊√n⌋ + 1 = ${B}. The array becomes ${blockCount} block${blockCount === 1 ? "" : "s"} of at most ${B} positions. Query: sum arr[${l0}…${r0}].`,
        bars(
          arr,
          arr.map((_, i) => (i >= l0 && i <= r0 ? "path" : "muted")),
          [{ label: "l", index: l0, tone: "compare" }, { label: "r", index: r0, tone: "special" }],
          { caption: `query range = path blue · B = ${B}` }
        ),
        [{ label: "n", value: n }, { label: "B", value: B, tone: "compare" }, { label: "blocks", value: blockCount }]
      )
    );

    for (let i = 0; i < n; i++) {
      const b = Math.floor(i / B);
      const bs = b * B;
      const be = Math.min(n - 1, bs + B - 1);
      blocks[b] += arr[i];
      steps.push(
        out(
          at("blocks[i // B] += x"),
          `Add arr[${i}] to block ${b}`,
          `Block ${b} covers indices ${bs}…${be}. blocks[${b}] += ${arr[i]} → ${blocks[b]}. Building the block sums is one linear pass.`,
          bars(
            arr,
            arr.map((_, k) => (k === i ? "active" : k >= bs && k <= be ? "path" : "idle")),
            [{ label: "i", index: i, tone: "active" }],
            { caption: `building block ${b} · sum = ${blocks[b]}` }
          ),
          [{ label: "i", value: i, tone: "active" }, { label: "block", value: b, tone: "path" }, { label: "blocks", value: numsText(blocks) }]
        )
      );
    }

    let l = l0;
    const storedR = r0;
    let total = 0;
    const processed = new Set<number>();
    const windowView = (opts: { active?: number; blockRange?: [number, number]; pointers?: Pointer[]; caption?: string }) => {
      const tones: Tone[] = arr.map((_, i) => {
        if (opts.active === i) return "active";
        if (opts.blockRange && i >= opts.blockRange[0] && i <= opts.blockRange[1]) return "found";
        if (processed.has(i)) return "good";
        return i >= l0 && i <= r0 ? "path" : "muted";
      });
      return bars(arr, tones, opts.pointers ?? [], { caption: opts.caption ?? "query window [l, r]" });
    };
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "l", value: l, tone: "compare" },
      { label: "r", value: r0, tone: "special" },
      { label: "total", value: total, tone: "found" },
      ...extra,
    ];

    steps.push(
      out(
        at("total = 0"),
        "Start the range sum",
        `l = ${l0}, r = ${r0}. The query has two fringes at most (B−1 elements each) plus some complete blocks in the middle.`,
        windowView({
          pointers: [
            { label: "l", index: l >= l0 && l <= r0 ? l : l0, tone: "compare" },
            { label: "r", index: storedR, tone: "special" },
          ],
          caption: "ready to consume the query",
        }),
        vars([{ label: "B", value: B }])
      )
    );

    while (l <= r0 && l % B !== 0) {
      const idx = l;
      total += arr[idx];
      steps.push(
        out(
          at("total += arr[l]", 1),
          `Left fringe: add arr[${idx}] = ${arr[idx]}`,
          `l = ${idx} is not at the start of a block (l % ${B} ≠ 0), so the containing block is only partly inside the query. Add the single element instead of the block sum. total = ${total}, l moves to ${l + 1}.`,
          windowView({ active: idx, pointers: [{ label: "l", index: idx, tone: "active" }, { label: "r", index: storedR, tone: "special" }], caption: "first fringe" }),
          vars([{ label: "B", value: B, tone: "path" }])
        )
      );
      processed.add(idx);
      l += 1;
    }

    while (l + B - 1 <= r0) {
      const b = Math.floor(l / B);
      const be = l + B - 1;
      total += blocks[b];
      steps.push(
        out(
          at("total += blocks[l // B]"),
          `Whole block ${b} fits: add ${blocks[b]}`,
          `l = ${l} is block-aligned and l + B − 1 = ${be} ≤ r = ${r0}. The entire block [${l}…${be}] is inside the query, so add blocks[${b}] = ${blocks[b]} at once. total = ${total}, l jumps by B to ${l + B}.`,
          windowView({ blockRange: [l, be], pointers: [{ label: "block", index: l, tone: "path" }, { label: "end", index: be, tone: "path" }, { label: "r", index: storedR, tone: "special" }], caption: `consume block ${b} in O(1)` }),
          vars([{ label: "block", value: b, tone: "found" }, { label: "block sum", value: blocks[b], tone: "found" }, { label: "B", value: B }])
        )
      );
      for (let k = l; k <= be; k++) processed.add(k);
      l += B;
    }

    while (l <= r0) {
      const idx = l;
      total += arr[idx];
      steps.push(
        out(
          at("total += arr[l]", 2),
          `Right fringe: add arr[${idx}] = ${arr[idx]}`,
          `Fewer than B elements remain, so no whole block fits any more. Add arr[${idx}] individually. total = ${total}, l moves to ${l + 1}.`,
          windowView({ active: idx, pointers: [{ label: "l", index: idx, tone: "active" }, { label: "r", index: storedR, tone: "special" }], caption: "last fringe" }),
          vars([{ label: "B", value: B, tone: "path" }])
        )
      );
      processed.add(idx);
      l += 1;
    }

    steps.push(
      out(
        at("return total"),
        `Range sum = ${total}`,
        `The query was answered as ${blockCount > 1 ? "a few full block sums plus at most two fringes" : "individual elements"}. Total = ${total}; query time was O(√n).`,
        bars(
          arr,
          arr.map((_, i) => (i >= l0 && i <= r0 ? "found" : "muted")),
          [{ label: "l", index: l0, tone: "good" }, { label: "r", index: storedR, tone: "found" }],
          { caption: `arr[${l0}…${r0}] sums to ${total}` }
        ),
        [{ label: "answer", value: total, tone: "found" }, { label: "B", value: B }, { label: "blocks", value: numsText(blocks) }],
        String(total)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A03 — Matrix Exponentiation                                        */
/* ================================================================== */

const matrixExponentiation = defineLesson(
  {
    id: "matrix-exponentiation",
    title: "Matrix Exponentiation",
    level: "Advanced",
    group: "Mathematics",
    blurb:
      "If a recurrence is linear, it is a matrix. Raising the Fibonacci transition matrix to the n-th power with exponentiation by squaring gives Fₙ in O(log n) matrix multiplications.",
    problem: "Fibonacci in O(log n)",
    time: "O(log n) · 2×2 multiplications",
    space: "O(1)",
    pattern: "Matrix power by squaring",
    input: {
      default: "10",
      hint: "One whole number n from 0 to 30. The result is Fₙ, with F₀ = 0 and F₁ = 1.",
    },
    points: [
      "[[0,1],[1,1]]^n = [[Fₙ₋₁, Fₙ], [Fₙ, Fₙ₊₁]] for n ≥ 1.",
      "Exponentiation by squaring squares the matrix (doubling the exponent) and multiplies it into the result only when the current bit of n is 1.",
      "The same 2×2 engine works for any linear recurrence, not just Fibonacci.",
    ],
    pitfall: "The answer is res[0][1] after the loop, not res[0][0]. Matrix multiplication is not commutative, so keep result·base order.",
  },
  `
def mat_mul(A, B):
    return [[A[i][0] * B[0][j] + A[i][1] * B[1][j]
             for j in range(2)] for i in range(2)]

def fib(n):
    res = [[1, 0], [0, 1]]
    base = [[0, 1], [1, 1]]
    while n:
        if n & 1:
            res = mat_mul(res, base)
        base = mat_mul(base, base)
        n >>= 1
    return res[0][1]
`,
  (input, at) => {
    const list = parseInts(input, "n");
    if (list.length !== 1) throw new Error("Enter a single number n.");
    const n0 = list[0];
    if (!Number.isInteger(n0) || n0 < 0 || n0 > 30) throw new Error("Use a whole number from 0 to 30 so the entries stay compact.");
    type Mat = [[number, number], [number, number]];
    let res: Mat = [[1, 0], [0, 1]];
    let base: Mat = [[0, 1], [1, 1]];
    let n = n0;
    const mul = (A: Mat, B: Mat): Mat => [
      [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
      [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
    ];
    const steps: TraceStep[] = [];
    const m = (x: Mat): number[][] => [[x[0][0], x[0][1]], [x[1][0], x[1][1]]];
    const matStr = (x: Mat) => `[[${x[0][0]}, ${x[0][1]}], [${x[1][0]}, ${x[1][1]}]]`;
    const cols = ["c0", "c1"];
    const view = (active: boolean, caption?: string) =>
      gridScene({
        rows: 2,
        cols: 2,
        values: m(res) as (number | string)[][],
        tones: [[active ? "active" : "idle", active ? "active" : "idle"], [active ? "active" : "idle", active ? "active" : "idle"]],
        colLabels: cols,
        caption: caption ?? "grid = result matrix res",
      });
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "n", value: n, tone: "compare" },
      { label: "res", value: matStr(res), tone: "found" },
      { label: "base", value: matStr(base) },
      ...extra,
    ];

    steps.push(
      out(
        at("res = [[1, 0], [0, 1]]"),
        "Result starts as the identity",
        "Matrix product order matters. res = I is the neutral start; when the loop ends res will equal base^n. The grid shows the four entries of res.",
        view(false, "res = identity matrix"),
        [{ label: "n", value: n, tone: "compare" }, { label: "res", value: matStr(res), tone: "found" }]
      )
    );
    steps.push(
      out(
        at("base = [[0, 1], [1, 1]]"),
        "The Fibonacci transition matrix",
        "This base matrix encodes [F(k), F(k+1)] → [F(k+1), F(k+2)]. Its n-th power contains Fₙ in the top-right entry (for n ≥ 1).",
        view(false, "base ready · res = identity"),
        vars()
      )
    );

    while (n > 0) {
      const bit = n & 1;
      steps.push(
        out(
          at("while n:"),
          `n = ${n} — inspect its low bit`,
          `n's least significant bit is ${bit}. The loop keeps a running product res and a squared base for the current bit position.`,
          view(false, `bit = ${bit} · n = ${n}`),
          vars([{ label: "low bit", value: bit, tone: bit ? "found" : "muted" }])
        )
      );
      steps.push(
        out(
          at("if n & 1:"),
          bit ? "Low bit is 1 → multiply res" : "Low bit is 0 → leave res alone",
          bit
            ? "n is odd, so base must be included in the product: res = res × base. Matrix multiplication is associative but not commutative, so the order is fixed."
            : "This power of the matrix is not part of the product for this bit; move straight to squaring base.",
          view(false, bit ? "include base in the product" : "skip the multiply"),
          vars([{ label: "low bit", value: bit, tone: bit ? "found" : "muted" }])
        )
      );
      if (bit) {
        res = mul(res, base);
        steps.push(
          out(
            at("res = mat_mul(res, base)"),
            "res ← res × base",
            `Every entry of res is a row of res dotted with a column of base. New res = ${matStr(res)}.`,
            view(true, "res updated · all four entries active"),
            [{ label: "res", value: matStr(res), tone: "found" }, { label: "base", value: matStr(base) }]
          )
        );
      }
      base = mul(base, base);
      steps.push(
        out(
          at("base = mat_mul(base, base)"),
          "base ← base²",
          `Squaring the matrix doubles its exponent. New base = ${matStr(base)} will represent the next bit of n.`,
          view(false, "base squared · res unchanged"),
          vars()
        )
      );
      n >>= 1;
      steps.push(
        out(
          at("n >>= 1"),
          `Shift n → ${n}`,
          `n >>= 1 drops the processed bit and moves to the next position. ${n > 0 ? "More bits remain." : "No bits remain, so the loop will exit."}`,
          view(false, n > 0 ? `next bit of n = ${n & 1}` : "all bits processed"),
          vars()
        )
      );
    }

    steps.push(
      out(
        at("while n:"),
        "n is 0 — stop",
        "Every binary digit of the original n has been consumed. res now equals [[0,1],[1,1]]^n.",
        view(false, "res = base^n"),
        vars()
      )
    );
    const answer = res[0][1];
    steps.push(
      out(
        at("return res[0][1]"),
        `F${n0} = ${answer}`,
        `For n = ${n0}, res = ${matStr(res)}. The top-right entry is F${n0} = ${answer}; the identity path handled n = 0 and n = 1 correctly.`,
        gridScene({
          rows: 2,
          cols: 2,
          values: m(res) as (number | string)[][],
          tones: [["idle", "found"], ["idle", "idle"]],
          colLabels: cols,
          rowLabels: ["r0", "r1"],
          caption: `answer at res[0][1] = ${answer}`,
        }),
        [{ label: "answer", value: answer, tone: "found" }, { label: "n", value: n0 }],
        String(answer)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A04 — Space-Optimized Knapsack                                     */
/* ================================================================== */

const spaceOptimizedKnapsack = defineLesson(
  {
    id: "space-optimized-knapsack",
    title: "Space-Optimized Knapsack",
    level: "Advanced",
    group: "Dynamic programming",
    blurb:
      "The 2D knapsack table only ever reads the previous row. Collapse it into one array of size W+1 and iterate capacities right-to-left so each item is still used at most once.",
    problem: "0/1 knapsack with a rolling 1D array",
    time: "O(n × W)",
    space: "O(W)",
    pattern: "Rolling array · right-to-left update",
    input: {
      default: "1, 3, 4, 5 | 1, 4, 5, 7 | 7",
      hint: "weights | values | capacity. 1–5 items, capacity 1–10, positive weights, non-negative values.",
    },
    points: [
      "dp[w] is the best value with the items processed so far at capacity w.",
      "For item i, update w from W down to weight[i]: then dp[w−weight] is still from the previous item.",
      "If you iterate left-to-right, item i can be taken multiple times — that is unbounded knapsack, not 0/1.",
    ],
    pitfall: "The descending loop is the whole trick. Reversing it silently turns 0/1 knapsack into unbounded knapsack.",
  },
  `
def knapsack_1d(weights, values, W):
    dp = [0] * (W + 1)
    for i in range(len(weights)):
        for w in range(W, weights[i] - 1, -1):
            dp[w] = max(dp[w], dp[w - weights[i]] + values[i])
    return dp[W]
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 3) throw new Error("Use three fields separated by '|': weights | values | capacity.");
    const weights = parseInts(p[0], "weights");
    const values = parseInts(p[1], "values");
    const c = parseInts(p[2], "capacity");
    if (weights.length !== values.length) throw new Error("weights and values must have the same number of entries.");
    const n = weights.length;
    if (n < 1 || n > 5) throw new Error("Use between 1 and 5 items.");
    if (c.length !== 1) throw new Error("The last field must be one capacity value.");
    const W = c[0];
    if (W < 1 || W > 10) throw new Error("Capacity must be an integer from 1 to 10.");
    if (weights.some((w) => !Number.isInteger(w) || w <= 0)) throw new Error("Every weight must be a positive whole number.");
    if (values.some((v) => !Number.isInteger(v) || v < 0)) throw new Error("Values must be non-negative whole numbers.");
    const dp = Array<number>(W + 1).fill(0);
    const steps: TraceStep[] = [];
    const scene = (over: Record<number, Tone> = {}, pointers: Pointer[] = [], caption?: string) =>
      bars(dp, dp.map((_, i) => over[i] ?? "idle"), pointers, { caption: caption ?? `dp[0…${W}] · capacity axis` });
    const vars = (extra: VarItem[] = []): VarItem[] => [{ label: "capacity W", value: W }, ...extra];

    steps.push(
      out(
        at("dp = [0] * (W + 1)"),
        "One row is enough",
        `dp has ${W + 1} cells, one per capacity. With no items processed, every dp[w] = 0. The previous row of the 2D solution is simply the current dp before it gets overwritten.`,
        scene({}, [], "rolling array dp[0…W]"),
        vars([{ label: "items", value: n }])
      )
    );

    for (let i = 0; i < n; i++) {
      const wt = weights[i];
      const val = values[i];
      steps.push(
        out(
          at("for i in range(len(weights))"),
          `Item ${i + 1}: weight ${wt}, value ${val}`,
          `Process this item by updating dp from w = ${W} down to ${wt}. Descending order guarantees dp[w−${wt}] still belongs to the previous item, so item ${i + 1} is added at most once.`,
          scene({}, [], `item ${i + 1} · iterate right → left`),
          [{ label: "item", value: i + 1, tone: "active" }, { label: "weight", value: wt, tone: "compare" }, { label: "value", value: val, tone: "found" }]
        )
      );
      for (let w = W; w >= wt; w--) {
        const old = dp[w];
        const take = dp[w - wt] + val;
        dp[w] = Math.max(old, take);
        steps.push(
          out(
            at("dp[w] = max(dp[w], dp[w - weights[i]] + values[i])"),
            `w = ${w}: max(skip ${old}, take ${take}) = ${dp[w]}`,
            `skip = dp[${w}] = ${old}. take = dp[${w}−${wt}] + ${val} = ${dp[w - wt] - 0}+${val} → ${take} using the still-previous value dp[${w - wt}]. Update dp[${w}] to ${dp[w]}.`,
            scene(
              { [w]: dp[w] > old ? "found" : "active", [w - wt]: "compare" },
              [{ label: "w", index: w, tone: "active" }, { label: "w − wt", index: w - wt, tone: "compare" }],
              `item ${i + 1} · w descends ${W} → ${wt}`
            ),
            [
              { label: "w", value: w, tone: "active" },
              { label: "skip", value: old },
              { label: "take", value: take, tone: take > old ? "found" : "muted" },
              { label: "dp[w]", value: dp[w], tone: "found" },
            ]
          )
        );
      }
    }

    steps.push(
      out(
        at("return dp[W]"),
        `Best value at capacity ${W}: ${dp[W]}`,
        `After all items have been folded into the one-dimensional array, dp[w] is the best value without exceeding capacity w. The answer is dp[${W}] = ${dp[W]}, using O(W) memory instead of O(nW).`,
        bars(
          dp,
          dp.map((_, i) => (i === W ? "found" : "idle")),
          [{ label: "answer", index: W, tone: "found" }],
          { caption: `dp[${W}] = ${dp[W]} · only W + 1 cells` }
        ),
        [
          { label: "answer", value: dp[W], tone: "found" },
          { label: "space", value: `O(${W})`, tone: "good" },
          { label: "dp", value: numsText(dp) },
        ],
        String(dp[W])
      )
    );
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const advanced1Lessons: Lesson[] = [segmentedSieve, sqrtDecomposition, matrixExponentiation, spaceOptimizedKnapsack];
void fmt;
