import type { Lesson, Tone, TraceStep, VarItem } from "../types";
import {
  defineLesson,
  gridScene,
  layoutIdxTree,
  lowbit,
  networkScene,
  parseGridRows,
  parseInts,
  parseTree,
  parts,
  rootChildren,
} from "../lib/engine";

const minus = "\u2212";
const fmt = (x: number | string): string => (typeof x === "string" ? x : String(x).replace(/-/g, minus));
const numsText = (a: number[]): string => `[${a.join(", ")}]`;

function out(line: number, title: string, detail: string, scene: TraceStep["scene"], vars?: VarItem[], output?: string): TraceStep {
  return { line, title, detail, scene, vars, output };
}
function treeInput(input: string): { edgesText: string; extra: number[] } {
  const p = parts(input);
  return { edgesText: p[0], extra: p[1] ? parseInts(p[1], "parameters") : [] };
}

/* ================================================================== */
/*  A09 — Tree Rerooting                                               */
/* ================================================================== */

const treeRerooting = defineLesson(
  {
    id: "tree-rerooting",
    title: "Tree Rerooting",
    level: "Advanced",
    group: "Trees · DP",
    blurb:
      "Compute one answer for a tree in O(n), then move the root across every edge in O(1) per edge. Rerooting turns an all-pairs tree problem into a second linear pass — here it sums distances from every node in O(n).",
    problem: "Sum of distances from every node",
    time: "O(n)",
    space: "O(n)",
    pattern: "Two-pass rerooting DP",
    input: {
      default: "0-1, 0-2, 1-3, 1-4, 2-5, 2-6",
      hint: "Tree edges u-v separated by commas or spaces. 2–9 nodes, numbered 0…n−1. Node tags show subtree sizes, then rerooted answers.",
    },
    points: [
      "First pass (post-order): size[u] = number of nodes in u's subtree; down[u] = sum of distances from u to nodes in its subtree.",
      "down[u] = Σ (down[v] + size[v]) over children v — the +size[v] accounts for the edge u–v.",
      "Reroot across u → v: nodes in v's subtree get 1 closer (−size[v]); the other n − size[v] nodes get 1 farther. ans[v] = ans[u] + n − 2·size[v].",
    ],
    pitfall: "The size in the reroot formula is the subtree size with respect to the original root. It does not change when the root moves.",
  },
  `
def reroot_sums(adj):
    n = len(adj)
    parent = [-1] * n
    order = [0]
    for u in order:
        for v in adj[u]:
            if v != parent[u]:
                parent[v] = u
                order.append(v)

    size = [1] * n
    down = [0] * n
    for u in reversed(order):
        for v in adj[u]:
            if parent[v] == u:
                size[u] += size[v]
                down[u] += down[v] + size[v]

    ans = [0] * n
    ans[0] = down[0]
    for u in order:
        for v in adj[u]:
            if parent[v] == u:
                ans[v] = ans[u] + n - 2 * size[v]
    return ans
`,
  (input, at) => {
    const { edgesText } = treeInput(input);
    const { n, adj } = parseTree(edgesText);
    if (n > 9) throw new Error("Keep the tree to 9 nodes or fewer for a clear 3D view.");
    const { order, parent, children } = rootChildren(adj, 0);
    const pos = layoutIdxTree(children, 0, { xSpan: 470, ySpan: 240 });
    const size = Array<number>(n).fill(1);
    const down = Array<number>(n).fill(0);
    const ans = Array<number>(n).fill(0);
    const computed = new Set<number>();
    const ansComputed = new Set<number>();
    const usedEdges = new Set<number>();
    const steps: TraceStep[] = [];
    let phase: "size" | "reroot" = "size";
    const baseEdges: { from: number; to: number; child: number }[] = [];
    for (let v = 1; v < n; v++) baseEdges.push({ from: parent[v], to: v, child: v });

    const view = (
      over: Record<number, Tone> = {},
      opts: { tagAllAns?: boolean; cap?: string; edgeNow?: number | null } = {}
    ) =>
      networkScene({
        nodes: Array.from({ length: n }, (_, u) => {
          const pp = pos.get(u)!;
          let tone: Tone = over[u] ?? "idle";
          if (!over[u] && phase === "size" && computed.has(u)) tone = "good";
          let tag: string | undefined;
          if (opts.tagAllAns) tag = `→${ans[u]}`;
          else if (phase === "reroot" && ansComputed.has(u)) tag = `→${ans[u]}`;
          else if (computed.has(u)) tag = `s${size[u]}`;
          return { id: u, label: String(u), tag, x: pp.x, y: pp.y, tone };
        }),
        edges: baseEdges.map((e) => ({
          from: e.from,
          to: e.to,
          directed: true,
          tone: opts.edgeNow === e.child ? ("compare" as Tone) : usedEdges.has(e.child) ? ("path" as Tone) : ("idle" as Tone),
        })),
        caption: opts.cap ?? "node tag: s = subtree size · → = answer for that root",
      });

    steps.push(
      out(
        at("parent = [-1] * n"),
        `Sum of distances from every node`,
        `The tree has ${n} nodes. First root it at 0 and compute subtree sizes and downward distance sums; then slide the root across every edge.`,
        view({}, { cap: "unrooted tree" }),
        [{ label: "n", value: n }]
      )
    );

    let ord: number[] = [0];
    steps.push(
      out(
        at("order = [0]"),
        "Start the traversal order at root 0",
        "order will be built in BFS-like fashion: every time we see a new child from an already-known node, it is appended. This gives parents before children.",
        view({ 0: "compare" }, { cap: "root 0" }),
        [{ label: "order", value: "0" }]
      )
    );
    for (const v of order.slice(1)) {
      const u = parent[v];
      usedEdges.add(v);
      ord.push(v);
      steps.push(
        out(
          at("order.append(v)"),
          `Discover node ${v} from ${u}`,
          `parent[${v}] = ${u}. Append ${v} to the order; its own children will be discovered later.`,
          view({ [u]: "active", [v]: "compare" }, { cap: `order = ${ord.join(" → ")}`, edgeNow: v }),
          [{ label: "order", value: ord.join(" → "), tone: "found" }, { label: "parent", value: `p[${v}] = ${u}` }]
        )
      );
    }
    steps.push(
      out(
        at("size = [1] * n"),
        "Two arrays for the first pass",
        "size[u] starts at 1 and down[u] at 0. Iterate reversed(order) so every child is processed before its parent.",
        view({}, { cap: "so far: rooted tree only" }),
        [{ label: "order", value: ord.join(" → ") }]
      )
    );

    phase = "size";
    for (const u of [...order].reverse()) {
      size[u] = 1;
      down[u] = 0;
      computed.add(u);
      steps.push(
        out(
          at("for u in reversed(order)"),
          `Fold node ${u}`,
          `Start with size[${u}] = 1 and down[${u}] = 0. Children of ${u}: ${children[u].length ? children[u].join(", ") : "none (leaf)"}.`,
          view({ [u]: "active" }, { cap: `post-order · u = ${u}` }),
          [{ label: "u", value: u, tone: "active" }, { label: "size", value: size[u] }, { label: "down", value: down[u] }]
        )
      );
      for (const v of children[u]) {
        size[u] += size[v];
        steps.push(
          out(
            at("size[u] += size[v]"),
            `size[${u}] += size[${v}] → ${size[u]}`,
            `Child ${v} contributes its whole subtree of ${size[v]} node${size[v] === 1 ? "" : "s"} to size[${u}].`,
            view({ [u]: "active", [v]: "compare" }, { cap: "subtree sizes growing bottom-up" }),
            [{ label: "u", value: u, tone: "active" }, { label: "v", value: v, tone: "compare" }, { label: "size[u]", value: size[u], tone: "found" }]
          )
        );
        down[u] += down[v] + size[v];
        steps.push(
          out(
            at("down[u] += down[v] + size[v]"),
            `down[${u}] += down[${v}] + size[${v}] → ${down[u]}`,
            `Every node in ${v}'s subtree is one more edge away from ${u} than from ${v}, so down[${v}] (${down[v]}) gets +size[${v}] (${size[v]}). down[${u}] = ${down[u]}.`,
            view({ [u]: "active", [v]: "path" }, { cap: "downward distance sums" }),
            [{ label: "u", value: u, tone: "active" }, { label: "size[u]", value: size[u] }, { label: "down[u]", value: down[u], tone: "found" }]
          )
        );
      }
    }

    phase = "reroot";
    ans[0] = down[0];
    ansComputed.add(0);
    steps.push(
      out(
        at("ans[0] = down[0]"),
        `Answer for root 0: ${ans[0]}`,
        `With root 0, the sum of distances from 0 to all nodes is exactly down[0] = ${down[0]}. Now reroot along edges in order so parents are solved before their children.`,
        view({ 0: "found" }, { cap: "rerooting begins at node 0" }),
        [{ label: "ans[0]", value: ans[0], tone: "found" }, { label: "size[0]", value: size[0] }]
      )
    );
    for (const u of order) {
      for (const v of children[u]) {
        ans[v] = ans[u] + n - 2 * size[v];
        ansComputed.add(v);
        steps.push(
          out(
            at("ans[v] = ans[u] + n - 2 * size[v]"),
            `Reroot across ${u} → ${v}: ans[${v}] = ${ans[v]}`,
            `Move the root from ${u} to its child ${v}. The ${size[v]} nodes in ${v}'s subtree get one edge closer (−${size[v]}); the other ${n - size[v]} nodes get one edge farther (+${n - size[v]}). ans[${v}] = ans[${u}] + n − 2·size[${v}] = ${ans[u]} + ${n} − ${2 * size[v]} = ${ans[v]}.`,
            view({ [v]: "active", [u]: "compare" }, { cap: `reroot across edge ${u} → ${v}`, edgeNow: v }),
            [
              { label: "u", value: u, tone: "compare" },
              { label: "v", value: v, tone: "active" },
              { label: "size[v]", value: size[v] },
              { label: "ans[v]", value: ans[v], tone: "found" },
            ]
          )
        );
      }
    }

    steps.push(
      out(
        at("return ans"),
        "Distance sums for every possible root",
        `ans = ${numsText(ans)}. Each of the n−1 reroot steps took O(1), so the second pass is linear — the whole problem is solved in O(n) time and O(n) space.`,
        view({}, { tagAllAns: true, cap: "final answer per root" }),
        [{ label: "answers", value: numsText(ans), tone: "found" }, { label: "n", value: n }],
        numsText(ans)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A10 — 2D Fenwick Tree                                              */
/* ================================================================== */

const fenwick2d = defineLesson(
  {
    id: "fenwick-2d",
    title: "2D Fenwick Tree",
    level: "Advanced",
    group: "Trees · 2D range queries",
    blurb:
      "A 2D Fenwick tree is a Fenwick tree of Fenwick trees. A point update at (r, c) climbs in both dimensions using lowbit jumps, and a prefix query walks both indices down. Both cost O(log R · log C) and the structure is just one (R+1)×(C+1) grid.",
    problem: "2D point add + prefix rectangle sum",
    time: "O(log R · log C) per update/query",
    space: "O(R × C)",
    pattern: "lowbit in both dimensions",
    input: {
      default: "1 2 3 4 / 5 6 7 8 / 9 10 11 12 / 13 14 15 16 | 3 3",
      hint: "matrix rows separated by '/' | x y. 2–4 rows/columns, x and y are 1-based prefix sizes. The 3D grid shows the BIT, not the input matrix.",
    },
    points: [
      "bit[i][j] stores the sum of a block of matrix entries ending at row i and column j.",
      "A point update adds delta to every bit cell reached by i += lowbit(i) and j += lowbit(j), in nested loops.",
      "A prefix query for (x, y) sums bit[i][j] while walking i down and j down with −lowbit.",
    ],
    pitfall: "There are two independent Fenwick loops inside one another: both update directions move upward, both query directions move downward.",
  },
  `
def add(bit, R, C, r, c, delta):
    i = r
    while i <= R:
        j = c
        while j <= C:
            bit[i][j] += delta
            j += j & -j
        i += i & -i

def prefix_sum(bit, x, y):
    total = 0
    i = x
    while i > 0:
        j = y
        while j > 0:
            total += bit[i][j]
            j -= j & -j
        i -= i & -i
    return total

bit = [[0] * (C + 1) for _ in range(R + 1)]
for r in range(1, R + 1):
    for c in range(1, C + 1):
        add(bit, R, C, r, c, mat[r - 1][c - 1])
answer = prefix_sum(bit, x, y)
print(answer)
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: matrix rows (separated by /) | x y.");
    const mat = parseGridRows(p[0], "matrix");
    const R = mat.length;
    const C = mat[0].length;
    if (R < 2 || R > 4 || C < 2 || C > 4) throw new Error("Use a matrix with 2–4 rows and 2–4 columns so the BIT grid stays readable.");
    if (mat.some((row) => row.length !== C)) throw new Error("Every matrix row must have the same number of entries.");
    if (mat.some((row) => row.some((x) => !Number.isInteger(x) || Math.abs(x) > 999))) throw new Error("Use whole matrix entries with absolute value ≤ 999.");
    const q = parseInts(p[1], "x y");
    if (q.length !== 2) throw new Error("Put two prefix sizes x y after the '|'.");
    const [X, Y] = q;
    if (!Number.isInteger(X) || !Number.isInteger(Y) || X < 1 || X > R || Y < 1 || Y > C) throw new Error(`x and y must satisfy 1 ≤ x ≤ ${R} and 1 ≤ y ≤ ${C}.`);
    const bit: number[][] = Array.from({ length: R + 1 }, () => Array<number>(C + 1).fill(0));
    const steps: TraceStep[] = [];
    const rowLabels = Array.from({ length: R + 1 }, (_, i) => String(i));
    const colLabels = Array.from({ length: C + 1 }, (_, j) => String(j));
    const view = (over: Record<string, Tone> = {}, caption?: string) =>
      gridScene({
        rows: R + 1,
        cols: C + 1,
        values: bit.map((row) => row.map((v) => v)),
        tones: bit.map((row, i) => row.map((_, j) => over[`${i},${j}`] ?? (bit[i][j] === 0 ? "muted" : "idle"))),
        rowLabels,
        colLabels,
        caption: caption ?? "2D BIT grid bit[0…R][0…C] · row 0 / column 0 unused",
      });

    steps.push(
      out(
        at("bit = [[0] * (C + 1) for _ in range(R + 1)]"),
        "A Fenwick tree of Fenwick trees",
        `The input is a ${R}×${C} matrix, but the stage shows the BIT grid bit[0…${R}][0…${C}], all zero for now. Row 0 and column 0 stay unused; active cells use 1-based indices.`,
        view({}, "empty 2D BIT"),
        [{ label: "R", value: R }, { label: "C", value: C }, { label: "query (x,y)", value: `(${X}, ${Y})`, tone: "special" }]
      )
    );

    for (let r = 1; r <= R; r++) {
      for (let c = 1; c <= C; c++) {
        const delta = mat[r - 1][c - 1];
        const touched: [number, number][] = [];
        for (let i = r; i <= R; i += lowbit(i)) {
          for (let j = c; j <= C; j += lowbit(j)) {
            bit[i][j] += delta;
            touched.push([i, j]);
          }
        }
        const over: Record<string, Tone> = {};
        touched.forEach(([i, j]) => (over[`${i},${j}`] = "active"));
        steps.push(
          out(
            at("add(bit, R, C, r, c, mat[r - 1][c - 1])"),
            `Add mat[${r - 1}][${c - 1}] = ${fmt(delta)} at (${r}, ${c})`,
            `Point add at (${r}, ${c}). i visits ${(() => { const a: number[] = []; for (let i = r; i <= R; i += lowbit(i)) a.push(i); return a.join(" → "); })()}, and for each, j climbs by lowbits. Touched BIT cells: ${touched.map(([i, j]) => `(${i},${j})`).join(", ")}. Each stores the sum of a rectangular block ending at (i, j).`,
            view(over, `add ${fmt(delta)} at matrix cell (${r}, ${c})`),
            [
              { label: "cell (r,c)", value: `(${r}, ${c})`, tone: "compare" },
              { label: "delta", value: delta, tone: "active" },
              { label: "cells touched", value: touched.length, tone: "found" },
            ]
          )
        );
      }
    }

    let total = 0;
    steps.push(
      out(
        at("total = 0"),
        `Prefix sum of rows 1…${X}, columns 1…${Y}`,
        `Start at (i, j) = (${X}, ${Y}) with total = 0. Like the 1D Fenwick query, each bit cell covers a rectangle; walking down in both dimensions peels off disjoint blocks that tile the prefix rectangle.`,
        view({ [`${X},${Y}`]: "compare" }, `query rectangle rows 1…${X}, cols 1…${Y}`),
        [{ label: "i", value: X, tone: "compare" }, { label: "j", value: Y, tone: "compare" }, { label: "total", value: 0 }]
      )
    );
    const visited: [number, number][] = [];
    let i = X;
    let j = Y;
    while (i > 0) {
      j = Y;
      while (j > 0) {
        total += bit[i][j];
        visited.push([i, j]);
        const over: Record<string, Tone> = {};
        visited.forEach(([vi, vj], k) => (over[`${vi},${vj}`] = k === visited.length - 1 ? "active" : "found"));
        const nextJ = j - lowbit(j);
        steps.push(
          out(
            at("total += bit[i][j]"),
            `Add bit[${i}][${j}] = ${fmt(bit[i][j])} → total ${fmt(total)}`,
            `bit[${i}][${j}] covers a rectangle ending at (${i}, ${j}). Add it to total; then j -= lowbit(j) moves j to ${nextJ}.`,
            view(over, `query (${X},${Y}) · total = ${fmt(total)}`),
            [{ label: "i", value: i, tone: "compare" }, { label: "j", value: j, tone: "compare" }, { label: "bit[i][j]", value: bit[i][j], tone: "found" }, { label: "total", value: total, tone: "found" }]
          )
        );
        j -= lowbit(j);
      }
      i -= lowbit(i);
    }
    const finalOver: Record<string, Tone> = {};
    visited.forEach(([vi, vj]) => (finalOver[`${vi},${vj}`] = "found"));
    steps.push(
      out(
        at("print(answer)"),
        `Prefix sum = ${fmt(total)}`,
        `The ${visited.length} BIT cells ${visited.map(([a, b]) => `(${a},${b})`).join(", ")} cover exactly rows 1…${X} × columns 1…${Y}. Answer = ${fmt(total)} in O(log R · log C).`,
        view(finalOver, `2D prefix answer = ${fmt(total)}`),
        [{ label: "answer", value: total, tone: "found" }, { label: "cells used", value: visited.length }, { label: "prefix", value: `x=1…${X}, y=1…${Y}` }],
        String(total)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A11 — Binary Lifting                                               */
/* ================================================================== */

const binaryLifting = defineLesson(
  {
    id: "binary-lifting",
    title: "Binary Lifting",
    level: "Advanced",
    group: "Trees · ancestors",
    blurb:
      "Store up[j][u], the 2^j-th ancestor of every node u. Any jump of length k is then a sum of at most log n powers of two, and the whole ancestor table is built by doubling: up[j][u] = up[j−1][ up[j−1][u] ].",
    problem: "k-th ancestor query with a jump table",
    time: "O(n log n) build · O(log n) query",
    space: "O(n log n)",
    pattern: "Doubling table",
    input: {
      default: "0-1, 0-2, 1-3, 1-4, 2-5, 2-6 | 3 2",
      hint: "tree edges | v k. Root is 0. Ask for the k-th ancestor of node v; require 0 ≤ k ≤ depth[v]. Up to 9 nodes.",
    },
    points: [
      "Level 0 is just parent[]: a 1-step jump. Level j is two jumps of level j−1.",
      "The grid rows are levels j (jumps of 2^j); columns are nodes u. A dash means there is no such ancestor.",
      "To jump k steps, scan the set bits of k from low to high and apply up[j][v] for each set bit.",
    ],
    pitfall: "A missing ancestor is −1. If up[j−1][u] is −1, do not index the table at −1; leave up[j][u] as −1.",
  },
  `
# parent[] from rooting the tree at 0
def kth_ancestor(parent, n, v, k):
    LOG = n.bit_length()
    up = [[-1] * n for _ in range(LOG)]
    up[0] = parent[:]
    for j in range(1, LOG):
        for u in range(n):
            if up[j - 1][u] != -1:
                up[j][u] = up[j - 1][up[j - 1][u]]
    for j in range(LOG):
        if (k >> j) & 1:
            v = up[j][v]
    return v
`,
  (input, at) => {
    const p = parts(input);
    const { n, adj } = parseTree(p[0]);
    if (n > 9) throw new Error("Keep the tree to 9 nodes or fewer.");
    const ex = p[1] ? parseInts(p[1], "v k") : [];
    if (ex.length !== 2) throw new Error("Add two whole numbers after '|': v k (node v, jump length k).");
    const [v0, k] = ex;
    if (!Number.isInteger(v0) || v0 < 0 || v0 >= n) throw new Error(`v must be a node id from 0 to ${n - 1}.`);
    if (!Number.isInteger(k) || k < 0) throw new Error("k must be a non-negative whole number.");
    const { parent } = rootChildren(adj, 0);
    const depth = Array<number>(n).fill(0);
    // depth by parent chains (parents always appear earlier in BFS order)
    for (let u = 1; u < n; u++) depth[u] = depth[parent[u]] + 1;
    if (k > depth[v0]) throw new Error(`k = ${k} is larger than the depth of node ${v0} (${depth[v0]}), so this animated example would jump past the root. Use 0 ≤ k ≤ ${depth[v0]}.`);
    const LOG = Math.max(1, n.toString(2).length);
    const up: number[][] = Array.from({ length: LOG }, () => Array<number>(n).fill(-1));
    up[0] = [...parent];
    for (let j = 1; j < LOG; j++) for (let u = 0; u < n; u++) {
      const mid = up[j - 1][u];
      up[j][u] = mid === -1 ? -1 : up[j - 1][mid];
    }
    const rowLabels = Array.from({ length: LOG }, (_, j) => `2^${j}`);
    const colLabels = Array.from({ length: n }, (_, u) => String(u));
    const cellVal = (val: number) => (val === -1 ? "–" : val);
    const steps: TraceStep[] = [];
    const used = new Set<string>();
    const revealed = new Set<string>();
    const keyOf = (j: number, u: number) => `${j},${u}`;
    const showUp = (opts: { over?: Record<string, Tone>; caption?: string } = {}) => {
      const values: (string | number)[][] = Array.from({ length: LOG }, (_, j) =>
        Array.from({ length: n }, (_, u) => (revealed.has(keyOf(j, u)) ? cellVal(up[j][u]) : "–"))
      );
      const tones: Tone[][] = Array.from({ length: LOG }, (_, j) =>
        Array.from({ length: n }, (_, u) => {
          const key = keyOf(j, u);
          if (!revealed.has(key)) return "muted";
          if (opts.over?.[key]) return opts.over[key];
          if (used.has(key)) return "found";
          if (up[j][u] === -1) return "muted";
          return "idle";
        })
      );
      return gridScene({ rows: LOG, cols: n, values, tones, rowLabels, colLabels, caption: opts.caption ?? "up[j][u] = 2^j-th ancestor of u" });
    };
    const baseVars = (): VarItem[] => [{ label: "n", value: n }, { label: "LOG", value: LOG }, { label: "v", value: v0, tone: "special" }, { label: "k", value: k, tone: "compare" }];

    steps.push(
      out(
        at("up = [[-1] * n for _ in range(LOG)]"),
        `${LOG} levels for ${n} nodes`,
        `LOG = n.bit_length() = ${n.toString(2).length} for n = ${n}. The grid has ${LOG} rows (jumps 1, 2, 4, …) and ${n} columns (nodes). Every cell starts as “–”: no ancestors are recorded yet.`,
        gridScene({ rows: LOG, cols: n, values: Array.from({ length: LOG }, () => Array.from({ length: n }, () => "–")), tones: "muted", rowLabels, colLabels, caption: "empty jump table" }),
        baseVars()
      )
    );
    for (let u = 0; u < n; u++) revealed.add(keyOf(0, u));
    steps.push(
      out(
        at("up[0] = parent[:]"),
        "Level 0 is parent[]",
        `Row 0 receives the rooted tree's parent array: up[0][u] is the immediate parent of u; the root has −1. Every higher row is built from this one by doubling.`,
        showUp({ over: Object.fromEntries(Array.from({ length: n }, (_, u) => [`0,${u}`, parent[u] === -1 ? "muted" : "good"])), caption: "row 0 filled from parent[]" }),
        baseVars()
      )
    );

    for (let j = 1; j < LOG; j++) {
      for (let u = 0; u < n; u++) {
        const mid = up[j - 1][u];
        if (mid === -1) continue;
        const val = up[j - 1][mid];
        up[j][u] = val;
        revealed.add(keyOf(j, u));
        const over: Record<string, Tone> = { [`${j},${u}`]: "active", [`${j - 1},${u}`]: "compare", [`${j - 1},${mid}`]: "found" };
        steps.push(
          out(
            at("up[j][u] = up[j - 1][up[j - 1][u]]"),
            `Build up[${j}][${u}] = ${val === -1 ? "–" : val}`,
            `First jump 2^${j - 1} from ${u} to ${mid}; from there jump another 2^${j - 1}: up[${j - 1}][${mid}] = ${val === -1 ? "–" : val}. Two halves of size 2^${j - 1} make one jump of size 2^${j}.`,
            showUp({ over, caption: `doubling at level j = ${j}` }),
            [{ label: "j", value: j, tone: "active" }, { label: "u", value: u, tone: "compare" }, { label: "via", value: mid, tone: "found" }, { label: "result", value: val === -1 ? "–" : val, tone: "found" }]
          )
        );
      }
    }

    let cur = v0;
    const jumpVars = (extra: VarItem[] = []): VarItem[] => [{ label: "j", value: extra[0]?.value ?? "—", tone: "compare" }, { label: "bit", value: extra[1]?.value ?? "—" }, { label: "v", value: cur, tone: "special" }, { label: "k", value: k }];
    for (let j = 0; j < LOG; j++) {
      const bit = (k >> j) & 1;
      if (bit) {
        const from = cur;
        cur = up[j][cur];
        used.add(`${j},${from}`);
        const over: Record<string, Tone> = {};
        used.forEach((key) => (over[key] = "found"));
        over[`${j},${from}`] = "active";
        steps.push(
          out(
            at("v = up[j][v]"),
            `Jump 2^${j} steps: ${from} → ${cur}`,
            `Bit ${j} of k = ${k} (${k.toString(2)}) is 1. Apply up[${j}][${from}] = ${cur}. v becomes ${cur}. Remaining jump budget was accumulated implicitly by the bits already applied.`,
            showUp({ over, caption: `jump ${from} → ${cur} via up[${j}]` }),
            [{ label: "j", value: j, tone: "compare" }, { label: "bit", value: bit, tone: "found" }, { label: "v", value: cur, tone: "found" }, { label: "k", value: k }]
          )
        );
      } else {
        steps.push(
          out(
            at("if (k >> j) & 1:"),
            `Bit ${j} of k is 0 — no jump`,
            `k = ${k} has bit ${j} equal to 0. Do not use up[${j}][v]. v stays ${cur}.`,
            showUp({ over: Object.fromEntries([...used].map((key) => [key, "found" as Tone])), caption: `check bit ${j}` }),
            [{ label: "j", value: j, tone: "compare" }, { label: "bit", value: 0, tone: "muted" }, { label: "v", value: cur, tone: "found" }]
          )
        );
      }
    }
    void jumpVars;

    const overFinal: Record<string, Tone> = {};
    used.forEach((key) => (overFinal[key] = "found"));
    steps.push(
      out(
        at("return v"),
        `${k}-th ancestor of ${v0} is ${cur}`,
        `We applied ${used.size} jump${used.size === 1 ? "" : "s"} (the set bits of k = ${k}) to move from node ${v0} up to node ${cur}. Query time: O(log n); table space: O(n log n).`,
        showUp({ over: overFinal, caption: `answer: ancestor after ${k} step${k === 1 ? "" : "s"} = ${cur}` }),
        [{ label: "answer", value: cur, tone: "found" }, { label: "jumps", value: used.size }, { label: "k", value: k }],
        String(cur)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A12 — LCA                                                          */
/* ================================================================== */

const lca = defineLesson(
  {
    id: "lca",
    title: "LCA",
    level: "Advanced",
    group: "Trees · ancestors",
    blurb:
      "Lowest Common Ancestor with binary lifting: first lift the deeper node to the same depth, then lift both nodes together from the highest power down whenever their 2^j ancestors differ. The parent of where they stop is the LCA.",
    problem: "Lowest common ancestor of two nodes",
    time: "O(log n) per query",
    space: "O(n log n)",
    pattern: "Depth alignment + simultaneous lifting",
    input: {
      default: "0-1, 0-2, 1-3, 1-4, 2-5, 2-6 | 3 2",
      hint: "tree edges | u v. Root is 0. Up to 9 nodes; both u and v must exist.",
    },
    points: [
      "Equalize depths so both nodes are on the same level.",
      "If they coincide after alignment, that node is the LCA.",
      "Otherwise jump both upward together from high powers to low only when their ancestors differ. At the end, parent[u] is the LCA.",
    ],
    pitfall: "Jumping when both ancestors are equal would overshoot the LCA. The condition must be up[j][u] != up[j][v].",
  },
  `
def lca(adj, u, v):
    # depth[] and up[][] are precomputed (see Binary Lifting)
    if depth[u] < depth[v]:
        u, v = v, u
    diff = depth[u] - depth[v]
    for j in range(LOG):
        if (diff >> j) & 1:
            u = up[j][u]
    if u == v:
        return u
    for j in range(LOG - 1, -1, -1):
        if up[j][u] != up[j][v]:
            u, v = up[j][u], up[j][v]
    return up[0][u]
`,
  (input, at) => {
    const p = parts(input);
    const { n, adj } = parseTree(p[0]);
    if (n > 9) throw new Error("Keep the tree to 9 nodes or fewer.");
    const ex = p[1] ? parseInts(p[1], "u v") : [];
    if (ex.length !== 2) throw new Error("Add two node ids after '|': u v.");
    let [u0, v0] = ex;
    if ([u0, v0].some((x) => !Number.isInteger(x) || x < 0 || x >= n)) throw new Error(`u and v must be node ids from 0 to ${n - 1}.`);
    const { parent, children } = rootChildren(adj, 0);
    const pos = layoutIdxTree(children, 0, { xSpan: 470, ySpan: 240 });
    const depth = Array<number>(n).fill(0);
    for (let x = 1; x < n; x++) depth[x] = depth[parent[x]] + 1;
    const LOG = Math.max(1, n.toString(2).length);
    const up: number[][] = Array.from({ length: LOG }, () => Array<number>(n).fill(-1));
    up[0] = [...parent];
    for (let j = 1; j < LOG; j++) for (let x = 0; x < n; x++) {
      const mid = up[j - 1][x];
      up[j][x] = mid === -1 ? -1 : up[j - 1][mid];
    }
    const lift = (x: number, j: number): number => (x === -1 || j < 0 || j >= LOG ? -1 : up[j][x]);
    const steps: TraceStep[] = [];
    const baseEdges: { from: number; to: number; child: number }[] = [];
    for (let c = 1; c < n; c++) baseEdges.push({ from: parent[c], to: c, child: c });
    type Jump = { from: number; to: number; label?: string; tone?: Tone };
    const view = (opts: { over?: Record<number, Tone>; jumps?: Jump[]; goodChildren?: Set<number>; caption?: string } = {}) =>
      networkScene({
        nodes: Array.from({ length: n }, (_, x) => {
          const pp = pos.get(x)!;
          return { id: x, label: String(x), tag: `d${depth[x]}`, x: pp.x, y: pp.y, tone: opts.over?.[x] ?? "idle" };
        }),
        edges: [
          ...baseEdges.map((e) => ({
            from: e.from,
            to: e.to,
            directed: true,
            tone: opts.goodChildren?.has(e.child) ? ("path" as Tone) : ("idle" as Tone),
          })),
          ...(opts.jumps ?? [])
            .filter((j) => j.to !== -1)
            .map((j) => ({ from: j.from, to: j.to, directed: true, label: j.label, tone: j.tone ?? ("compare" as Tone) })),
        ],
        caption: opts.caption ?? "node tags = depth · extra edges are 2^j jumps",
      });
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "u", value: u0, tone: "compare" },
      { label: "v", value: v0, tone: "special" },
      ...extra,
    ];

    steps.push(
      out(
        at("if depth[u] < depth[v]"),
        `u = ${u0} (depth ${depth[u0]}), v = ${v0} (depth ${depth[v0]})`,
        `The first job is to put both nodes on the same depth. If u is shallower than v, swap them so u is always the deeper one.`,
        view({ over: { [u0]: "compare", [v0]: "special" }, caption: "start: two nodes at their depths" }),
        vars([{ label: "depth", value: `${depth[u0]} vs ${depth[v0]}` }, { label: "LOG", value: LOG }])
      )
    );
    if (depth[u0] < depth[v0]) {
      [u0, v0] = [v0, u0];
      steps.push(
        out(
          at("u, v = v, u"),
          "Make u the deeper node",
          `Swap: now u = ${u0} (depth ${depth[u0]}) and v = ${v0} (depth ${depth[v0]}).`,
          view({ over: { [u0]: "compare", [v0]: "special" }, caption: "deeper node becomes u" }),
          vars()
        )
      );
    }
    let u = u0;
    let v = v0;
    const diff = depth[u] - depth[v];
    steps.push(
      out(
        at("diff = depth[u] - depth[v]"),
        `Depth difference is ${diff}`,
        diff === 0
          ? "Both nodes are already at the same depth, so no alignment jumps are needed."
          : `Lift u by exactly ${diff} levels using the 1-bits of diff = ${diff.toString(2)}. Set bits of diff tell us which up[] levels to use.`,
        view({ over: { [u]: "compare", [v]: "special" }, caption: `align depths · diff = ${diff}` }),
        [{ label: "u", value: u, tone: "compare" }, { label: "v", value: v, tone: "special" }, { label: "diff", value: diff }]
      )
    );
    for (let j = 0; j < LOG; j++) {
      if ((diff >> j) & 1) {
        const from = u;
        const to = lift(u, j);
        u = to;
        steps.push(
          out(
            at("u = up[j][u]"),
            `Lift u by 2^${j}: ${from} → ${to}`,
            `diff = ${diff} has bit ${j} set. Jump u from ${from} to up[${j}][${from}] = ${to}. Now u is at depth ${depth[u]}, same as v = ${v}.`,
            view({ over: { [u]: "compare", [v]: "special" }, jumps: [{ from, to, label: `2^${j}`, tone: "compare" }], caption: "align u with v" }),
            [{ label: "u", value: u, tone: "compare" }, { label: "v", value: v, tone: "special" }]
          )
        );
      }
    }
    if (u === v) {
      steps.push(
        out(
          at("if u == v"),
          "After alignment, u equals v",
          "After lifting u, both pointers coincide.",
          view({ over: { [u]: "found" }, caption: "aligned" }),
          [{ label: "u", value: u, tone: "found" }, { label: "v", value: v, tone: "found" }]
        )
      );
      const res = u;
      steps.push(
        out(
          at("return u"),
          `LCA = ${res}`,
          `u and v are the same node after depth alignment, so that node is their lowest common ancestor.`,
          view({ over: { [res]: "found" }, caption: `LCA = ${res}` }),
          [{ label: "answer", value: res, tone: "found" }],
          String(res)
        )
      );
      return steps;
    }
    steps.push(
      out(
        at("if u == v"),
        "Same depth, different nodes",
        `u = ${u}, v = ${v}. The LCA is now strictly above both. Try jumps from the largest power 2^(LOG−1) down to 1; only jump when the two ancestors differ.`,
        view({ over: { [u]: "compare", [v]: "special" }, caption: "climb both together" }),
        [{ label: "u", value: u, tone: "compare" }, { label: "v", value: v, tone: "special" }, { label: "LOG", value: LOG }]
      )
    );
    for (let j = LOG - 1; j >= 0; j--) {
      const au = lift(u, j);
      const av = lift(v, j);
      if (au !== av) {
        const oldU = u;
        const oldV = v;
        u = au;
        v = av;
        steps.push(
          out(
            at("u, v = up[j][u], up[j][v]"),
            `Jump both by 2^${j}: u → ${u}, v → ${v}`,
            `Their 2^${j}-ancestors differ (${au} vs ${av}), so the LCA is not below them. Jump both nodes up by 2^${j}: u = ${u}, v = ${v}.`,
            view({
              over: { [u]: "compare", [v]: "special" },
              jumps: [
                { from: oldU, to: au, label: `2^${j}`, tone: "compare" },
                { from: oldV, to: av, label: `2^${j}`, tone: "special" },
              ],
              caption: "ancestors differ → safe to jump both",
            }),
            [{ label: "j", value: j, tone: "compare" }, { label: "u", value: u, tone: "compare" }, { label: "v", value: v, tone: "special" }]
          )
        );
      } else {
        steps.push(
          out(
            at("if up[j][u] != up[j][v]"),
            j === 0 ? `2^0 ancestors match: both ${au}` : `2^${j} ancestors are both ${au === -1 ? "–" : au}`,
            au === -1
              ? `No node has a 2^${j}-ancestor, so both are “–”. Jumping would overshoot above the root, so stay at u = ${u}, v = ${v}.`
              : `Both nodes share the same 2^${j}-ancestor ${au}. Jumping both would overshoot the LCA, so stay at u = ${u}, v = ${v}.`,
            view({
              over: { [u]: "compare", [v]: "special" },
              jumps: [
                { from: u, to: au, label: `2^${j}`, tone: "special" },
                { from: v, to: av, label: `2^${j}`, tone: "special" },
              ],
              caption: "equal ancestors → do not jump",
            }),
            [{ label: "j", value: j, tone: "compare" }, { label: "u", value: u, tone: "compare" }, { label: "v", value: v, tone: "special" }]
          )
        );
      }
    }
    const resLca = lift(u, 0);
    steps.push(
      out(
        at("return up[0][u]"),
        `LCA = ${resLca}`,
        `After the simultaneous climbs, u and v are different children of the same parent: up[0][u] = ${resLca} and up[0][v] = ${lift(v, 0)}. That shared parent is their lowest common ancestor.`,
        view({ over: { [resLca]: "found", [u]: "compare", [v]: "special" }, goodChildren: new Set([u, v]), caption: `LCA = ${resLca}` }),
        [{ label: "answer", value: resLca, tone: "found" }, { label: "u", value: u }, { label: "v", value: v }],
        String(resLca)
      )
    );
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const advanced3Lessons: Lesson[] = [treeRerooting, fenwick2d, binaryLifting, lca];
void minus;
