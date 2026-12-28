import type { Lesson, Pointer, Tone, TraceStep, VarItem } from "../types";
import {
  bars,
  buildAdj,
  circleLayout,
  defineLesson,
  gridScene,
  isPrime,
  layeredLayout,
  layoutIdxTree,
  networkScene,
  parseInts,
  parseGraph,
  parts,
  rootChildren,
} from "../lib/engine";
import type { AdjItem } from "../lib/engine";

const minus = "\u2212";
const numsText = (arr: number[]): string => `[${arr.join(", ")}]`;
const boolText = (b: boolean): string => (b ? "True" : "False");

function out(line: number, title: string, detail: string, scene: TraceStep["scene"], vars?: VarItem[], output?: string): TraceStep {
  return { line, title, detail, scene, vars, output };
}
function ekey(a: string, b: string): string {
  return [a, b].sort().join("|");
}
function graphStart(p: string[], nodes: string[]): string {
  if (p.length < 2 || !p[1]) throw new Error("Add a start node after '|', e.g. A-B:4, B-C:1 | A.");
  const raw = p[1].split(/[\s,]+/).filter(Boolean)[0].toUpperCase();
  if (!nodes.includes(raw)) throw new Error(`Start "${raw}" is not a graph node. Nodes: ${nodes.join(", ")}.`);
  return raw;
}

/* ================================================================== */
/*  M10 — Topological sorting                                          */
/* ================================================================== */

const topologicalSort = defineLesson(
  {
    id: "topological-sorting",
    title: "Topological Sorting",
    level: "Medium",
    group: "Graphs",
    blurb:
      "A DAG always has an order in which every edge points forward. Kahn's algorithm builds that order by repeatedly removing a node with indegree zero and relaxing its outgoing edges.",
    problem: "Kahn's algorithm on a directed graph",
    time: "O(V + E)",
    space: "O(V)",
    pattern: "Zero-indegree queue",
    input: {
      default: "A-B, A-C, B-D, C-D, C-E, D-E",
      hint: "directed edges A-B meaning A → B. Up to 8 nodes and 14 edges. The trace returns [] if a cycle exists.",
    },
    points: [
      "indeg[v] counts the prerequisites of v that have not been processed yet.",
      "Any node with indegree 0 is safe to put next in the order.",
      "If fewer than n nodes are processed, a cycle prevented some indegrees from reaching 0.",
    ],
    pitfall: "Edges are directed here: A-B means A must come before B, not an undirected edge.",
  },
  `
from collections import deque
def topo_sort(n, edges):
    adj = [[] for _ in range(n)]
    indeg = [0] * n
    for u, v in edges:
        adj[u].append(v)
        indeg[v] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order if len(order) == n else []
`,
  (input, at) => {
    const p = parts(input);
    const { nodes, edges } = parseGraph(p[0]);
    if (edges.length > 14) throw new Error("Keep the DAG to 14 edges or fewer.");
    const n = nodes.length;
    const idx: Record<string, number> = {};
    nodes.forEach((x, i) => (idx[x] = i));
    const pos = layeredLayout(nodes, edges.map((e) => ({ u: e.u, v: e.v }))) ?? circleLayout(nodes);
    const adjList: { to: number }[][] = Array.from({ length: n }, () => []);
    const indeg = Array<number>(n).fill(0);
    const steps: TraceStep[] = [];
    const queue: number[] = [];
    const order: number[] = [];
    const processed = new Set<number>();
    const usedEdges = new Set<string>();
    let activeU: number | null = null;
    let currentEdge: string | null = null;

    const label = (i: number) => nodes[i];
    const edgeKey = (u: number, v: number) => `${u}>${v}`;
    const scene = (over: Record<number, Tone> = {}, caption?: string) =>
      networkScene({
        nodes: nodes.map((x, i) => {
          let tone: Tone = "idle";
          if (over[i]) tone = over[i] as Tone;
          else if (i === activeU) tone = "active";
          else if (processed.has(i)) tone = "good";
          else if (queue.includes(i)) tone = "special";
          return { id: x, label: x, tag: `in ${indeg[i]}`, x: pos[x].x, y: pos[x].y, tone };
        }),
        edges: edges.map((e) => {
          const u = idx[e.u];
          const v = idx[e.v];
          const k = edgeKey(u, v);
          const tone: Tone = k === currentEdge ? "compare" : usedEdges.has(k) ? "path" : "idle";
          return { from: e.u, to: e.v, tone, directed: true };
        }),
        caption: caption ?? "tags show remaining indegree",
      });
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "queue", value: queue.length ? queue.map(label).join(" → ") : "∅", tone: "special" },
      { label: "order", value: order.length ? order.map(label).join(" → ") : "—", tone: "found" },
      ...extra,
    ];
    const cycle = (() => {
      // detect DAG for messaging only
      const deg = Array<number>(n).fill(0);
      edges.forEach((e) => deg[idx[e.v]]++);
      const qq: number[] = [];
      deg.forEach((d, i) => d === 0 && qq.push(i));
      for (let h = 0; h < qq.length; h++) {
        const u = qq[h];
        edges.forEach((e) => {
          if (idx[e.u] === u && --deg[idx[e.v]] === 0) qq.push(idx[e.v]);
        });
      }
      return qq.length < n;
    })();

    steps.push(
      out(
        at("adj = [[] for _ in range(n)]"),
        "Build the directed graph",
        `${n} nodes. An edge A-B means A must appear before B. Each node gets an indegree counter: how many incoming edges it has.`,
        scene({}, "indegrees start at 0"),
        [{ label: "n", value: n }, { label: "edges", value: edges.length }]
      )
    );
    for (const e of edges) {
      adjList[idx[e.u]].push({ to: idx[e.v] });
      indeg[idx[e.v]]++;
      currentEdge = edgeKey(idx[e.u], idx[e.v]);
      steps.push(
        out(
          at("indeg[v] += 1"),
          `Add edge ${e.u} → ${e.v}`,
          `${e.u} must finish before ${e.v}. indeg[${e.v}] becomes ${indeg[idx[e.v]]}.`,
          scene({}, "build adjacency + indegree"),
          [{ label: "edge", value: `${e.u} → ${e.v}`, tone: "compare" }, { label: "indeg", value: `${e.v}: ${indeg[idx[e.v]]}` }]
        )
      );
      currentEdge = null;
    }
    queue.push(...Array.from({ length: n }, (_, i) => i).filter((i) => indeg[i] === 0));
    steps.push(
      out(
        at("q = deque(i for i in range(n) if indeg[i] == 0)"),
        "Which nodes can go first?",
        `${queue.length ? queue.map(label).join(", ") : "None"} ha${queue.length === 1 ? "s" : "ve"} no prerequisites, so ${queue.length === 1 ? "it starts" : "they start"} in the queue. A node can be output as soon as its indegree hits 0.`,
        scene({}, "initial zero-indegree frontier"),
        vars()
      )
    );

    while (queue.length) {
      const u = queue.shift()!;
      activeU = u;
      steps.push(
        out(
          at("u = q.popleft()"),
          `Pop ${label(u)}`,
          `${label(u)} has no unprocessed prerequisites. Its indegree is 0, so it is safe to place next.`,
          scene({}, `pop ${label(u)}`),
          vars([{ label: "u", value: label(u), tone: "active" }])
        )
      );
      order.push(u);
      processed.add(u);
      steps.push(
        out(
          at("order.append(u)"),
          `Place ${label(u)} in the order`,
          `order = ${order.map(label).join(" → ")}. Removing ${label(u)} satisfies one prerequisite for each of its outgoing neighbours.`,
          scene({}, `order = ${order.map(label).join(" → ")}`),
          vars([{ label: "u", value: label(u), tone: "active" }]),
          order.map(label).join(" → ")
        )
      );
      activeU = null;
      for (const item of adjList[u]) {
        const v = item.to;
        currentEdge = edgeKey(u, v);
        indeg[v]--;
        steps.push(
          out(
            at("indeg[v] -= 1"),
            `Relax ${label(u)} → ${label(v)}`,
            `One prerequisite of ${label(v)} is now complete. indeg[${label(v)}] drops to ${indeg[v]}.${indeg[v] === 0 ? ` It reaches 0, so ${label(v)} can now enter the queue.` : " It still has unmet prerequisites."}`,
            scene({ [v]: "compare" }),
            vars([{ label: "v", value: label(v), tone: "compare" }, { label: "indeg[v]", value: indeg[v], tone: indeg[v] === 0 ? "good" : undefined }])
          )
        );
        if (indeg[v] === 0) {
          queue.push(v);
          steps.push(
            out(
              at("q.append(v)"),
              `${label(v)} joins the queue`,
              `All prerequisites of ${label(v)} have been processed. Queue: ${queue.map(label).join(" → ")}.`,
              scene({ [v]: "special" }, "new zero-indegree node"),
              vars()
            )
          );
        }
        usedEdges.add(edgeKey(u, v));
        currentEdge = null;
      }
    }

    const ok = order.length === n && !cycle;
    steps.push(
      out(
        at("while q"),
        "Queue is empty",
        ok ? "Every node has been output. The queue ran dry only after all indegrees reached 0." : "The queue is empty, yet some nodes were never output — their indegrees never reached 0 because a directed cycle blocks them.",
        scene({}, "while queue: ends"),
        vars()
      )
    );
    const result = ok ? order.map(label).join(" → ") : "[] (cycle detected)";
    steps.push(
      out(
        at("return order if len(order) == n else []"),
        ok ? "Topological order complete" : "Cycle detected",
        ok
          ? `Every edge points from an earlier node to a later node in ${result}. This ordering respects all ${edges.length} prerequisites.`
          : `Only ${order.length} of ${n} nodes could be ordered (${order.map(label).join(" → ")}). A cycle among the rest means no topological order exists, so the function returns [].`,
        networkScene({
          nodes: nodes.map((x, i) => ({
            id: x,
            label: x,
            tag: `in ${indeg[i]}`,
            x: pos[x].x,
            y: pos[x].y,
            tone: processed.has(i) ? ("good" as Tone) : ("bad" as Tone),
          })),
          edges: edges.map((e) => {
            const k = edgeKey(idx[e.u], idx[e.v]);
            return { from: e.u, to: e.v, tone: usedEdges.has(k) ? ("path" as Tone) : ("muted" as Tone), directed: true };
          }),
          caption: ok ? "all prerequisites respected" : "processed nodes = teal · blocked cycle nodes = red",
        }),
        vars(),
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M11 — Monotonic stack                                              */
/* ================================================================== */

const monotonicStack = defineLesson(
  {
    id: "monotonic-stack",
    title: "Monotonic Stack",
    level: "Medium",
    group: "Stacks & queues",
    blurb:
      "Keep a stack of indices whose answers are still unknown. When a new value beats the top, that top has just found its next greater element. Every index is pushed and popped at most once, so the scan is linear.",
    problem: "Next greater element to the right",
    time: "O(n)",
    space: "O(n)",
    pattern: "Decreasing stack of indices",
    input: {
      default: "2, 1, 2, 4, 3, 1",
      hint: "2–12 integers. Try 5, 3, 8, 1, 9, 2 or 4, 4, 5 to test duplicates.",
    },
    points: [
      "The stack stores indices, not values, so answers can be written at res[idx].",
      "Values from bottom to top are non-increasing; a larger value pops until that invariant returns.",
      "Popped indices never re-enter the stack — that is why the total work is O(n).",
    ],
    pitfall: "Use < (not <=) unless you want to skip equal values; here equal values are not “greater” and stay on the stack.",
  },
  `
def next_greater(nums):
    n = len(nums)
    res = [-1] * n
    stack = []
    for i in range(n):
        while stack and nums[stack[-1]] < nums[i]:
            idx = stack.pop()
            res[idx] = nums[i]
        stack.append(i)
    return res
`,
  (input, at) => {
    const nums = parseInts(input, "array");
    const n = nums.length;
    if (n < 2 || n > 12) throw new Error("Use between 2 and 12 integers.");
    const res: number[] = Array<number>(n).fill(-1);
    const stack: number[] = [];
    const resolved = new Set<number>();
    const steps: TraceStep[] = [];
    let iNow = -1;
    let currentStack: number[] = [];
    const render = (over: Record<number, Tone> = {}, pointers: Pointer[] = [], caption?: string) =>
      bars(
        nums,
        Array.from({ length: n }, (_, k) => over[k] ?? (resolved.has(k) ? "good" : currentStack.includes(k) ? "special" : "idle")),
        pointers,
        { caption }
      );
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "i", value: iNow >= 0 ? iNow : "—", tone: "compare" },
      { label: "stack", value: stack.length ? `[${stack.join(", ")}]` : "[]", tone: "special" },
      { label: "res", value: numsText(res) },
      ...extra,
    ];

    steps.push(
      out(
        at("res = [-1] * n"),
        "Answers start at −1",
        `res is [-1, -1, …]: every index is unresolved until a greater value appears to its right. The stack will hold indices waiting for an answer, in non-increasing value order.`,
        bars(nums, "idle", [], { caption: "next greater to the right" }),
        [{ label: "n", value: n }, { label: "stack", value: "[]" }]
      )
    );

    for (let i = 0; i < n; i++) {
      iNow = i;
      currentStack = stack;
      steps.push(
        out(
          at("for i in range(n)"),
          `Scan index ${i} (value ${nums[i]})`,
          `Everything still on the stack is waiting for a value larger than itself. ${nums[i]} may be the answer for some of them.`,
          render({ [i]: "active" }, [{ label: "i", index: i, tone: "active" }], "current index"),
          vars([{ label: "nums[i]", value: nums[i], tone: "active" }])
        )
      );
      while (stack.length && nums[stack[stack.length - 1]] < nums[i]) {
        const top = stack[stack.length - 1];
        steps.push(
          out(
            at("while stack and nums[stack[-1]] < nums[i]"),
            `Top ${nums[top]} < current ${nums[i]}`,
            `nums[stack[-1]] = nums[${top}] = ${nums[top]} is smaller than nums[${i}] = ${nums[i]}, so index ${top} has just found its next greater element. Pop it.`,
            render({ [top]: "compare", [i]: "active" }, [{ label: "i", index: i, tone: "active" }, { label: "top", index: top, tone: "compare" }], "pop while the top is smaller"),
            vars([{ label: "nums[i]", value: nums[i], tone: "active" }])
          )
        );
        const idx = stack.pop()!;
        steps.push(
          out(
            at("idx = stack.pop()"),
            `Pop index ${idx}`,
            `Index ${idx} (value ${nums[idx]}) leaves the stack. It will never be pushed again, which is what keeps the stack monotonic.`,
            render({ [idx]: "compare", [i]: "active" }, [{ label: "i", index: i, tone: "active" }, { label: "idx", index: idx, tone: "compare" }], "resolved index"),
            vars([{ label: "idx", value: idx, tone: "compare" }])
          )
        );
        res[idx] = nums[i];
        resolved.add(idx);
        steps.push(
          out(
            at("res[idx] = nums[i]"),
            `res[${idx}] = ${nums[i]}`,
            `The next greater element for index ${idx} (value ${nums[idx]}) is nums[${i}] = ${nums[i]}. res is now ${numsText(res)}.`,
            render({ [idx]: "found", [i]: "active" }, [{ label: "i", index: i, tone: "active" }, { label: "idx", index: idx, tone: "found" }], "write the answer"),
            vars([{ label: "idx", value: idx, tone: "found" }])
          )
        );
      }
      const top = stack.length ? stack[stack.length - 1] : -1;
      steps.push(
        out(
          at("while stack and nums[stack[-1]] < nums[i]"),
          stack.length ? "Stack top is not smaller" : "Stack is empty",
          stack.length
            ? `nums[${top}] = ${nums[top]} ≥ nums[${i}] = ${nums[i]}, so nothing else can be resolved right now. The stack stays non-increasing.`
            : "There is no candidate left to pop. Current index waits on the stack for a future value.",
          top >= 0
            ? render({ [top]: "compare", [i]: "active" }, [{ label: "i", index: i, tone: "active" }, { label: "top", index: top, tone: "compare" }], "stop popping")
            : render({ [i]: "active" }, [{ label: "i", index: i, tone: "active" }], "stack empty"),
          vars([{ label: "nums[i]", value: nums[i], tone: "active" }])
        )
      );
      stack.push(i);
      currentStack = stack;
      steps.push(
        out(
          at("stack.append(i)"),
          `Push index ${i}`,
          `Current value ${nums[i]} is now waiting for something greater. Stack: [${stack.join(", ")}].`,
          render({ [i]: "special" }, [{ label: "i", index: i, tone: "special" }], "push the unresolved index"),
          vars([{ label: "stack size", value: stack.length, tone: "special" }])
        )
      );
      if (i < n - 1) iNow = i;
    }

    steps.push(
      out(
        at("return res"),
        "Every index resolved (or still −1)",
        `res = ${numsText(res)}. Indices still on the stack [${stack.join(", ")}] never met a greater value to their right, so they stay −1. Each index was pushed once and popped at most once.`,
        bars(
          res,
          res.map((v) => (v === -1 ? "muted" : "found")),
          [],
          { caption: "next greater element for each position" }
        ),
        [
          { label: "resolved", value: resolved.size, tone: "found" },
          { label: "left at −1", value: n - resolved.size, tone: "muted" },
        ],
        numsText(res)
      )
    );
    void currentStack;
    return steps;
  }
);

/* ================================================================== */
/*  M12 — Kruskal's algorithm                                          */
/* ================================================================== */

const kruskal = defineLesson(
  {
    id: "kruskal",
    title: "Kruskal’s Algorithm",
    level: "Medium",
    group: "Greedy · graphs",
    blurb:
      "Sort all edges by weight. Sweep from cheapest to most expensive and keep an edge only if it joins two different components. DSU answers that question almost instantly.",
    problem: "Minimum spanning tree by sorting edges",
    time: "O(E log E)",
    space: "O(V + E)",
    pattern: "Greedy + DSU",
    input: {
      default: "A-B:4, A-C:2, B-C:1, B-D:5, C-D:8, C-E:10, D-E:2, D-F:6, E-F:3",
      hint: "weighted edges A-B:4, … Up to 7 nodes and 12 edges. Node tags show the current DSU component root.",
    },
    points: [
      "The cheapest edge that does not form a cycle is always safe to include.",
      "DSU find(u) == find(v) means the edge would close a cycle — reject it.",
      "A connected graph on n nodes needs exactly n−1 accepted edges.",
    ],
    pitfall: "Sort by weight ascending, and stop as soon as n−1 edges are selected.",
  },
  `
def find(parent, x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x

def kruskal(n, edges):
    edges.sort(key=lambda e: e[2])
    parent = list(range(n))
    total, chosen = 0, []
    for w, u, v in edges:
        ru, rv = find(parent, u), find(parent, v)
        if ru == rv:
            continue
        parent[rv] = ru
        total += w
        chosen.append((u, v, w))
        if len(chosen) == n - 1:
            break
    return total, chosen
`,
  (input, at) => {
    const { nodes, edges } = parseGraph(parts(input)[0], true);
    if (edges.length < 1 || edges.length > 12) throw new Error("Use between 1 and 12 weighted edges.");
    const n = nodes.length;
    if (n < 2) throw new Error("Add edges between at least two nodes.");
    if (edges.some((e) => e.w === undefined || e.w < 0)) throw new Error("Edge weights must be non-negative whole numbers.");
    const idx: Record<string, number> = {};
    nodes.forEach((x, i) => (idx[x] = i));
    const pos = circleLayout(nodes);
    const sorted = edges
      .map((e, original) => ({ u: e.u, v: e.v, w: e.w as number, original }))
      .sort((a, b) => a.w - b.w || a.original - b.original);
    const parent = Array.from({ length: n }, (_, i) => i);
    const findRoot = (x: number): number => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const status: ("idle" | "chosen" | "rejected")[] = sorted.map(() => "idle");
    const treeKeys = new Set<string>();
    let current = -1;
    let currentTone: Tone = "compare";
    let currentKey: string | null = null;
    let currentEnds: [number, number] | null = null;
    const steps: TraceStep[] = [];
    const chosen: { u: string; v: string; w: number }[] = [];
    let total = 0;

    const scene = (caption?: string) =>
      networkScene({
        nodes: nodes.map((x, i) => ({
          id: x,
          label: x,
          tag: `root ${nodes[findRoot(i)]}`,
          x: pos[x].x,
          y: pos[x].y,
          tone: (currentEnds && (currentEnds[0] === i || currentEnds[1] === i) ? currentTone : "idle") as Tone,
        })),
        edges: sorted.map((e, k) => {
          let tone: Tone = "idle";
          if (k === current) tone = currentTone;
          else if (status[k] === "chosen") tone = "good";
          else if (status[k] === "rejected") tone = "bad";
          return { from: e.u, to: e.v, weight: e.w, tone };
        }),
        caption: caption ?? "DSU roots are shown as node tags",
      });
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "total", value: total, tone: "good" },
      { label: "chosen", value: chosen.length, tone: "found" },
      ...extra,
    ];

    steps.push(
      out(
        at("edges.sort(key=lambda e: e[2])"),
        "Cheapest edges first",
        `${edges.length} edges sorted by weight: ${sorted.map((e) => `${e.u}–${e.v}:${e.w}`).join(", ")}. Kruskal considers them in exactly this order, so a rejected expensive edge can never block a cheaper one.`,
        scene("sorted by weight"),
        [{ label: "n", value: n }, { label: "edges", value: sorted.length }, { label: "total", value: 0 }]
      )
    );

    for (let k = 0; k < sorted.length; k++) {
      const e = sorted[k];
      const u = idx[e.u];
      const v = idx[e.v];
      const ru = findRoot(u);
      const rv = findRoot(v);
      const same = ru === rv;
      current = k;
      currentEnds = [u, v];
      currentTone = same ? "bad" : "compare";
      currentKey = ekey(e.u, e.v);
      steps.push(
        out(
          at("if ru == rv"),
          `Test edge ${e.u}–${e.v} (weight ${e.w})`,
          same
            ? `find(${e.u}) = ${nodes[ru]} and find(${e.v}) = ${nodes[rv]} are the same root. Adding this edge would create a cycle → reject it.`
            : `find(${e.u}) = ${nodes[ru]} and find(${e.v}) = ${nodes[rv]} differ. The edge connects two components, so it is safe to take.`,
          scene(same ? "same component → cycle, skip" : "two components → safe edge"),
          vars([{ label: "roots", value: `${e.u}→${nodes[ru]} · ${e.v}→${nodes[rv]}`, tone: same ? "bad" : "compare" }])
        )
      );
      if (same) {
        status[k] = "rejected";
        currentEnds = null;
        currentKey = null;
        continue;
      }
      status[k] = "chosen";
      currentTone = "active";
      parent[rv] = ru;
      steps.push(
        out(
          at("parent[rv] = ru"),
          `Merge components under root ${nodes[ru]}`,
          `parent[${nodes[rv]}] becomes ${nodes[ru]}. Every node in the second component will now report ${nodes[ru]} as its root.`,
          scene("union two components"),
          vars([{ label: "merge", value: `${nodes[rv]} → ${nodes[ru]}`, tone: "compare" }])
        )
      );
      total += e.w;
      steps.push(
        out(
          at("total += w"),
          `Add weight ${e.w}`,
          `The spanning forest's total weight becomes ${total}.`,
          scene("accumulate total"),
          vars([{ label: "added", value: e.w, tone: "good" }])
        )
      );
      chosen.push({ u: e.u, v: e.v, w: e.w });
      treeKeys.add(ekey(e.u, e.v));
      steps.push(
        out(
          at("chosen.append((u, v, w))"),
          `Choose ${e.u}–${e.v}`,
          `Edge ${e.u}–${e.v} joins the answer. Chosen: ${chosen.map((c) => `${c.u}–${c.v}`).join(", ")}.`,
          scene("take the edge"),
          vars([{ label: "edge", value: `${e.u}–${e.v} (${e.w})`, tone: "good" }])
        )
      );
      if (chosen.length === n - 1) {
        currentTone = "good";
        steps.push(
          out(
            at("break"),
            "Spanning tree complete",
            `${n} nodes connected by ${n - 1} edges. Every remaining edge is at least this heavy and would close a cycle, so the loop can stop early.`,
            scene("n−1 edges accepted"),
            vars()
          )
        );
        current = -1;
        currentEnds = null;
        currentKey = null;
        break;
      }
      current = -1;
      currentEnds = null;
      currentKey = null;
    }

    const connected = chosen.length === n - 1;
    const chosenText = chosen.map((c) => `${c.u}–${c.v}(${c.w})`).join(", ");
    steps.push(
      out(
        at("return total, chosen"),
        connected ? `MST weight = ${total}` : `Forest weight = ${total}`,
        connected
          ? `The minimum spanning tree uses ${n - 1} edges: ${chosenText}. Its total weight is ${total}.`
          : `The graph is disconnected: only ${chosen.length} edges could be chosen for ${n} nodes, so the result is a minimum spanning forest with total weight ${total}.`,
        networkScene({
          nodes: nodes.map((x) => ({ id: x, label: x, tag: `root ${nodes[findRoot(idx[x])]}`, x: pos[x].x, y: pos[x].y, tone: connected ? ("good" as Tone) : ("special" as Tone) })),
          edges: sorted.map((e, k) => ({
            from: e.u,
            to: e.v,
            weight: e.w,
            tone: status[k] === "chosen" ? ("good" as Tone) : status[k] === "rejected" ? ("muted" as Tone) : ("idle" as Tone),
          })),
          caption: "teal = in the MST · dim = rejected by DSU",
        }),
        vars([
          { label: "edges used", value: chosen.length, tone: connected ? "good" : "bad" },
          { label: "weight", value: total, tone: "found" },
        ]),
        connected ? `MST weight ${total} · ${chosenText}` : `disconnected · forest weight ${total} · ${chosenText}`
      )
    );
    void currentKey;
    void treeKeys;
    return steps;
  }
);

/* ================================================================== */
/*  M13 — Dynamic programming (climbing stairs)                        */
/* ================================================================== */

const dynamicProgramming = defineLesson(
  {
    id: "dynamic-programming",
    title: "Dynamic Programming",
    level: "Medium",
    group: "Dynamic programming",
    blurb:
      "Dynamic programming solves a problem by reusing answers to smaller subproblems. Here, the number of ways to reach step i depends only on steps i−1 and i−2 — so a single bottom-up table replaces exponential recursion.",
    problem: "Climbing stairs: 1 or 2 steps at a time",
    time: "O(n)",
    space: "O(n)  →  O(1) if optimised",
    pattern: "1D DP · overlapping subproblems",
    input: {
      default: "8",
      hint: "One whole number of stairs from 0 to 12. dp[i] = ways to reach step i.",
    },
    points: [
      "Optimal substructure: ways(i) = ways(i−1) + ways(i−2), with ways(0) = ways(1) = 1.",
      "Bottom-up order (i = 2 → n) fills each state after the states it depends on.",
      "Only the last two values are ever read; the array can be shrunk to two variables.",
    ],
    pitfall: "dp[0] = 1 here means “there is one empty climb”, which makes the recurrence clean for n = 2.",
  },
  `
def climb_stairs(n):
    if n <= 1:
        return 1
    dp = [0] * (n + 1)
    dp[0] = dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]
`,
  (input, at) => {
    const v = parseInts(input, "n");
    if (v.length !== 1) throw new Error("Enter a single number n.");
    const n = v[0];
    if (!Number.isInteger(n) || n < 0 || n > 12) throw new Error("Use a whole number between 0 and 12.");
    const steps: TraceStep[] = [];
    if (n <= 1) {
      steps.push(
        out(at("if n <= 1"), "Base case", n === 0 ? "Zero stairs has exactly one way: do nothing." : "One stair has exactly one way: climb it.", bars([1], "found", [], { caption: "base case" }), [{ label: "n", value: n }])
      );
      steps.push(out(at("return 1"), "Return 1", "n ≤ 1, so the recurrence is not needed at all.", bars([1], "found", [], { caption: "ways(0) = ways(1) = 1" }), [{ label: "answer", value: 1, tone: "found" }], "1"));
      return steps;
    }
    const dp = Array<number>(n + 1).fill(0);
    const filled = new Set<number>();
    const render = (over: Record<number, Tone> = {}, pointers: Pointer[] = [], caption?: string) =>
      bars(dp, dp.map((_, j) => over[j] ?? (filled.has(j) ? "good" : "muted")), pointers, { caption });
    const vars = (extra: VarItem[] = []): VarItem[] => [{ label: "n", value: n }, ...extra];

    steps.push(
      out(
        at("if n <= 1"),
        "Not a base case",
        `n = ${n} > 1, so we need the table.`,
        bars(Array.from({ length: n + 1 }, () => 0), "muted", [], { caption: "stairs 0…n" }),
        vars()
      )
    );
    steps.push(
      out(
        at("dp = [0] * (n + 1)"),
        "A table for n + 1 answers",
        `dp has ${n + 1} cells. Cell i will store the number of ways to reach step i.`,
        bars(dp, "muted", [], { caption: "dp[0…n]" }),
        vars()
      )
    );
    dp[0] = 1;
    dp[1] = 1;
    filled.add(0);
    filled.add(1);
    steps.push(
      out(
        at("dp[0] = dp[1] = 1"),
        "Seed the base cases",
        "One way to stand still (dp[0] = 1) and one way to climb a single step (dp[1] = 1). Every later cell is built from earlier cells, never recomputed by recursion.",
        render({}, [{ label: "base", index: 0, tone: "good" }, { label: "base", index: 1, tone: "good" }], "base cases"),
        vars()
      )
    );

    for (let i = 2; i <= n; i++) {
      steps.push(
        out(
          at("for i in range(2, n + 1)"),
          `Compute dp[${i}] from two smaller answers`,
          `Ways to reach step ${i}: come from step ${i - 1} with a single step, or from step ${i - 2} with a jump of two.`,
          render({ [i]: "compare" }, [{ label: "i", index: i, tone: "compare" }], `i = ${i}`),
          vars([{ label: "i", value: i, tone: "compare" }, { label: "dp[i-1]", value: dp[i - 1], tone: "path" }, { label: "dp[i-2]", value: dp[i - 2], tone: "special" }])
        )
      );
      dp[i] = dp[i - 1] + dp[i - 2];
      filled.add(i);
      steps.push(
        out(
          at("dp[i] = dp[i - 1] + dp[i - 2]"),
          `dp[${i}] = ${dp[i]}`,
          `dp[${i}] = dp[${i - 1}] + dp[${i - 2}] = ${dp[i - 1]} + ${dp[i - 2]} = ${dp[i]}. The subproblem was already solved and stored, so the lookup is O(1).`,
          render(
            { [i]: "found", [i - 1]: "path", [i - 2]: "special" },
            [
              { label: "dp[i-2]", index: i - 2, tone: "special" },
              { label: "dp[i-1]", index: i - 1, tone: "path" },
              { label: "dp[i]", index: i, tone: "found" },
            ],
            `dp[${i}] = dp[${i - 1}] + dp[${i - 2}]`
          ),
          vars([{ label: "i", value: i, tone: "found" }, { label: "dp[i]", value: dp[i], tone: "found" }])
        )
      );
    }

    steps.push(
      out(
        at("return dp[n]"),
        `${dp[n]} way${dp[n] === 1 ? "" : "s"} to climb ${n} stairs`,
        `dp[n] = ${dp[n]} is ${n > 1 ? "the Fibonacci-like sum built from the two previous states" : "the base case"}. The table has n + 1 = ${n + 1} entries and each was filled once.`,
        bars(
          dp,
          dp.map((_, j) => (j === n ? "found" : "good")),
          [{ label: "answer", index: n, tone: "found" }],
          { caption: `dp[${n}] = ${dp[n]}` }
        ),
        vars([{ label: "answer", value: dp[n], tone: "found" }, { label: "states filled", value: n + 1 }]),
        String(dp[n])
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M14 — Modular multiplicative inverse                               */
/* ================================================================== */

const modularInverse = defineLesson(
  {
    id: "mod-inverse",
    title: "Modular Multiplicative Inverse",
    level: "Medium",
    group: "Mathematics",
    blurb:
      "The inverse of a modulo a prime p is the number x with a·x ≡ 1 (mod p). Fermat's little theorem says a^(p−1) ≡ 1, so a^(p−2) is exactly that inverse — and binary exponentiation computes it in O(log p).",
    problem: "Find a⁻¹ mod p using Fermat's little theorem",
    time: "O(log p)",
    space: "O(1)",
    pattern: "Fermat + exponentiation by squaring",
    input: {
      default: "5 29",
      hint: "a p where p is prime, 1 ≤ a < p. Keep p below 1,000,000 so the exponent's bit row stays compact.",
    },
    points: [
      "Fermat: if p is prime and p ∤ a, then a^(p−1) ≡ 1 (mod p).",
      "Multiplying both sides by a^(−1) gives a^(p−2) ≡ a^(−1) (mod p).",
      "The inverse exists exactly when gcd(a, p) = 1; for prime p, every a from 1 to p−1 qualifies.",
    ],
    pitfall: "Fermat's little theorem needs a prime modulus. For composite moduli use the extended Euclidean algorithm instead.",
  },
  `
def power(base, exp, mod):
    result = 1
    base %= mod
    while exp > 0:
        if exp & 1:
            result = (result * base) % mod
        base = (base * base) % mod
        exp >>= 1
    return result

def mod_inverse(a, p):
    # p is prime and a is not divisible by p
    return power(a, p - 2, p)
`,
  (input, at) => {
    const v = parseInts(input, "a, p");
    if (v.length !== 2) throw new Error("Give two whole numbers: a p, for example 5 29.");
    const [a, p] = v;
    if (!Number.isInteger(a) || !Number.isInteger(p)) throw new Error("a and p must be whole numbers.");
    if (p < 3 || p > 1_000_000) throw new Error("Use a prime p between 3 and 1,000,000.");
    if (!isPrime(p)) throw new Error(`p = ${p} is not prime. Fermat's little theorem needs a prime modulus.`);
    if (a < 1 || a >= p) throw new Error(`a must satisfy 1 ≤ a < p (a = ${a}, p = ${p}).`);
    const exponent = p - 2;
    const bitCount = Math.max(1, exponent.toString(2).length);
    const bits = Array.from({ length: bitCount }, (_, i) => (exponent >> i) & 1);
    const consumed: Tone[] = Array<Tone>(bitCount).fill("idle");
    const steps: TraceStep[] = [];
    let base = a;
    let exp = exponent;
    let result = 1;
    let bitIndex = 0;

    const bitScene = (activeBit?: number, tone: Tone = "compare", caption?: string) =>
      bars(
        bits,
        bits.map((_, j) => (j === activeBit ? tone : consumed[j] === "idle" ? "idle" : consumed[j])),
        activeBit !== undefined ? [{ label: "exp bit", index: activeBit, tone: "compare" }] : [],
        { heights: bits.map((b) => (b ? 0.92 : 0.22)), hideFloor: false, caption: caption ?? `bits of p − 2 = ${exponent} (LSB first)` }
      );
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "base", value: base },
      { label: "exp", value: exp, tone: "compare" },
      { label: "result", value: result, tone: "found" },
      ...extra,
    ];

    steps.push(
      out(
        at("return power(a, p - 2, p)"),
        `Call power(${a}, ${p} − 2, ${p})`,
        `Since ${p} is prime and ${a} is not divisible by ${p}, Fermat gives ${a}^(${p}−1) ≡ 1 (mod ${p}). Therefore the inverse is ${a}^(${p}−2) mod ${p} = ${a}^${exponent} mod ${p}.`,
        bitScene(undefined, "compare", "bits of exponent p − 2"),
        [{ label: "a", value: a }, { label: "p", value: p, tone: "special" }, { label: "exponent", value: exponent, tone: "compare" }]
      )
    );
    steps.push(
      out(
        at("result = 1"),
        "Start with the multiplicative identity",
        `result = 1. We will multiply in the powers of ${a} selected by the 1-bits of ${exponent}.`,
        bitScene(),
        vars()
      )
    );
    base = a % p;
    steps.push(
      out(
        at("base %= mod"),
        `base starts at ${base}`,
        `base %= ${p} → ${base}. Squaring and multiplying from here are always reduced modulo ${p}.`,
        bitScene(),
        vars()
      )
    );

    while (exp > 0) {
      const bit = exp & 1;
      steps.push(
        out(
          at("while exp > 0"),
          `exp = ${exp} — read bit ${bitIndex}`,
          `The current low bit of the exponent is ${bit}. Bit position ${bitIndex} represents 2^${bitIndex}.`,
          bitScene(bitIndex, "compare"),
          vars([{ label: "bit", value: bit, tone: "compare" }])
        )
      );
      steps.push(
        out(
          at("if exp & 1"),
          bit ? "bit is 1 → multiply" : "bit is 0 → skip",
          bit
            ? `result becomes (result × base) mod ${p} = (${result} × ${base}) mod ${p} = ${(result * base) % p}.`
            : "This power of the base is not needed for the exponent's binary expansion.",
          bitScene(bitIndex, bit ? "found" : "compare"),
          vars([{ label: "bit", value: bit, tone: bit ? "found" : "compare" }])
        )
      );
      if (bit) {
        result = (result * base) % p;
        steps.push(
          out(
            at("result = (result * base) % mod"),
            `result = ${result}`,
            "Multiply the accumulated product by the current squared base, then take the remainder.",
            bitScene(bitIndex, "found"),
            vars()
          )
        );
      }
      const oldBase = base;
      base = (base * base) % p;
      steps.push(
        out(
          at("base = (base * base) % mod"),
          `Square base: ${oldBase}² mod ${p} = ${base}`,
          `Squaring doubles the exponent stored in base. Next iteration it represents ${a}^(2^${bitIndex + 1}) mod ${p}.`,
          bitScene(bitIndex, "compare"),
          vars()
        )
      );
      consumed[bitIndex] = bits[bitIndex] ? "found" : "muted";
      exp >>= 1;
      const next = bitIndex + 1;
      bitIndex++;
      steps.push(
        out(
          at("exp >>= 1"),
          `Shift exponent → ${exp}`,
          `The processed bit is discarded. ${exp > 0 ? `Next is bit ${next} (${bits[next]}).` : "No bits remain."}`,
          exp > 0 ? bitScene(next, "compare") : bitScene(undefined, "compare", "all exponent bits consumed"),
          vars()
        )
      );
    }
    steps.push(
      out(
        at("while exp > 0"),
        "Exponent consumed",
        "exp is 0, so every bit of p − 2 has been folded into result. That result is the inverse of a modulo p.",
        bitScene(undefined, "compare", "all bits consumed"),
        vars()
      )
    );
    const check = (a * result) % p;
    steps.push(
      out(
        at("return result"),
        `Inverse = ${result}`,
        `Check: ${a} × ${result} = ${a * result} ≡ ${check} (mod ${p}). Since the product is 1, ${result} is indeed the multiplicative inverse of ${a} modulo ${p}.`,
        bars(
          bits,
          bits.map((b) => (b ? "good" : "muted")),
          [],
          { heights: bits.map((b) => (b ? 0.92 : 0.22)), caption: `1-bits of ${exponent} used during exponentiation` }
        ),
        [{ label: "inverse", value: result, tone: "found" }, { label: "check", value: `${a} × ${result} ≡ ${check} (mod ${p})`, tone: check === 1 ? "good" : "bad" }],
        String(result)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M15 — 0/1 Knapsack                                                 */
/* ================================================================== */

const knapsack = defineLesson(
  {
    id: "knapsack",
    title: "Knapsack",
    level: "Medium",
    group: "Dynamic programming",
    blurb:
      "Each item can be taken once or not at all. The 2D table dp[i][w] is the best value using the first i items with capacity w. Every cell compares two futures: skip item i, or take it and pay with a smaller capacity.",
    problem: "0/1 knapsack — maximum value within capacity",
    time: "O(n × W)",
    space: "O(n × W)",
    pattern: "Pick / skip DP",
    input: {
      default: "1, 3, 4, 5 | 1, 4, 5, 7 | 7",
      hint: "weights | values | capacity. 1–5 items, capacity 1–10. Weights positive; values non-negative integers.",
    },
    points: [
      "dp[i][w] = max(dp[i−1][w], dp[i−1][w−wt_i] + val_i) when wt_i ≤ w.",
      "Row i depends only on row i−1, which is why a 1D rolling array works.",
      "Reconstruct the answer by walking backwards: if dp[i][w] differs from dp[i−1][w], item i was taken.",
    ],
    pitfall: "Items are 0/1, so the previous row must be i−1, not the same row i. Using the same row would allow unbounded copies.",
  },
  `
def knapsack(weights, values, W):
    n = len(weights)
    dp = [[0] * (W + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        for w in range(W + 1):
            dp[i][w] = dp[i - 1][w]
            if weights[i - 1] <= w:
                dp[i][w] = max(dp[i][w], dp[i - 1][w - weights[i - 1]] + values[i - 1])
    chosen = []
    w = W
    for i in range(n, 0, -1):
        if w >= weights[i - 1] and dp[i][w] != dp[i - 1][w]:
            chosen.append(i - 1)
            w -= weights[i - 1]
    return dp[n][W], chosen[::-1]
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 3) throw new Error("Use three fields separated by '|': weights | values | capacity.");
    const weights = parseInts(p[0], "weights");
    const values = parseInts(p[1], "values");
    const capList = parseInts(p[2], "capacity");
    if (weights.length !== values.length) throw new Error("weights and values must have the same number of entries.");
    const n = weights.length;
    if (n < 1 || n > 5) throw new Error("Use between 1 and 5 items.");
    if (capList.length !== 1) throw new Error("The last field must be one capacity value.");
    const W = capList[0];
    if (W < 1 || W > 10) throw new Error("Capacity must be an integer from 1 to 10 for this table.");
    if (weights.some((w) => !Number.isInteger(w) || w <= 0)) throw new Error("Every weight must be a positive whole number.");
    if (values.some((v) => !Number.isInteger(v) || v < 0)) throw new Error("Values must be non-negative whole numbers.");
    const rowLabels = ["∅", ...Array.from({ length: n }, (_, i) => String(i + 1))];
    const colLabels = Array.from({ length: W + 1 }, (_, w) => String(w));
    const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(W + 1).fill(0));
    const steps: TraceStep[] = [];
    let chosenList: number[] = [];

    // A quick pass to size the tile heights consistently.
    const dpMax: number[][] = Array.from({ length: n + 1 }, () => Array<number>(W + 1).fill(0));
    for (let i = 1; i <= n; i++) for (let w = 0; w <= W; w++) {
      dpMax[i][w] = dpMax[i - 1][w];
      if (weights[i - 1] <= w) dpMax[i][w] = Math.max(dpMax[i][w], dpMax[i - 1][w - weights[i - 1]] + values[i - 1]);
    }
    const maxVal = Math.max(1, ...dpMax.flat());
    const heights = () => dp.map((row) => row.map((v) => (v > 0 ? 0.12 + 0.58 * Math.sqrt(v / maxVal) : 0)));

    const scene = (
      cur: { i: number; w: number } | null,
      sources: { skip?: { i: number; w: number }; take?: { i: number; w: number }; path?: Set<string> } = {},
      caption?: string
    ) => {
      const tones: Tone[][] = dp.map((row, r) =>
        row.map((v, c) => {
          const key = `${r},${c}`;
          if (cur && cur.i === r && cur.w === c) return "active";
          if (sources.take && sources.take.i === r && sources.take.w === c) return "found";
          if (sources.skip && sources.skip.i === r && sources.skip.w === c) return "compare";
          if (sources.path?.has(key)) return "path";
          return v > 0 ? "idle" : "muted";
        })
      );
      return gridScene({
        rows: n + 1,
        cols: W + 1,
        values: dp,
        tones,
        heights: heights(),
        rowLabels,
        colLabels,
        caption: caption ?? "rows = items considered · columns = remaining capacity",
      });
    };
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "capacity", value: W },
      { label: "items", value: n },
      ...extra,
    ];

    steps.push(
      out(
        at("dp = [[0] * (W + 1) for _ in range(n + 1)]"),
        "A table of decisions",
        `dp has ${n + 1} rows (items 1…${n}, plus row ∅ for no items) and ${W + 1} columns (capacities 0…${W}). Every entry starts at 0, the best value when nothing can be taken.`,
        gridScene({ rows: n + 1, cols: W + 1, values: dp, tones: "muted", rowLabels, colLabels, caption: "dp — empty knapsack table" }),
        vars([{ label: "weights", value: numsText(weights) }, { label: "values", value: numsText(values) }])
      )
    );

    for (let i = 1; i <= n; i++) {
      const wt = weights[i - 1];
      const val = values[i - 1];
      for (let w = 0; w <= W; w++) {
        const skip = dp[i - 1][w];
        dp[i][w] = skip;
        const canTake = wt <= w;
        const take = canTake ? dp[i - 1][w - wt] + val : null;
        if (take !== null) dp[i][w] = Math.max(skip, take);
        const extra: VarItem[] = [
          { label: "item", value: i, tone: "active" },
          { label: "w", value: w, tone: "compare" },
          { label: "skip", value: skip },
        ];
        if (take !== null) extra.push({ label: "take", value: take, tone: take > skip ? "found" : "muted" });
        steps.push(
          out(
            at(take !== null ? "dp[i][w] = max(dp[i][w]," : "dp[i][w] = dp[i - 1][w]"),
            take === null ? `Item ${i} is too heavy for capacity ${w}` : `dp[${i}][${w}]: skip ${skip} vs take ${take}`,
            take === null
              ? `Item ${i} needs ${wt} capacity, but only ${w} is available. The only option is to copy the cell above: dp[${i}][${w}] = dp[${i - 1}][${w}] = ${skip}.`
              : `Skip item ${i}: dp[${i - 1}][${w}] = ${skip}. Take item ${i}: dp[${i - 1}][${w}−${wt}] + ${val} = ${take}. The larger is ${dp[i][w]}. The take option uses row i−1, so item ${i} cannot be picked twice.`,
            scene({ i, w }, { skip: { i: i - 1, w }, take: canTake ? { i: i - 1, w: w - wt } : undefined }, take !== null ? "compare skip (amber) and take (cyan)" : "copy from the row above"),
            vars(extra)
          )
        );
      }
    }

    const best = dp[n][W];
    let w = W;
    const path = new Set<string>();
    const chosen: number[] = [];
    for (let i = n; i >= 1; i--) {
      const wt = weights[i - 1];
      const taken = w >= wt && dp[i][w] !== dp[i - 1][w];
      path.add(`${i},${w}`);
      const prevW = w;
      if (taken) {
        chosen.push(i - 1);
        w -= wt;
      }
      steps.push(
        out(
          at(taken ? "chosen.append(i - 1)" : "if w >= weights[i - 1] and dp[i][w] != dp[i - 1][w]"),
          taken ? `Item ${i} is in the optimal solution` : `Item ${i} is not used`,
          taken
            ? `dp[${i}][${prevW}] = ${dp[i][prevW]} differs from dp[${i - 1}][${prevW}] = ${dp[i - 1][prevW]}, and capacity ${prevW} ≥ weight ${wt}. Take item ${i} and reduce capacity to ${w}.`
            : w < wt
              ? `Capacity ${prevW} is smaller than item ${i}'s weight ${wt}, so it cannot be part of this solution.`
              : `dp[${i}][${prevW}] = dp[${i - 1}][${prevW}] = ${dp[i][prevW]}; skipping item ${i} already achieves the best value here.`,
          scene(null, { path }),
          vars([{ label: "i", value: i, tone: "compare" }, { label: "w", value: prevW, tone: "path" }, { label: "best", value: best, tone: "found" }])
        )
      );
    }
    chosenList = [...chosen].reverse();
    const itemsText = chosenList.length ? chosenList.map((k) => k + 1).join(", ") : "none";
    const weightSum = chosenList.reduce((s, k) => s + weights[k], 0);
    const finalTones: Tone[][] = dp.map((row, r) =>
      row.map((v, c) => {
        if (r === n && c === W) return "found";
        if (path.has(`${r},${c}`)) return "path";
        return v > 0 ? "idle" : "muted";
      })
    );
    steps.push(
      out(
        at("return dp[n][W], chosen[::-1]"),
        `Best value ${best}`,
        `The optimal knapsack takes item${chosenList.length === 1 ? "" : "s"} ${itemsText} (total weight ${weightSum} ≤ ${W}) for value ${best}. The highlighted path shows which cells produced this answer.`,
        gridScene({
          rows: n + 1,
          cols: W + 1,
          values: dp,
          tones: finalTones,
          heights: heights(),
          rowLabels,
          colLabels,
          caption: `answer dp[${n}][${W}] = ${best}`,
        }),
        vars([
          { label: "items", value: chosenList.map((k) => k + 1).join(", ") || "none", tone: "found" },
          { label: "weight used", value: weightSum, tone: "good" },
          { label: "value", value: best, tone: "found" },
        ]),
        `${best} · items ${itemsText}`
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M16 — Dijkstra's algorithm                                         */
/* ================================================================== */

const dijkstra = defineLesson(
  {
    id: "dijkstra",
    title: "Dijkstra’s Algorithm",
    level: "Medium",
    group: "Graphs · shortest paths",
    blurb:
      "Dijkstra grows a cloud of settled vertices from the source. Each round it settles the closest unsettled vertex and relaxes its outgoing edges. Non-negative weights guarantee that no later path can improve a settled distance.",
    problem: "Single-source shortest paths (O(V²) version)",
    time: "O(V² + E)",
    space: "O(V)",
    pattern: "Greedy relaxation",
    input: {
      default: "A-B:4, A-C:2, B-C:1, B-D:5, C-D:8, C-E:10, D-E:2, D-F:6, E-F:3 | A",
      hint: "weighted edges A-B:4, … | start. Weights must be non-negative. Up to 8 nodes. Mind the gap: this is the version with a linear-time minimum search, ideal for seeing each relaxation.",
    },
    points: [
      "dist[v] is the best known upper bound on the shortest path from src to v.",
      "Once a vertex is settled, its distance is final because all edge weights are non-negative.",
      "Relaxing an edge means checking dist[u] + w < dist[v] and, if so, lowering dist[v].",
    ],
    pitfall: "A negative edge breaks the greedy invariant. If negative weights exist, Dijkstra is not the right tool — use Bellman–Ford.",
  },
  `
def dijkstra(n, graph, src):
    INF = float("inf")
    dist = [INF] * n
    used = [False] * n
    dist[src] = 0
    for _ in range(n):
        u = -1
        for i in range(n):
            if not used[i] and (u == -1 or dist[i] < dist[u]):
                u = i
        if u == -1 or dist[u] == INF:
            break
        used[u] = True
        for v, w in graph[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
    return dist
`,
  (input, at) => {
    const p = parts(input);
    const { nodes, edges } = parseGraph(p[0], true);
    if (edges.length < 1 || edges.length > 12) throw new Error("Use between 1 and 12 weighted edges.");
    if (edges.some((e) => (e.w as number) < 0)) throw new Error("Dijkstra needs non-negative edge weights.");
    const start = graphStart(p, nodes);
    const n = nodes.length;
    const idx: Record<string, number> = {};
    nodes.forEach((x, i) => (idx[x] = i));
    const pos = circleLayout(nodes);
    const adj = buildAdj(nodes, edges);
    const adjIdx: { to: number; w: number }[][] = nodes.map((x) => adj[x].map((item: AdjItem) => ({ to: idx[item.to], w: item.w ?? 0 })));
    const baseEdges = edges.map((e) => ({ u: e.u, v: e.v, w: e.w as number }));
    const dist = Array<number>(n).fill(Infinity);
    const settled = Array<boolean>(n).fill(false);
    const pred = Array<number>(n).fill(-1);
    const steps: TraceStep[] = [];
    let currentEdge: string | null = null;
    const INF = Infinity;
    const ds = (d: number) => (d === INF ? "∞" : String(d));
    const distText = () => nodes.map((x, i) => `${x}:${ds(dist[i])}`).join(" ");
    const settledText = () => nodes.filter((_, i) => settled[i]).join(", ") || "—";

    const scene = (over: Record<number, Tone> = {}, caption?: string) => {
      const predKeys = new Set<string>();
      for (let v = 0; v < n; v++) if (pred[v] >= 0) predKeys.add(ekey(nodes[pred[v]], nodes[v]));
      return networkScene({
        nodes: nodes.map((x, i) => ({
          id: x,
          label: x,
          tag: ds(dist[i]),
          x: pos[x].x,
          y: pos[x].y,
          tone: (over[i] ?? (settled[i] ? "good" : "idle")) as Tone,
        })),
        edges: baseEdges.map((e) => {
          const k = ekey(e.u, e.v);
          let tone: Tone = "idle";
          if (k === currentEdge) tone = "compare";
          else if (predKeys.has(k)) tone = "path";
          return { from: e.u, to: e.v, weight: e.w, tone };
        }),
        caption: caption ?? "node tags show current shortest-path estimates",
      });
    };
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "settled", value: settledText(), tone: "good" },
      { label: "dist", value: distText(), tone: "found" },
      ...extra,
    ];

    const src = idx[start];
    steps.push(
      out(
        at("dist = [INF] * n"),
        "Every distance starts at ∞",
        "No path to any vertex is known yet, except that the source is about to be set to 0. Edges show their weights.",
        scene({}, "initial tentative distances = ∞"),
        vars([{ label: "source", value: start, tone: "special" }])
      )
    );
    dist[src] = 0;
    steps.push(
      out(
        at("dist[src] = 0"),
        `Source ${start} has distance 0`,
        `dist[${start}] = 0 (empty path). All other vertices remain at ∞.`,
        scene({ [src]: "compare" }, `${start} starts at distance 0`),
        vars([{ label: "source", value: start, tone: "special" }])
      )
    );

    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      for (let i = 0; i < n; i++) {
        if (!settled[i] && (u === -1 || dist[i] < dist[u])) u = i;
      }
      if (u === -1 || dist[u] === INF) {
        currentEdge = null;
        steps.push(
          out(
            at("if u == -1 or dist[u] == INF"),
            "All reachable vertices are settled",
            "The smallest unsettled distance is ∞, meaning no edge from the settled cloud reaches the remaining vertices. The loop can stop; their distance stays ∞.",
            scene(),
            vars()
          )
        );
        break;
      }
      steps.push(
        out(
          at("if not used[i] and (u == -1 or dist[i] < dist[u])"),
          `Choose ${nodes[u]} — the closest unsettled vertex`,
          `Unvisited distances: ${nodes.map((x, i) => (!settled[i] ? `${x}:${ds(dist[i])}` : null)).filter(Boolean).join(", ")}. The minimum is ${nodes[u]} at ${dist[u]}. Since every edge is non-negative, no future path can make this distance smaller.`,
          scene({ [u]: "compare" }, `settle ${nodes[u]} at distance ${dist[u]}`),
          vars([{ label: "u", value: nodes[u], tone: "compare" }])
        )
      );
      settled[u] = true;
      currentEdge = null;
      steps.push(
        out(
          at("used[u] = True"),
          `${nodes[u]} is settled`,
          `Mark ${nodes[u]} as used. Its distance ${dist[u]} is final; now relax each of its outgoing edges.`,
          scene({ [u]: "active" }, `${nodes[u]} enters the settled cloud`),
          vars([{ label: "u", value: nodes[u], tone: "active" }])
        )
      );
      for (const item of adjIdx[u]) {
        const v = item.to;
        const w = item.w;
        const k = ekey(nodes[u], nodes[v]);
        currentEdge = k;
        const candidate = dist[u] + w;
        if (!settled[v] && candidate < dist[v]) {
          const old = dist[v];
          dist[v] = candidate;
          pred[v] = u;
          steps.push(
            out(
              at("dist[v] = dist[u] + w"),
              `Relax ${nodes[u]} → ${nodes[v]}: ${ds(old)} → ${candidate}`,
              `dist[${nodes[u]}] + w(${nodes[u]}–${nodes[v]}) = ${dist[u]} + ${w} = ${candidate}, which is smaller than ${ds(old)}. Update dist[${nodes[v]}] = ${candidate}.`,
              scene({ [u]: "active", [v]: "compare" }, `relax edge ${nodes[u]}–${nodes[v]}`),
              vars([{ label: "edge", value: `${nodes[u]}–${nodes[v]} (${w})`, tone: "compare" }, { label: "candidate", value: candidate, tone: "found" }])
            )
          );
        } else {
          steps.push(
            out(
              at("if dist[u] + w < dist[v]"),
              settled[v] ? `${nodes[v]} is already settled` : `${nodes[u]} → ${nodes[v]} does not improve`,
              settled[v]
                ? `${nodes[v]} already has its final distance ${dist[v]}. Because edge weights are non-negative, adding more edges cannot produce a shorter route to a settled vertex.`
                : `candidate = dist[${nodes[u]}] + ${w} = ${candidate} is not smaller than dist[${nodes[v]}] = ${ds(dist[v])}; keep the old estimate.`,
              scene({ [u]: "active", [v]: settled[v] ? "good" : "compare" }, `check edge ${nodes[u]}–${nodes[v]}`),
              vars([{ label: "edge", value: `${nodes[u]}–${nodes[v]} (${w})`, tone: "compare" }, { label: "candidate", value: candidate }])
            )
          );
        }
        currentEdge = null;
      }
      currentEdge = null;
    }

    const result = nodes.map((x, i) => `${x}:${ds(dist[i])}`).join(" · ");
    void INF;
    steps.push(
      out(
        at("return dist"),
        "Shortest paths are final",
        `From ${start}: ${result}. Distances shown as ∞ correspond to vertices with no path from the source in this graph. The highlighted blue edges form the shortest-path tree recorded by the relaxations.`,
        scene({}, "settled cloud · shortest-path tree in blue"),
        vars([{ label: "source", value: start, tone: "special" }, { label: "settled", value: settledText(), tone: "good" }]),
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M17 — Tree DP                                                      */
/* ================================================================== */

const treeDp = defineLesson(
  {
    id: "tree-dp",
    title: "Tree DP",
    level: "Medium",
    group: "Trees · DP",
    blurb:
      "On a tree, dynamic programming becomes a post-order fold. For each node, compute the best answer for its subtree under two states — take it or skip it — and pass both numbers to its parent.",
    problem: "Maximum-weight independent set on a tree",
    time: "O(n)",
    space: "O(n)",
    pattern: "DP on trees · take/skip states",
    input: {
      default: "4, 1, 10, 3, 5, 2, 8",
      hint: "1–7 non-negative weights in level order of a complete binary tree. Index i has children 2i+1 and 2i+2.",
    },
    points: [
      "take[u] = weight[u] + skip[left] + skip[right] — taking u forbids taking either child.",
      "skip[u] = max(take[left], skip[left]) + max(take[right], skip[right]) — skipping u lets each child choose its better state.",
      "Answers for the whole tree sit at the root: max(take[0], skip[0]).",
    ],
    pitfall: "The loop must run bottom-up (from n−1 down to 0). With heap indexing, children always have larger indices than their parent.",
  },
  `
def tree_dp(weights):
    n = len(weights)
    take = [0] * n
    skip = [0] * n
    for u in range(n - 1, -1, -1):
        take[u] = weights[u]
        skip[u] = 0
        left, right = 2 * u + 1, 2 * u + 2
        if left < n:
            take[u] += skip[left]
            skip[u] += max(take[left], skip[left])
        if right < n:
            take[u] += skip[right]
            skip[u] += max(take[right], skip[right])
    return max(take[0], skip[0])
`,
  (input, at) => {
    const weights = parseInts(input, "weights");
    const n = weights.length;
    if (n < 1 || n > 7) throw new Error("Use between 1 and 7 weights so each tree state stays readable.");
    if (weights.some((w) => !Number.isInteger(w) || w < 0 || w > 99)) throw new Error("Weights must be whole numbers from 0 to 99.");
    const children: Record<number, number[]> = {};
    for (let u = 0; u < n; u++) {
      children[u] = [];
      if (2 * u + 1 < n) children[u].push(2 * u + 1);
      if (2 * u + 2 < n) children[u].push(2 * u + 2);
    }
    const pos = layoutIdxTree(children, 0, { xSpan: 500, ySpan: 250 });
    const take = Array<number>(n).fill(0);
    const skip = Array<number>(n).fill(0);
    const computed = new Set<number>();
    const steps: TraceStep[] = [];
    let activeU: number | null = null;
    let tagU: number | null = null;
    const scene = (over: Record<number, Tone> = {}, caption?: string) =>
      networkScene({
        nodes: Array.from({ length: n }, (_, u) => {
          const p = pos.get(u)!;
          let tone: Tone = "idle";
          if (over[u]) tone = over[u] as Tone;
          else if (u === activeU) tone = "active";
          else if (computed.has(u)) tone = "good";
          return {
            id: u,
            label: String(weights[u]),
            tag: computed.has(u) || tagU === u ? `T${take[u]}/S${skip[u]}` : undefined,
            x: p.x,
            y: p.y,
            tone,
          };
        }),
        edges: Array.from({ length: n }, (_, u) =>
          children[u].map((c) => ({ from: u, to: c, directed: true, tone: "idle" as Tone }))
        ).flat(),
        caption: caption ?? "T = best if this node is taken · S = best if skipped",
      });
    const vars = (u: number, extra: VarItem[] = []): VarItem[] => [
      { label: "u", value: u, tone: "active" },
      { label: "take[u]", value: computed.has(u) || tagU === u ? take[u] : "—", tone: "found" },
      { label: "skip[u]", value: computed.has(u) || tagU === u ? skip[u] : "—" },
      ...extra,
    ];

    steps.push(
      out(
        at("take = [0] * n"),
        "Two states per node",
        `The tree has ${n} node${n === 1 ? "" : "s"} in level order. take[u] will hold the best value in u's subtree if u is taken; skip[u] will hold the best value if u is skipped.`,
        scene({}, "empty DP tables"),
        [{ label: "n", value: n }, { label: "weights", value: numsText(weights) }]
      )
    );

    for (let u = n - 1; u >= 0; u--) {
      activeU = u;
      steps.push(
        out(
          at("for u in range(n - 1, -1, -1)"),
          `Process node ${u} (weight ${weights[u]})`,
          `Reverse index order is a post-order for a complete binary tree: both children of ${u} (if any) already have their answers.`,
          scene({}, `post-order · u = ${u}`),
          vars(u)
        )
      );
      take[u] = weights[u];
      skip[u] = 0;
      tagU = u;
      steps.push(
        out(
          at("take[u] = weights[u]"),
          `Base states for node ${u}`,
          `Taking ${u} starts at its own weight ${weights[u]}; skipping it starts at 0. Children will add their contributions next.`,
          scene({}, "start states"),
          vars(u)
        )
      );
      const left = 2 * u + 1;
      const right = 2 * u + 2;
      if (left < n) {
        take[u] += skip[left];
        steps.push(
          out(
            at("take[u] += skip[left]"),
            `If ${u} is taken, child ${left} must be skipped`,
            `take[${u}] = ${weights[u]} + skip[${left}] = ${take[u]}. An independent set cannot contain both a node and its child.`,
            scene({ [left]: "compare" }, `take[${u}] += skip[${left}]`),
            vars(u)
          )
        );
        skip[u] += Math.max(take[left], skip[left]);
        steps.push(
          out(
            at("skip[u] += max(take[left], skip[left])"),
            `If ${u} is skipped, child ${left} picks its better state`,
            `max(take[${left}], skip[${left}]) = max(${take[left]}, ${skip[left]}) = ${Math.max(take[left], skip[left])}. skip[${u}] becomes ${skip[u]}.`,
            scene({ [left]: "path" }, `skip[${u}] += max(take[${left}], skip[${left}])`),
            vars(u)
          )
        );
      }
      if (right < n) {
        take[u] += skip[right];
        steps.push(
          out(
            at("take[u] += skip[right]"),
            `Add the right child's skip value`,
            `take[${u}] = ${take[u] - skip[right]} + skip[${right}] = ${take[u]}. Both children are now excluded from the take-state.`,
            scene({ [right]: "compare" }, `take[${u}] += skip[${right}]`),
            vars(u)
          )
        );
        skip[u] += Math.max(take[right], skip[right]);
        steps.push(
          out(
            at("skip[u] += max(take[right], skip[right])"),
            `Add the right child's best state`,
            `max(take[${right}], skip[${right}]) = max(${take[right]}, ${skip[right]}) = ${Math.max(take[right], skip[right])}. skip[${u}] becomes ${skip[u]}.`,
            scene({ [right]: "path" }, `skip[${u}] += max(take[${right}], skip[${right}])`),
            vars(u)
          )
        );
      }
      computed.add(u);
      tagU = null;
      activeU = null;
    }

    const pick = (u: number, parentTaken: boolean) => {
      if (u >= n) return;
      const left = 2 * u + 1;
      const right = 2 * u + 2;
      if (parentTaken) {
        pick(left, false);
        pick(right, false);
        return;
      }
      if (take[u] > skip[u]) {
        chosen.push(u);
        pick(left, true);
        pick(right, true);
      } else {
        pick(left, false);
        pick(right, false);
      }
    };
    const chosen: number[] = [];
    pick(0, false);
    const best = Math.max(take[0], skip[0]);
    const chosenSet = new Set(chosen);
    steps.push(
      out(
        at("return max(take[0], skip[0])"),
        `Best independent set: value ${best}`,
        `At root 0, take = ${take[0]} and skip = ${skip[0]}, so the answer is ${best}. Reconstructing by choosing the larger state gives nodes {${chosen.join(", ") || "none"}}; no parent and child are both selected.`,
        networkScene({
          nodes: Array.from({ length: n }, (_, u) => ({
            id: u,
            label: String(weights[u]),
            tag: `T${take[u]}/S${skip[u]}`,
            x: pos.get(u)!.x,
            y: pos.get(u)!.y,
            tone: chosenSet.has(u) ? ("found" as Tone) : ("muted" as Tone),
          })),
          edges: Array.from({ length: n }, (_, u) =>
            children[u].map((c) => ({ from: u, to: c, directed: true, tone: "idle" as Tone }))
          ).flat(),
          caption: "teal nodes are taken · no edge joins two taken nodes",
        }),
        [
          { label: "root take", value: take[0], tone: chosenSet.has(0) ? "found" : undefined },
          { label: "root skip", value: skip[0], tone: chosenSet.has(0) ? undefined : "found" },
          { label: "chosen nodes", value: chosen.join(", ") || "none", tone: "found" },
        ],
        String(best)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M18 — String DP (LCS)                                              */
/* ================================================================== */

const stringDp = defineLesson(
  {
    id: "string-dp",
    title: "String DP",
    level: "Medium",
    group: "Dynamic programming",
    blurb:
      "Compare two strings character by character. If the current characters match, extend the diagonal solution by one. If they differ, take the better of dropping a character from either string. The table turns an exponential search into a grid.",
    problem: "Longest common subsequence",
    time: "O(m × n)",
    space: "O(m × n)",
    pattern: "DP on two strings",
    input: {
      default: "stone | tone",
      hint: "string A | string B. 1–6 letters or digits each, no spaces. The grid has (len(A)+1) × (len(B)+1) cells.",
    },
    points: [
      "A match at (i, j) uses the diagonal cell: dp[i][j] = dp[i−1][j−1] + 1.",
      "A mismatch cannot pair the two characters, so dp[i][j] = max(dp[i−1][j], dp[i][j−1]).",
      "Walk backwards from dp[m][n]: diagonal = matched character, up or left = skip a character. The visited cells spell the LCS in reverse.",
    ],
    pitfall: "A subsequence does not need to be contiguous. That is why a mismatch only drops one character and the match formula adds exactly 1.",
  },
  `
def lcs(s, t):
    m, n = len(s), len(t)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if s[i - 1] == t[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    i, j, out = m, n, []
    while i > 0 and j > 0:
        if s[i - 1] == t[j - 1]:
            out.append(s[i - 1])
            i -= 1
            j -= 1
        elif dp[i - 1][j] >= dp[i][j - 1]:
            i -= 1
        else:
            j -= 1
    return dp[m][n], "".join(reversed(out))
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: string A | string B.");
    const sArr = [...p[0]];
    const tArr = [...p[1]];
    if (sArr.some((ch) => /\s|\|/.test(ch)) || tArr.some((ch) => /\s|\|/.test(ch))) throw new Error("Strings cannot contain spaces.");
    if (sArr.length < 1 || tArr.length < 1) throw new Error("Give both strings at least one character.");
    if (sArr.length > 6 || tArr.length > 6) throw new Error("Keep both strings to 6 characters or fewer so the 3D table stays readable.");
    const s = sArr.join("");
    const t = tArr.join("");
    const m = sArr.length;
    const n = tArr.length;
    const rows = m + 1;
    const cols = n + 1;
    const dp: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    const steps: TraceStep[] = [];
    const rowLabels = ["∅", ...sArr];
    const colLabels = ["∅", ...tArr];
    const maxLen = Math.max(1, Math.min(m, n));
    const matchCells = new Set<string>();
    const pathCells = new Set<string>();
    const heights = () => dp.map((row) => row.map((v) => (v > 0 ? 0.12 + 0.55 * Math.sqrt(v / maxLen) : 0)));

    const scene = (
      over: Record<string, Tone> = {},
      opts: { match?: Set<string>; path?: Set<string>; caption?: string } = {}
    ) => {
      const tones: Tone[][] = dp.map((row, r) =>
        row.map((v, c) => {
          const key = `${r},${c}`;
          if (over[key]) return over[key];
          if (opts.match?.has(key)) return "found";
          if (opts.path?.has(key)) return "path";
          return v > 0 ? "idle" : "muted";
        })
      );
      return gridScene({
        rows,
        cols,
        values: dp,
        tones,
        heights: heights(),
        rowLabels,
        colLabels,
        caption: opts.caption ?? "rows built from A · columns built from B",
      });
    };

    steps.push(
      out(
        at("dp = [[0] * (n + 1) for _ in range(m + 1)]"),
        "A table of shared prefixes",
        `A = "${s}" has ${m} character${m === 1 ? "" : "s"}; B = "${t}" has ${n}. dp[i][j] is the LCS length of A[0…i) and B[0…j). Row 0 and column 0 are 0 because an empty string shares nothing.`,
        scene({}, { caption: "dp — zero borders" }),
        [{ label: "m", value: m }, { label: "n", value: n }]
      )
    );

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const key = `${i},${j}`;
        if (sArr[i - 1] === tArr[j - 1]) {
          const prev = dp[i - 1][j - 1];
          dp[i][j] = prev + 1;
          steps.push(
            out(
              at("dp[i][j] = dp[i - 1][j - 1] + 1"),
              `A[${i - 1}] = B[${j - 1}] = '${sArr[i - 1]}' — match!`,
              `The current characters are equal, so they can extend a common subsequence of the prefixes ending one character earlier. dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${prev} + 1 = ${dp[i][j]}.`,
              scene(
                { [key]: "active", [`${i - 1},${j - 1}`]: "compare" },
                { caption: "diagonal match → +1" }
              ),
              [
                { label: "i", value: i, tone: "active" },
                { label: "j", value: j, tone: "active" },
                { label: "match", value: `'${sArr[i - 1]}'`, tone: "found" },
                { label: "dp[i][j]", value: dp[i][j], tone: "found" },
              ]
            )
          );
        } else {
          const top = dp[i - 1][j];
          const left = dp[i][j - 1];
          dp[i][j] = Math.max(top, left);
          steps.push(
            out(
              at("dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])"),
              `'${sArr[i - 1]}' ≠ '${tArr[j - 1]}' — choose a side`,
              `The characters differ, so they cannot both be the next match. Drop A's character (dp[${i - 1}][${j}] = ${top}) or B's character (dp[${i}][${j - 1}] = ${left}); keep the larger: ${dp[i][j]}.`,
              scene(
                { [key]: "active", [`${i - 1},${j}`]: "compare", [`${i},${j - 1}`]: "path" },
                { caption: top >= left ? "mismatch → inherit from above" : "mismatch → inherit from the left" }
              ),
              [
                { label: "i", value: i, tone: "active" },
                { label: "j", value: j, tone: "active" },
                { label: "top", value: top, tone: "compare" },
                { label: "left", value: left, tone: "path" },
              ]
            )
          );
        }
      }
    }

    let i = m;
    let j = n;
    const outChars: string[] = [];
    steps.push(
      out(
        at("i, j, out = m, n, []"),
        `Walk back from dp[${m}][${n}] = ${dp[m][n]}`,
        "Start at the bottom-right cell and move towards the empty border. Every match contributes a character; a mismatch moves up or left and contributes nothing.",
        scene({ [`${m},${n}`]: "active" }, { caption: "start backtracking at bottom-right" }),
        [{ label: "i", value: i, tone: "active" }, { label: "j", value: j, tone: "active" }, { label: "out", value: "∅" }]
      )
    );
    while (i > 0 && j > 0) {
      const key = `${i},${j}`;
      if (sArr[i - 1] === tArr[j - 1]) {
        outChars.push(sArr[i - 1]);
        matchCells.add(key);
        steps.push(
          out(
            at("out.append(s[i - 1])"),
            `Match '${sArr[i - 1]}' — take it`,
            `A[${i - 1}] and B[${j - 1}] are both '${sArr[i - 1]}', and dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1. Append '${sArr[i - 1]}', then move diagonally up-left.`,
            scene({ [key]: "active" }, { match: matchCells, path: pathCells, caption: "diagonal step adds a character" }),
            [{ label: "i", value: i, tone: "active" }, { label: "j", value: j, tone: "active" }, { label: "out (reversed)", value: outChars.slice().reverse().join(""), tone: "found" }]
          )
        );
        i--;
        j--;
      } else if (dp[i - 1][j] >= dp[i][j - 1]) {
        pathCells.add(key);
        steps.push(
          out(
            at("i -= 1", 2),
            "Mismatch — move up",
            `dp[${i - 1}][${j}] = ${dp[i - 1][j]} is at least dp[${i}][${j - 1}] = ${dp[i][j - 1]}, so the current B character is not part of an LCS here. Decrease i.`,
            scene({ [key]: "compare" }, { match: matchCells, path: pathCells, caption: "up: ignore A[i−1]" }),
            [{ label: "i", value: i - 1, tone: "active" }, { label: "j", value: j, tone: "path" }, { label: "out (reversed)", value: outChars.slice().reverse().join("") }]
          )
        );
        i--;
      } else {
        pathCells.add(key);
        steps.push(
          out(
            at("j -= 1", 2),
            "Mismatch — move left",
            `dp[${i}][${j - 1}] = ${dp[i][j - 1]} is larger than dp[${i - 1}][${j}] = ${dp[i - 1][j]}, so this A character is not part of an LCS here. Decrease j.`,
            scene({ [key]: "compare" }, { match: matchCells, path: pathCells, caption: "left: ignore B[j−1]" }),
            [{ label: "i", value: i, tone: "active" }, { label: "j", value: j - 1, tone: "path" }, { label: "out (reversed)", value: outChars.slice().reverse().join("") }]
          )
        );
        j--;
      }
    }
    const lcsString = outChars.slice().reverse().join("");
    const result = `${dp[m][n]} · "${lcsString}"`;
    steps.push(
      out(
        at("return dp[m][n]"),
        `LCS length ${dp[m][n]}: "${lcsString}"`,
        `The highlighted diagonal cells are the matched characters. Reading them from top-left to bottom-right gives "${lcsString}", a longest subsequence common to "${s}" and "${t}". Its length is dp[${m}][${n}] = ${dp[m][n]}.`,
        scene({}, { match: matchCells, path: pathCells, caption: `LCS = "${lcsString}" · length ${dp[m][n]}` }),
        [
          { label: "length", value: dp[m][n], tone: "found" },
          { label: "LCS", value: lcsString || "∅", tone: "found" },
          { label: "matched pairs", value: matchCells.size },
        ],
        result
      )
    );
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const medium2Lessons: Lesson[] = [
  topologicalSort,
  monotonicStack,
  kruskal,
  dynamicProgramming,
  modularInverse,
  knapsack,
  dijkstra,
  treeDp,
  stringDp,
];

void minus;
void boolText;
void parts;
void rootChildren;
void circleLayout;
