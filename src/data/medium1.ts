import type { GridPointer, Lesson, Pointer, Tone, TraceStep, VarItem } from "../types";
import {
  bars,
  buildAdj,
  circleLayout,
  defineLesson,
  gridScene,
  layoutIdxTree,
  networkScene,
  parseInts,
  parseGraph,
  parseGridRows,
  parts,
  shapeOf,
} from "../lib/engine";
import type { At, GraphEdge } from "../lib/engine";

const minus = "\u2212";
const fmt = (n: number | string): string => (typeof n === "string" ? n : String(n).replace(/-/g, minus));
const numsText = (arr: number[]): string => `[${arr.join(", ")}]`;

function out(
  line: number,
  title: string,
  detail: string,
  scene: TraceStep["scene"],
  vars?: VarItem[],
  output?: string
): TraceStep {
  return { line, title, detail, scene, vars, output };
}

function ekey(a: string, b: string): string {
  return [a, b].sort().join("|");
}

function parseEdgeArray(text: string, label: string): GraphEdge[] {
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    const m = /^([A-Za-z][A-Za-z0-9]?)[-–]([A-Za-z][A-Za-z0-9]?)(?::(-?\d+))?$/.exec(token);
    if (!m) throw new Error(`${label}: edge "${token}" isn't in the form A-B.`);
    const u = m[1].toUpperCase();
    const v = m[2].toUpperCase();
    if (u === v) throw new Error("Self-loops aren't supported.");
    const key = [u, v].sort().join("|");
    if (seen.has(key)) throw new Error(`The edge ${u}-${v} is listed twice.`);
    seen.add(key);
    edges.push({ u, v, w: m[3] === undefined ? undefined : Number(m[3]) });
  }
  return edges;
}

function getStart(p: string[], nodes: string[], at: At, label = "start"): string {
  if (p.length < 2 || !p[1]) throw new Error(`Add the ${label} after '|', for example A-B, B-C | A.`);
  const raw = p[1].split(/[\s,]+/).filter(Boolean)[0];
  const s = raw.toUpperCase();
  if (!nodes.includes(s)) throw new Error(`The ${label} "${raw}" is not a node in the graph. ${label}s: ${nodes.join(", ")}.`);
  void at;
  return s;
}

const graphVars = (labelA: string, a: string, extra: VarItem[] = []): VarItem[] => [{ label: labelA, value: a, tone: "active" }, ...extra];

/* ================================================================== */
/*  M01 — DFS                                                          */
/* ================================================================== */

const dfs = defineLesson(
  {
    id: "dfs",
    title: "DFS",
    level: "Medium",
    group: "Graphs",
    blurb:
      "Depth-first search follows one path as far as it can before backing up. A visited set prevents cycles from trapping it; a recursion stack remembers where to return.",
    problem: "Preorder DFS on a graph",
    time: "O(V + E)",
    space: "O(V)",
    pattern: "Recursion / explicit stack",
    input: {
      default: "A-B, A-C, B-D, B-E, C-E, D-F, E-F | A",
      hint: "undirected edges | start. Node names are one letter; at most 8 nodes.",
    },
    points: [
      "Visit a node exactly once: add it to visited before exploring neighbours.",
      "Preorder records a node before recursing into its neighbours.",
      "Every edge is examined twice (once from each endpoint) in an undirected graph.",
    ],
    pitfall: "Mark a node visited when you first enter it, not after exploring all its neighbours, or cycles cause infinite recursion.",
  },
  `
def dfs(graph, start):
    visited = set()
    order = []

    def dfs(u):
        visited.add(u)
        order.append(u)
        for v in graph[u]:
            if v not in visited:
                dfs(v)
        return

    dfs(start)
    return order
`,
  (input, at) => {
    const p = parts(input);
    const { nodes, edges } = parseGraph(p[0]);
    if (edges.length > 12) throw new Error("Keep the graph to 12 edges or fewer.");
    const start = getStart(p, nodes, at);
    const adj = buildAdj(nodes, edges);
    const pos = circleLayout(nodes);
    const steps: TraceStep[] = [];
    const visited = new Set<string>();
    const order: string[] = [];
    const stack: string[] = [];
    const treeEdges = new Set<string>();
    let currentEdge: string | null = null;
    let checkingNode: string | null = null;
    let justExiting: string | null = null;
    let edgeNow: string | null = null;

    const scene = (caption?: string) =>
      networkScene({
        nodes: nodes.map((n) => {
          let tone: Tone = "idle";
          if (n === checkingNode) tone = "compare";
          else if (n === justExiting) tone = "special";
          else if (stack[stack.length - 1] === n) tone = "active";
          else if (stack.includes(n)) tone = "path";
          else if (visited.has(n)) tone = "good";
          return { id: n, label: n, x: pos[n].x, y: pos[n].y, tone };
        }),
        edges: edges.map((e) => {
          const k = ekey(e.u, e.v);
          const tone: Tone = k === edgeNow ? "compare" : treeEdges.has(k) ? "path" : "idle";
          return { from: e.u, to: e.v, tone };
        }),
        caption: caption ?? "the recursion stack is the highlighted path",
      });
    const vars = (): VarItem[] => [
      { label: "call stack", value: stack.length ? stack.join(" → ") : "—", tone: "path" },
      { label: "visited", value: visited.size ? `{${[...visited].join(", ")}}` : "∅" },
      { label: "preorder", value: order.length ? order.join(" → ") : "—", tone: "found" },
    ];
    void currentEdge;

    steps.push(
      out(
        at("visited = set()"),
        "Fresh search",
        `No nodes visited yet. DFS will begin at ${start}; recursion will explore one branch as far as possible.`,
        scene("not started"),
        vars()
      )
    );
    steps.push(
      out(
        at("dfs(start)"),
        `Call dfs(${start})`,
        `Start the recursive search at ${start}. From here on, the call stack is the list of nodes currently on the current path.`,
        scene("call dfs(" + start + ")"),
        vars()
      )
    );

    const walk = (u: string) => {
      stack.push(u);
      visited.add(u);
      edgeNow = null;
      checkingNode = null;
      steps.push(
        out(
          at("visited.add(u)"),
          `Enter dfs(${u})`,
          `Mark ${u} visited and push it on the recursion stack. It will never be entered again from another branch.`,
          scene(`enter ${u}`),
          vars()
        )
      );
      order.push(u);
      steps.push(
        out(
          at("order.append(u)"),
          `Record ${u}`,
          `Appending at entry makes this a preorder traversal: a node appears before all nodes first reached from it.`,
          scene(`visit ${u}`),
          vars(),
          order.join(" → ")
        )
      );
      for (const item of adj[u]) {
        const v = item.to;
        const k = ekey(u, v);
        if (!visited.has(v)) {
          edgeNow = k;
          checkingNode = v;
          steps.push(
            out(
              at("if v not in visited"),
              `Neighbour ${v} is unseen`,
              `${u} → ${v}: ${v} is not in visited, so the if is True and DFS recurses immediately.`,
              scene(`explore ${u} → ${v}`),
              vars()
            )
          );
          checkingNode = null;
          edgeNow = null;
          treeEdges.add(k);
          steps.push(
            out(
              at("dfs(v)"),
              `Recurse into ${v}`,
              `Follow edge ${u}–${v}. ${u} stays on the stack while ${v} is fully explored. The edge joins the DFS tree.`,
              scene(`descend to ${v}`),
              vars()
            )
          );
          walk(v);
        } else {
          edgeNow = k;
          checkingNode = null;
          steps.push(
            out(
              at("if v not in visited"),
              `Skip ${u} → ${v}`,
              `${v} is already visited. Looking at an old neighbour is exactly how cycles are ignored, so DFS does not recurse.`,
              scene(`skip back-edge ${u} → ${v}`),
              vars()
            )
          );
          edgeNow = null;
        }
      }
      stack.pop();
      justExiting = u;
      edgeNow = null;
      checkingNode = null;
      steps.push(
        out(
          at("return", 2),
          `Finish ${u}`,
          u === start
            ? `All branches reachable from ${start} are done. Unwind the final call and return the preorder.`
            : `Every neighbour of ${u} has been processed. Pop ${u} from the stack and return to its caller.`,
          scene(`leave ${u}`),
          vars()
        )
      );
      justExiting = null;
    };

    walk(start);

    const reachable = nodes.filter((n) => visited.has(n));
    steps.push(
      out(
        at("return order"),
        "DFS complete",
        `Preorder: ${order.join(" → ")}. The highlighted edges form the DFS tree; non-tree edges point to ancestors or already-finished branches.`,
        networkScene({
          nodes: nodes.map((n) => ({
            id: n,
            label: n,
            x: pos[n].x,
            y: pos[n].y,
            tone: visited.has(n) ? ("good" as Tone) : ("muted" as Tone),
          })),
          edges: edges.map((e) => {
            const k = ekey(e.u, e.v);
            return { from: e.u, to: e.v, tone: treeEdges.has(k) ? ("path" as Tone) : ("muted" as Tone) };
          }),
          caption: "DFS tree in blue · preorder = discovery order",
        }),
        vars(),
        order.join(" → ")
      )
    );
    if (reachable.length < nodes.length) {
      steps[steps.length - 1].detail += ` Unreachable from ${start}: ${nodes.filter((n) => !visited.has(n)).join(", ")}.`;
    }
    return steps;
  }
);

/* ================================================================== */
/*  M02 — BFS                                                          */
/* ================================================================== */

const bfs = defineLesson(
  {
    id: "bfs",
    title: "BFS",
    level: "Medium",
    group: "Graphs",
    blurb:
      "Breadth-first search explores in rings: every node at distance 1, then distance 2, and so on. A queue is the only data structure it needs.",
    problem: "Level-by-level BFS from a start node",
    time: "O(V + E)",
    space: "O(V)",
    pattern: "Queue / frontier",
    input: {
      default: "A-B, A-C, B-D, B-E, C-E, D-F, E-F | A",
      hint: "undirected edges | start. At most 8 nodes; try the same graph as DFS to compare.",
    },
    points: [
      "Mark a node visited as soon as it is enqueued, so it enters the queue at most once.",
      "Dequeue order is non-decreasing in distance from the start.",
      "BFS finds shortest paths in an unweighted graph.",
    ],
    pitfall: "If you mark visited when dequeuing instead of enqueueing, the same node can be added several times.",
  },
  `
from collections import deque
def bfs(graph, start):
    visited = {start}
    order = []
    queue = deque([start])
    while queue:
        u = queue.popleft()
        order.append(u)
        for v in graph[u]:
            if v not in visited:
                visited.add(v)
                queue.append(v)
    return order
`,
  (input, at) => {
    const p = parts(input);
    const { nodes, edges } = parseGraph(p[0]);
    if (edges.length > 12) throw new Error("Keep the graph to 12 edges or fewer.");
    const start = getStart(p, nodes, at);
    const adj = buildAdj(nodes, edges);
    const pos = circleLayout(nodes);
    const steps: TraceStep[] = [];
    const visited = new Set<string>([start]);
    const order: string[] = [];
    const queue: string[] = [];
    const treeEdges = new Set<string>();
    let activeU: string | null = null;
    let checkingNode: string | null = null;
    let currentEdge: string | null = null;
    let justDiscovered: string | null = null;

    const scene = (caption?: string) =>
      networkScene({
        nodes: nodes.map((n) => {
          let tone: Tone = "idle";
          if (n === activeU) tone = "active";
          else if (n === checkingNode) tone = "compare";
          else if (n === justDiscovered) tone = "special";
          else if (queue.includes(n)) tone = "special";
          else if (order.includes(n)) tone = "good";
          else if (visited.has(n)) tone = "good";
          return { id: n, label: n, x: pos[n].x, y: pos[n].y, tone };
        }),
        edges: edges.map((e) => {
          const k = ekey(e.u, e.v);
          const tone: Tone = k === currentEdge ? "compare" : treeEdges.has(k) ? "path" : "idle";
          return { from: e.u, to: e.v, tone };
        }),
        caption: caption ?? "queue = yellow · processed = teal",
      });
    const vars = (): VarItem[] => [
      { label: "queue", value: queue.length ? queue.join(" → ") : "∅", tone: "special" },
      { label: "visited", value: `{${[...visited].join(", ")}}` },
      { label: "order", value: order.length ? order.join(" → ") : "—", tone: "found" },
    ];

    steps.push(
      out(
        at("visited = {start}"),
        "Start small",
        `The start node ${start} is marked visited immediately. order is empty and the queue is not built yet.`,
        scene("initialise"),
        vars()
      )
    );
    steps.push(
      out(
        at("order = []"),
        "Answer list is empty",
        "BFS order will be appended each time a node is removed from the front of the queue.",
        scene("initialise"),
        vars()
      )
    );
    queue.push(start);
    steps.push(
      out(
        at("queue = deque([start])"),
        `Enqueue ${start}`,
        `The queue now holds [${start}]. It is the only frontier node.`,
        scene("start is in the queue"),
        vars()
      )
    );

    while (queue.length) {
      steps.push(
        out(
          at("while queue"),
          "Queue is non-empty",
          `Waiting in the queue: ${queue.join(", ")}. All of these are at the same distance from ${start}.`,
          scene("while queue:"),
          vars()
        )
      );
      const u = queue.shift()!;
      activeU = u;
      checkingNode = null;
      currentEdge = null;
      justDiscovered = null;
      steps.push(
        out(
          at("u = queue.popleft()"),
          `Dequeue ${u}`,
          `queue.popleft() removes the front node, ${u}. It becomes the current node.`,
          scene(`pop ${u}`),
          vars()
        )
      );
      order.push(u);
      steps.push(
        out(
          at("order.append(u)"),
          `Add ${u} to the order`,
          `Record ${u}. order = ${order.join(" → ")}.`,
          scene(`record ${u}`),
          vars(),
          order.join(" → ")
        )
      );
      activeU = null;
      for (const item of adj[u]) {
        const v = item.to;
        const k = ekey(u, v);
        if (!visited.has(v)) {
          currentEdge = k;
          checkingNode = v;
          steps.push(
            out(
              at("if v not in visited"),
              `Discover ${v} from ${u}`,
              `${u} → ${v}: ${v} is still unseen. Mark it visited *now*, before adding it to the queue.`,
              scene(`check ${u} → ${v}`),
              vars()
            )
          );
          visited.add(v);
          checkingNode = null;
          justDiscovered = v;
          steps.push(
            out(
              at("visited.add(v)"),
              `Mark ${v} visited`,
              `${v} is now in visited. This prevents another neighbour from enqueueing it a second time.`,
              scene(`mark ${v}`),
              vars()
            )
          );
          queue.push(v);
          treeEdges.add(k);
          steps.push(
            out(
              at("queue.append(v)"),
              `Enqueue ${v}`,
              `${v} joins the back of the queue. BFS tree edge ${u}–${v} is born. Queue is now [${queue.join(", ")}].`,
              scene(`enqueue ${v}`),
              vars()
            )
          );
          justDiscovered = null;
          currentEdge = null;
        } else {
          currentEdge = k;
          checkingNode = null;
          steps.push(
            out(
              at("if v not in visited"),
              `Skip ${u} → ${v}`,
              `${v} is already visited, so it is not enqueued again. Without this check a cycle would make the queue grow forever.`,
              scene(`skip visited ${v}`),
              vars()
            )
          );
          currentEdge = null;
        }
      }
      activeU = null;
      checkingNode = null;
      justDiscovered = null;
    }

    steps.push(
      out(
        at("while queue"),
        "Queue drained",
        "The queue is empty, so there is no frontier left to expand. BFS is finished.",
        scene("queue empty"),
        vars()
      )
    );
    steps.push(
      out(
        at("return order"),
        "BFS complete",
        `Queue order = ${order.join(" → ")}. Nodes appear in non-decreasing distance from ${start}.`,
        networkScene({
          nodes: nodes.map((n) => ({ id: n, label: n, x: pos[n].x, y: pos[n].y, tone: visited.has(n) ? ("good" as Tone) : ("muted" as Tone) })),
          edges: edges.map((e) => {
            const k = ekey(e.u, e.v);
            return { from: e.u, to: e.v, tone: treeEdges.has(k) ? ("path" as Tone) : ("muted" as Tone) };
          }),
          caption: "BFS tree in blue · order = dequeue order",
        }),
        vars(),
        order.join(" → ")
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M03 — Level Order Tree Traversal                                   */
/* ================================================================== */

interface BinNode {
  id: number;
  val: number;
  left: number;
  right: number;
}

function parseLevelTree(input: string): BinNode[] {
  const tokens = input.split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) throw new Error("Write the level-order values of a binary tree, e.g. 3, 9, 20, null, null, 15, 7.");
  if (tokens.length > 21) throw new Error("Keep the serialization to at most 21 tokens (values and nulls).");
  const parsed: (number | null)[] = tokens.map((t) => {
    if (/^(null|none|#)$/i.test(t)) return null;
    const n = Number(t);
    if (!Number.isFinite(n)) throw new Error(`"${t}" is not a number or null.`);
    return n;
  });
  if (parsed[0] === null) throw new Error("The root cannot be null for this lesson.");
  const nodes: BinNode[] = [{ id: 0, val: parsed[0] as number, left: -1, right: -1 }];
  const q: number[] = [0];
  let idx = 1;
  while (q.length && idx < parsed.length) {
    const p = q.shift()!;
    const l = parsed[idx++];
    if (l !== undefined && l !== null) {
      const id = nodes.length;
      nodes.push({ id, val: l, left: -1, right: -1 });
      nodes[p].left = id;
      q.push(id);
    }
    const r = parsed[idx++];
    if (r !== undefined && r !== null) {
      const id = nodes.length;
      nodes.push({ id, val: r, left: -1, right: -1 });
      nodes[p].right = id;
      q.push(id);
    }
  }
  if (idx < parsed.length) {
    throw new Error("Too many values for a binary tree. Add nulls to describe missing children before later nodes.");
  }
  return nodes;
}

const levelOrder = defineLesson(
  {
    id: "level-order",
    title: "Level Order Tree Traversal",
    level: "Medium",
    group: "Trees",
    blurb:
      "BFS on a tree visits all nodes at depth d before any node at depth d+1. Processing the queue in layers is what turns a linear order into a list of levels.",
    problem: "Return the tree level by level",
    time: "O(n)",
    space: "O(width)",
    pattern: "BFS by layers",
    input: {
      default: "3, 9, 20, null, null, 15, 7",
      hint: "Level-order serialization. Use null for missing children; up to 21 tokens. Try 1, 2, 3, 4, 5, null, null.",
    },
    points: [
      "Snapshot len(queue) at the start of a layer: exactly that many nodes belong to the current level.",
      "Every node is enqueued and dequeued once.",
      "The queue's maximum size is the tree's width.",
    ],
    pitfall: "Do not loop over the whole queue — new children are being appended while you work. Freeze the count with range(len(queue)).",
  },
  `
from collections import deque
def level_order(root):
    if root is None:
        return []
    levels = []
    queue = deque([root])
    while queue:
        level = []
        for _ in range(len(queue)):
            node = queue.popleft()
            level.append(node.val)
            if node.left:
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
        levels.append(level)
    return levels
`,
  (input, at) => {
    const nodes = parseLevelTree(input);
    const children: Record<number, number[]> = {};
    for (const n of nodes) {
      children[n.id] = [];
      if (n.left !== -1) children[n.id].push(n.left);
      if (n.right !== -1) children[n.id].push(n.right);
    }
    const pos = layoutIdxTree(children, 0, { xSpan: 520, ySpan: 250 });
    const byId: Record<number, BinNode> = {};
    for (const n of nodes) byId[n.id] = n;
    const treeEdges: { p: number; c: number }[] = [];
    for (const n of nodes) {
      if (n.left !== -1) treeEdges.push({ p: n.id, c: n.left });
      if (n.right !== -1) treeEdges.push({ p: n.id, c: n.right });
    }
    const discovered = new Set<number>();
    const done = new Set<number>();
    const inLayer: number[] = [];
    let activeId: number | null = null;
    let queueIds: number[] = [0];
    let levelsOut: number[][] = [];
    let level: number[] = [];
    const steps: TraceStep[] = [];

    const scene = (overrides: Record<number, Tone> = {}, caption?: string) =>
      networkScene({
        nodes: nodes.map((n) => {
          const p = pos.get(n.id)!;
          let tone: Tone = "idle";
          if (n.id === activeId) tone = "active";
          else if (queueIds.includes(n.id)) tone = "special";
          else if (done.has(n.id) || inLayer.includes(n.id)) tone = "good";
          else if (n.id === 0) tone = "compare";
          return {
            id: n.id,
            label: String(n.val),
            x: p.x,
            y: p.y,
            tone: overrides[n.id] ?? tone,
          };
        }),
        edges: treeEdges.map((e) => ({
          from: e.p,
          to: e.c,
          tone: discovered.has(e.c) ? ("path" as Tone) : ("idle" as Tone),
          directed: true,
        })),
        caption: caption ?? "queue = yellow · current level grows left to right",
      });
    const qText = () => (queueIds.length ? `[${queueIds.map((id) => byId[id].val).join(", ")}]` : "[]");
    const lvlText = () => (level.length ? `[${level.join(", ")}]` : "[]");
    const lvlsText = () => JSON.stringify(levelsOut).replace(/,/g, ", ");
    const vars = (): VarItem[] => [
      { label: "queue", value: qText(), tone: "special" },
      { label: "level", value: lvlText(), tone: "found" },
      { label: "levels", value: lvlsText() },
    ];
    const outputSoFar = () => lvlsText();

    steps.push(
      out(
        at("levels = []"),
        "Output list is empty",
        `The tree has ${nodes.length} node${nodes.length === 1 ? "" : "s"}. levels will collect one inner list per depth, starting from the root at depth 0.`,
        scene({}, "root = first level"),
        [
          { label: "levels", value: "[]" },
          { label: "queue", value: "[]", tone: "special" },
        ]
      )
    );
    steps.push(
      out(
        at("queue = deque([root])"),
        "Enqueue the root",
        `The root (value ${nodes[0].val}) is the only node at depth 0, so the queue starts as [${nodes[0].val}].`,
        scene({}, "queue = [root]"),
        vars()
      )
    );

    let depth = 0;
    while (queueIds.length) {
      done.add(queueIds.length ? -1 : -1);
      for (const id of inLayer.splice(0)) done.add(id);
      activeId = null;
      steps.push(
        out(
          at("while queue"),
          `Begin depth ${depth}`,
          `The queue holds ${queueIds.length} node${queueIds.length === 1 ? "" : "s"} at depth ${depth}: ${qText()}. That count is frozen by len(queue) for this layer.`,
          scene({}, `outer loop · depth ${depth}`),
          vars()
        )
      );
      level = [];
      steps.push(
        out(
          at("level = []"),
          `Start the level ${depth} list`,
          "level is a fresh empty list. Nodes are appended to it as they are popped.",
          scene({}, "collect one level"),
          vars()
        )
      );
      const layerSize = queueIds.length;
      for (let k = 0; k < layerSize; k++) {
        const id = queueIds.shift()!;
        const u = byId[id];
        activeId = id;
        steps.push(
          out(
            at("node = queue.popleft()"),
            `Pop ${u.val} from the queue`,
            `This is the frozen count's step ${k + 1}/${layerSize}. The queue now has ${qText()}; its children are not in it yet.`,
            scene({ [id]: "active" }, `pop depth ${depth} node`),
            vars()
          )
        );
        level.push(u.val);
        inLayer.push(id);
        steps.push(
          out(
            at("level.append(node.val)"),
            `Append ${u.val} to this level`,
            `The current level list becomes ${lvlText()}.`,
            scene({ [id]: "active" }, "collect values"),
            vars()
          )
        );
        activeId = null;
        if (u.left !== -1) {
          const c = u.left;
          queueIds.push(c);
          discovered.add(c);
          steps.push(
            out(
              at("queue.append(node.left)"),
              u.right !== -1 ? `Left child ${byId[c].val} enters the queue` : `Only child ${byId[c].val} enters the queue`,
              `${byId[c].val} is at depth ${depth + 1}. It waits behind every other node already in the queue. Queue: ${qText()}.`,
              scene({ [c]: "special" }, "enqueue next-level children"),
              vars()
            )
          );
          activeId = null;
        }
        if (u.right !== -1) {
          const c = u.right;
          queueIds.push(c);
          discovered.add(c);
          steps.push(
            out(
              at("queue.append(node.right)"),
              `Right child ${byId[c].val} enters the queue`,
              `Both children are now queued for depth ${depth + 1}. A missing child (null) would simply be skipped. Queue: ${qText()}.`,
              scene({ [c]: "special" }, "enqueue next-level children"),
              vars()
            )
          );
          activeId = null;
        }
      }
      levelsOut.push([...level]);
      for (const id of inLayer) done.add(id);
      inLayer.length = 0;
      depth++;
      steps.push(
        out(
          at("levels.append(level)"),
          `Depth ${depth - 1} is complete`,
          `levels is now ${lvlsText()}. ${queueIds.length ? `Depth ${depth} already has ${queueIds.length} node${queueIds.length === 1 ? "" : "s"} waiting in the queue.` : "The queue is empty, so there are no deeper levels."}`,
          scene({}, `levels = ${lvlsText()}`),
          vars(),
          outputSoFar()
        )
      );
    }

    steps.push(
      out(
        at("return levels"),
        "Level order complete",
        `The queue emptied after depth ${depth - 1}. levels = ${lvlsText()}. Every parent appeared before its children, and all nodes of one depth are grouped together.`,
        scene({}, "traversal finished"),
        vars(),
        lvlsText()
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M04 — Multi-source BFS                                             */
/* ================================================================== */

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const multiSourceBfs = defineLesson(
  {
    id: "multi-source-bfs",
    title: "Multi-source BFS",
    level: "Medium",
    group: "Graphs & grids",
    blurb:
      "Start BFS from many sources at once. Every fresh cell is reached at its minimum distance from the nearest source, because all sources begin at distance 0 in the same queue.",
    problem: "Rotten oranges — minutes until no fresh cell remains",
    time: "O(R × C)",
    space: "O(R × C)",
    pattern: "BFS from a super-source",
    input: {
      default: "2 1 1 0 1 / 1 1 0 1 1 / 0 1 1 1 0 / 1 1 0 1 2",
      hint: "rows separated by '/', 2–5 columns each. 2 = source, 1 = fresh, 0 = empty. At most 5×5.",
    },
    points: [
      "Put every source in the queue with distance 0 before the first pop.",
      "The first time a cell is reached is its shortest distance to any source.",
      "Track fresh cells remaining; if any survive, some fresh cell was unreachable and the answer is −1.",
    ],
    pitfall: "Running a separate BFS from each source is correct but slow. All sources share one queue and one visited marking.",
  },
  `
from collections import deque
def minutes_to_rot(grid):
    R, C = len(grid), len(grid[0])
    q = deque()
    fresh = 0
    for r in range(R):
        for c in range(C):
            if grid[r][c] == 2:
                q.append((r, c, 0))
            elif grid[r][c] == 1:
                fresh += 1
    minutes = 0
    while q:
        for _ in range(len(q)):
            r, c, d = q.popleft()
            for dr, dc in ((1,0), (-1,0), (0,1), (0,-1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] == 1:
                    grid[nr][nc] = 2
                    fresh -= 1
                    minutes = d + 1
                    q.append((nr, nc, d + 1))
    return minutes if fresh == 0 else -1
`,
  (input, at) => {
    const rows = parseGridRows(input, "cells");
    const [R, C] = shapeOf(rows, 5, 5);
    if (R < 1) throw new Error("Grid is empty.");
    if (R * C > 25) throw new Error("Keep the grid to at most 25 cells.");
    for (const row of rows) for (const x of row) {
      if (!Number.isInteger(x) || x < 0 || x > 2) throw new Error("Use only 0 (empty), 1 (fresh) or 2 (source) in the grid.");
    }
    const grid: number[][] = rows.map((r) => [...r]);
    const sources: { r: number; c: number }[] = [];
    let fresh = 0;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (grid[r][c] === 2) sources.push({ r, c });
      else if (grid[r][c] === 1) fresh++;
    }
    if (!sources.length) throw new Error("Add at least one source cell (2) so the BFS has somewhere to start.");
    const steps: TraceStep[] = [];
    let minutes = 0;
    const dirText = "((1,0), (-1,0), (0,1), (0,-1))";

    const tonesFor = (opts: { frontier?: Set<string>; current?: string | null; freshBad?: boolean; allGo?: boolean } = {}) => {
      const tones: Tone[][] = [];
      for (let r = 0; r < R; r++) {
        const row: Tone[] = [];
        for (let c = 0; c < C; c++) {
          const id = `${r},${c}`;
          let tone: Tone = "muted";
          if (grid[r][c] === 1) tone = opts.freshBad ? "bad" : "idle";
          else if (grid[r][c] === 2) tone = opts.allGo ? "good" : "good";
          if (opts.frontier?.has(id)) tone = "compare";
          if (opts.current === id) tone = "active";
          row.push(tone);
        }
        tones.push(row);
      }
      return tones;
    };
    const scene = (opts: { frontier?: Set<string>; current?: string | null; freshBad?: boolean; allGo?: boolean; caption?: string } = {}) =>
      gridScene({ rows: R, cols: C, values: grid, tones: tonesFor(opts), caption: opts.caption });
    const vars = (queueCount: number, extra: VarItem[] = []): VarItem[] => [
      { label: "fresh", value: fresh, tone: fresh ? "compare" : "good" },
      { label: "minutes", value: minutes, tone: "found" },
      { label: "in queue", value: queueCount, tone: "special" },
      ...extra,
    ];

    let head = 0;
    const queue: { r: number; c: number; d: number }[] = sources.map((s) => ({ ...s, d: 0 }));
    const valuesText = () => `sources: ${sources.map((s) => `(${s.r},${s.c})`).join(" ")} · fresh: ${fresh}`;

    steps.push(
      out(
        at("q = deque()"),
        "Seed the queue with every source",
        `Scan the grid once. All ${sources.length} source cell${sources.length === 1 ? "" : "s"} enter the queue at distance 0: ${sources.map((s) => `(${s.r},${s.c})`).join(", ")}. There are ${fresh} fresh cell${fresh === 1 ? "" : "s"}.`,
        scene({ frontier: new Set(sources.map((s) => `${s.r},${s.c}`)), caption: "all sources start at distance 0" }),
        vars(queue.length, [{ label: "grid", value: valuesText() }])
      )
    );
    steps.push(
      out(
        at("minutes = 0"),
        "Minute 0",
        "At time 0 only the sources are rotten. The while loop will expand them one layer at a time.",
        scene({ caption: "initial rotten set" }),
        vars(queue.length)
      )
    );

    let layer = 0;
    while (head < queue.length) {
      const waiting = queue.length - head;
      const frontier = queue.slice(head, head + waiting);
      const layerSize = waiting;
      const frontierIds = new Set(frontier.map((e) => `${e.r},${e.c}`));
      steps.push(
        out(
          at("while q"),
          `Layer ${layer}: expand ${layerSize} frontier cell${layerSize === 1 ? "" : "s"}`,
          `${layerSize} cell${layerSize === 1 ? " is" : "s are"} waiting at distance ${layer}. They are the only cells that can rot a neighbour at minute ${layer + 1}.`,
          scene({ frontier: frontierIds, caption: `frontier at distance ${layer}` }),
          vars(waiting, [{ label: "distance", value: layer, tone: "special" }])
        )
      );
      let newOnNextLayer = 0;
      for (let k = 0; k < layerSize; k++) {
        const cell = queue[head++];
        for (const [dr, dc] of DIRS) {
          const nr = cell.r + dr;
          const nc = cell.c + dc;
          if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
          if (grid[nr][nc] !== 1) continue;
          grid[nr][nc] = 2;
          fresh--;
          minutes = cell.d + 1;
          queue.push({ r: nr, c: nc, d: cell.d + 1 });
          newOnNextLayer++;
          const queueCount = queue.length - head;
          steps.push(
            out(
              at("grid[nr][nc] = 2"),
              `Minute ${minutes}: (${nr}, ${nc}) turns rotten`,
              `From ${cell.r === nr - 1 && cell.c === nc ? "above" : "a neighbour"} (${cell.r},${cell.c}) via direction (${dr},${dc}). Every cell in layer ${layer} was at distance ${layer}; this fresh neighbour is at distance ${layer + 1}. A BFS pops in layer order, so no later source can reach it sooner.`,
              scene({ current: `${nr},${nc}`, caption: `${dirText.includes(`${dr},${dc}`) ? "4-neighbour BFS" : ""}` }),
              vars(queueCount, [{ label: "newly rotten", value: `${nr},${nc}`, tone: "active" }])
            )
          );
        }
      }
      void newOnNextLayer;
      layer++;
    }

    if (fresh > 0) {
      steps.push(
        out(
          at("return minutes if fresh == 0 else -1"),
          "Fresh cells remain unreachable",
          `The BFS queue drained while ${fresh} fresh cell${fresh === 1 ? "" : "s"} still remain${fresh === 1 ? "s" : ""}. No source has a path to them, so the answer is −1.`,
          scene({ freshBad: true, caption: "unreachable fresh cells stay red" }),
          vars(0, [{ label: "remaining", value: fresh, tone: "bad" }]),
          "-1"
        )
      );
    } else {
      steps.push(
        out(
          at("return minutes if fresh == 0 else -1"),
          `All cells rotted in ${minutes} minute${minutes === 1 ? "" : "s"}`,
          "fresh reached 0 and the queue is empty. minutes is the maximum distance of any cell from its nearest source — the last minute at which a new cell rotted.",
          scene({ allGo: true, caption: "every reachable cell is rotten" }),
          vars(0, [{ label: "answer", value: minutes, tone: "found" }]),
          String(minutes)
        )
      );
    }
    return steps;
  }
);

/* ================================================================== */
/*  M05 — Trie                                                         */
/* ================================================================== */

interface TrieNode {
  id: number;
  ch: string;
  parent: number;
  children: Record<string, number>;
}

const trie = defineLesson(
  {
    id: "trie",
    title: "Trie",
    level: "Medium",
    group: "Trees & strings",
    blurb:
      "A trie stores strings as shared prefixes. Every edge is one character; every root-to-node path is a prefix. Insert and search both cost O(length of the word), independent of how many words are stored.",
    problem: "Insert words into a trie and search for one",
    time: "O(L) per operation",
    space: "O(total characters)",
    pattern: "Prefix tree",
    input: {
      default: "cat, car, dog | car",
      hint: "words | query. Up to 4 lowercase words, total ≤ 12 letters; query length ≤ 6 letters.",
    },
    points: [
      "Start every operation at the root, following one edge per character.",
      "Create a node only when the next character is missing.",
      "Mark the last node of a word with end = True; a path may exist for a prefix that is not a complete word.",
    ],
    pitfall: "Searching must return node.end, not just “path exists”, otherwise a prefix such as 'ca' would be accepted as a word.",
  },
  `
class TrieNode:
    def __init__(self):
        self.child = {}
        self.end = False

def insert(root, word):
    node = root
    for ch in word:
        if ch not in node.child:
            node.child[ch] = TrieNode()
        node = node.child[ch]
    node.end = True

def search(root, word):
    node = root
    for ch in word:
        if ch not in node.child:
            return False
        node = node.child[ch]
    return node.end
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: words | query, for example cat, car, dog | car.");
    const words = p[0].split(/[\s,]+/).filter(Boolean);
    if (words.length < 1 || words.length > 4) throw new Error("Use between one and four words to insert.");
    const all = words.join("");
    if (all.length > 12) throw new Error("Keep the total length of inserted words to 12 letters or fewer.");
    if (words.some((w) => !/^[a-z]+$/.test(w))) throw new Error("Use lowercase letters only for the words.");
    if (words.some((w) => w.length > 6)) throw new Error("Keep each word to 6 letters or fewer.");
    const query = p[1].replace(/\s+/g, "");
    if (!query) throw new Error("Add a query word after the '|'.");
    if (!/^[a-z]+$/.test(query)) throw new Error("Use lowercase letters only for the query.");
    if (query.length > 6) throw new Error("Keep the query to 6 letters or fewer.");

    const nodes: TrieNode[] = [{ id: 0, ch: "*", parent: -1, children: {} }];
    for (const w of words) {
      let cur = 0;
      for (const ch of w) {
        if (nodes[cur].children[ch] === undefined) {
          const id = nodes.length;
          nodes.push({ id, ch, parent: cur, children: {} });
          nodes[cur].children[ch] = id;
        }
        cur = nodes[cur].children[ch];
      }
    }
    const staticChildren: Record<number, number[]> = {};
    for (const n of nodes) staticChildren[n.id] = Object.values(n.children);
    const pos = layoutIdxTree(staticChildren, 0, { xSpan: 580, ySpan: 250 });
    if (nodes.length > 20) throw new Error("That trie has too many nodes for one clear 3D view. Use shorter or fewer words.");

    const created = new Set<number>([0]);
    const endSet = new Set<number>();
    const steps: TraceStep[] = [];
    const scene = (opts: { active?: number; path?: Set<number>; compare?: number; caption?: string } = {}) =>
      networkScene({
        nodes: nodes
          .filter((n) => created.has(n.id))
          .map((n) => {
            const pp = pos.get(n.id)!;
            let tone: Tone = "idle";
            if (opts.active === n.id) tone = "active";
            else if (opts.compare === n.id) tone = "compare";
            else if (opts.path?.has(n.id)) tone = "good";
            return {
              id: n.id,
              label: n.ch,
              tag: endSet.has(n.id) ? "end" : undefined,
              x: pp.x,
              y: pp.y,
              tone,
            };
          }),
        edges: nodes
          .filter((n) => n.parent !== -1 && created.has(n.id))
          .map((n) => ({
            from: n.parent,
            to: n.id,
            tone: opts.path?.has(n.parent) && opts.path?.has(n.id) ? ("path" as Tone) : ("idle" as Tone),
            directed: true,
          })),
        caption: opts.caption ?? "root at top · one edge = one character",
      });
    const vars = (extra: VarItem[] = []): VarItem[] => [{ label: "nodes", value: created.size }, ...extra];

    let cur = 0;
    for (const word of words) {
      cur = 0;
      let path = new Set<number>([0]);
      steps.push(
        out(
          at("node = root", 1),
          `Insert "${word}"`,
          `Begin at the root. Each character of "${word}" will follow one edge; missing edges are created as new nodes.`,
          scene({ active: 0, caption: `insert "${word}"` }),
          vars([{ label: "word", value: `"${word}"`, tone: "found" }, { label: "pos", value: 0 }])
        )
      );
      for (let ci = 0; ci < word.length; ci++) {
        const ch = word[ci];
        const childId = nodes[cur].children[ch];
        const exists = created.has(childId);
        steps.push(
          out(
            at("if ch not in node.child"),
            `Look for '${ch}' under '${nodes[cur].ch}'`,
            exists
              ? `A child '${ch}' already exists, so the prefix is shared — no new node is needed.`
              : `There is no '${ch}' edge yet. The if is True and a fresh node will be created.`,
            scene({
              active: cur,
              compare: exists ? childId : undefined,
              path,
              caption: exists ? "edge already exists" : `no '${ch}' edge yet`,
            }),
            vars([
              { label: "word", value: `"${word}"`, tone: "found" },
              { label: "char", value: `'${ch}'`, tone: "compare" },
              { label: "at", value: nodes[cur].ch === "*" ? "root" : `'${nodes[cur].ch}'` },
            ])
          )
        );
        if (!exists) {
          created.add(childId);
          endSet.delete(childId);
          steps.push(
            out(
              at("node.child[ch] = TrieNode()"),
              `Create node '${ch}'`,
              `A new node labelled '${ch}' is attached under '${nodes[cur].ch}'. This node will represent the prefix "${word.slice(0, ci + 1)}".`,
              scene({ active: childId, path, compare: cur, caption: "new node" }),
              vars([
                { label: "word", value: `"${word}"`, tone: "found" },
                { label: "created", value: `'${ch}'`, tone: "active" },
              ])
            )
          );
        }
        path.add(childId);
        cur = childId;
        steps.push(
          out(
            at("node = node.child[ch]", 1),
            `Follow '${ch}'`,
            `node moves down the '${ch}' edge. Prefix so far: "${word.slice(0, ci + 1)}".`,
            scene({ active: cur, path, caption: `prefix "${word.slice(0, ci + 1)}"` }),
            vars([
              { label: "word", value: `"${word}"`, tone: "found" },
              { label: "prefix", value: `"${word.slice(0, ci + 1)}"`, tone: "active" },
              { label: "nodes", value: created.size },
            ])
          )
        );
      }
      endSet.add(cur);
      steps.push(
        out(
          at("node.end = True"),
          `Mark the end of "${word}"`,
          "This node's end flag becomes True. Without it, search could reach this node for a prefix but would not accept it as a complete word.",
          scene({ active: cur, path, caption: `"${word}" is now a word` }),
          vars([{ label: "word", value: `"${word}"`, tone: "found" }, { label: "end", value: "True", tone: "found" }])
        )
      );
    }

    let sCur = 0;
    let sPath = new Set<number>([0]);
    let found = true;
    steps.push(
      out(
        at("node = root", 2),
        `Search "${query}"`,
        "Reset to the root and read the query one character at a time. There is no creation during search — only following existing edges.",
        scene({ active: 0, caption: `search "${query}"` }),
        vars([{ label: "query", value: `"${query}"`, tone: "found" }, { label: "at", value: "root" }])
      )
    );
    for (let ci = 0; ci < query.length; ci++) {
      const ch = query[ci];
      const childId = nodes[sCur].children[ch];
      if (childId === undefined || !created.has(childId)) {
        found = false;
        steps.push(
          out(
            at("if ch not in node.child"),
            `No '${ch}' edge — stop`,
            `There is no child '${ch}' under '${nodes[sCur].ch}'. The prefix "${query.slice(0, ci + 1)}" is not in the trie, so search immediately returns False.`,
            scene({ active: sCur, path: sPath, caption: "path missing" }),
            vars([
              { label: "query", value: `"${query}"`, tone: "found" },
              { label: "missing", value: `'${ch}'`, tone: "bad" },
            ])
          )
        );
        steps.push(
          out(
            at("return False"),
            "Not found",
            `"${query}" is not a key in this trie.`,
            scene({ active: sCur, path: sPath, caption: "search failed" }),
            vars([{ label: "answer", value: "False", tone: "bad" }]),
            "False"
          )
        );
        break;
      }
      sCur = childId;
      sPath = new Set(sPath);
      sPath.add(childId);
      steps.push(
        out(
          at("node = node.child[ch]", 2),
          `Follow '${ch}'`,
          `Edge exists, so step to '${ch}'. Prefix matched so far: "${query.slice(0, ci + 1)}".`,
          scene({ active: sCur, path: sPath, caption: `matched "${query.slice(0, ci + 1)}"` }),
          vars([
            { label: "query", value: `"${query}"`, tone: "found" },
            { label: "matched", value: `"${query.slice(0, ci + 1)}"`, tone: "path" },
          ])
        )
      );
    }
    if (found) {
      const isWord = endSet.has(sCur);
      steps.push(
        out(
          at("return node.end"),
          isWord ? `"${query}" is a word` : `"${query}" is only a prefix`,
          isWord
            ? "The walk consumed every character and landed on a node whose end flag is True. Return True."
            : "The path exists, but this node's end flag is False: other words continue past this prefix, so the query itself is not stored.",
          scene({ active: sCur, path: sPath, compare: isWord ? undefined : sCur, caption: isWord ? "found · end = True" : "end = False" }),
          vars([
            { label: "node.end", value: isWord ? "True" : "False", tone: isWord ? "found" : "bad" },
            { label: "answer", value: String(isWord), tone: isWord ? "found" : "bad" },
          ]),
          String(isWord)
        )
      );
    }
    return steps;
  }
);

/* ================================================================== */
/*  M06 — Backtracking                                                 */
/* ================================================================== */

const backtracking = defineLesson(
  {
    id: "backtracking",
    title: "Backtracking",
    level: "Medium",
    group: "Recursion",
    blurb:
      "Backtracking is DFS over choices. Build a solution one decision at a time; when a choice cannot lead to an answer, undo it and try the next option. The board shows both the queens and the squares they forbid.",
    problem: "N-Queens — place n queens without attacks",
    time: "O(n!)",
    space: "O(n)",
    pattern: "Choose · explore · un-choose",
    input: {
      default: "4",
      hint: "One whole number from 4 to 5. The trace stops at the first valid placement.",
    },
    points: [
      "At row r, try each column c that no earlier queen attacks.",
      "If the recursive call fails, reset board[r] = −1 before trying the next column.",
      "A queen attacks its column and both diagonals; rows are handled by placing exactly one queen per row.",
    ],
    pitfall: "Forgetting to undo board[r] on the way back leaves stale queens on the board for sibling branches.",
  },
  `
def solve_n_queens(n):
    board = [-1] * n

    def ok(r, c):
        for rr in range(r):
            cc = board[rr]
            if cc == c or abs(cc - c) == r - rr:
                return False
        return True

    def backtrack(r):
        if r == n:
            return True
        for c in range(n):
            if not ok(r, c):
                continue
            board[r] = c
            if backtrack(r + 1):
                return True
            board[r] = -1
        return False

    return board if backtrack(0) else []
`,
  (input, at) => {
    const n = parseInts(input, "n")[0];
    if (!Number.isInteger(n) || n < 4 || n > 5) throw new Error("Use n = 4 or n = 5 for the animated N-Queens trace.");
    const board: number[] = Array<number>(n).fill(-1);
    const steps: TraceStep[] = [];
    let activeCell: { r: number; c: number } | null = null;
    let candidateCell: { r: number; c: number } | null = null;
    let allGood = false;

    const attacked = (r: number, c: number): boolean => {
      for (let rr = 0; rr < n; rr++) {
        const cc = board[rr];
        if (cc >= 0 && (cc === c || Math.abs(cc - c) === r - rr)) return true;
      }
      return false;
    };
    const attackerOf = (r: number, c: number): { rr: number; cc: number } | null => {
      for (let rr = 0; rr < n; rr++) {
        const cc = board[rr];
        if (cc >= 0 && (cc === c || Math.abs(cc - c) === r - rr)) return { rr, cc };
      }
      return null;
    };
    const values = () => board.map((q) => Array.from({ length: n }, (_, c) => (q === c ? "Q" : "")));
    const tones = (opts: { candidate?: { r: number; c: number } | null; active?: { r: number; c: number } | null; allGood?: boolean } = {}): Tone[][] =>
      Array.from({ length: n }, (_, r) =>
        Array.from({ length: n }, (_, c) => {
          if (opts.allGood) return board[r] === c ? "found" : "idle";
          if (opts.active && opts.active.r === r && opts.active.c === c) return "active";
          if (opts.candidate && opts.candidate.r === r && opts.candidate.c === c) return "compare";
          if (board[r] === c) return "found";
          if (attacked(r, c)) return "bad";
          return "idle";
        })
      );
    const scene = (caption?: string) =>
      gridScene({
        rows: n,
        cols: n,
        values: values(),
        tones: tones({ candidate: candidateCell, active: activeCell, allGood }),
        caption: caption ?? "Q = queen · red = attacked square",
      });
    const placed = () => board.filter((c) => c >= 0).length;
    const hist = () => numsText(board);
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "n", value: n },
      { label: "queens", value: placed(), tone: "found" },
      { label: "board", value: hist() },
      ...extra,
    ];

    steps.push(
      out(
        at("board = [-1] * n"),
        "An empty board",
        `The board has ${n} rows and ${n} columns. board[r] = −1 means row r has no queen yet; the value stored is the queen's column.`,
        scene("empty board · place one queen per row"),
        vars()
      )
    );

    let solved = false;
    const attempt = (r: number): boolean => {
      for (let c = 0; c < n; c++) {
        candidateCell = { r, c };
        activeCell = null;
        const conflict = attacked(r, c);
        const att = conflict ? attackerOf(r, c) : null;
        steps.push(
          out(
            at("if not ok(r, c)"),
            `Try row ${r}, column ${c}`,
            conflict && att
              ? `Square (${r},${c}) is attacked by the queen at (${att.rr},${att.cc})${att.cc === c ? " on the same column" : " on the same diagonal"}. ok(${r},${c}) is False → skip this column.`
              : `No queen is in column ${c} or on the diagonals through (${r},${c}). ok(${r},${c}) is True, so place a queen here.`,
            scene(`row ${r} · candidate column ${c}`),
            vars([{ label: "r", value: r, tone: "active" }, { label: "c", value: c, tone: "compare" }, { label: "safe?", value: conflict ? "False" : "True", tone: conflict ? "bad" : "good" }])
          )
        );
        if (conflict) continue;
        candidateCell = null;
        board[r] = c;
        activeCell = { r, c };
        steps.push(
          out(
            at("board[r] = c"),
            `Place a queen at (${r},${c})`,
            `board[${r}] = ${c}. Squares on this queen's column and diagonals are now forbidden for deeper rows.`,
            scene("place the queen · recurse next row"),
            vars([{ label: "r", value: r, tone: "active" }, { label: "c", value: c, tone: "found" }, { label: "safe?", value: "True", tone: "good" }])
          )
        );
        if (r + 1 === n) {
          solved = true;
          activeCell = null;
          allGood = true;
          steps.push(
            out(
              at("if r == n"),
              "Every row has a queen",
              `The recursion reaches row ${n} only after placing a queen in every row without any attack. Return True immediately — no need to search for other boards.`,
              scene("safe placement found"),
              vars([{ label: "r", value: n, tone: "good" }])
            )
          );
          return true;
        }
        if (attempt(r + 1)) return true;
        board[r] = -1;
        activeCell = null;
        steps.push(
          out(
            at("board[r] = -1"),
            `Backtrack — remove the queen from row ${r}`,
            `The branch under column ${c} had no solution. Undo board[${r}] = −1 so the next column starts from a clean board.`,
            scene("undo and try the next column"),
            vars([{ label: "r", value: r, tone: "active" }, { label: "c", value: c, tone: "compare" }])
          )
        );
      }
      return false;
    };

    attempt(0);
    allGood = solved;
    candidateCell = null;
    activeCell = null;
    void at("return False");
    if (solved) {
      const cols = numsText(board);
      steps.push(
        out(
          at("return board if backtrack(0) else []"),
          "First solution found",
          `Column positions by row: ${cols}. Row r's queen sits at column board[r], and no two share a column or diagonal.`,
          scene("solution"),
          vars([{ label: "solution", value: cols, tone: "found" }]),
          cols
        )
      );
    } else {
      steps.push(
        out(
          at("return board if backtrack(0) else []"),
          "No solution",
          "Backtracking exhausted every branch without placing all queens, so the function returns an empty list.",
          scene("search exhausted"),
          vars([{ label: "solution", value: "[]", tone: "bad" }]),
          "[]"
        )
      );
    }
    return steps;
  }
);

/* ================================================================== */
/*  M07 — 2D prefix sum                                                */
/* ================================================================== */

const prefixSum2d = defineLesson(
  {
    id: "prefix-sum-2d",
    title: "2D Prefix Sum",
    level: "Medium",
    group: "Range queries",
    blurb:
      "A two-dimensional prefix table stores the sum of every top-left rectangle. Build it once with a four-term recurrence, then sum any rectangle with four corner lookups.",
    problem: "Sum a submatrix in O(1) after O(R×C) preprocessing",
    time: "O(R×C) build · O(1) query",
    space: "O(R×C)",
    pattern: "2D precomputation",
    input: {
      default: "1 2 3 4 / 5 6 7 8 / 9 10 11 12 / 13 14 15 16 | 1 1 2 2",
      hint: "matrix rows separated by '/' | r1 c1 r2 c2. 2–6 rows/columns, 0-based inclusive rectangle.",
    },
    points: [
      "pref[r+1][c+1] = mat[r][c] + pref[r][c+1] + pref[r+1][c] − pref[r][c].",
      "The subtraction of pref[r][c] removes the corner counted twice by the two prefixes.",
      "The padded first row and column of zeros handle borders without special cases.",
    ],
    pitfall: "The rectangle sum uses pref[r2+1][c2+1] − pref[r1][c2+1] − pref[r2+1][c1] + pref[r1][c1]; each bound shifts by one.",
  },
  `
def prefix_2d(mat, r1, c1, r2, c2):
    R, C = len(mat), len(mat[0])
    pref = [[0] * (C + 1) for _ in range(R + 1)]
    for r in range(R):
        for c in range(C):
            pref[r + 1][c + 1] = (mat[r][c] + pref[r][c + 1]
                                  + pref[r + 1][c] - pref[r][c])
    return (pref[r2 + 1][c2 + 1] - pref[r1][c2 + 1]
            - pref[r2 + 1][c1] + pref[r1][c1])
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: matrix rows (separated by /) | r1 c1 r2 c2.");
    const mat = parseGridRows(p[0], "matrix");
    const [R, C] = shapeOf(mat, 6, 6);
    if (R < 2 || C < 2) throw new Error("Use at least a 2×2 matrix.");
    const q = parseInts(p[1], "rectangle");
    if (q.length !== 4) throw new Error("Put four indices after '|': r1 c1 r2 c2.");
    const [r1, c1, r2, c2] = q;
    if (r1 < 0 || c1 < 0 || r2 >= R || c2 >= C || r1 > r2 || c1 > c2 || q.some((x) => !Number.isInteger(x))) {
      throw new Error(`The rectangle requires 0 ≤ r1 ≤ r2 < ${R} and 0 ≤ c1 ≤ c2 < ${C}.`);
    }
    const pref: number[][] = Array.from({ length: R + 1 }, () => Array<number>(C + 1).fill(0));
    const prefFinal: number[][] = pref.map((r) => [...r]);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      prefFinal[r + 1][c + 1] = mat[r][c] + prefFinal[r][c + 1] + prefFinal[r + 1][c] - prefFinal[r][c];
    }
    const maxAbs = Math.max(1, ...prefFinal.flat().map((x) => Math.abs(x)));
    const heightsOf = () => pref.map((row) => row.map((v) => (v === 0 ? 0 : 0.12 + 0.65 * Math.sqrt(Math.abs(v) / maxAbs))));
    const rowLabels = Array.from({ length: R + 1 }, (_, i) => String(i));
    const colLabels = Array.from({ length: C + 1 }, (_, i) => String(i));
    const steps: TraceStep[] = [];
    let filledThrough = 0; // not used for tone, kept for clarity

    const tonesFor = (cur?: { r: number; c: number }): Tone[][] =>
      Array.from({ length: R + 1 }, (_, r) =>
        Array.from({ length: C + 1 }, (_, c) => {
          if (cur && cur.r === r && cur.c === c) return "active";
          return pref[r][c] === 0 ? "muted" : "idle";
        })
      );
    const scene = (cur?: { r: number; c: number }, over: Record<string, Tone> = {}, caption?: string, pointers: GridPointer[] = []) => {
      const tones = tonesFor(cur);
      for (const key of Object.keys(over)) {
        const [r, c] = key.split(",").map(Number);
        if (tones[r] && tones[r][c] !== undefined) tones[r][c] = over[key];
      }
      const values = pref.map((row) => row.map((v) => v));
      return gridScene({ rows: R + 1, cols: C + 1, values, tones, heights: heightsOf(), rowLabels, colLabels, pointers, caption });
    };

    steps.push(
      out(
        at("pref = [[0] * (C + 1) for _ in range(R + 1)]"),
        `Pad the matrix with zeros`,
        `${R}×${C} becomes ${R + 1}×${C + 1}: an extra top row and left column of zeros let every rectangle formula work at the borders.`,
        scene(undefined, {}, "pref — zero-padded"),
        [{ label: "R", value: R }, { label: "C", value: C }]
      )
    );

    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const top = pref[r][c + 1];
        const left = pref[r + 1][c];
        const diag = pref[r][c];
        pref[r + 1][c + 1] = mat[r][c] + top + left - diag;
        filledThrough++;
        const tr = r + 1;
        const tc = c + 1;
        const over: Record<string, Tone> = {
          [`${r},${c + 1}`]: "compare",
          [`${r + 1},${c}`]: "path",
          [`${r},${c}`]: "special",
          [`${tr},${tc}`]: "active",
        };
        steps.push(
          out(
            at("pref[r + 1][c + 1] = (mat[r][c] + pref[r][c + 1]"),
            `Fill pref[${tr}][${tc}]`,
            `mat[${r}][${c}] + pref[${r}][${c + 1}] + pref[${r + 1}][${c}] − pref[${r}][${c}] = ${mat[r][c]} + ${top} + ${left} − ${diag} = ${pref[tr][tc]}. Top and left each count the upper-left rectangle twice, so subtract it once.`,
            scene({ r: tr, c: tc }, over, `pref[${tr}][${tc}] = ${pref[tr][tc]} · cyan top + blue left − violet overlap`),
            [
              { label: "cell", value: `(${tr}, ${tc})`, tone: "active" },
              { label: "top + left − overlap", value: `${top} + ${left} − ${diag}` },
              { label: "pref", value: pref[tr][tc], tone: "found" },
            ]
          )
        );
      }
    }

    const result = pref[r2 + 1][c2 + 1] - pref[r1][c2 + 1] - pref[r2 + 1][c1] + pref[r1][c1];
    const over: Record<string, Tone> = {};
    for (let r = r1 + 1; r <= r2 + 1; r++) for (let c = c1 + 1; c <= c2 + 1; c++) over[`${r},${c}`] = "path";
    over[`${r2 + 1},${c2 + 1}`] = "found";
    over[`${r1},${c2 + 1}`] = "compare";
    over[`${r2 + 1},${c1}`] = "good";
    over[`${r1},${c1}`] = "special";
    const values = pref.map((row) => row.map((v) => v));
    const finalTones: Tone[][] = Array.from({ length: R + 1 }, (_, r) =>
      Array.from({ length: C + 1 }, (_, c) => over[`${r},${c}`] ?? (pref[r][c] === 0 ? "muted" : "idle"))
    );
    steps.push(
      out(
        at("return (pref[r2 + 1][c2 + 1] - pref[r1][c2 + 1]"),
        `Rectangle sum in four lookups`,
        `pref[${r2 + 1}][${c2 + 1}] − pref[${r1}][${c2 + 1}] − pref[${r2 + 1}][${c1}] + pref[${r1}][${c1}] = ${pref[r2 + 1][c2 + 1]} − ${pref[r1][c2 + 1]} − ${pref[r2 + 1][c1]} + ${pref[r1][c1]} = ${result}. The four marked corners are all you need.`,
        gridScene({
          rows: R + 1,
          cols: C + 1,
          values,
          tones: finalTones,
          heights: heightsOf(),
          rowLabels,
          colLabels,
          caption: `query rectangle rows ${r1}…${r2}, cols ${c1}…${c2}`,
        }),
        [
          { label: "rect", value: `[${r1}..${r2}] × [${c1}..${c2}]`, tone: "path" },
          { label: "sum", value: result, tone: "found" },
          { label: "formula terms", value: `${pref[r2 + 1][c2 + 1]} − ${pref[r1][c2 + 1]} − ${pref[r2 + 1][c1]} + ${pref[r1][c1]}` },
        ],
        String(result)
      )
    );
    void filledThrough;
    return steps;
  }
);

/* ================================================================== */
/*  M08 — Flood fill                                                   */
/* ================================================================== */

const floodFill = defineLesson(
  {
    id: "flood-fill",
    title: "Flood Fill",
    level: "Medium",
    group: "Graphs & grids",
    blurb:
      "Think of a paint bucket in an image editor. Starting at one cell, recursively paint every 4-connected neighbour that still has the original colour. The visited marking is implicit: painted cells no longer match the old colour.",
    problem: "Recolour a 4-connected region",
    time: "O(R × C)",
    space: "O(R × C) recursion",
    pattern: "DFS on a grid",
    input: {
      default: "1 1 9 / 1 1 1 0 0 / 1 1 0 1 1 / 0 0 1 1 1 / 1 0 1 0 1",
      hint: "sr sc newColor / rows of digits separated by '/'. Rows: 2–6, columns: 2–6, colours 0–9. sr sc are 0-based.",
    },
    points: [
      "Save old = grid[sr][sc] before changing anything.",
      "Only recurse into cells whose value still equals old; that check is the visited test.",
      "If old == newColor, return immediately or recursion never terminates.",
    ],
    pitfall: "Do not cross into diagonal neighbours: the classic paint bucket uses 4-directional connectivity.",
  },
  `
def flood_fill(grid, sr, sc, color):
    old = grid[sr][sc]
    if old == color:
        return grid

    def fill(r, c):
        if not (0 <= r < len(grid) and 0 <= c < len(grid[0])):
            return
        if grid[r][c] != old:
            return
        grid[r][c] = color
        fill(r + 1, c)
        fill(r - 1, c)
        fill(r, c + 1)
        fill(r, c - 1)

    fill(sr, sc)
    return grid
`,
  (input, at) => {
    const segs = input.split("/").map((s) => s.trim()).filter(Boolean);
    if (segs.length < 2) throw new Error("Start with 'sr sc newColor', then at least one row: e.g. 1 1 9 / 1 1 0 / 1 0 0");
    const head = parseInts(segs[0], "start and colour");
    if (head.length !== 3) throw new Error("The first part must be three whole numbers: sr sc newColor.");
    const [sr, sc, color] = head;
    if (!Number.isInteger(sr) || !Number.isInteger(sc) || !Number.isInteger(color)) throw new Error("Use whole numbers for sr, sc and newColor.");
    if (color < 0 || color > 9) throw new Error("Use a colour between 0 and 9 so the labels stay compact.");
    const grid = parseGridRows(segs.slice(1).join(" / "), "grid rows");
    const [R, C] = shapeOf(grid, 6, 6);
    if (R < 2 || C < 2) throw new Error("Use a grid of at least 2×2.");
    if (R * C > 30) throw new Error("Keep the grid to 30 cells or fewer.");
    if (grid.some((row) => row.some((x) => !Number.isInteger(x) || x < 0 || x > 9))) throw new Error("Grid colours must be whole numbers from 0 to 9.");
    if (sr < 0 || sr >= R || sc < 0 || sc >= C) throw new Error(`Start (${sr}, ${sc}) is outside the ${R}×${C} grid (0-based).`);
    const steps: TraceStep[] = [];
    const original = grid.map((r) => [...r]);
    const old = grid[sr][sc];
    const rowLabels: string[] = [];
    const colLabels: string[] = [];

    const sceneOf = (cur: { r: number; c: number } | null, painted: Set<string>, caption?: string, allPainted = false) =>
      gridScene({
        rows: R,
        cols: C,
        values: grid,
        tones: Array.from({ length: R }, (_, r) =>
          Array.from({ length: C }, (_, c) => {
            const id = `${r},${c}`;
            if (painted.has(id)) return cur && cur.r === r && cur.c === c ? "found" : "good";
            if (allPainted && grid[r][c] === old) return "bad";
            if (grid[r][c] === old) return cur && cur.r === r && cur.c === c ? "compare" : "idle";
            return "muted";
          })
        ),
        pointers: cur ? [{ label: "fill", r: cur.r, c: cur.c, tone: "found" }] : [],
        rowLabels,
        colLabels,
        caption: caption ?? "old region = pale · already painted = teal",
      });
    const vars = (extra: VarItem[] = []): VarItem[] => [
      { label: "old", value: old, tone: "compare" },
      { label: "new", value: color, tone: "found" },
      { label: "start", value: `(${sr}, ${sc})` },
      ...extra,
    ];

    const painted = new Set<string>();
    steps.push(
      out(
        at("old = grid[sr][sc]"),
        `Start at (${sr}, ${sc})`,
        `The start cell has colour ${old}; we will repaint it and every 4-connected cell with the same old colour to ${color}.`,
        gridScene({
          rows: R,
          cols: C,
          values: grid,
          tones: Array.from({ length: R }, (_, r) =>
            Array.from({ length: C }, (_, c) => (r === sr && c === sc ? "compare" : grid[r][c] === old ? "idle" : "muted"))
          ),
          pointers: [{ label: "start", r: sr, c: sc, tone: "compare" }],
          rowLabels,
          colLabels,
          caption: "find the old colour",
        }),
        vars([])
      )
    );
    steps.push(
      out(
        at("if old == color"),
        old === color ? "Same colour — nothing to do" : "Colours differ — safe to paint",
        old === color
          ? `old = ${old} equals newColor = ${color}. Painting would change nothing, but the recursion would keep finding old-coloured cells forever, so the guard returns immediately.`
          : `old = ${old} and newColor = ${color} differ. The guard is False; call fill(sr, sc).`,
        gridScene({
          rows: R,
          cols: C,
          values: grid,
          tones: Array.from({ length: R }, (_, r) =>
            Array.from({ length: C }, (_, c) => (r === sr && c === sc ? "compare" : grid[r][c] === old ? "idle" : "muted"))
          ),
          pointers: [{ label: "start", r: sr, c: sc, tone: "compare" }],
          rowLabels,
          colLabels,
          caption: old === color ? "guard returns the grid unchanged" : "call fill from the start cell",
        }),
        vars([])
      )
    );
    if (old === color) {
      const serial = original.map((r) => r.join(" ")).join(" / ");
      steps.push(
        out(
          at("return grid", 1),
          "Grid returned unchanged",
          "No cell changes. This early exit is the base case that protects the recursion.",
          gridScene({ rows: R, cols: C, values: grid, tones: "idle", rowLabels, colLabels, caption: "unchanged" }),
          vars([{ label: "answer", value: serial, tone: "good" }]),
          serial
        )
      );
      return steps;
    }

    const order: { r: number; c: number }[] = [];
    const visited = new Set<string>();
    const simulate = (r: number, c: number) => {
      if (r < 0 || r >= R || c < 0 || c >= C) return;
      const id = `${r},${c}`;
      if (visited.has(id) || grid[r][c] !== old) return;
      visited.add(id);
      grid[r][c] = color;
      order.push({ r, c });
      simulate(r + 1, c);
      simulate(r - 1, c);
      simulate(r, c + 1);
      simulate(r, c - 1);
    };
    simulate(sr, sc);

    for (let k = 0; k < order.length; k++) {
      const cell = order[k];
      painted.add(`${cell.r},${cell.c}`);
      steps.push(
        out(
          at("grid[r][c] = color"),
          `Paint (${cell.r}, ${cell.c})`,
          `The cell still holds old colour ${old}. Set it to ${color}, then the recursion tries neighbours down, up, right and left. Painted cells no longer match old, so they will not be visited again.`,
          sceneOf(cell, painted, "paint, then recurse to 4-neighbours"),
          vars([{ label: "painted", value: painted.size, tone: "good" }, { label: "cell", value: `(${cell.r}, ${cell.c})`, tone: "found" }])
        )
      );
    }
    const serial = grid.map((r) => r.join(" ")).join(" / ");
    const remaining = grid.flat().filter((x) => x === old).length;
    steps.push(
      out(
        at("return grid", 2),
        "Region fully repainted",
        `${painted.size} cell${painted.size === 1 ? "" : "s"} reached from (${sr}, ${sc}) now hold colour ${color}.${remaining ? ` ${remaining} cell${remaining === 1 ? "" : "s"} of colour ${old} remain${remaining === 1 ? "s" : ""} because no 4-connected path links them to the start.` : ""}`,
        sceneOf(null, painted, "flood fill complete"),
        vars([{ label: "painted", value: painted.size, tone: "found" }, { label: "grid", value: serial, tone: "good" }]),
        serial
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  M09 — Disjoint Set Union                                           */
/* ================================================================== */

const dsu = defineLesson(
  {
    id: "dsu",
    title: "Disjoint Set Union",
    level: "Medium",
    group: "Data structures",
    blurb:
      "DSU maintains a collection of disjoint sets under two operations: find(x) returns the representative of x's set, and union(a, b) merges two sets. Union by size and path compression together are nearly O(1) amortized.",
    problem: "Count connected components while adding edges",
    time: "O(α(n)) per operation",
    space: "O(n)",
    pattern: "Union by size + path compression",
    input: {
      default: "6 | 0 1; 2 3; 4 5; 1 3; 0 5",
      hint: "n | u v; u v; … (0-based nodes). n ≤ 12, up to 10 edges. parent[i] is drawn as the value above cell i.",
    },
    points: [
      "A root points to itself: parent[root] == root.",
      "Attach the smaller tree under the larger one so the forest stays shallow.",
      "Path halving, parent[x] = parent[parent[x]], compresses long chains while find walks them.",
    ],
    pitfall: "Each component starts with n roots. Every successful union decreases the component count by exactly one.",
  },
  `
def find(parent, x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x

def union(parent, size, a, b):
    ra, rb = find(parent, a), find(parent, b)
    if ra == rb:
        return False
    if size[ra] < size[rb]:
        ra, rb = rb, ra
    parent[rb] = ra
    size[ra] += size[rb]
    return True

def count_components(n, edges):
    parent = list(range(n))
    size = [1] * n
    merges = 0
    for a, b in edges:
        if union(parent, size, a, b):
            merges += 1
    return n - merges
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: n | u v; u v; …");
    const nList = parseInts(p[0], "n");
    if (nList.length !== 1) throw new Error("The part before '|' must be the single number n.");
    const n = nList[0];
    if (n < 2 || n > 12) throw new Error("Use n between 2 and 12.");
    const rawEdges = p[1].split(";").map((s) => s.trim()).filter(Boolean);
    if (!rawEdges.length) throw new Error("Add at least one pair u v.");
    if (rawEdges.length > 10) throw new Error("Keep it to 10 unions or fewer.");
    const edgePairs = rawEdges.map((g) => {
      const e = parseInts(g, "pair");
      if (e.length !== 2) throw new Error(`Pair "${g}" must have exactly two node numbers.`);
      const [a, b] = e;
      if (a < 0 || a >= n || b < 0 || b >= n) throw new Error(`Pair (${a}, ${b}) is out of range for nodes 0…${n - 1}.`);
      if (a === b) throw new Error(`Pair (${a}, ${b}) joins a node to itself.`);
      return { a, b };
    });
    const parent = Array.from({ length: n }, (_, i) => i);
    const size = Array<number>(n).fill(1);
    const steps: TraceStep[] = [];
    let merges = 0;
    let aNow = 0;
    let bNow = 0;
    let xNow = 0;
    let finding: string | null = null;

    const isRoot = (i: number) => parent[i] === i;
    const heightAt = (i: number) => (isRoot(i) ? 0.74 : 0.34);
    const scene = (
      over: Record<number, Tone> = {},
      pointers: Pointer[] = [],
      caption?: string
    ) =>
      bars(
        parent,
        parent.map((_, i) => over[i] ?? (isRoot(i) ? "good" : "idle")),
        pointers,
        { heights: parent.map((_, i) => heightAt(i)), caption, hideFloor: false }
      );
    const ptr = (label: string, index: number, tone: Tone = "compare"): Pointer => ({ label, index, tone });
    const componentVars = (extra: VarItem[] = []): VarItem[] => [
      { label: "merges", value: merges, tone: "good" },
      { label: "components", value: n - merges, tone: "found" },
      ...extra,
    ];

    steps.push(
      out(
        at("parent = list(range(n))"),
        "Every node is its own root",
        `parent = [${parent.join(", ")}]. Each cell shows parent[i]; a cell whose value equals its index is a root (shown taller). size is all 1s and no edge has been processed.`,
        scene({}, [], "n separate components"),
        [{ label: "n", value: n }, { label: "components", value: n, tone: "found" }]
      )
    );

    const runFind = (start: number, label: "a" | "b", otherPtr: Pointer | null) => {
      let x = start;
      finding = label;
      const mkPtrs = (extra: Pointer[] = []): Pointer[] => [
        ...(otherPtr ? [otherPtr] : []),
        ptr(label, x, label === "a" ? "compare" : "special"),
        ...extra,
      ];
      while (parent[x] !== x) {
        const px = parent[x];
        steps.push(
          out(
            at("while parent[x] != x"),
            `find(${label}): parent[${x}] = ${px} ≠ ${x}`,
            `${x} is not a root, so follow its parent pointer. This loop walks up the tree until parent[x] == x.`,
            scene({}, mkPtrs(), `find(${label}) climbs from ${start}`),
            [{ label: "x", value: x, tone: "compare" }, { label: "parent[x]", value: px }, { label: `${label} start`, value: start }]
          )
        );
        const gp = parent[px];
        const halved = gp !== px;
        parent[x] = gp;
        if (halved) x = gp; else x = parent[x];
        steps.push(
          out(
            at("parent[x] = parent[parent[x]]"),
            halved ? `Jump to the grandparent: parent[${px}] → ${gp}` : `No shortcut needed for ${px}`,
            halved
              ? `Path halving sets parent[${px}] = parent[parent[${px}]] = ${gp}. The next find that passes through ${px} will be one hop shorter.`
              : `parent[${px}] is already ${gp}; the assignment changes nothing, but the code still performs it.`,
            scene({}, mkPtrs(), `path halving at ${px}`),
            [{ label: "x", value: px, tone: "compare" }, { label: "parent", value: `[${parent.join(", ")}]` }]
          )
        );
      }
      steps.push(
        out(
          at("return x"),
          `find(${label}) = ${x}`,
          `parent[${x}] = ${x}: ${x} is the root of the set containing ${label}. ${x === start ? "It was already a root." : "Path compression has shortened the route for next time."}`,
          scene({}, [{ ...(otherPtr ?? ptr(label, x)), label, index: x, tone: "found" }], `root of ${label} is ${x}`),
          [{ label: "x", value: x, tone: "found" }, { label: "root", value: x, tone: "good" }]
        )
      );
      return x;
    };

    for (const e of edgePairs) {
      aNow = e.a;
      bNow = e.b;
      xNow = aNow;
      let ptrA: Pointer | null = { label: "a", index: aNow, tone: "compare" };
      let ptrB: Pointer | null = { label: "b", index: bNow, tone: "special" };
      steps.push(
        out(
          at("ra, rb = find(parent, a), find(parent, b)"),
          `Union(${aNow}, ${bNow}) — find both roots`,
          `Start by asking find(${aNow}) and find(${bNow}) for the roots of the two sets. Pointers show the nodes being examined.`,
          scene({}, [ptrA, ptrB], `union(${aNow}, ${bNow})`),
          componentVars([{ label: "a", value: aNow, tone: "compare" }, { label: "b", value: bNow, tone: "special" }])
        )
      );
      const ra = runFind(aNow, "a", ptrB);
      ptrA = { label: "ra", index: ra, tone: "good" };
      const rb = runFind(bNow, "b", ptrA);
      ptrB = { label: "rb", index: rb, tone: "found" };

      if (ra === rb) {
        steps.push(
          out(
            at("if ra == rb"),
            `Same root ${ra} — already connected`,
            `find(${aNow}) = find(${bNow}) = ${ra}. Adding this edge would create a cycle inside one component, so union returns False and nothing changes.`,
            scene({ [ra]: "compare" }, [ptrA, ptrB], "redundant edge"),
            componentVars([{ label: "ra = rb", value: ra, tone: "compare" }])
          )
        );
        continue;
      }
      const needSwap = size[ra] < size[rb];
      steps.push(
        out(
          at("if size[ra] < size[rb]"),
          needSwap ? `size[${ra}] < size[${rb}] — swap roots` : `Keep ${ra} as the new root`,
          needSwap
            ? `size[${ra}] = ${size[ra]} is smaller than size[${rb}] = ${size[rb]}. Swapping attaches the smaller tree under the larger one, keeping depth logarithmic.`
            : `size[${ra}] = ${size[ra]} ≥ size[${rb}] = ${size[rb]}. Attach ${rb} under ${ra}.`,
          scene({ [ra]: "good", [rb]: "special" }, [ptrA, ptrB], "union by size"),
          componentVars([{ label: "size[ra]", value: size[ra], tone: "good" }, { label: "size[rb]", value: size[rb], tone: "special" }])
        )
      );
      let newRa = ra;
      let newRb = rb;
      if (needSwap) {
        newRa = rb;
        newRb = ra;
        steps.push(
          out(
            at("ra, rb = rb, ra"),
            "Swap the roots",
            `ra becomes ${newRa} (the larger tree's root) and rb becomes ${newRb}. The component sizes are unchanged; their roles are reversed.`,
            scene({ [newRa]: "good", [newRb]: "special" }, [{ label: "ra", index: newRa, tone: "good" }, { label: "rb", index: newRb, tone: "special" }], "larger root survives"),
            componentVars([{ label: "ra", value: newRa, tone: "good" }, { label: "rb", value: newRb, tone: "special" }])
          )
        );
      }
      parent[newRb] = newRa;
      steps.push(
        out(
          at("parent[rb] = ra"),
          `Attach root ${newRb} under ${newRa}`,
          `parent[${newRb}] becomes ${newRa}. Root ${newRb} is no longer a root; its whole tree now hangs from ${newRa}.`,
          scene({ [newRb]: "compare", [newRa]: "found" }, [{ label: "rb → ra", index: newRb, tone: "compare" }], "merge two components"),
          componentVars([{ label: "parent[rb]", value: newRa, tone: "good" }])
        )
      );
      size[newRa] += size[newRb];
      steps.push(
        out(
          at("size[ra] += size[rb]"),
          `size[${newRa}] = ${size[newRa]}`,
          `The merged component has size ${size[newRa]}. Keeping this size at the root is what makes union by size possible in O(1) after the finds.`,
          scene({ [newRa]: "found" }, [{ label: "ra", index: newRa, tone: "good" }], "update the winning root"),
          componentVars([{ label: "size[ra]", value: size[newRa], tone: "good" }])
        )
      );
      merges++;
      steps.push(
        out(
          at("merges += 1"),
          `Merge ${merges} recorded`,
          `union returned True, so the top-level loop increments merges to ${merges}. Components left: ${n} − ${merges} = ${n - merges}.`,
          scene({}, [], `components = ${n - merges}`),
          componentVars()
        )
      );
      finding = null;
    }

    const rootsLeft = Array.from({ length: n }, (_, i) => (isRoot(i) ? i : -1)).filter((x) => x >= 0);
    const result = n - merges;
    steps.push(
      out(
        at("return n - merges"),
        `${result} connected component${result === 1 ? "" : "s"}`,
        `successful unions = ${merges}; n − merges = ${n} − ${merges} = ${result}. The remaining roots are ${rootsLeft.join(", ") || "none"}.`,
        bars(
          parent,
          parent.map((_, i) => (isRoot(i) ? "found" : "muted")),
          [],
          { heights: parent.map((_, i) => heightAt(i)), caption: "roots survive" }
        ),
        componentVars([{ label: "roots", value: rootsLeft.join(", ") || "—", tone: "found" }]),
        String(result)
      )
    );
    void xNow;
    void finding;
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const medium1Lessons: Lesson[] = [dfs, bfs, levelOrder, multiSourceBfs, trie, backtracking, prefixSum2d, floodFill, dsu];
void parseEdgeArray;
void minus;
void fmt;
void graphVars;
