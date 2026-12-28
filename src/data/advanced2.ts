import type { Lesson, Pointer, Tone, TraceStep, VarItem } from "../types";
import {
  arrayScene,
  bars,
  defineLesson,
  layoutIdxTree,
  lowbit,
  networkScene,
  parseInts,
  parseGridRows,
  parts,
} from "../lib/engine";

const minus = "\u2212";
const fmt = (x: number | string): string => (typeof x === "string" ? x : String(x).replace(/-/g, minus));
const numsText = (a: number[]): string => `[${a.join(", ")}]`;

function out(line: number, title: string, detail: string, scene: TraceStep["scene"], vars?: VarItem[], output?: string): TraceStep {
  return { line, title, detail, scene, vars, output };
}
function popcount(x: number): number {
  let c = 0;
  let v = x;
  while (v) {
    v &= v - 1;
    c++;
  }
  return c;
}

/* ================================================================== */
/*  A05 — Mo's Algorithm                                               */
/* ================================================================== */

const mosAlgorithm = defineLesson(
  {
    id: "mos-algorithm",
    title: "Mo’s Algorithm",
    level: "Advanced",
    group: "Range queries · offline",
    blurb:
      "All queries are known in advance, so reorder them. Mo's algorithm sorts queries into blocks and moves two pointers one cell at a time, reusing the current window instead of starting from scratch. Total work is O((n + q)√n).",
    problem: "Offline range sums in Mo order",
    time: "O((n + q)√n)",
    space: "O(n + q)",
    pattern: "Mo's ordering · two pointers",
    input: {
      default: "3, 1, 4, 1, 5, 9, 2, 6 | 1 4; 0 3; 3 6; 2 5",
      hint: "array | l r; l r; … — up to 5 inclusive 0-based queries on 4–12 values.",
    },
    points: [
      "Queries with the same l // B block are answered together.",
      "Inside a block, even-numbered blocks sort r ascending and odd-numbered blocks sort r descending, so r sweeps back and forth instead of resetting.",
      "Only add/remove operations happen between queries — the answer is a running aggregate of the current window.",
    ],
    pitfall: "Mo's algorithm is offline: you must know every query before answering. The returned answers are restored to the original query order.",
  },
  `
def mo_sum(arr, queries):
    n = len(arr)
    B = int(n ** 0.5) + 1
    order = sorted(range(len(queries)),
                   key=lambda qi: (queries[qi][0] // B,
                                   queries[qi][1] if (queries[qi][0] // B) % 2 == 0
                                   else -queries[qi][1]))
    cur_l, cur_r, cur_sum = 0, -1, 0
    ans = [0] * len(queries)
    for qi in order:
        l, r = queries[qi]
        while cur_l > l:
            cur_l -= 1
            cur_sum += arr[cur_l]
        while cur_r < r:
            cur_r += 1
            cur_sum += arr[cur_r]
        while cur_l < l:
            cur_sum -= arr[cur_l]
            cur_l += 1
        while cur_r > r:
            cur_sum -= arr[cur_r]
            cur_r -= 1
        ans[qi] = cur_sum
    return ans
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: array | l r; l r; …");
    const arr = parseInts(p[0], "array");
    const n = arr.length;
    if (n < 4 || n > 12) throw new Error("Keep the array between 4 and 12 values.");
    const groups = p[1].split(";").map((s) => s.trim()).filter(Boolean);
    if (groups.length < 1 || groups.length > 5) throw new Error("Use between 1 and 5 queries, each as l r (0-based, inclusive).");
    const queries = groups.map((g) => {
      const q = parseInts(g, "query");
      if (q.length !== 2) throw new Error(`Query "${g}" must have two indices: l r.`);
      const [l, r] = q;
      if (!Number.isInteger(l) || !Number.isInteger(r) || l < 0 || r >= n || l > r) throw new Error(`Query "${g}" must satisfy 0 ≤ l ≤ r < ${n}.`);
      return [l, r] as [number, number];
    });
    const B = Math.floor(Math.sqrt(n)) + 1;
    const qcount = queries.length;
    const order = Array.from({ length: qcount }, (_, i) => i).sort((a, b) => {
      const ba = Math.floor(queries[a][0] / B);
      const bb = Math.floor(queries[b][0] / B);
      if (ba !== bb) return ba - bb;
      const ra = ba % 2 === 0 ? queries[a][1] : -queries[a][1];
      const rb = bb % 2 === 0 ? queries[b][1] : -queries[b][1];
      return ra - rb || a - b;
    });
    const ans = Array<number>(qcount).fill(0);
    let curL = 0;
    let curR = -1;
    let curSum = 0;
    const steps: TraceStep[] = [];
    const qname = (qi: number) => `Q${qi + 1}`;
    const orderText = order.map(qname).join(" → ");

    const baseTones = (over: Record<number, Tone> = {}): Tone[] =>
      arr.map((_, i) => (over[i] ? (over[i] as Tone) : curR >= curL && i >= curL && i <= curR ? "path" : "idle"));
    const ptrsFor = (extra: Pointer[] = []): Pointer[] => {
      const list: Pointer[] = [];
      if (curR >= curL) list.push({ label: "cur_l", index: curL, tone: "special" }, { label: "cur_r", index: curR, tone: "compare" });
      return [...list, ...extra];
    };
    const view = (over: Record<number, Tone> = {}, extraPtrs: Pointer[] = [], caption?: string) =>
      bars(arr, baseTones(over), ptrsFor(extraPtrs), { caption: caption ?? `current window [${curL}, ${curR}] · sum = ${curSum}` });
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "cur_l", value: curL, tone: "special" },
      { label: "cur_r", value: curR, tone: "compare" },
      { label: "cur_sum", value: curSum, tone: "found" },
      ...extra,
    ];

    steps.push(
      out(
        at("B = int(n ** 0.5) + 1"),
        `Block size B = ${B}`,
        `n = ${n} → B = int(√${n}) + 1 = ${B}. Queries whose left endpoint falls in the same block of ${B} positions will be processed together. We have ${qcount} quer${qcount === 1 ? "y" : "ies"}.`,
        bars(arr, "idle", [], { caption: `array of ${n} values` }),
        [{ label: "n", value: n }, { label: "B", value: B, tone: "compare" }, { label: "queries", value: qcount }]
      )
    );
    steps.push(
      out(
        at("order = sorted(range(len(queries)),"),
        "Sort the queries into Mo order",
        `Queries: ${queries.map((q, i) => `${qname(i)}=[${q[0]},${q[1]}]`).join(", ")}. Blocks: ${queries.map((q, i) => `${qname(i)}→${Math.floor(q[0] / B)}`).join(", ")}. Mo order is ${orderText}: l//B ascending, r ascending in even blocks and descending in odd blocks.`,
        bars(arr, "idle", [], { caption: `Mo order: ${orderText}` }),
        [{ label: "B", value: B }, { label: "order", value: orderText, tone: "special" }]
      )
    );
    steps.push(
      out(
        at("cur_l, cur_r, cur_sum = 0, -1, 0"),
        "An empty window and zero running sum",
        "cur_l = 0, cur_r = −1 means the window contains nothing. cur_sum = 0. Moving pointers by one changes the sum by exactly one element — that is the invariant Mo's algorithm maintains.",
        bars(arr, "idle", [], { caption: "empty window · sum = 0" }),
        [],
        undefined
      )
    );

    for (const qi of order) {
      const [l, r] = queries[qi];
      steps.push(
        out(
          at("l, r = queries[qi]"),
          `Move to ${qname(qi)} = [${l}, ${r}]`,
          `Current window is [${curL}, ${curR}]. Expand and shrink the ends one step at a time until they equal [${l}, ${r}]; no element is ever added or removed twice in the same direction during a move.`,
          view({}, [{ label: "target l", index: l, tone: "compare" }, { label: "target r", index: r, tone: "special" }], `target ${qname(qi)} = [${l}, ${r}]`),
          vars([{ label: "target", value: `[${l}, ${r}]`, tone: "special" }])
        )
      );
      while (curL > l) {
        const idx = curL - 1;
        curL = idx;
        curSum += arr[idx];
        steps.push(
          out(
            at("cur_sum += arr[cur_l]"),
            `Expand left: include arr[${idx}] = ${arr[idx]}`,
            `cur_l decreases to ${curL}; cur_sum += ${arr[idx]} → ${curSum}. One new element on the left.`,
            view({ [idx]: "active" }, [], `expand left · sum = ${curSum}`),
            vars()
          )
        );
      }
      while (curR < r) {
        curR += 1;
        const idx = curR;
        curSum += arr[idx];
        steps.push(
          out(
            at("cur_sum += arr[cur_r]"),
            `Expand right: include arr[${idx}] = ${arr[idx]}`,
            `cur_r increases to ${curR}; cur_sum += ${arr[idx]} → ${curSum}.`,
            view({ [idx]: "active" }, [], `expand right · sum = ${curSum}`),
            vars()
          )
        );
      }
      while (curL < l) {
        const idx = curL;
        curSum -= arr[idx];
        curL += 1;
        steps.push(
          out(
            at("cur_sum -= arr[cur_l]"),
            `Shrink left: remove arr[${idx}] = ${arr[idx]}`,
            `cur_l increases to ${curL}; cur_sum -= ${arr[idx]} → ${curSum}.`,
            view({ [idx]: "bad" }, [], `shrink left · sum = ${curSum}`),
            vars()
          )
        );
      }
      while (curR > r) {
        const idx = curR;
        curSum -= arr[idx];
        curR -= 1;
        steps.push(
          out(
            at("cur_sum -= arr[cur_r]"),
            `Shrink right: remove arr[${idx}] = ${arr[idx]}`,
            `cur_r decreases to ${curR}; cur_sum -= ${arr[idx]} → ${curSum}.`,
            view({ [idx]: "bad" }, [], `shrink right · sum = ${curSum}`),
            vars()
          )
        );
      }
      ans[qi] = curSum;
      steps.push(
        out(
          at("ans[qi] = cur_sum"),
          `${qname(qi)} = ${curSum}`,
          `The window now equals [${l}, ${r}]. Record ans[${qi}] = ${curSum}; queries are stored at their original indices so the output order is preserved.`,
          view({}, [], `answered ${qname(qi)} · window [${curL}, ${curR}]`),
          vars()
        )
      );
    }

    steps.push(
      out(
        at("return ans"),
        "All range sums answered",
        `Original order results: ${ans.map((v, i) => `${qname(i)}=${v}`).join(", ")}. The work depended on pointer movement in Mo order (${orderText}), not on q separate scans.`,
        bars(arr, "idle", [], { caption: `ans = ${numsText(ans)}` }),
        [{ label: "answers", value: numsText(ans), tone: "found" }, { label: "queries", value: qcount }, { label: "B", value: B }],
        numsText(ans)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A06 — Bitmask DP                                                   */
/* ================================================================== */

const bitmaskDp = defineLesson(
  {
    id: "bitmask-dp",
    title: "Bitmask DP",
    level: "Advanced",
    group: "Dynamic programming",
    blurb:
      "When n is small (roughly n ≤ 20), a subset can be represented by an n-bit integer. Bitmask DP keeps one state per subset and transitions by adding one unused element — here, assigning one job to each person at minimum total cost.",
    problem: "Minimum-cost assignment with subset DP",
    time: "O(n² · 2ⁿ)",
    space: "O(2ⁿ)",
    pattern: "Subset DP · mask as state",
    input: {
      default: "4 2 5 / 3 6 1 / 7 2 4",
      hint: "cost matrix, rows separated by '/', square 2–4. Entry [i][j] = cost of person i doing job j. Up to 4×4.",
    },
    points: [
      "mask records which jobs are already assigned; popcount(mask) is the number of people already placed, so the next person is i = popcount(mask).",
      "dp[mask] = minimum cost to assign the first popcount(mask) people to exactly the jobs in mask.",
      "From mask, try every job not set and relax dp[mask | (1 << job)].",
    ],
    pitfall: "Jobs are in the mask, people are implied by popcount. Mixing the two roles makes the transition ambiguous.",
  },
  `
def min_assignment(cost):
    n = len(cost)
    N = 1 << n
    INF = 10 ** 9
    dp = [INF] * N
    dp[0] = 0
    for mask in range(N):
        i = bin(mask).count("1")
        if i == n:
            continue
        for job in range(n):
            if mask & (1 << job):
                continue
            nxt = mask | (1 << job)
            dp[nxt] = min(dp[nxt], dp[mask] + cost[i][job])
    return dp[N - 1]
`,
  (input, at) => {
    const cost = parseGridRows(input, "cost matrix");
    const n = cost.length;
    if (n < 2 || n > 4) throw new Error("Give a square cost matrix with n between 2 and 4 (rows separated by '/').");
    if (cost.some((row) => row.length !== n)) throw new Error("The cost matrix must be square: one column per person.");
    if (cost.some((row) => row.some((x) => !Number.isInteger(x) || x < 0 || x > 999))) throw new Error("Costs must be whole numbers from 0 to 999.");
    const N = 1 << n;
    const INF = 1_000_000_000;
    const dp = Array<number>(N).fill(INF);
    const steps: TraceStep[] = [];
    const computed = new Set<number>();
    let maxCost = 1;
    for (const row of cost) for (const x of row) maxCost = Math.max(maxCost, x);
    const denom = Math.max(1, n * maxCost);
    const keys = Array.from({ length: N }, (_, m) => m.toString(2).padStart(n, "0"));
    const hOf = (mask: number) => (dp[mask] === INF ? 0.1 : 0.24 + 0.62 * Math.min(1, dp[mask] / denom));

    const view = (over: Record<number, Tone> = {}, caption?: string) =>
      arrayScene(
        Array.from({ length: N }, (_, mask) => ({
          value: dp[mask] === INF ? "∞" : dp[mask],
          tone: over[mask] ?? (computed.has(mask) ? "good" : "idle"),
          h: hOf(mask),
          key: keys[mask],
        })),
        [],
        { caption: caption ?? "mask = set of jobs already assigned · value = min cost" }
      );
    const vars = (extra: VarItem[] = []): VarItem[] => [{ label: "n", value: n }, ...extra];

    steps.push(
      out(
        at("N = 1 << n"),
        `${2 ** n} subsets, one per mask`,
        `n = ${n} → N = 2^${n} = ${N}. Mask bits are jobs: bit j is 1 if job j is already taken. dp[mask] is the cheapest way to assign the first popcount(mask) people to exactly those jobs.`,
        view({}, "dp[0…2ⁿ−1] — no job assigned yet except mask 0"),
        vars([{ label: "N", value: N }])
      )
    );
    dp[0] = 0;
    steps.push(
      out(
        at("dp[0] = 0"),
        "The empty assignment costs 0",
        "Only mask 000…0 is reachable so far. Every other state is ∞ until a transition fills it. From mask 0, person 0 will choose one job j at cost[0][j].",
        view({ 0: "found" }, "base case dp[0] = 0"),
        vars([{ label: "dp[0]", value: 0, tone: "found" }])
      )
    );

    for (let mask = 0; mask < N; mask++) {
      const i = popcount(mask);
      if (i === n) {
        computed.add(mask);
        steps.push(
          out(
            at("if i == n:"),
            `${keys[mask]}: all ${n} people assigned`,
            `popcount(mask) = ${n}, so every person already has a job and no free job remains. No transitions are needed from the full mask.`,
            view({ [mask]: "good" }, "full mask — check its value"),
            vars([{ label: "mask", value: keys[mask], tone: "good" }, { label: "person i", value: "—" }, { label: "dp[mask]", value: dp[mask], tone: "found" }])
          )
        );
        continue;
      }
      steps.push(
        out(
          at("i = bin(mask).count(\"1\")"),
          `State ${keys[mask]}: person ${i} chooses a job`,
          `dp[${keys[mask]}] = ${dp[mask] === INF ? "∞" : dp[mask]}. popcount(mask) = ${i}, so person ${i} assigns the next job. Try each unassigned job j and relax the mask with bit j set.`,
          view({ [mask]: "active" }, `mask ${keys[mask]} · person ${i}`),
          vars([{ label: "mask", value: keys[mask], tone: "active" }, { label: "person i", value: i, tone: "active" }, { label: "dp[mask]", value: dp[mask] }])
        )
      );
      for (let job = 0; job < n; job++) {
        if (mask & (1 << job)) continue;
        const nxt = mask | (1 << job);
        const cand = dp[mask] + cost[i][job];
        const old = dp[nxt];
        const improved = cand < old;
        if (improved) dp[nxt] = cand;
        steps.push(
          out(
            at("dp[nxt] = min(dp[nxt], dp[mask] + cost[i][job])"),
            `Person ${i} → job ${job}: candidate ${cand}`,
            `nxt = ${keys[mask]} | bit ${job} = ${keys[nxt]}. Candidate = dp[mask] + cost[${i}][${job}] = ${dp[mask]} + ${cost[i][job]} = ${cand}. Previous dp[nxt] = ${old === INF ? "∞" : old}. ${improved ? `Take the smaller: dp[${keys[nxt]}] becomes ${cand}.` : `Not smaller, keep ${old}.`}`,
            view({ [mask]: "compare", [nxt]: improved ? "found" : "compare" }, `add job ${job} → mask ${keys[nxt]}`),
            vars([{ label: "job", value: job, tone: "compare" }, { label: "candidate", value: cand, tone: improved ? "found" : "muted" }, { label: "dp[nxt]", value: dp[nxt] }])
          )
        );
      }
      computed.add(mask);
    }

    const answer = dp[N - 1];
    const finalTones: Record<number, Tone> = {};
    for (let m = 0; m < N; m++) finalTones[m] = m === N - 1 ? "found" : dp[m] === INF ? "muted" : "idle";
    steps.push(
      out(
        at("return dp[N - 1]"),
        `Minimum assignment cost = ${answer}`,
        `Mask ${keys[N - 1]} has all n bits set, so every person has a distinct job. dp[${keys[N - 1]}] = ${answer}. There are ${N} states and at most ${n} · 2^${n - 1} = ${n * 2 ** (n - 1)} transitions, far fewer than enumerating ${n}! permutations.`,
        view(finalTones, `full mask ${keys[N - 1]} → ${answer}`),
        [{ label: "answer", value: answer, tone: "found" }, { label: "states", value: N }, { label: "transitions", value: n * 2 ** (n - 1) }],
        String(answer)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A07 — Segment Tree                                                 */
/* ================================================================== */

interface SegNode {
  idx: number;
  l: number;
  r: number;
  depth: number;
  left: number;
  right: number;
  x: number;
  y: number;
}

const segmentTree = defineLesson(
  {
    id: "segment-tree",
    title: "Segment Tree",
    level: "Advanced",
    group: "Trees · range queries",
    blurb:
      "Each node covers an interval of the array and stores the sum of that interval. A range query walks only O(log n) nodes, taking whole stored sums for fully covered intervals and dropping disjoint ones.",
    problem: "Range sum query on a segment tree",
    time: "O(n) build · O(log n) query",
    space: "O(n)",
    pattern: "Divide & conquer over intervals",
    input: {
      default: "5, 2, 8, 1, 9, 3 | 1 4",
      hint: "array | l r with 0-based inclusive indices and l ≤ r. 2–8 integers.",
    },
    points: [
      "The root covers [0, n−1]; each internal node [l, r] splits at mid = (l + r) // 2 into [l, mid] and [mid+1, r].",
      "A node fully inside the query contributes its stored sum immediately.",
      "A node completely outside the query returns 0; only partially overlapping nodes recurse.",
    ],
    pitfall: "Do not forget the disjoint check before the covered check: otherwise a node whose range is only partly inside the query would return its whole sum.",
  },
  `
def build(tree, idx, l, r):
    if l == r:
        tree[idx] = arr[l]
        return
    mid = (l + r) // 2
    build(tree, 2 * idx, l, mid)
    build(tree, 2 * idx + 1, mid + 1, r)
    tree[idx] = tree[2 * idx] + tree[2 * idx + 1]

def range_sum(tree, idx, l, r, ql, qr):
    if qr < l or r < ql:
        return 0
    if ql <= l and r <= qr:
        return tree[idx]
    mid = (l + r) // 2
    return (range_sum(tree, 2 * idx, l, mid, ql, qr)
            + range_sum(tree, 2 * idx + 1, mid + 1, r, ql, qr))

tree = [0] * (4 * n)
build(tree, 1, 0, n - 1)
answer = range_sum(tree, 1, 0, n - 1, ql, qr)
print(answer)
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: array | ql qr.");
    const arr = parseInts(p[0], "array");
    const q = parseInts(p[1], "query");
    if (q.length !== 2) throw new Error("Put two inclusive indices ql qr after the '|'.");
    const [ql, qr] = q;
    const n = arr.length;
    if (n < 2 || n > 8) throw new Error("Keep the array between 2 and 8 values so the binary tree stays readable.");
    if (!Number.isInteger(ql) || !Number.isInteger(qr) || ql < 0 || qr >= n || ql > qr) throw new Error(`Query indices must satisfy 0 ≤ ql ≤ qr < ${n}.`);

    const nodes: SegNode[] = [];
    const byIdx = new Map<number, SegNode>();
    let maxDepth = 0;
    const make = (idx: number, l: number, r: number, depth: number) => {
      const nd: SegNode = { idx, l, r, depth, left: -1, right: -1, x: 0, y: 0 };
      byIdx.set(idx, nd);
      nodes.push(nd);
      maxDepth = Math.max(maxDepth, depth);
      if (l < r) {
        const mid = Math.floor((l + r) / 2);
        make(2 * idx, l, mid, depth + 1);
        make(2 * idx + 1, mid + 1, r, depth + 1);
        nd.left = 2 * idx;
        nd.right = 2 * idx + 1;
      }
    };
    make(1, 0, n - 1, 0);
    const xSpan = 540;
    const ySpan = 250;
    for (const nd of nodes) {
      nd.x = ((nd.l + nd.r) / 2 - (n - 1) / 2) * (xSpan / Math.max(1, n - 1));
      nd.y = (nd.depth - maxDepth / 2) * (ySpan / Math.max(1, maxDepth));
    }
    const built = new Set<number>();
    const sums: Record<number, number> = {};
    const visitedAll = new Set<number>();
    const covered = new Set<number>();
    const disjoint = new Set<number>();
    const partial = new Set<number>();
    const steps: TraceStep[] = [];
    const fmtSum = (v: number) => fmt(v);

    const baseEdges = () =>
      nodes.flatMap((nd) =>
        nd.left === -1
          ? []
          : [
              { parent: nd.idx, child: nd.left },
              { parent: nd.idx, child: nd.right },
            ]
      );
    const edges = baseEdges();

    const view = (mode: "build" | "query", over: Record<number, Tone>, caption?: string) =>
      networkScene({
        nodes: nodes.map((nd) => {
          let tone: Tone = "idle";
          if (over[nd.idx]) tone = over[nd.idx] as Tone;
          else if (mode === "build") tone = built.has(nd.idx) ? "good" : "muted";
          else if (covered.has(nd.idx)) tone = "found";
          else if (disjoint.has(nd.idx)) tone = "muted";
          else if (partial.has(nd.idx)) tone = "path";
          return {
            id: nd.idx,
            label: built.has(nd.idx) ? fmtSum(sums[nd.idx] ?? 0) : "?",
            tag: `${nd.l}–${nd.r}`,
            x: nd.x,
            y: nd.y,
            tone,
          };
        }),
        edges: edges.map((e) => ({
          from: e.parent,
          to: e.child,
          directed: true,
          tone: mode === "query" && visitedAll.has(e.parent) && visitedAll.has(e.child) ? ("path" as Tone) : ("idle" as Tone),
        })),
        caption: caption ?? "each node stores the sum of its interval [l, r]",
      });
    const vars = (extra: VarItem[] = []): VarItem[] => [...extra];

    steps.push(
      out(
        at("tree = [0] * (4 * n)"),
        "Reserve the tree",
        `A segment tree for ${n} values has about 2n − 1 = ${2 * n - 1} nodes. All start as “?” because no node has a stored sum yet. Each node is labelled with the interval it covers.`,
        view("build", {}, "under construction · ? = not built yet"),
        vars([{ label: "n", value: n }, { label: "query", value: `[${ql}, ${qr}]`, tone: "special" }])
      )
    );

    const buildTr = (idx: number, l: number, r: number) => {
      if (l === r) {
        sums[idx] = arr[l];
        built.add(idx);
        steps.push(
          out(
            at("tree[idx] = arr[l]"),
            `Leaf [${l}, ${l}] = ${fmt(arr[l])}`,
            `The leaf for index ${l} stores arr[${l}] directly.`,
            view("build", { [idx]: "active" }, `leaf [${l}, ${l}]`),
            vars([{ label: "node", value: `[${l}, ${l}]`, tone: "active" }, { label: "sum", value: arr[l], tone: "found" }])
          )
        );
        return;
      }
      const mid = Math.floor((l + r) / 2);
      steps.push(
        out(
          at("mid = (l + r) // 2", 1),
          `Split [${l}, ${r}] at ${mid}`,
          `This node covers [${l}, ${r}]. Its children will cover [${l}, ${mid}] and [${mid + 1}, ${r}]. Build the left subtree first, then the right, then combine.`,
          view("build", { [idx]: "compare" }, `visit internal node [${l}, ${r}]`),
          vars([{ label: "interval", value: `[${l}, ${r}]`, tone: "compare" }, { label: "mid", value: mid }])
        )
      );
      buildTr(idx * 2, l, mid);
      buildTr(idx * 2 + 1, mid + 1, r);
      sums[idx] = (sums[idx * 2] ?? 0) + (sums[idx * 2 + 1] ?? 0);
      built.add(idx);
      steps.push(
        out(
          at("tree[idx] = tree[2 * idx] + tree[2 * idx + 1]"),
          `Combine children of [${l}, ${r}]`,
          `Left sum + right sum = ${fmt(sums[idx * 2] ?? 0)} + ${fmt(sums[idx * 2 + 1] ?? 0)} = ${fmt(sums[idx])}. Node [${l}, ${r}] now stores the sum of its whole interval.`,
          view("build", { [idx]: "active" }, `node [${l}, ${r}] = ${fmt(sums[idx])}`),
          vars([{ label: "interval", value: `[${l}, ${r}]`, tone: "active" }, { label: "sum", value: sums[idx], tone: "found" }])
        )
      );
    };
    buildTr(1, 0, n - 1);

    let total = 0;
    const qOver = (extra: Record<number, Tone> = {}): Record<number, Tone> => {
      const o: Record<number, Tone> = { ...extra };
      visitedAll.forEach((idx) => {
        if (covered.has(idx)) o[idx] = "found";
        else if (disjoint.has(idx)) o[idx] = "muted";
        else if (partial.has(idx)) o[idx] = "path";
      });
      return o;
    };
    const qry = (idx: number, l: number, r: number): number => {
      if (qr < l || r < ql) {
        disjoint.add(idx);
        visitedAll.add(idx);
        steps.push(
          out(
            at("return 0"),
            `Skip disjoint node [${l}, ${r}]`,
            `[${l}, ${r}] has no overlap with the query [${ql}, ${qr}], so this branch contributes 0.`,
            view("query", qOver({ [idx]: "muted" }), "disjoint → 0"),
            vars([{ label: "node", value: `[${l}, ${r}]`, tone: "muted" }, { label: "contrib", value: 0 }])
          )
        );
        return 0;
      }
      if (ql <= l && r <= qr) {
        covered.add(idx);
        visitedAll.add(idx);
        const add = sums[idx] ?? 0;
        total += add;
        steps.push(
          out(
            at("return tree[idx]"),
            `Take node [${l}, ${r}] whole`,
            `[${l}, ${r}] lies fully inside [${ql}, ${qr}]. Use its stored sum ${fmt(add)} immediately; no need to descend. Running total = ${total}.`,
            view("query", qOver({ [idx]: "found" }), "fully covered → use stored sum"),
            vars([{ label: "node", value: `[${l}, ${r}]`, tone: "found" }, { label: "stored sum", value: add, tone: "found" }, { label: "total", value: total }])
          )
        );
        return add;
      }
      partial.add(idx);
      visitedAll.add(idx);
      const mid = Math.floor((l + r) / 2);
      steps.push(
        out(
          at("mid = (l + r) // 2", 2),
          `Partial overlap at [${l}, ${r}] → split`,
          `The query covers only part of [${l}, ${r}], so descend into both children [${l}, ${mid}] and [${mid + 1}, ${r}] and add their returned values.`,
          view("query", qOver({ [idx]: "active" }), "partially overlapping → recurse"),
          vars([{ label: "node", value: `[${l}, ${r}]`, tone: "compare" }, { label: "mid", value: mid }])
        )
      );
      return qry(idx * 2, l, mid) + qry(idx * 2 + 1, mid + 1, r);
    };
    const qsum = qry(1, 0, n - 1);

    steps.push(
      out(
        at("print(answer)"),
        `Range sum [${ql}, ${qr}] = ${qsum}`,
        `The query touched ${visitedAll.size} nodes: fully covered nodes contributed their sums, partially overlapping nodes recursed, disjoint nodes returned 0. Total = ${fmt(qsum)} in O(log n) node visits.`,
        view("query", qOver(), `query [${ql}, ${qr}] = ${fmt(qsum)}`),
        [{ label: "ql…qr", value: `[${ql}, ${qr}]`, tone: "special" }, { label: "answer", value: qsum, tone: "found" }, { label: "nodes touched", value: visitedAll.size }],
        String(qsum)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A08 — Fenwick Tree                                                 */
/* ================================================================== */

const fenwickTree = defineLesson(
  {
    id: "fenwick-tree",
    title: "Fenwick Tree",
    level: "Advanced",
    group: "Trees · prefix queries",
    blurb:
      "A Fenwick tree (Binary Indexed Tree) stores sums over carefully sized blocks. Update index i by climbing i += i & −i; query a prefix by climbing down x −= x & −x. Both operations touch only O(log n) cells and the whole structure is one flat array.",
    problem: "Prefix sums with a Binary Indexed Tree",
    time: "O(log n) per update/query",
    space: "O(n)",
    pattern: "lowbit jumps",
    input: {
      default: "3, 2, -1, 6, 5, 4, 7, 2 | 6",
      hint: "array | k. 2–10 integers; k is the number of prefix elements, 0 ≤ k ≤ n.",
    },
    points: [
      "lowbit(i) = i & −i is the largest power of two dividing i.",
      "bit[i] covers the block (i − lowbit(i), i]. Climbing i += lowbit(i) visits every block that contains position i.",
      "Prefix query walks x −= lowbit(x), peeling off disjoint blocks that together cover arr[0…x).",
    ],
    pitfall: "Fenwick indexing is 1-based. Bit 0 is unused; the update climb uses i + lowbit(i), while the query uses x − lowbit(x).",
  },
  `
def fenwick_prefix(arr, k):
    n = len(arr)
    bit = [0] * (n + 1)
    for i in range(1, n + 1):
        j = i
        while j <= n:
            bit[j] += arr[i - 1]
            j += j & -j
    total = 0
    x = k
    while x > 0:
        total += bit[x]
        x -= x & -x
    return total
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: array | k.");
    const arr = parseInts(p[0], "array");
    const kList = parseInts(p[1], "k");
    if (kList.length !== 1) throw new Error("Put one prefix length k after the '|'.");
    const k = kList[0];
    const n = arr.length;
    if (n < 2 || n > 10) throw new Error("Keep the array between 2 and 10 values.");
    if (!Number.isInteger(k) || k < 0 || k > n) throw new Error(`k must be an integer with 0 ≤ k ≤ ${n}.`);

    const bit = Array<number>(n + 1).fill(0);
    const parent = Array<number>(n + 1).fill(0);
    const children: Record<number, number[]> = {};
    for (let i = 0; i <= n; i++) children[i] = [];
    for (let i = 1; i <= n; i++) {
      const par = i + lowbit(i) <= n ? i + lowbit(i) : 0;
      parent[i] = par;
      children[par].push(i);
    }
    const pos = layoutIdxTree(children, 0, { xSpan: 470, ySpan: 235 });
    const baseEdges: { from: number; to: number }[] = [];
    for (let i = 1; i <= n; i++) if (parent[i] !== 0) baseEdges.push({ from: i, to: parent[i] });
    const steps: TraceStep[] = [];
    const chainEdgeSet = (chain: number[]) => {
      const s = new Set<string>();
      for (let c = 1; c < chain.length; c++) {
        if (parent[chain[c - 1]] === chain[c]) s.add(`${chain[c - 1]}-${chain[c]}`);
      }
      return s;
    };
    const view = (over: Record<number, Tone> = {}, pathEdges: Set<string> = new Set(), caption?: string) =>
      networkScene({
        nodes: Array.from({ length: n }, (_, j) => {
          const i = j + 1;
          const q = pos.get(i)!;
          return { id: i, label: fmt(bit[i]), tag: String(i), x: q.x, y: q.y, tone: over[i] ?? "idle" };
        }),
        edges: baseEdges.map((e) => ({ from: e.from, to: e.to, directed: true, tone: pathEdges.has(`${e.from}-${e.to}`) ? ("path" as Tone) : ("idle" as Tone) })),
        caption: caption ?? "tags = indices · edges climb i → i + lowbit(i) when ≤ n",
      });
    const intro: VarItem[] = [{ label: "n", value: n }, { label: "k", value: k, tone: "special" }];

    steps.push(
      out(
        at("bit = [0] * (n + 1)"),
        "An array with a hidden tree",
        `bit[1…${n}] all start at 0. The edges in the 3D tree show the update links: i → i + lowbit(i) whenever that is ≤ ${n}. Index 0 is unused.`,
        view({}, new Set(), "BIT before any inserts"),
        intro
      )
    );

    for (let i = 1; i <= n; i++) {
      const x = arr[i - 1];
      steps.push(
        out(
          at("j = i"),
          `Insert arr[${i - 1}] = ${fmt(x)} starting at index ${i}`,
          `Every Fenwick cell that covers position ${i} is found by repeatedly adding lowbit(j). Start j = ${i}.`,
          view({ [i]: "active" }, new Set(), `update from index ${i}`),
          [{ label: "i", value: i, tone: "active" }, { label: "x", value: x, tone: "compare" }, { label: "j", value: i }]
        )
      );
      let j = i;
      const chain: number[] = [];
      while (j <= n) {
        bit[j] += x;
        chain.push(j);
        const over: Record<number, Tone> = {};
        chain.forEach((c, idx) => (over[c] = idx === chain.length - 1 ? "active" : "good"));
        const nextJ = j + lowbit(j);
        steps.push(
          out(
            at("bit[j] += arr[i - 1]"),
            `bit[${j}] += ${fmt(x)} → ${fmt(bit[j])}`,
            `Cell ${j} covers a block ending at ${j}. After adding x it becomes ${fmt(bit[j])}. ${nextJ <= n ? `Jump to j + lowbit(j) = ${j} + ${lowbit(j)} = ${nextJ}.` : `The next jump would pass n = ${n}, so this update is finished.`}`,
            view(over, chainEdgeSet(chain), `update path: ${chain.join(" → ")}`),
            [
              { label: "i", value: i, tone: "active" },
              { label: "j", value: j, tone: "good" },
              { label: "x", value: x, tone: "compare" },
              { label: "bit[j]", value: bit[j], tone: "found" },
            ]
          )
        );
        j = nextJ;
      }
    }

    let total = 0;
    let x = k;
    steps.push(
      out(
        at("x = k"),
        `Prefix sum of the first ${k} value${k === 1 ? "" : "s"}`,
        `Start x = k = ${k}. ${k === 0 ? "x is already 0, so the query loop will not run and the answer is 0." : "Repeatedly add bit[x], then set x = x − lowbit(x). Each step peels off a disjoint block that ends at the current x."}`,
        view({ ...(x > 0 ? { [x]: "compare" } : {}) }, new Set(), `query starts at x = ${x}`),
        [{ label: "x", value: x, tone: "compare" }, { label: "total", value: 0 }, { label: "k", value: k }]
      )
    );
    const qNodes: number[] = [];
    while (x > 0) {
      total += bit[x];
      qNodes.push(x);
      const over: Record<number, Tone> = {};
      qNodes.forEach((node, idx) => (over[node] = idx === qNodes.length - 1 ? "active" : "found"));
      const nx = x - lowbit(x);
      steps.push(
        out(
          at("total += bit[x]"),
          `Add bit[${x}] = ${fmt(bit[x])} → total ${total}`,
          `bit[${x}] stores the sum of the block (${x} − ${lowbit(x)}, ${x}]. Add it to total. Then x becomes ${x} − ${lowbit(x)} = ${nx}.`,
          view(over, new Set(), `prefix ${k} · blocks ${qNodes.join(" + ")}`),
          [{ label: "x", value: x, tone: "active" }, { label: "bit[x]", value: bit[x], tone: "found" }, { label: "total", value: total, tone: "found" }]
        )
      );
      x = nx;
    }

    const answer = total;
    const finalOver: Record<number, Tone> = {};
    qNodes.forEach((node) => (finalOver[node] = "found"));
    steps.push(
      out(
        at("return total"),
        `Prefix sum = ${answer}`,
        answer === 0 && k === 0
          ? "k = 0 asks for the empty prefix, so the sum is 0 by definition."
          : `The visited cells ${qNodes.join(", ")} cover exactly arr[0…${k - 1}] = [${arr.slice(0, k).join(", ")}]. Their stored sums add to ${answer}. Only O(log n) cells were touched.`,
        view(finalOver, new Set(), `prefix ${k} sum = ${answer}`),
        [{ label: "x", value: x }, { label: "answer", value: answer, tone: "found" }, { label: "cells used", value: qNodes.length }],
        String(answer)
      )
    );
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const advanced2Lessons: Lesson[] = [mosAlgorithm, bitmaskDp, segmentTree, fenwickTree];
