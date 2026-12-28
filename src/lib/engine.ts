import type {
  ArrayCell,
  ArrayScene,
  GridCell,
  GridPointer,
  GridScene,
  Lesson,
  LessonMeta,
  NetEdge,
  NetNode,
  NetworkScene,
  Pointer,
  SceneLabel,
  Tone,
  TraceStep,
} from "../types";

/* ------------------------------------------------------------------ */
/*  Lesson factory + line lookup                                       */
/* ------------------------------------------------------------------ */

export type At = (needle: string, nth?: number) => number;

export function makeAt(code: string[]): At {
  return (needle, nth = 1) => {
    let seen = 0;
    for (let i = 0; i < code.length; i++) {
      if (code[i].includes(needle)) {
        seen++;
        if (seen === nth) return i + 1;
      }
    }
    throw new Error(`Trace line not found: "${needle}" (#${nth})`);
  };
}

export function defineLesson(
  meta: LessonMeta,
  source: string,
  build: (input: string, at: At) => TraceStep[]
): Lesson {
  const code = source
    .replace(/^\n+|\n+$/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+$/g, ""));
  const at = makeAt(code);
  return {
    ...meta,
    code,
    run: (input: string) => build(input, at),
  };
}

/* ------------------------------------------------------------------ */
/*  Input parsing                                                      */
/* ------------------------------------------------------------------ */

export function parts(input: string): string[] {
  return input.split("|").map((s) => s.trim());
}

export function parseNums(text: string, label = "values"): number[] {
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) throw new Error(`Add some ${label}.`);
  return tokens.map((token) => {
    const num = Number(token);
    if (!Number.isFinite(num)) {
      throw new Error(`"${token}" is not a number in ${label}.`);
    }
    return num;
  });
}

export function parseInts(text: string, label = "values"): number[] {
  const nums = parseNums(text, label);
  if (nums.some((n) => !Number.isInteger(n))) {
    throw new Error(`Use whole numbers in ${label}.`);
  }
  return nums;
}

export function parseOneInt(text: string, label = "value"): number {
  const nums = parseInts(text, label);
  if (nums.length !== 1) throw new Error(`Enter a single whole number for ${label}.`);
  return nums[0];
}

export function parseGridRows(text: string, label = "rows"): number[][] {
  const rows = text
    .split(/[\/\n;]+/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (!rows.length) throw new Error(`Add at least one row of ${label}.`);
  const out = rows.map((r) => parseNums(r, label));
  const width = out[0].length;
  if (out.some((r) => r.length !== width)) {
    throw new Error("Every row of the grid must have the same number of entries.");
  }
  return out;
}

export function shapeOf(matrix: number[][], maxRows = 8, maxCols = 12): [number, number] {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  if (!rows || !cols) throw new Error("The grid is empty.");
  if (rows > maxRows || cols > maxCols) {
    throw new Error(`Keep the grid within ${maxRows} rows × ${maxCols} columns for this animation.`);
  }
  if (rows * cols > 80) {
    throw new Error("That grid is a little too large for the 3D stage. Try a smaller one.");
  }
  return [rows, cols];
}

/* ------------------------------------------------------------------ */
/*  Shared helpers                                                     */
/* ------------------------------------------------------------------ */

export function isqrt(n: number): number {
  return Math.floor(Math.sqrt(n));
}

export function primesUpTo(limit: number): number[] {
  if (limit < 2) return [];
  const mark = Array<boolean>(limit + 1).fill(true);
  mark[0] = mark[1] = false;
  for (let p = 2; p * p <= limit; p++) {
    if (mark[p]) for (let m = p * p; m <= limit; m += p) mark[m] = false;
  }
  const out: number[] = [];
  for (let i = 2; i <= limit; i++) if (mark[i]) out.push(i);
  return out;
}

export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false;
  return true;
}

export function lowbit(x: number): number {
  return x & -x;
}

/* ------------------------------------------------------------------ */
/*  Scene builders                                                     */
/* ------------------------------------------------------------------ */

export type ToneSpec = Tone | Tone[] | ((i: number) => Tone);

export interface BarOpts {
  heights?: number[];
  hideFloor?: boolean;
  caption?: string;
}

export function bars(
  values: (number | string)[],
  tones: ToneSpec,
  pointers: Pointer[] = [],
  opts: BarOpts = {}
): ArrayScene {
  const cells: ArrayCell[] = values.map((value, i) => {
    const tone: Tone =
      typeof tones === "function" ? tones(i) : Array.isArray(tones) ? tones[i] ?? "idle" : tones;
    const cell: ArrayCell = { value, tone };
    if (opts.heights && opts.heights[i] !== undefined) cell.h = opts.heights[i];
    return cell;
  });
  return {
    kind: "array",
    cells,
    pointers,
    hideFloor: opts.hideFloor,
    caption: opts.caption,
  };
}

export function arrayScene(
  cells: ArrayCell[],
  pointers: Pointer[] = [],
  extra: Partial<ArrayScene> = {}
): ArrayScene {
  return { kind: "array", cells, pointers, ...extra };
}

export interface GridSpec {
  rows: number;
  cols: number;
  values: (number | string)[][];
  tones?: Tone | Tone[][] | ((r: number, c: number) => Tone);
  heights?: (number | undefined)[][];
  pointers?: GridPointer[];
  rowLabels?: string[];
  colLabels?: string[];
  caption?: string;
}

export function gridScene(spec: GridSpec): GridScene {
  const { rows, cols, values, tones, heights, pointers, rowLabels, colLabels, caption } = spec;
  const cells: GridCell[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let tone: Tone = "idle";
      if (typeof tones === "function") tone = tones(r, c);
      else if (Array.isArray(tones)) tone = tones[r]?.[c] ?? "idle";
      else if (typeof tones === "string") tone = tones;
      const value = values[r]?.[c] ?? 0;
      const cell: GridCell = { value, tone };
      if (heights && heights[r]?.[c] !== undefined) cell.h = heights[r][c];
      cells.push(cell);
    }
  }
  return { kind: "grid", rows, cols, cells, pointers, rowLabels, colLabels, caption };
}

export interface NetworkSpec {
  nodes: NetNode[];
  edges: NetEdge[];
  labels?: SceneLabel[];
  caption?: string;
}

export function networkScene(spec: NetworkSpec): NetworkScene {
  return { kind: "network", ...spec };
}

/* ------------------------------------------------------------------ */
/*  Graph / tree input parsing                                         */
/* ------------------------------------------------------------------ */

export interface GraphEdge {
  u: string;
  v: string;
  w?: number;
}

export interface ParsedGraph {
  nodes: string[];
  edges: GraphEdge[];
}

export function parseGraph(edgesText: string, weighted = false): ParsedGraph {
  const tokens = edgesText.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) throw new Error("Add at least one edge, like A-B or A-B:4.");
  const labels = new Set<string>();
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    const m = /^([A-Za-z][A-Za-z0-9]?)[-–]([A-Za-z][A-Za-z0-9]?)(?::(-?\d+))?$/.exec(token);
    if (!m) {
      throw new Error(`Edge "${token}" isn't in the form A-B${weighted ? " or A-B:weight" : ""}.`);
    }
    const u = m[1].toUpperCase();
    const v = m[2].toUpperCase();
    if (u === v) throw new Error("Self-loops aren't supported in these animated graphs.");
    const key = [u, v].sort().join("|");
    if (seen.has(key)) throw new Error(`The edge ${u}-${v} is listed twice.`);
    seen.add(key);
    const rawWeight = m[3];
    if (weighted && rawWeight === undefined) {
      throw new Error(`Write a weight for every edge, like ${u}-${v}:4.`);
    }
    const wgt = rawWeight === undefined ? undefined : Number(rawWeight);
    if (wgt !== undefined && !Number.isFinite(wgt)) throw new Error(`Bad edge weight on "${token}".`);
    labels.add(u);
    labels.add(v);
    edges.push({ u, v, w: wgt });
  }
  const nodes = [...labels].sort();
  if (nodes.length > 8) throw new Error("Keep the graph to at most 8 nodes for a clear 3D view.");
  return { nodes, edges };
}

export interface AdjItem {
  to: string;
  w?: number;
}

export function buildAdj(
  nodes: string[],
  edges: GraphEdge[],
  directed = false
): Record<string, AdjItem[]> {
  const adj: Record<string, AdjItem[]> = {};
  for (const n of nodes) adj[n] = [];
  for (const e of edges) {
    adj[e.u].push({ to: e.v, w: e.w });
    if (!directed) adj[e.v].push({ to: e.u, w: e.w });
  }
  for (const n of nodes) adj[n].sort((a, b) => a.to.localeCompare(b.to));
  return adj;
}

export interface ParsedTree {
  n: number;
  adj: number[][];
  edges: [number, number][];
}

export function parseTree(edgesText: string): ParsedTree {
  const tokens = edgesText.split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) throw new Error("Add tree edges like 0-1, 1-2.");
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  let maxNode = -1;
  for (const token of tokens) {
    const m = /^(\d+)[-–](\d+)$/.exec(token);
    if (!m) throw new Error(`Tree edge "${token}" isn't in the form 0-1.`);
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a === b) throw new Error("A tree edge cannot join a node to itself.");
    if (a > 11 || b > 11) throw new Error("Keep tree node ids between 0 and 11.");
    const key = [a, b].sort((x, y) => x - y).join("-");
    if (seen.has(key)) throw new Error(`The edge ${a}-${b} is listed twice.`);
    seen.add(key);
    edges.push([a, b]);
    maxNode = Math.max(maxNode, a, b);
  }
  const n = maxNode + 1;
  if (n < 2) throw new Error("A tree needs at least two nodes.");
  if (edges.length !== n - 1) {
    throw new Error("That doesn't look like a tree: a tree on n nodes needs exactly n−1 edges.");
  }
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    if (a >= n || b >= n) throw new Error("Tree nodes must be numbered 0…n−1 with no gaps.");
    adj[a].push(b);
    adj[b].push(a);
  }
  const got = new Set<number>();
  const stack = [0];
  while (stack.length) {
    const u = stack.pop()!;
    if (got.has(u)) continue;
    got.add(u);
    for (const v of adj[u]) if (!got.has(v)) stack.push(v);
  }
  if (got.size !== n) throw new Error("The tree is disconnected.");
  return { n, adj, edges };
}

/* ------------------------------------------------------------------ */
/*  Layouts                                                            */
/* ------------------------------------------------------------------ */

export function circleLayout(
  nodes: string[],
  radiusX = 232,
  radiusY = 122
): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  const n = Math.max(1, nodes.length);
  const rot = nodes.length <= 4 ? -Math.PI / 2 + Math.PI / 4 : -Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const angle = rot + (i * 2 * Math.PI) / n;
    const k = n <= 5 ? 1.06 : 1;
    out[nodes[i]] = { x: Math.cos(angle) * radiusX * k, y: Math.sin(angle) * radiusY * k };
  }
  return out;
}

/** Layers a DAG left → right by longest path. Returns null if there is a cycle. */
export function layeredLayout(
  nodes: string[],
  edges: { u: string; v: string }[]
): Record<string, { x: number; y: number }> | null {
  const idx: Record<string, number> = {};
  nodes.forEach((n, i) => (idx[n] = i));
  const adj: number[][] = Array.from({ length: nodes.length }, () => []);
  const indeg = Array<number>(nodes.length).fill(0);
  for (const e of edges) {
    if (idx[e.u] === undefined || idx[e.v] === undefined) continue;
    adj[idx[e.u]].push(idx[e.v]);
    indeg[idx[e.v]]++;
  }
  const q: number[] = [];
  for (let i = 0; i < nodes.length; i++) if (indeg[i] === 0) q.push(i);
  const level = Array<number>(nodes.length).fill(0);
  let head = 0;
  let processed = 0;
  while (head < q.length) {
    const u = q[head++];
    processed++;
    for (const v of adj[u]) {
      level[v] = Math.max(level[v], level[u] + 1);
      if (--indeg[v] === 0) q.push(v);
    }
  }
  if (processed !== nodes.length) return null;
  const maxLevel = Math.max(0, ...level);
  const groups: number[][] = Array.from({ length: maxLevel + 1 }, () => []);
  for (let i = 0; i < nodes.length; i++) groups[level[i]].push(i);
  const out: Record<string, { x: number; y: number }> = {};
  const xSpan = maxLevel === 0 ? 0 : 560 / maxLevel;
  for (let lv = 0; lv <= maxLevel; lv++) {
    const g = groups[lv];
    const spacing = g.length > 1 ? Math.min(84, 250 / (g.length - 1)) : 0;
    g.forEach((i, k) => {
      out[nodes[i]] = {
        x: (lv - maxLevel / 2) * xSpan,
        y: (k - (g.length - 1) / 2) * spacing,
      };
    });
  }
  return out;
}

export interface TreePos {
  x: number;
  y: number;
  depth: number;
}

/**
 * Tidy layout for trees whose nodes are integer ids. `children` must be rooted
 * at `root`. Leaves are spread evenly; parents sit above the middle of their
 * children. y grows toward the viewer.
 */
export function layoutIdxTree(
  children: Record<number, number[]>,
  root: number,
  opts: { xSpan?: number; ySpan?: number; yOffset?: number } = {}
): Map<number, TreePos> {
  const { xSpan = 560, ySpan = 280, yOffset = 0 } = opts;
  const raw = new Map<number, { xf: number; depth: number }>();
  let leaves = 0;
  let maxDepth = 0;
  const seen = new Set<number>();
  const walk = (u: number, depth: number) => {
    if (seen.has(u)) return;
    seen.add(u);
    maxDepth = Math.max(maxDepth, depth);
    const ch = children[u] ?? [];
    if (!ch.length) {
      raw.set(u, { xf: leaves++, depth });
      return;
    }
    for (const c of ch) walk(c, depth + 1);
    const first = raw.get(ch[0])?.xf ?? 0;
    const last = raw.get(ch[ch.length - 1])?.xf ?? first;
    raw.set(u, { xf: (first + last) / 2, depth });
  };
  walk(root, 0);
  const count = Math.max(1, leaves);
  const out = new Map<number, TreePos>();
  for (const [u, p] of raw) {
    out.set(u, {
      x: count === 1 ? 0 : (p.xf / (count - 1) - 0.5) * xSpan,
      y: maxDepth === 0 ? 0 : ((p.depth - maxDepth / 2) * ySpan) / maxDepth + yOffset,
      depth: p.depth,
    });
  }
  return out;
}

/** Children map for an integer tree rooted at `root`. */
export function rootChildren(adj: number[][], root = 0): { order: number[]; parent: number[]; children: Record<number, number[]> } {
  const n = adj.length;
  const parent = Array<number>(n).fill(-1);
  const order: number[] = [root];
  for (let i = 0; i < order.length; i++) {
    const u = order[i];
    for (const v of adj[u]) {
      if (v === parent[u]) continue;
      parent[v] = u;
      order.push(v);
    }
  }
  const children: Record<number, number[]> = {};
  for (let u = 0; u < n; u++) children[u] = [];
  for (let i = 1; i < order.length; i++) children[parent[order[i]]].push(order[i]);
  return { order, parent, children };
}

/** Walk up from a node using a parent array. */
export function isAncestor(parent: number[], anc: number, node: number): boolean {
  let x = node;
  while (x !== -1) {
    if (x === anc) return true;
    x = parent[x];
  }
  return false;
}
