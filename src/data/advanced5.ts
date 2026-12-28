import type { Lesson, SceneLabel, Tone, TraceStep, VarItem } from "../types";
import {
  defineLesson,
  layoutIdxTree,
  networkScene,
  parseInts,
  parseTree,
  parts,
  rootChildren,
} from "../lib/engine";

const fmt = (x: number | string): string => (typeof x === "string" ? x : String(x));
function out(line: number, title: string, detail: string, scene: TraceStep["scene"], vars?: VarItem[], output?: string): TraceStep {
  return { line, title, detail, scene, vars, output };
}

/* ================================================================== */
/*  A15 — Persistent Segment Tree                                      */
/* ================================================================== */

interface PNode {
  id: number;
  l: number;
  r: number;
  depth: number;
  total: number;
  left: number | null;
  right: number | null;
  version: number;
  x: number;
  y: number;
}

const persistentSegmentTree = defineLesson(
  {
    id: "persistent-segment-tree",
    title: "Persistent Segment Tree",
    level: "Advanced",
    group: "Trees · persistence",
    blurb:
      "A persistent segment tree never mutates an old node. Each update copies only the O(log n) nodes on one root-to-leaf path and lets the new nodes point at reused old subtrees. Every version is a root; the past remains queryable.",
    problem: "Versioned point update + range query on an old version",
    time: "O(log n) per update/query",
    space: "O(n + u log n)",
    pattern: "Path copying · structural sharing",
    input: {
      default: "arr = [3, 1, 2, 5]\nupdate index 1 → 4   (version 1)\nupdate index 3 → 0   (version 2)\nquery version 1 over [0, 2]",
      hint: "A fixed scenario is used so the version story stays unambiguous. Every layer in the 3D scene is one version: v0 on the floor, v1 above it, v2 on top. Slanted edges point to reused subtrees in older layers.",
      preset: true,
      multiline: true,
    },
    points: [
      "build() creates the full tree for version 0 once.",
      "update(prev, …) never edits prev. It creates new nodes on the root-to-leaf path; untouched children are reused by reference.",
      "To query version k, start from versions[k]. The shape is always a full segment tree, but nodes may physically live in older layers.",
    ],
    pitfall: "Mutating prev.left or prev.total while updating would silently change older versions. Copy-on-write is the entire point of persistence.",
  },
  `
class Node:
    def __init__(self, left=None, right=None, total=0):
        self.left, self.right, self.total = left, right, total

def build(arr, l, r):
    if l == r:
        return Node(total=arr[l])
    mid = (l + r) // 2
    left = build(arr, l, mid)
    right = build(arr, mid + 1, r)
    return Node(left, right, left.total + right.total)

def update(prev, l, r, pos, val):
    if l == r:
        return Node(total=val)
    mid = (l + r) // 2
    if pos <= mid:
        left = update(prev.left, l, mid, pos, val)
        return Node(left, prev.right, left.total + prev.right.total)
    else:
        right = update(prev.right, mid + 1, r, pos, val)
        return Node(prev.left, right, prev.left.total + right.total)

def query(node, l, r, ql, qr):
    if qr < l or r < ql:
        return 0
    if ql <= l and r <= qr:
        return node.total
    mid = (l + r) // 2
    return query(node.left, l, mid, ql, qr) + query(node.right, mid + 1, r, ql, qr)

versions = [build(arr, 0, n - 1)]
versions.append(update(versions[0], 0, n - 1, 1, 4))
versions.append(update(versions[1], 0, n - 1, 3, 0))
answer = query(versions[1], 0, n - 1, 0, 2)
print(answer)
`,
  (_input, at) => {
    const arr = [3, 1, 2, 5];
    const n = 4;
    const updates = [{ pos: 1, val: 4 }, { pos: 3, val: 0 }];
    const qVersion = 1;
    const qL = 0;
    const qR = 2;
    const Z = 84;
    const nodes: PNode[] = [];
    const roots: number[] = [];
    const steps: TraceStep[] = [];
    const xOf = (l: number, r: number) => ((l + r) / 2 - (n - 1) / 2) * (420 / (n - 1));
    const yOf = (depth: number) => (depth - 1) * 112;
    const addNode = (l: number, r: number, depth: number, version: number, total: number, left: number | null, right: number | null): number => {
      const id = nodes.length;
      nodes.push({ id, l, r, depth, version, total, left, right, x: xOf(l, r), y: yOf(depth) });
      return id;
    };
    const buildTr = (l: number, r: number, depth: number, version: number): number => {
      if (l === r) return addNode(l, r, depth, version, arr[l], null, null);
      const mid = Math.floor((l + r) / 2);
      const left = buildTr(l, mid, depth + 1, version);
      const right = buildTr(mid + 1, r, depth + 1, version);
      return addNode(l, r, depth, version, nodes[left].total + nodes[right].total, left, right);
    };
    roots.push(buildTr(0, n - 1, 0, 0));

    const view = (over: Record<number, Tone> = {}, caption?: string) => {
      const newest = nodes.reduce((m, nd) => Math.max(m, nd.version), 0);
      const labels: SceneLabel[] = Array.from({ length: newest + 1 }, (_, v) => ({
        text: `v${v}`,
        x: -292,
        y: -126,
        z: v * Z + 8,
        tone: v === newest ? "active" : "special",
        variant: "pill" as const,
      }));
      return networkScene({
        nodes: nodes.map((nd) => ({
          id: nd.id,
          label: fmt(nd.total),
          tag: `${nd.l}–${nd.r}`,
          x: nd.x,
          y: nd.y,
          z: nd.version * Z,
          tone: over[nd.id] ?? "idle",
        })),
        edges: nodes.flatMap((nd) =>
          [nd.left, nd.right]
            .filter((x): x is number => x !== null)
            .map((child) => ({
              from: nd.id,
              to: child,
              directed: true,
              tone: (over[nd.id] && over[child] ? "path" : "idle") as Tone,
            }))
        ),
        labels,
        caption: caption ?? "each layer = a version · slanted edges point to reused subtrees",
      });
    };

    steps.push(
      out(
        at("versions = [build(arr, 0, n - 1)]"),
        "Version 0: build the original tree",
        `arr = [${arr.join(", ")}]. Version 0 is a full segment tree of ${nodes.length} nodes: root total = ${nodes[roots[0]].total}. From now on these nodes are never modified; every later update will copy nodes instead.`,
        view({}, "v0 built from the original array"),
        [{ label: "version", value: 0, tone: "special" }, { label: "root total", value: nodes[roots[0]].total, tone: "found" }, { label: "nodes", value: nodes.length }]
      )
    );

    for (let ver = 1; ver <= updates.length; ver++) {
      const { pos, val } = updates[ver - 1];
      const prevRoot = roots[ver - 1];
      steps.push(
        out(
          at(ver === 1 ? "versions.append(update(versions[0], 0, n - 1, 1, 4))" : "versions.append(update(versions[1], 0, n - 1, 3, 0))"),
          `Create version ${ver}: set index ${pos} to ${val}`,
          `update(versions[${ver - 1}], 0, ${n - 1}, ${pos}, ${val}). Only nodes on the path to index ${pos} will be copied onto layer v${ver}; every untouched subtree is shared by pointer with version ${ver - 1}.`,
          view({ [prevRoot]: "compare" }, `v${ver} starts from the root of v${ver - 1}`),
          [{ label: "version", value: ver, tone: "special" }, { label: "update", value: `${pos} → ${fmt(val)}`, tone: "compare" }, { label: "prev root total", value: nodes[prevRoot].total }]
        )
      );
      const upd = (prevId: number, l: number, r: number, depth: number): number => {
        const prev = nodes[prevId];
        if (l === r) {
          const id = addNode(l, r, depth, ver, val, null, null);
          steps.push(
            out(
              at("return Node(total=val)"),
              `New leaf [${l}] = ${fmt(val)}`,
              `Copy the leaf on layer v${ver} with the new value ${fmt(val)}. The old leaf [${l}] in version ${ver - 1} stays untouched for v${ver} to share with its own descendants.`,
              view({ [id]: "active" }, `new leaf at [${l}] on layer v${ver}`),
              [{ label: "version", value: ver, tone: "special" }, { label: "range", value: `[${l}, ${l}]`, tone: "active" }, { label: "new total", value: val, tone: "found" }]
            )
          );
          return id;
        }
        const mid = Math.floor((l + r) / 2);
        if (pos <= mid) {
          const newLeft = upd(prev.left as number, l, mid, depth + 1);
          const newRight = prev.right as number;
          const id = addNode(l, r, depth, ver, nodes[newLeft].total + nodes[newRight].total, newLeft, newRight);
          steps.push(
            out(
              at("return Node(left, prev.right, left.total + prev.right.total)"),
              `Copy node [${l}, ${r}]; reuse right child`,
              `The new left child comes from the recursive update; the right child is reused from version ${ver - 1}. New total = ${nodes[newLeft].total} + ${nodes[newRight].total} = ${nodes[id].total}. Old node ${prevId} is untouched.`,
              view({ [id]: "active", [newLeft]: "good", [newRight]: "compare" }, `copy-on-write at [${l}, ${r}]`),
              [{ label: "version", value: ver, tone: "special" }, { label: "range", value: `[${l}, ${r}]`, tone: "active" }, { label: "new total", value: nodes[id].total, tone: "found" }, { label: "reused child", value: `[${nodes[newRight].l}, ${nodes[newRight].r}]`, tone: "compare" }]
            )
          );
          return id;
        } else {
          const newLeft = prev.left as number;
          const newRight = upd(prev.right as number, mid + 1, r, depth + 1);
          const id = addNode(l, r, depth, ver, nodes[newLeft].total + nodes[newRight].total, newLeft, newRight);
          steps.push(
            out(
              at("return Node(prev.left, right, prev.left.total + right.total)"),
              `Copy node [${l}, ${r}]; reuse left child`,
              `The new right child comes from the recursive update; the left child is reused from version ${ver - 1}. New total = ${nodes[newLeft].total} + ${nodes[newRight].total} = ${nodes[id].total}. Old node ${prevId} is untouched.`,
              view({ [id]: "active", [newRight]: "good", [newLeft]: "compare" }, `copy-on-write at [${l}, ${r}]`),
              [{ label: "version", value: ver, tone: "special" }, { label: "range", value: `[${l}, ${r}]`, tone: "active" }, { label: "new total", value: nodes[id].total, tone: "found" }, { label: "reused child", value: `[${nodes[newLeft].l}, ${nodes[newLeft].r}]`, tone: "compare" }]
            )
          );
          return id;
        }
      };
      const newRoot = upd(prevRoot, 0, n - 1, 0);
      roots.push(newRoot);
      void newRoot;
    }

    const nodeAtRoot = roots[qVersion];
    steps.push(
      out(
        at("answer = query(versions[1], 0, n - 1, 0, 2)"),
        `Query version ${qVersion} over [${qL}, ${qR}]`,
        `Start at the root of version ${qVersion} (layer v${qVersion}). query() only reads: when it descends through a reused edge it silently enters an older layer, but it never modifies anything.`,
        view({}, `querying immutable version ${qVersion}`),
        [{ label: "version", value: qVersion, tone: "special" }, { label: "query", value: `[${qL}, ${qR}]`, tone: "compare" }, { label: "root total", value: nodes[nodeAtRoot].total }]
      )
    );
    const qtone: Record<number, Tone> = {};
    let answer = 0;
    const qview = (extra: Record<number, Tone> = {}, caption?: string) => view({ ...qtone, ...extra }, caption ?? `query v${qVersion} [${qL}, ${qR}]`);
    const qrec = (id: number, l: number, r: number): number => {
      if (qR < l || r < qL) {
        qtone[id] = "muted";
        steps.push(
          out(
            at("return 0"),
            `Disjoint node [${l}, ${r}] → 0`,
            `[${l}, ${r}] does not intersect the query [${qL}, ${qR}], so this branch contributes 0.`,
            qview({ [id]: "muted" }, "disjoint → 0"),
            [{ label: "range", value: `[${l}, ${r}]`, tone: "muted" }, { label: "contrib", value: 0 }]
          )
        );
        return 0;
      }
      const nd = nodes[id];
      if (qL <= l && r <= qR) {
        qtone[id] = "found";
        answer += nd.total;
        steps.push(
          out(
            at("return node.total"),
            `Take [${l}, ${r}] whole = ${nd.total}`,
            `This node of version ${qVersion} lies fully inside the query. It might physically live on layer v${nd.version}. Add its total ${nd.total}; running answer = ${answer}.`,
            qview({ [id]: "found" }, "covered node → stored total"),
            [{ label: "range", value: `[${l}, ${r}]`, tone: "found" }, { label: "stored on layer", value: `v${nd.version}`, tone: "special" }, { label: "answer", value: answer }]
          )
        );
        return nd.total;
      }
      qtone[id] = "path";
      const mid = Math.floor((l + r) / 2);
      steps.push(
        out(
          at("return query(node.left, l, mid, ql, qr) + query(node.right, mid + 1, r, ql, qr)"),
          `Split [${l}, ${r}] — partial overlap`,
          `Only part of [${l}, ${r}] is covered. Recurse into both children; each child is an actual node of version ${qVersion}, possibly one reused from an older version.`,
          qview({ [id]: "active" }, "partial overlap → descend both"),
          [{ label: "range", value: `[${l}, ${r}]`, tone: "compare" }, { label: "version", value: qVersion, tone: "special" }]
        )
      );
      return qrec(nd.left as number, l, mid) + qrec(nd.right as number, mid + 1, r);
    };
    const qsum = qrec(nodeAtRoot, 0, n - 1);

    steps.push(
      out(
        at("print(answer)"),
        `Version ${qVersion} range [${qL}, ${qR}] = ${fmt(qsum)}`,
        `Three versions coexist: v0 on the floor, v1 on the middle layer, v2 on top. Slanted edges are reused subtrees. Each update copied only 3 nodes instead of rebuilding all 7; the answer for version ${qVersion} is ${fmt(qsum)} in O(log n).`,
        view(qtone, `answer = ${fmt(qsum)} · all versions remain queryable`),
        [{ label: "answer", value: qsum, tone: "found" }, { label: "versions", value: roots.length, tone: "special" }, { label: "nodes total", value: nodes.length }, { label: "new copies", value: "3 + 3 = 6" }],
        String(qsum)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A17 — Centroid Decomposition                                       */
/* ================================================================== */

const centroidDecomposition = defineLesson(
  {
    id: "centroid-decomposition",
    title: "Centroid Decomposition",
    level: "Advanced",
    group: "Trees · divide & conquer",
    blurb:
      "A centroid is a node whose removal splits the tree into pieces of at most half the nodes. Remove it, recurse on every piece, and after O(log n) levels every node becomes a centroid. This decomposition powers distance queries, offline counting and many tree data structures.",
    problem: "Build the centroid decomposition order",
    time: "O(n log n)",
    space: "O(n)",
    pattern: "Centroid divide & conquer",
    input: {
      default: "0-1, 0-2, 1-3, 1-4, 2-5, 2-6, 4-7, 4-8",
      hint: "Tree edges separated by commas or spaces. 3–11 nodes, numbered 0…n−1. Tags during the centroid step are component subtree sizes; violet tags #k are removal order.",
    },
    points: [
      "Collect only the current connected component, ignoring every node already chosen as a centroid.",
      "Root the component anywhere, compute subtree sizes, and find a node whose largest remaining piece has size ≤ total / 2.",
      "Removing the centroid splits the component into independent pieces; each recursive call works on one piece.",
    ],
    pitfall: "Once a centroid is removed it must act as a wall for every later component traversal. Forgetting the removed flag mixes pieces and produces wrong sizes.",
  },
  `
def centroid_order(adj, n):
    removed = [False] * n
    order = []

    def decompose(start):
        comp = collect_component(start, adj, removed)   # DFS avoiding removed nodes
        c = find_centroid(comp, adj, removed)           # root at start, use subtree sizes
        removed[c] = True
        order.append(c)
        for nb in adj[c]:
            if not removed[nb]:
                decompose(nb)

    decompose(0)
    return order
`,
  (input, at) => {
    const { n, adj } = parseTree(parts(input)[0]);
    if (n < 3 || n > 11) throw new Error("Use a tree with 3–11 nodes for centroid decomposition.");
    const { parent, children } = rootChildren(adj, 0);
    const pos = layoutIdxTree(children, 0, { xSpan: 480, ySpan: 245 });
    const baseEdges: { from: number; to: number }[] = [];
    for (let v = 0; v < n; v++) if (parent[v] !== -1) baseEdges.push({ from: parent[v], to: v });
    const removed = Array<boolean>(n).fill(false);
    const removalIndex = Array<number>(n).fill(-1);
    const order: number[] = [];
    const steps: TraceStep[] = [];

    const collect = (start: number): number[] => {
      const seen = new Set<number>([start]);
      const comp: number[] = [];
      const stack = [start];
      while (stack.length) {
        const u = stack.pop()!;
        comp.push(u);
        for (const v of adj[u]) {
          if (!removed[v] && !seen.has(v)) {
            seen.add(v);
            stack.push(v);
          }
        }
      }
      return comp;
    };
    const view = (
      opts: { over?: Record<number, Tone>; sizes?: Record<number, number>; comp?: number[] | Set<number> | null; caption?: string } = {},
      captionOverride?: string
    ) => {
      const comp: Set<number> | null = opts.comp == null ? null : new Set<number>(opts.comp as Iterable<number>);
      return networkScene({
        nodes: Array.from({ length: n }, (_, u) => {
          const pp = pos.get(u)!;
          let tone: Tone = opts.over?.[u] ?? (removed[u] ? "special" : comp ? (comp.has(u) ? "idle" : "muted") : "idle");
          let tag: string | undefined;
          if (opts.sizes && opts.sizes[u] !== undefined) tag = String(opts.sizes[u]);
          else if (removed[u]) tag = `#${removalIndex[u] + 1}`;
          return { id: u, label: String(u), tag, x: pp.x, y: pp.y, tone };
        }),
        edges: baseEdges.map((e) => {
          let tone: Tone = "idle";
          if (removed[e.from] || removed[e.to]) tone = "muted";
          else if (comp && comp.has(e.from) && comp.has(e.to)) tone = "path";
          return { from: e.from, to: e.to, tone };
        }),
        caption: captionOverride ?? opts.caption ?? "blue = current component · violet = removed centroid · tag #k = removal order",
      });
    };
    const baseVars = (extra: VarItem[] = []): VarItem[] => [
      { label: "removed", value: `{${order.join(", ")}}`, tone: "special" },
      ...extra,
    ];

    const findCentroid = (comp: number[], start: number): { centroid: number; sizes: Record<number, number>; largest: number } => {
      const compSet = new Set(comp);
      const par: Record<number, number> = {};
      const ord: number[] = [start];
      par[start] = -1;
      for (let i = 0; i < ord.length; i++) {
        const u = ord[i];
        for (const v of adj[u]) {
          if (compSet.has(v) && v !== par[u]) {
            par[v] = u;
            ord.push(v);
          }
        }
      }
      const sz: Record<number, number> = {};
      for (const u of ord) sz[u] = 1;
      for (const u of [...ord].reverse()) {
        const p = par[u];
        if (p !== undefined && p !== -1) sz[p] += sz[u];
      }
      const total = comp.length;
      let centroid = start;
      let largest = total;
      for (const u of ord) {
        let big = total - sz[u];
        for (const v of adj[u]) if (compSet.has(v) && par[v] === u) big = Math.max(big, sz[v]);
        if (big * 2 <= total) {
          centroid = u;
          largest = big;
          break;
        }
      }
      return { centroid, sizes: sz, largest };
    };

    let removedCount = 0;
    steps.push(
      out(
        at("removed = [False] * n"),
        "No centroids removed yet",
        `The tree has ${n} nodes. removed is all False and the removal order is empty. The first call decompose(0) will consider the whole connected component.`,
        view({}, "initial tree · all in one component"),
        [{ label: "n", value: n }, { label: "removed", value: "{}" }]
      )
    );

    const decompose = (start: number) => {
      const comp = collect(start);
      const total = comp.length;
      const compSet = new Set(comp);
      steps.push(
        out(
          at("comp = collect_component(start, adj, removed)"),
          `Component at ${start}: {${comp.join(", ")}}`,
          `DFS from ${start} ignoring nodes already removed. The component has ${total} node${total === 1 ? "" : "s"}; earlier centroids in violet are walls and can never be crossed.`,
          view({ comp, caption: `current component size ${total}` }),
          baseVars([{ label: "start", value: start, tone: "compare" }, { label: "size", value: total }])
        )
      );
      const { centroid, sizes, largest } = findCentroid(comp, start);
      const over: Record<number, Tone> = { [centroid]: "found" };
      for (const v of adj[centroid]) if (compSet.has(v) && !removed[v]) over[v] = "compare";
      steps.push(
        out(
          at("c = find_centroid(comp, adj, removed)"),
          `Centroid of this component is node ${centroid}`,
          `Root the component at ${start} and compute subtree sizes (shown in tags). Removing ${centroid} leaves pieces of largest size ${largest}, which is ≤ ⌊${total}/2⌋ = ${Math.floor(total / 2)}. So ${centroid} is a valid centroid.`,
          view({ comp, over, sizes, caption: `largest piece after removing ${centroid}: ${largest} ≤ ${total}/2` }),
          baseVars([{ label: "component size", value: total }, { label: "centroid", value: centroid, tone: "found" }, { label: "largest piece", value: largest, tone: "compare" }])
        )
      );
      removed[centroid] = true;
      removalIndex[centroid] = removedCount++;
      steps.push(
        out(
          at("removed[c] = True"),
          `Remove centroid ${centroid}`,
          `removed[${centroid}] becomes True. If the whole component was larger than one node, its neighbors now start independent subcomponents.`,
          view({ comp, over: { [centroid]: "active" }, caption: `removed centroid ${centroid}` }),
          baseVars([{ label: "ordinal", value: removedCount, tone: "special" }])
        )
      );
      order.push(centroid);
      steps.push(
        out(
          at("order.append(c)"),
          `Append ${centroid} to the decomposition order`,
          `order = [${order.join(", ")}]. ${centroid} is the root of its centroid-decomposition subtree.`,
          view({ comp, over: { [centroid]: "found" }, caption: `removal order so far: ${order.join(" → ")}` }),
          baseVars([{ label: "order", value: order.join(" → "), tone: "found" }]),
          order.join(" → ")
        )
      );
      for (const nb of adj[centroid]) {
        if (!removed[nb]) decompose(nb);
      }
    };
    decompose(0);

    steps.push(
      out(
        at("return order"),
        "Centroid decomposition complete",
        `Every node became a centroid of some component exactly once. Order: ${order.join(" → ")}. Because each removal halves every part, the recursion has depth at most ⌊log₂ n⌋ + 1; the heavy size tags from the last step are replaced by each node's removal rank.`,
        view({ over: Object.fromEntries(Array.from({ length: n }, (_, u) => [u, "found" as Tone])), caption: "every node is now a centroid · tag #k = removal order" }),
        [{ label: "order", value: order.join(" → "), tone: "found" }, { label: "centroids removed", value: order.length }],
        order.join(" → ")
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  A18 — Heavy-Light Decomposition                                    */
/* ================================================================== */

const heavyLightDecomposition = defineLesson(
  {
    id: "hld",
    title: "Heavy-Light Decomposition",
    level: "Advanced",
    group: "Trees · path queries",
    blurb:
      "Mark one heavy child per node — the child with the largest subtree. Heavy edges form chains. Number nodes heavy-first so each chain is a contiguous interval in a base array. Any tree path then splits into O(log n) array segments, ready for a segment tree or Fenwick tree.",
    problem: "Path query split into chain segments",
    time: "O(n) preprocessing · O(log² n) path query",
    space: "O(n)",
    pattern: "Heavy-light decomposition",
    input: {
      default: "0-1, 0-2, 1-3, 1-4, 2-5, 2-6, 4-7, 4-8 | 7 5",
      hint: "tree edges | u v. Root is 0. Up to 11 nodes. The output lists base-array position intervals of the path from u to v.",
    },
    points: [
      "size[u] is the subtree size, heavy[u] the child with maximum subtree size (a leaf has heavy = −1).",
      "Heavy-first numbering gives each chain a contiguous range of positions; light edges start new chains.",
      "To query a path, climb the deeper chain head, take the segment [pos[head], pos[u]], and jump to parent[head]. A root-to-node path crosses at most log n light edges.",
    ],
    pitfall: "The position interval of a chain segment is pos[head[u]] … pos[u], not pos[u] … pos[parent]. Head goes first, node last.",
  },
  `
def dfs_size(u, p):
    parent[u] = p
    size[u] = 1
    heavy[u] = -1
    depth[u] = 0 if p == -1 else depth[p] + 1
    for v in adj[u]:
        if v != p:
            dfs_size(v, u)
            size[u] += size[v]
            if heavy[u] == -1 or size[v] > size[heavy[u]]:
                heavy[u] = v

def decompose(u, p, h, t):
    head[u] = h
    pos[u] = t
    t += 1
    if heavy[u] != -1:
        t = decompose(heavy[u], u, h, t)
    for v in adj[u]:
        if v != p and v != heavy[u]:
            t = decompose(v, u, v, t)
    return t

def path_segments(u, v):
    segments = []
    while head[u] != head[v]:
        if depth[head[u]] < depth[head[v]]:
            u, v = v, u
        segments.append((pos[head[u]], pos[u]))
        u = parent[head[u]]
    if depth[u] > depth[v]:
        u, v = v, u
    segments.append((pos[u], pos[v]))
    return segments

parent = [-1] * n
depth = [0] * n
size = [1] * n
heavy = [-1] * n
head = [0] * n
pos = [0] * n
dfs_size(0, -1)
decompose(0, -1, 0, 0)
print(path_segments(U, V))
`,
  (input, at) => {
    const p = parts(input);
    const { n, adj } = parseTree(p[0]);
    if (n < 3 || n > 11) throw new Error("Use a tree with 3–11 nodes.");
    const ex = p[1] ? parseInts(p[1], "u v") : [];
    if (ex.length !== 2) throw new Error("Add two node ids after '|': u v.");
    const [U, V] = ex;
    if ([U, V].some((x) => !Number.isInteger(x) || x < 0 || x >= n)) throw new Error(`u and v must be node ids from 0 to ${n - 1}.`);

    // Real DFS (adjacency order) for subtree sizes & heavy children.
    const dfsParent = Array<number>(n).fill(-1);
    const depth = Array<number>(n).fill(0);
    const dfsChildren: number[][] = Array.from({ length: n }, () => []);
    const pre: number[] = [];
    const dfs = (u: number, p: number) => {
      pre.push(u);
      dfsParent[u] = p;
      for (const v of adj[u]) {
        if (v === p) continue;
        depth[v] = depth[u] + 1;
        dfsChildren[u].push(v);
        dfs(v, u);
      }
    };
    dfs(0, -1);
    const size = Array<number>(n).fill(1);
    const heavy = Array<number>(n).fill(-1);
    for (const u of [...pre].reverse()) {
      size[u] = 1;
      heavy[u] = -1;
      for (const v of dfsChildren[u]) {
        size[u] += size[v];
        if (heavy[u] === -1 || size[v] > size[heavy[u]]) heavy[u] = v;
      }
    }
    const head = Array<number>(n).fill(0);
    const posArr = Array<number>(n).fill(0);
    const decOrder: { u: number; h: number }[] = [];
    const dec = (u: number, h: number) => {
      head[u] = h;
      posArr[u] = decOrder.length;
      decOrder.push({ u, h });
      if (heavy[u] !== -1) dec(heavy[u], h);
      for (const v of dfsChildren[u]) if (v !== heavy[u]) dec(v, v);
    };
    dec(0, 0);
    const nodeAtPos: number[] = Array<number>(n).fill(0);
    for (let u = 0; u < n; u++) nodeAtPos[posArr[u]] = u;

    // Scene topology: BFS-rooted children for drawing; parents are unique in a rooted tree.
    const { parent: bfsParent, children: bfsChildren } = rootChildren(adj, 0);
    const posMap = layoutIdxTree(bfsChildren, 0, { xSpan: 480, ySpan: 245 });
    const edges: { p: number; v: number }[] = [];
    for (let v = 0; v < n; v++) if (bfsParent[v] !== -1) edges.push({ p: bfsParent[v], v });

    const traceSize = Array<number>(n).fill(0);
    const traceHeavy = Array<number>(n).fill(-1);
    const computed = new Set<number>();
    const assigned = new Set<number>();
    const steps: TraceStep[] = [];
    const tagsOfSize = (extra?: number): Record<number, string> => {
      const t: Record<number, string> = {};
      for (const x of computed) t[x] = `s${traceSize[x]}`;
      if (extra !== undefined) t[extra] = `s${traceSize[extra]}`;
      return t;
    };
    const tagsOfPos = (): Record<number, string> => {
      const t: Record<number, string> = {};
      for (const x of assigned) t[x] = String(posArr[x]);
      return t;
    };
    const buildScene = (tones: Record<number, Tone>, tags: Record<number, string>, caption: string, heavyEdges: number[] = heavy) =>
      networkScene({
        nodes: Array.from({ length: n }, (_, u) => {
          const pp = posMap.get(u)!;
          return { id: u, label: String(u), tag: tags[u], x: pp.x, y: pp.y, tone: tones[u] ?? "idle" };
        }),
        edges: edges.map((e) => ({ from: e.p, to: e.v, directed: true, tone: heavyEdges[e.p] === e.v ? ("path" as Tone) : ("idle" as Tone) })),
        caption,
      });
    const queryCaption = "heavy edges are blue · tag = HLD base position";
    const sizeVars = (extra: VarItem[] = []): VarItem[] => [{ label: "n", value: n }, { label: "query", value: `${U} → ${V}`, tone: "special" }, ...extra];

    steps.push(
      out(
        at("size = [1] * n"),
        "Heavy-Light Decomposition in three phases",
        `Tree with ${n} nodes rooted at 0. Phase 1 computes subtree sizes and one heavy child per node. Phase 2 numbers chains heavy-first. Phase 3 answers the path ${U} → ${V} as a handful of contiguous position segments.`,
        buildScene({}, {}, "phase 1: subtree sizes & heavy children", Array<number>(n).fill(-1)),
        sizeVars()
      )
    );

    for (const u of [...pre].reverse()) {
      traceSize[u] = 1;
      traceHeavy[u] = -1;
      computed.add(u);
      const setupTones: Record<number, Tone> = {};
      for (const x of computed) setupTones[x] = "good";
      setupTones[u] = "active";
      steps.push(
        out(
          at("size[u] = 1"),
          `Process node ${u}: start with size 1, heavy child none`,
          `Reverse DFS preorder guarantees every child of ${u} already has its final subtree size. Children of ${u}: ${dfsChildren[u].length ? dfsChildren[u].join(", ") : "none (leaf)"}.`,
          buildScene(setupTones, tagsOfSize(u), `phase 1 · post-order at node ${u}`, traceHeavy),
          sizeVars([{ label: "u", value: u, tone: "active" }, { label: "size[u]", value: 1 }])
        )
      );
      for (const v of dfsChildren[u]) {
        traceSize[u] += traceSize[v];
        if (traceHeavy[u] === -1 || traceSize[v] > traceSize[traceHeavy[u]]) traceHeavy[u] = v;
        const tones: Record<number, Tone> = {};
        for (const x of computed) tones[x] = "good";
        tones[u] = "active";
        tones[v] = "compare";
        steps.push(
          out(
            at("size[u] += size[v]"),
            `size[${u}] += size[${v}] → ${traceSize[u]}; heavy[${u}] = ${traceHeavy[u]}`,
            `Child ${v} contributes its subtree of ${traceSize[v]} node${traceSize[v] === 1 ? "" : "s"}. The child with the largest subtree becomes the heavy child of ${u}; currently that is ${traceHeavy[u]}. Heavy edges are blue in the scene.`,
            buildScene(tones, tagsOfSize(u), `phase 1 · folding child ${v} into ${u}`, traceHeavy),
            sizeVars([{ label: "u", value: u, tone: "active" }, { label: "v", value: v, tone: "compare" }, { label: "size[u]", value: traceSize[u] }, { label: "heavy[u]", value: traceHeavy[u] }])
          )
        );
      }
    }

    steps.push(
      out(
        at("decompose(0, -1, 0, 0)"),
        "Phase 2: number chains heavy-first",
        `All subtree sizes are final. decompose(0, -1, 0, 0) walks heavy children before light children and assigns head[u] and consecutive positions pos[u]. Because a heavy chain is always visited in one go, its nodes will occupy consecutive positions and can be queried as one interval.`,
        buildScene({}, {}, "phase 2: assign heavy-first positions", heavy),
        sizeVars([{ label: "timer", value: 0 }])
      )
    );
    for (let t = 0; t < decOrder.length; t++) {
      const { u, h } = decOrder[t];
      assigned.add(u);
      const tones: Record<number, Tone> = {};
      for (const x of assigned) tones[x] = head[x] === x ? "special" : "good";
      tones[u] = "active";
      steps.push(
        out(
          at("pos[u] = t"),
          `Assign ${u}: head = ${h}, pos = ${posArr[u]}`,
          u === h
            ? `${u} starts a new chain, so head[${u}] = ${u}. It receives position ${posArr[u]} in the HLD base order. ${heavy[u] !== -1 ? `The heavy child ${heavy[u]} is visited next and stays in the same chain.` : ""}`
            : `${u} continues the chain headed by ${h} through heavy edges, so head[${u}] = ${h}. Its position ${posArr[u]} is consecutive with the rest of the chain.`,
          buildScene(tones, tagsOfPos(), `phase 2 · assign pos ${posArr[u]} to node ${u}`, heavy),
          sizeVars([{ label: "u", value: u, tone: "active" }, { label: "head", value: h, tone: "special" }, { label: "pos", value: posArr[u], tone: "found" }, { label: "timer", value: t + 1 }])
        )
      );
    }
    for (let u = 0; u < n; u++) assigned.add(u);
    const allTags = tagsOfPos();

    const H = (u: number) => head[u];
    const P = (u: number) => posArr[u];
    const segNodes = (l: number, r: number): number[] => {
      const outNodes: number[] = [];
      for (let p = l; p <= r; p++) outNodes.push(nodeAtPos[p]);
      return outNodes;
    };
    const queryTones = (covered: Set<number>, current: number[], extra: Record<number, Tone> = {}): Record<number, Tone> => {
      const tones: Record<number, Tone> = {};
      for (const x of covered) tones[x] = "path";
      for (const x of current) tones[x] = "found";
      return { ...tones, ...extra };
    };
    const segments: [number, number][] = [];
    const covered = new Set<number>();
    let a = U;
    let b = V;

    steps.push(
      out(
        at("segments = []"),
        `Phase 3: path query from ${U} to ${V}`,
        `Every node is assigned. Chain heads in the scene are violet; tags are base positions. While head[u] ≠ head[v], the deeper chain head is processed in one contiguous segment and we climb across a light edge via parent[head].`,
        buildScene(queryTones(new Set(), [], { [a]: "active", [b]: "special" }), allTags, queryCaption, heavy),
        sizeVars([{ label: "u", value: a, tone: "compare" }, { label: "v", value: b, tone: "special" }, { label: "segments", value: 0 }])
      )
    );

    const pushSwap = (which: 1 | 2, caption: string) => {
      steps.push(
        out(
          at("u, v = v, u", which),
          `Swap so u is in the deeper chain`,
          which === 1
            ? `depth[head[${b}]] > depth[head[${a}]]. Swap u and v: now u = ${b} belongs to the deeper chain head ${head[b]}, v = ${a} belongs to chain head ${head[a]}.`
            : `Both nodes share the same chain now. Swap so u is the shallower one: u = ${a} (pos ${posArr[a]}), v = ${b} (pos ${posArr[b]}). Then pos[u] ≤ pos[v] and the final segment is [${posArr[a]}, ${posArr[b]}].`,
          buildScene(queryTones(covered, [], { [a]: "active", [head[a]]: "special", [b]: "compare" }), allTags, caption, heavy),
          sizeVars([{ label: "u", value: a, tone: "compare" }, { label: "v", value: b, tone: "special" }, { label: "segments", value: segments.length }])
        )
      );
    };

    while (H(a) !== H(b)) {
      if (depth[H(a)] < depth[H(b)]) {
        [a, b] = [b, a];
        pushSwap(1, "swap across different chain heads");
      }
      const segL = P(H(a));
      const segR = P(a);
      segments.push([segL, segR]);
      const nodesInSeg = segNodes(segL, segR);
      steps.push(
        out(
          at("segments.append((pos[head[u]], pos[u]))"),
          `Segment [${segL}, ${segR}] = nodes {${nodesInSeg.join(", ")}}`,
          `Heads differ. The deeper chain is headed by ${H(a)}. Its portion from the head down to u = ${a} occupies base positions ${segL}…${segR}; because heavy-first numbering made the whole chain contiguous, a range-query structure can answer this piece in one query. Record [${segL}, ${segR}], then climb u to parent[head[u]] = ${dfsParent[H(a)]}.`,
          buildScene(queryTones(covered, nodesInSeg, { [a]: "active", [H(a)]: "special", [b]: "compare" }), allTags, `segment [${segL}, ${segR}] of the path`, heavy),
          sizeVars([{ label: "u", value: a, tone: "compare" }, { label: "v", value: b, tone: "special" }, { label: "segment", value: `[${segL}, ${segR}]`, tone: "found" }, { label: "climb to", value: dfsParent[H(a)] }])
        )
      );
      for (const x of nodesInSeg) covered.add(x);
      a = dfsParent[H(a)];
    }
    if (depth[a] > depth[b]) {
      [a, b] = [b, a];
      pushSwap(2, "same chain → order by depth");
    }
    const finalL = P(a);
    const finalR = P(b);
    segments.push([finalL, finalR]);
    const finalNodes = segNodes(finalL, finalR);
    steps.push(
      out(
        at("segments.append((pos[u], pos[v]))"),
        `Final segment [${finalL}, ${finalR}] = nodes {${finalNodes.join(", ")}}`,
        `u = ${a} and v = ${b} are now in the same chain (head ${H(a)}). The rest of the path is exactly the contiguous range pos[u]…pos[v] = ${finalL}…${finalR}. Add this last segment.`,
        buildScene(queryTones(covered, finalNodes, { [a]: "active", [b]: "special" }), allTags, `same chain → last segment [${finalL}, ${finalR}]`, heavy),
        sizeVars([{ label: "u", value: a, tone: "compare" }, { label: "v", value: b, tone: "special" }, { label: "segment", value: `[${finalL}, ${finalR}]`, tone: "found" }])
      )
    );
    for (const x of finalNodes) covered.add(x);
    const resultText = segments.map(([l, r]) => `[${l}, ${r}]`).join(" · ");

    const finalTones: Record<number, Tone> = {};
    for (const x of covered) finalTones[x] = "found";
    for (let u = 0; u < n; u++) if (finalTones[u] === undefined && head[u] === u) finalTones[u] = "special";
    steps.push(
      out(
        at("print(path_segments(U, V))"),
        `Path ${U} → ${V} covered by ${segments.length} chain segment${segments.length === 1 ? "" : "s"}`,
        `Segments ${resultText} (base-array positions) cover exactly ${covered.size} node${covered.size === 1 ? "" : "s"}: {${[...covered].sort((x, y) => x - y).join(", ")}}. Each climb crossed a light edge, so there are O(log n) segments; a range-query structure on the base array would answer this path in O(log² n).`,
        buildScene(finalTones, allTags, `path ${U} → ${V} · ${resultText}`, heavy),
        sizeVars([{ label: "u", value: U }, { label: "v", value: V }, { label: "segments", value: resultText, tone: "found" }, { label: "nodes on path", value: covered.size }]),
        resultText
      )
    );
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const advanced5Lessons: Lesson[] = [persistentSegmentTree, centroidDecomposition, heavyLightDecomposition];
