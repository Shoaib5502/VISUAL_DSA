import type { Lesson, Tone, TraceStep, VarItem } from "../types";
import {
  defineLesson,
  gridScene,
  layoutIdxTree,
  networkScene,
  parseInts,
  parseTree,
  parts,
  rootChildren,
} from "../lib/engine";

const minus = "\u2212";
const fmt = (x: number | string): string => (typeof x === "string" ? x : String(x).replace(/-/g, minus));

function out(line: number, title: string, detail: string, scene: TraceStep["scene"], vars?: VarItem[], output?: string): TraceStep {
  return { line, title, detail, scene, vars, output };
}

/* ================================================================== */
/*  A13 — Euler Tour                                                   */
/* ================================================================== */

const eulerTour = defineLesson(
  {
    id: "euler-tour",
    title: "Euler Tour",
    level: "Advanced",
    group: "Trees · traversal",
    blurb:
      "During DFS, record a node every time you enter it and again every time you return from a child, and stamp tin/tout intervals. The resulting Euler tour is the backbone of LCA→RMQ, subtree queries and offline tree algorithms.",
    problem: "Entry/exit times and the Euler walk of a tree",
    time: "O(n)",
    space: "O(n)",
    pattern: "DFS timestamps + tour",
    input: {
      default: "0-1, 0-2, 1-3, 1-4, 2-5, 2-6",
      hint: "Tree edges separated by commas or spaces, rooted at 0. 2–9 nodes. Node tags show entry–exit intervals.",
    },
    points: [
      "tin[u] is the time of entry; tout[u] is timer−1 at exit, and timer only increases on entry.",
      "The Euler tour of a tree has 2n−1 records: one on each entry plus one parent record after each child returns.",
      "Subtree of u corresponds to the contiguous time interval [tin[u], tout[u]].",
    ],
    pitfall: "Do not decrement timer on exit. tout[u] = timer − 1 gives the last entry time inside u's subtree, not an exit counter.",
  },
  `
def euler_tour(adj, root=0):
    n = len(adj)
    tin = [-1] * n
    tout = [-1] * n
    euler = []
    timer = 0
    def dfs(u, p):
        nonlocal timer
        tin[u] = timer
        timer += 1
        euler.append(u)
        for v in adj[u]:
            if v != p:
                dfs(v, u)
                euler.append(u)
        tout[u] = timer - 1
    dfs(root, -1)
    return tin, tout, euler
`,
  (input, at) => {
    const { n, adj } = parseTree(parts(input)[0]);
    if (n > 9) throw new Error("Keep the tree to 9 nodes or fewer for a clear 3D traversal.");
    const { parent, children } = rootChildren(adj, 0);
    const pos = layoutIdxTree(children, 0, { xSpan: 470, ySpan: 240 });
    const tin = Array<number>(n).fill(-1);
    const tout = Array<number>(n).fill(-1);
    const euler: number[] = [];
    const done = new Set<number>();
    const stack: number[] = [];
    const visitedChildren = new Set<number>();
    let timer = 0;
    const steps: TraceStep[] = [];
    const baseEdges: { from: number; to: number; child: number }[] = [];
    for (let c = 1; c < n; c++) baseEdges.push({ from: parent[c], to: c, child: c });

    const view = (over: Record<number, Tone> = {}, caption?: string) =>
      networkScene({
        nodes: Array.from({ length: n }, (_, u) => {
          const pp = pos.get(u)!;
          let tone: Tone = over[u] ?? "idle";
          if (!over[u]) {
            if (done.has(u)) tone = "good";
            else if (stack[stack.length - 1] === u) tone = "active";
            else if (stack.includes(u)) tone = "path";
          }
          const tag = tin[u] === -1 ? undefined : tout[u] !== -1 ? `${tin[u]}–${tout[u]}` : `in ${tin[u]}`;
          return { id: u, label: String(u), tag, x: pp.x, y: pp.y, tone };
        }),
        edges: baseEdges.map((e) => ({ from: e.from, to: e.to, directed: true, tone: visitedChildren.has(e.child) ? ("path" as Tone) : ("idle" as Tone) })),
        caption: caption ?? "tag in x = entered at time x · a–b = interval [tin, tout]",
      });
    const tourText = () => (euler.length ? euler.join(" · ") : "∅");
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "timer", value: timer, tone: "compare" },
      { label: "euler", value: `[${euler.join(", ")}]`, tone: "found" },
      { label: "tour length", value: euler.length },
      ...extra,
    ];

    steps.push(
      out(
        at("tin = [-1] * n"),
        "Timestamps and tour are empty",
        `timer = 0; tin and tout are −1 for every node, and the Euler list is empty. DFS will record u on entry, explore each child, record u again after each child returns, and stamp tout[u] on exit.`,
        view({}, "ready at timer 0"),
        [{ label: "n", value: n }, { label: "timer", value: 0 }]
      )
    );
    steps.push(
      out(
        at("dfs(root, -1)"),
        "Call dfs(0, -1)",
        "Root 0 has no parent. The highlighted path will be the current recursion stack; teal nodes are finished. The Euler list will end with 2n − 1 = " + (2 * n - 1) + " entries.",
        view({}, "start DFS at root 0"),
        [{ label: "timer", value: 0 }, { label: "target length", value: 2 * n - 1 }]
      )
    );

    const walk = (u: number) => {
      stack.push(u);
      tin[u] = timer;
      timer += 1;
      steps.push(
        out(
          at("tin[u] = timer"),
          `Enter ${u}: tin[${u}] = ${tin[u]}`,
          `Stamp the entry time ${tin[u]} on ${u}, then advance timer to ${timer}. tin values are strictly increasing in DFS order; ${u} will be active until it exits.`,
          view({}, `enter ${u}`),
          vars([{ label: "node u", value: u, tone: "active" }, { label: "tin[u]", value: tin[u], tone: "active" }])
        )
      );
      euler.push(u);
      steps.push(
        out(
          at("euler.append(u)", 1),
          `Append ${u} on entry`,
          `The tour becomes [${euler.join(", ")}]. This first record for ${u} corresponds to its entry.`,
          view({}, `append ${u} (entry)`),
          vars([{ label: "node u", value: u, tone: "active" }]),
          tourText()
        )
      );
      for (const v of children[u]) {
        visitedChildren.add(v);
        walk(v);
        euler.push(u);
        steps.push(
          out(
            at("euler.append(u)", 2),
            `Return to ${u}: append ${u} again`,
            `The subtree ${v} is finished and DFS is back at ${u}. Appending ${u} again records the return through edge ${u}–${v}; this is why the tour has 2n−1 entries.`,
            view({}, `back at ${u}`),
            vars([{ label: "node u", value: u, tone: "active" }]),
            tourText()
          )
        );
      }
      tout[u] = timer - 1;
      done.add(u);
      stack.pop();
      steps.push(
        out(
          at("tout[u] = timer - 1"),
          `Exit ${u}: tout[${u}] = ${tout[u]}`,
          tin[u] === tout[u]
            ? `${u} is a leaf: tin = ${tin[u]} and tout = timer − 1 = ${tout[u]}, so its subtree is the single-entry interval [${tin[u]}, ${tout[u]}].`
            : `timer is ${timer}; tout[${u}] = timer − 1 = ${tout[u]}. The interval [${tin[u]}, ${tout[u]}] contains exactly the entry times of ${u}'s subtree. Pop ${u} and return to its parent.`,
          view({ [u]: "found" }, `leave ${u} · interval [${tin[u]}, ${tout[u]}]`),
          vars([{ label: "node u", value: u, tone: "found" }, { label: "tout[u]", value: tout[u], tone: "found" }]),
          tourText()
        )
      );
    };
    walk(0);

    steps.push(
      out(
        at("return tin, tout, euler"),
        "Euler tour complete",
        `The tour has ${euler.length} = 2·${n} − 1 entries: ${euler.join(" → ")}. Every subtree occupies a contiguous time interval [tin[u], tout[u]], and each edge appears as a descent followed eventually by a return record of its parent.`,
        view({}, "finished tour · node intervals in tags"),
        [
          { label: "node u", value: "—" },
          { label: "timer", value: timer, tone: "good" },
          { label: "tour", value: `[${euler.join(", ")}]`, tone: "found" },
          { label: "euler length", value: euler.length },
        ],
        euler.join(" · ")
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A14 — Sparse Segment Tree                                          */
/* ================================================================== */

interface SparseNode {
  id: number;
  l: number;
  r: number;
  depth: number;
  total: number;
  left: number | null;
  right: number | null;
  x: number;
  y: number;
}

const sparseSegmentTree = defineLesson(
  {
    id: "sparse-segment-tree",
    title: "Sparse Segment Tree",
    level: "Advanced",
    group: "Trees · dynamic structure",
    blurb:
      "A sparse segment tree builds nodes only on the paths you actually touch. Untouched intervals stay implicit with sum 0, so a huge coordinate range costs memory proportional to the number of updates times log n, not to the range size.",
    problem: "Point updates and range sums with lazy node creation",
    time: "O(log n) per update/query",
    space: "O(u log n) for u updates",
    pattern: "Dynamic segment tree",
    input: {
      default: "8 | 2:5; 6:2; 2:3 | 1 7",
      hint: "n | idx:val; idx:val | l r. n is a power of two from 4 to 16; indices are 0-based; l ≤ r.",
    },
    points: [
      "A missing child pointer means the whole interval below it is all zeros — no node is allocated.",
      "update() creates a node only when it is about to descend into a missing branch.",
      "Total nodes after touching a leaf are proportional to the number of distinct visited paths, not to n.",
    ],
    pitfall: "Always treat a None child as total 0 when recomputing a parent, and let query() return 0 for None or disjoint nodes.",
  },
  `
class Node:
    def __init__(self):
        self.left = None
        self.right = None
        self.total = 0

def update(node, l, r, pos, val):
    if node is None:
        node = Node()
    if l == r:
        node.total = val
        return node
    mid = (l + r) // 2
    if pos <= mid:
        node.left = update(node.left, l, mid, pos, val)
    else:
        node.right = update(node.right, mid + 1, r, pos, val)
    node.total = (node.left.total if node.left else 0) + (node.right.total if node.right else 0)
    return node

def query(node, l, r, ql, qr):
    if node is None or qr < l or r < ql:
        return 0
    if ql <= l and r <= qr:
        return node.total
    mid = (l + r) // 2
    return (query(node.left, l, mid, ql, qr)
            + query(node.right, mid + 1, r, ql, qr))

root = None
for pos, val in updates:
    root = update(root, 0, n - 1, pos, val)
answer = query(root, 0, n - 1, L, R)
print(answer)
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 3) throw new Error("Use the form: n | idx:val; idx:val | l r.");
    const nList = parseInts(p[0], "n");
    if (nList.length !== 1) throw new Error("The first field must be a single power-of-two domain size n.");
    const n = nList[0];
    if (!Number.isInteger(n) || n < 4 || n > 16 || (n & (n - 1)) !== 0) throw new Error("Use a power of two for n: 4, 8, or 16.");
    const updateTokens = p[1].split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    if (updateTokens.length < 1 || updateTokens.length > 4) throw new Error("Give 1–4 updates as idx:val, separated by ';' or ','.");
    const updates: { pos: number; val: number }[] = updateTokens.map((tok) => {
      const m = /^(\d+)\s*:\s*(-?\d+)$/.exec(tok);
      if (!m) throw new Error(`Update "${tok}" is not in the form idx:val, e.g. 2:5.`);
      const pos = Number(m[1]);
      const val = Number(m[2]);
      if (pos < 0 || pos >= n) throw new Error(`Update index ${pos} must be between 0 and ${n - 1}.`);
      return { pos, val };
    });
    const qList = parseInts(p[2], "l r");
    if (qList.length !== 2) throw new Error("The last field must be the query range l r.");
    const [L, R] = qList;
    if (!Number.isInteger(L) || !Number.isInteger(R) || L < 0 || R >= n || L > R) throw new Error(`Query range must satisfy 0 ≤ l ≤ r < ${n}.`);

    const maxDepth = Math.log2(n);
    const nodes: SparseNode[] = [];
    let root: number | null = null;
    const steps: TraceStep[] = [];
    const ySpan = 230;
    const xOf = (l: number, r: number) => ((l + r) / 2 - (n - 1) / 2) * (540 / (n - 1));
    const yOf = (depth: number) => (depth - maxDepth / 2) * (ySpan / Math.max(1, maxDepth));
    const g = (x: number, y: number) => ({ x, y });
    void g;
    const makeNode = (l: number, r: number, depth: number, total = 0): number => {
      const id = nodes.length;
      nodes.push({ id, l, r, depth, total, left: null, right: null, x: xOf(l, r), y: yOf(depth) });
      return id;
    };
    const rangeText = (l: number, r: number) => `[${l}, ${r}]`;
    const view = (over: Record<number, Tone> = {}, caption?: string) =>
      networkScene({
        nodes: nodes.map((nd) => ({
          id: nd.id,
          label: fmt(nd.total),
          tag: rangeText(nd.l, nd.r),
          x: nd.x,
          y: nd.y,
          tone: over[nd.id] ?? "idle",
        })),
        edges: nodes.flatMap((nd) =>
          [nd.left, nd.right]
            .filter((x): x is number => x !== null)
            .map((child) => ({
              from: nd.id,
              to: child,
              directed: true,
              tone: (over[nd.id] ? "path" : "idle") as Tone,
            }))
        ),
        caption: caption ?? "only created nodes appear · missing children mean total 0",
      });
    const countOfNodes = () => nodes.length;

    steps.push(
      out(
        at("root = None"),
        "Start with no nodes at all",
        `Domain is [0, ${n - 1}], a power of two. Every interval is implicitly zero; root is None. We will create nodes only when an update walks into them.`,
        view({}, `empty domain [0, ${n - 1}]`),
        [{ label: "n", value: n }, { label: "query", value: `[${L}, ${R}]`, tone: "special" }]
      )
    );

    const updateTr = (nodeId: number | null, l: number, r: number, pos: number, val: number, depth: number, parentId: number | null, side: "L" | "R" | null): number => {
      let id = nodeId;
      if (id === null) {
        id = makeNode(l, r, depth);
        if (parentId === null) root = id;
        else if (side === "L") nodes[parentId].left = id;
        else nodes[parentId].right = id;
        steps.push(
          out(
            at("node = Node()"),
            `Create node for ${rangeText(l, r)}`,
            `This node is missing (None). Allocate it lazily; ${parentId === null ? "it becomes the root" : `attach it as the ${side === "L" ? "left" : "right"} child of its parent`}. Its total starts at 0.`,
            view({ [id]: "active" }, "lazy node creation"),
            [{ label: "range", value: rangeText(l, r), tone: "active" }, { label: "pos", value: pos, tone: "compare" }, { label: "nodes", value: countOfNodes() }]
          )
        );
      }
      const nd = nodes[id];
      if (l === r) {
        nd.total = val;
        steps.push(
          out(
            at("node.total = val"),
            `Leaf ${rangeText(l, r)} ← ${fmt(val)}`,
            `This leaf covers exactly index ${pos}. Overwrite its total with ${fmt(val)}; missing nodes elsewhere stay unimplemented.`,
            view({ [id]: "found" }, "leaf updated"),
            [{ label: "pos", value: pos, tone: "compare" }, { label: "total", value: nd.total, tone: "found" }, { label: "nodes", value: countOfNodes() }]
          )
        );
        return id;
      }
      const mid = Math.floor((l + r) / 2);
      steps.push(
        out(
          at("if pos <= mid:"),
          pos <= mid ? `Go left: ${pos} ≤ ${mid}` : `Go right: ${pos} > ${mid}`,
          `Node ${rangeText(l, r)} splits at ${mid}. ${pos} ≤ ${mid} ? ${pos <= mid ? "yes" : "no"} → recurse into ${pos <= mid ? rangeText(l, mid) : rangeText(mid + 1, r)}. The other child is untouched.`,
          view({ [id]: "compare" }, "descend only into the relevant half"),
          [{ label: "node", value: rangeText(l, r), tone: "compare" }, { label: "pos", value: pos, tone: "active" }]
        )
      );
      if (pos <= mid) nd.left = updateTr(nd.left, l, mid, pos, val, depth + 1, id, "L");
      else nd.right = updateTr(nd.right, mid + 1, r, pos, val, depth + 1, id, "R");
      const lt = nd.left === null ? 0 : nodes[nd.left].total;
      const rt = nd.right === null ? 0 : nodes[nd.right].total;
      nd.total = lt + rt;
      const over: Record<number, Tone> = { [id]: "active" };
      if (nd.left !== null) over[nd.left] = "good";
      if (nd.right !== null) over[nd.right] = "good";
      steps.push(
        out(
          at("node.total = (node.left.total if node.left else 0) + (node.right.total if node.right else 0)"),
          `Recompute ${rangeText(l, r)}: ${fmt(lt)} + ${fmt(rt)} = ${fmt(nd.total)}`,
          `A missing child contributes 0. The recomputed total climbs back up the recursion and will eventually update the root.`,
          view(over, "recompute totals on the way back"),
          [{ label: "range", value: rangeText(l, r), tone: "active" }, { label: "total", value: nd.total, tone: "found" }, { label: "nodes", value: countOfNodes() }]
        )
      );
      return id;
    };

    for (const u of updates) {
      steps.push(
        out(
          at("root = update(root, 0, n - 1, pos, val)"),
          `Update index ${u.pos} to ${fmt(u.val)}`,
          `Call update(root, 0, ${n - 1}, ${u.pos}, ${fmt(u.val)}). Existing nodes on the path are reused; missing ones are created on demand.`,
          view({}, "start of an update"),
          [{ label: "pos", value: u.pos, tone: "compare" }, { label: "val", value: u.val, tone: "active" }, { label: "nodes", value: countOfNodes() }, { label: "root", value: root ?? "None" }]
        )
      );
      root = updateTr(root, 0, n - 1, u.pos, u.val, 0, null, null);
    }

    let answer = 0;
    const queryTone: Record<number, Tone> = {};
    const qview = (extra: Record<number, Tone> = {}, caption?: string) => view({ ...queryTone, ...extra }, caption);
    const queryTr = (nodeId: number | null, l: number, r: number): number => {
      if (nodeId === null) {
        steps.push(
          out(
            at("return 0"),
            `Node for ${rangeText(l, r)} is None → 0`,
            `No node was ever created for ${rangeText(l, r)}, which means every value in that interval is 0. This branch contributes 0.`,
            qview({}, "missing node = all zeros"),
            [{ label: "range", value: rangeText(l, r), tone: "muted" }, { label: "contrib", value: 0 }]
          )
        );
        return 0;
      }
      if (R < l || r < L) {
        queryTone[nodeId] = "muted";
        steps.push(
          out(
            at("return 0"),
            `Skip ${rangeText(l, r)} — disjoint`,
            `${rangeText(l, r)} does not intersect the query [${L}, ${R}], so it contributes 0 without inspecting its children.`,
            qview({ [nodeId]: "muted" }, "disjoint branch"),
            [{ label: "range", value: rangeText(l, r), tone: "muted" }, { label: "contrib", value: 0 }]
          )
        );
        return 0;
      }
      const nd = nodes[nodeId];
      if (L <= l && r <= R) {
        queryTone[nodeId] = "found";
        answer += nd.total;
        steps.push(
          out(
            at("return node.total"),
            `Take ${rangeText(l, r)} whole: ${fmt(nd.total)}`,
            `${rangeText(l, r)} lies fully inside [${L}, ${R}]. Its stored total is ${fmt(nd.total)}; add it without descending. Running total = ${fmt(answer)}.`,
            qview({ [nodeId]: "found" }, "covered node → use stored total"),
            [{ label: "range", value: rangeText(l, r), tone: "found" }, { label: "stored total", value: nd.total, tone: "found" }, { label: "answer", value: answer }]
          )
        );
        return nd.total;
      }
      queryTone[nodeId] = "path";
      const mid = Math.floor((l + r) / 2);
      steps.push(
        out(
          at("return (query(node.left, l, mid, ql, qr)"),
          `Split ${rangeText(l, r)} — partial overlap`,
          `The query only partially overlaps ${rangeText(l, r)}. Descend into both children; a missing child will return 0 and contributes nothing.`,
          qview({ [nodeId]: "active" }, "partial overlap → recurse"),
          [{ label: "range", value: rangeText(l, r), tone: "compare" }, { label: "query", value: `[${L}, ${R}]`, tone: "special" }]
        )
      );
      return queryTr(nd.left, l, mid) + queryTr(nd.right, mid + 1, r);
    };
    const qsum = queryTr(root, 0, n - 1);

    steps.push(
      out(
        at("print(answer)"),
        `Range sum [${L}, ${R}] = ${fmt(qsum)}`,
        `Only nodes that exist are visited; missing regions act as zero. The tree currently has ${countOfNodes()} nodes — proportional to the touch paths of ${updates.length} update${updates.length === 1 ? "" : "s"}, not to the domain size ${n}.`,
        view(queryTone, `sparse query [${L}, ${R}] = ${fmt(qsum)}`),
        [{ label: "answer", value: qsum, tone: "found" }, { label: "nodes alive", value: countOfNodes() }, { label: "updates", value: updates.length }],
        String(qsum)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A16 — Digit DP                                                     */
/* ================================================================== */

const digitDp = defineLesson(
  {
    id: "digit-dp",
    title: "Digit DP",
    level: "Advanced",
    group: "Dynamic programming",
    blurb:
      "Digit DP counts numbers by their digits. Process N from most significant to least significant; every prefix is either still equal to N's prefix (tight) or already smaller (loose). With digit sum as the tracked quantity, each state is a small table cell.",
    problem: "Count numbers in [0, N] with digit sum S",
    time: "O(L × S × 10)",
    space: "O(S)",
    pattern: "Tight / loose digit DP",
    input: {
      default: "245 6",
      hint: "N S with 0 ≤ N ≤ 999 and 0 ≤ S ≤ 8. Counts all integers from 0 to N whose digits add up to S (leading zeros allowed).",
    },
    points: [
      "tight[total] counts prefixes equal to N's prefix; loose[total] counts prefixes already smaller.",
      "From a loose prefix any next digit 0…9 is allowed; from a tight prefix the digit must stay ≤ the current digit of N.",
      "Choosing d < limit makes the prefix loose; choosing d = limit keeps it tight.",
    ],
    pitfall: "Leading zeros are digits too: 007 is just 7, contributes 0 to the digit sum and is counted once. Do not special-case them unless the problem asks for no leading zeros.",
  },
  `
def count_digit_sum(N, S):
    digits = [int(c) for c in str(N)]
    tight = [0] * (S + 1)
    loose = [0] * (S + 1)
    tight[0] = 1
    for pos, limit_digit in enumerate(digits):
        ntight = [0] * (S + 1)
        nloose = [0] * (S + 1)
        for total in range(S + 1):
            if tight[total] == 0 and loose[total] == 0:
                continue
            for d in range(10):
                if total + d > S:
                    break
                nloose[total + d] += loose[total]
                if d < limit_digit:
                    nloose[total + d] += tight[total]
                elif d == limit_digit:
                    ntight[total + d] += tight[total]
        tight, loose = ntight, nloose
    return tight[S] + loose[S]
`,
  (input, at) => {
    const v = parseInts(input, "N and S");
    if (v.length !== 2) throw new Error("Give two whole numbers: N S, for example 245 6.");
    const [N, S] = v;
    if (!Number.isInteger(N) || N < 0 || N > 999) throw new Error("N must be a whole number from 0 to 999.");
    if (!Number.isInteger(S) || S < 0 || S > 8) throw new Error("S must be between 0 and 8 so the DP grid stays compact.");
    const digits = String(N).split("").map(Number);
    const L = digits.length;
    const cols = S + 1;
    const rows = 2 * (L + 1);
    const table: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    const rowLabels = Array.from({ length: rows }, (_, r) => `${r % 2 === 0 ? "L" : "T"}${Math.floor(r / 2)}`);
    const colLabels = Array.from({ length: cols }, (_, c) => String(c));
    let curLoose = Array<number>(cols).fill(0);
    let curTight: number[] = Array.from({ length: cols }, (_, i) => (i === 0 ? 1 : 0));
    table[1][0] = 1;
    const steps: TraceStep[] = [];
    let curPos = 0;
    let limitNow = digits[0];

    const view = (over: Record<string, Tone> = {}, caption?: string) =>
      gridScene({
        rows,
        cols,
        values: table.map((row) => row.map((x) => x)),
        tones: table.map((row, r) => row.map((_, c) => over[`${r},${c}`] ?? (table[r][c] > 0 ? "idle" : "muted"))),
        heights: table.map((row) => row.map((x) => (x > 0 ? 0.08 + 0.3 * Math.min(1, Math.log2(x + 1) / 10) : 0))),
        rowLabels,
        colLabels,
        caption: caption ?? "rows: L = already loose · T = tight to N's prefix · columns: digit sum",
      });
    const sums = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "pos", value: curPos, tone: "active" },
      { label: "limit", value: limitNow, tone: "compare" },
      { label: "tight total", value: sums(curTight) },
      { label: "loose total", value: sums(curLoose), tone: "path" },
      ...extra,
    ];

    steps.push(
      out(
        at("tight[0] = 1"),
        `Count numbers ≤ ${N} with digit sum ${S}`,
        `Digits of N: [${digits.join(", ")}] (${L} digit${L === 1 ? "" : "s"}). Before any digit is processed, tight[0] = 1: the empty prefix matches N's prefix and the digit sum is 0. Row T0 shows that one path; row L0 is empty.`,
        view({ "1,0": "found" }, "T0: tight prefix of length 0, sum 0 = 1"),
        [{ label: "N", value: N }, { label: "S", value: S, tone: "special" }, { label: "digits", value: digits.join(" · ") }]
      )
    );

    for (let pos = 0; pos < L; pos++) {
      curPos = pos;
      limitNow = digits[pos];
      const lim = limitNow;
      steps.push(
        out(
          at("for pos, limit_digit in enumerate(digits)"),
          `Digit ${pos}: limit ${lim}`,
          `Now the prefix length grows to ${pos + 1}. tight (row T${pos}) counts prefixes equal to N[0…${pos}); loose (row L${pos}) counts prefixes already below N. For the next digit d: from tight, d may be 0…${lim}; from loose, d may be 0…9. Any sum above ${S} is ignored.`,
          view({ [`${2 * pos},0`]: "path", [`${2 * pos + 1},0`]: "compare" }, `position ${pos} · current limit = ${lim}`),
          vars()
        )
      );
      const newLoose = Array<number>(cols).fill(0);
      const newTight = Array<number>(cols).fill(0);
      for (let total = 0; total <= S; total++) {
        const lt = curLoose[total];
        const tg = curTight[total];
        if (lt === 0 && tg === 0) continue;
        const over: Record<string, Tone> = {};
        const srcL = `${2 * pos},${total}`;
        const srcT = `${2 * pos + 1},${total}`;
        over[srcL] = lt > 0 ? "path" : "muted";
        over[srcT] = tg > 0 ? "compare" : "muted";
        let looseFromLoose = false;
        let looseFromTight = false;
        let tightFromTight = false;
        for (let d = 0; d <= 9; d++) {
          if (total + d > S) break;
          if (lt > 0) {
            newLoose[total + d] += lt;
            table[2 * (pos + 1)][total + d] += lt;
            over[`${2 * (pos + 1)},${total + d}`] = "active";
            looseFromLoose = true;
          }
          if (tg > 0) {
            if (d < lim) {
              newLoose[total + d] += tg;
              table[2 * (pos + 1)][total + d] += tg;
              over[`${2 * (pos + 1)},${total + d}`] = "active";
              looseFromTight = true;
            } else if (d === lim) {
              newTight[total + d] += tg;
              table[2 * (pos + 1) + 1][total + d] += tg;
              over[`${2 * (pos + 1) + 1},${total + d}`] = "found";
              tightFromTight = true;
            }
          }
        }
        const lineNeedle = looseFromLoose
          ? "nloose[total + d] += loose[total]"
          : looseFromTight
            ? "nloose[total + d] += tight[total]"
            : "ntight[total + d] += tight[total]";
        const partsText: string[] = [];
        if (lt > 0) partsText.push(`loose[${total}] = ${lt}: digits 0…${Math.min(9, S - total)} go to loose'[${total}]…loose'[${S}]`);
        if (tg > 0) partsText.push(`tight[${total}] = ${tg}: digits 0…${Math.min(lim, S - total)} are legal; d < ${lim} becomes loose, d = ${lim} stays tight`);
        steps.push(
          out(
            at(lineNeedle),
            `Distribute prefix sum ${total}${lt > 0 && tg > 0 ? " (loose + tight)" : lt > 0 ? " (loose)" : " (tight)"}`,
            `${partsText.join("; ")}. The newly written cells are highlighted in rows L${pos + 1} and T${pos + 1}; every contribution adds the number of prefixes, not just 1.`,
            view(over, `pos ${pos} · distributing total ${total}`),
            [{ label: "total", value: total, tone: "active" }, { label: "loose", value: lt, tone: "path" }, { label: "tight", value: tg, tone: "compare" }, { label: "limit", value: lim }]
          )
        );
        void looseFromLoose;
        void looseFromTight;
        void tightFromTight;
      }
      curLoose = newLoose;
      curTight = newTight;
    }

    const answer = curLoose[S] + curTight[S];
    const finalOver: Record<string, Tone> = {};
    for (let r = 0; r < rows - 2; r++) for (let c = 0; c < cols; c++) if (table[r][c] > 0) finalOver[`${r},${c}`] = "idle";
    finalOver[`${2 * L},${S}`] = curLoose[S] > 0 ? "found" : "muted";
    finalOver[`${2 * L + 1},${S}`] = curTight[S] > 0 ? "found" : "muted";
    steps.push(
      out(
        at("return tight[S] + loose[S]"),
        `Count = ${answer}`,
        `After all ${L} digits, prefixes are full numbers from 0 to ${N}. Loose[S] = ${curLoose[S]} numbers are already below ${N} with digit sum ${S}; tight[S] = ${curTight[S]} number${curTight[S] === 1 ? "" : "s"} equal${curTight[S] === 1 ? "s" : ""} ${N} (contributes only if N's digit sum is ${S}). Total = ${curLoose[S]} + ${curTight[S]} = ${answer}.`,
        view(finalOver, `digit sum ${S} for 0…${N}: answer = ${answer}`),
        [{ label: "loose[S]", value: curLoose[S], tone: "path" }, { label: "tight[S]", value: curTight[S], tone: "compare" }, { label: "answer", value: answer, tone: "found" }],
        String(answer)
      )
    );
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const advanced4Lessons: Lesson[] = [eulerTour, sparseSegmentTree, digitDp];
void minus;
void fmt;
