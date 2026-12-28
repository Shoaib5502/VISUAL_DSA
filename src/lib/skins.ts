import type { Scene } from "../types";

/**
 * The physical object each lesson's scene is drawn with. The trace model is
 * unchanged: a skin only decides how the same cells, tiles and nodes look, so
 * the learner sees something that matches the algorithm.
 *
 *  - blocks  : toy bricks, one per array slot (sorting, scans, windows)
 *  - books   : slim spines on a shelf, for ordered search
 *  - crates  : wooden crates, for running totals and DP tables
 *  - tiles   : mosaic floor tiles, for flood fill and grid traversal
 *  - pillars : round stone pillars with cups, for graph and tree nodes
 */
export type Skin = "blocks" | "books" | "crates" | "tiles" | "pillars";

const DEFAULT_BY_KIND: Record<Scene["kind"], Skin> = {
  array: "blocks",
  grid: "tiles",
  network: "pillars",
};

/** Per-lesson overrides. Each one is only honoured for a scene kind it fits. */
const OVERRIDES: Record<string, { skin: Skin; kinds: Scene["kind"][] }> = {
  "binary-search": { skin: "books", kinds: ["array"] },
  "binary-exponentiation": { skin: "books", kinds: ["array"] },
  "log-n-factorization": { skin: "books", kinds: ["array"] },
  "prefix-sum": { skin: "crates", kinds: ["array"] },
  "difference-array": { skin: "crates", kinds: ["array"] },
  "prefix-sum-2d": { skin: "crates", kinds: ["grid"] },
  "dynamic-programming": { skin: "crates", kinds: ["grid", "array"] },
  knapsack: { skin: "crates", kinds: ["grid", "array"] },
  "space-optimized-knapsack": { skin: "crates", kinds: ["array"] },
  "string-dp": { skin: "crates", kinds: ["grid"] },
  "bitmask-dp": { skin: "crates", kinds: ["grid", "array"] },
  "digit-dp": { skin: "crates", kinds: ["grid"] },
  "matrix-exponentiation": { skin: "crates", kinds: ["grid"] },
  "flood-fill": { skin: "tiles", kinds: ["grid"] },
  "multi-source-bfs": { skin: "tiles", kinds: ["grid"] },
};

export function skinFor(lessonId: string | undefined, kind: Scene["kind"]): Skin {
  const override = lessonId ? OVERRIDES[lessonId] : undefined;
  if (override && override.kinds.includes(kind)) return override.skin;
  return DEFAULT_BY_KIND[kind];
}
