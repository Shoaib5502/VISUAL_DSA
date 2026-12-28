# dsa3d — learn algorithms in three dimensions

An interactive DSA visualizer: **54 lessons** (18 Easy, 18 Medium, 18 Advanced), each with real Python-like source, a line-by-line trace, an animated **3D stage**, and live **input / output** panels.

Every lesson is a working program simulator, not a slideshow: the same `run(input)` that drives the narration also drives the 3D scene, the highlighted code line and the variable watch panel.

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # production bundle in dist/
npm run preview  # serve the production build
```

The build is a single self-contained `dist/index.html`, so it can be opened directly or hosted anywhere.

## What is on screen

| Area | What it does |
| --- | --- |
| **Curriculum rail** | All 54 topics grouped by level, with visited ticks, progress, and a live filter. Searches title, group, problem, pattern and lesson code. |
| **Lesson header** | Level, group, one-paragraph intuition, problem statement, and time / space / pattern chips. |
| **3D stage** | The animated algorithm. Real cuboid bars and raised tiles, node pedestals with upright badges, slanted weighted edges, layered versions, a perspective floor grid and a soft glow floor. |
| **Narration bar** | The active line number, a short title and a specific explanation of what just happened — values included. |
| **Playback** | Scrub, step forward/back, play/pause/replay, 0.5×–4× speed, restart. |
| **Code panel** | Syntax-coloured source that auto-scrolls to the highlighted line, plus a live **Watch** panel of variables at that line. |
| **Input card** | Editable input with format hints and a **Run trace** button. Invalid input shows a clear error message instead of breaking the stage. |
| **Output card** | The algorithm's return value as it becomes known at the current step. |
| **Lesson notes** | Why it works, common pitfalls, and how to read the colours on the stage. |

### Keyboard

- `Space` — play / pause (or replay at the end)
- `←` / `→` — step one trace step
- `R` — restart the trace
- `⌘K` / `Ctrl+K` — search every lesson
- `Esc` — close search or the mobile curriculum drawer

### Camera

Drag anywhere on the stage to orbit. **Orbit** toggles a gentle automatic drift (off when the system asks for reduced motion) and **Reset view** returns to the default three-quarter angle.

## Lesson catalogue

**Easy (18):** Arrays · Strings · Linear Search · Binary Search · Sorting · Greedy Algorithms · Prefix Sum Array · Frequency Array · Number Theory · Prime Sieve · Euclid’s Algorithm · Modular Arithmetic · Difference Array · Bit Manipulation · Kadane’s Algorithm · Sliding Window · Binary Exponentiation · O(log n) Factorization

**Medium (18):** DFS · BFS · Level Order Tree Traversal · Multi-source BFS · Trie · Backtracking · 2D Prefix Sum · Flood Fill · Disjoint Set Union · Topological Sorting · Monotonic Stack · Kruskal’s Algorithm · Dynamic Programming · Modular Multiplicative Inverse · Knapsack · Dijkstra’s Algorithm · Tree DP · String DP

**Advanced (18):** Segmented Sieve · Square Root Decomposition · Matrix Exponentiation · Space-Optimized Knapsack · Mo’s Algorithm · Bitmask DP · Segment Tree · Fenwick Tree · Tree Rerooting · 2D Fenwick Tree · Binary Lifting · LCA · Euler Tour · Persistent Segment Tree · Digit DP · Centroid Decomposition · Heavy-Light Decomposition · Sparse Segment Tree

Deep links work: `index.html#hld`, `#dijkstra`, `#persistent-segment-tree`, …

## How it is built

```
src/
  types.ts              Scene + trace data model
  lib/engine.ts         input parsers, tree/graph layouts, scene builders, defineLesson()
  data/
    easy.ts             18 Easy lessons
    medium1.ts, medium2.ts   18 Medium lessons
    advanced1..5.ts     18 Advanced lessons
    index.ts            catalogue, level groups, codes (E01…A18), ordering
  components/
    Scene3D.tsx         CSS-3D renderer for array / grid / network scenes
    CodePanel.tsx       source highlighting + variable watch
    Chrome.tsx          sidebar, top bar, command palette
  App.tsx               playback state, trace management, I/O, notes
  index.css             design tokens, studio layout, 3D engine styling
scripts/check-traces.ts headless smoke test for every lesson
```

### The trace model

Each lesson exports a `defineLesson(meta, source, build)`:

- `source` is the Python-like listing shown in the code panel.
- `build(input, at)` parses the input and returns a `TraceStep[]`.
  - `at("needle", n?)` resolves a line number in the listing, so every step points at a real source line.
  - a step carries `{ line, title, detail, scene, vars?, output? }`.
- A **scene** is one of three kinds:
  - `array` — cells with a tone and optional height, plus named index pointers.
  - `grid` — a matrix of cells with tones and optional tile heights, row/column labels and `(r, c)` pointers.
  - `network` — nodes at `(x, y, z)` with labels/tags, and edges with weights, labels, direction and tone.
- **Tones** are semantic: `active`, `compare`, `found`, `good`, `special`, `path`, `bad`, `muted`, plus `source`. They drive both the colour of primitives and the stage legend.

### The 3D renderer

`Scene3D` is a hand-built CSS-3D engine (no 3D library):

- a perspective viewport → a `preserve-3d` world tilted with `rotateX` and orbited with `rotateZ`;
- **cuboids** are four visible faces (top, front, right, left) positioned in 3D, so bars and tiles have genuine depth and animate their height;
- **billboards** counter-rotate labels against the world, so values, pointers and node badges always face the camera;
- **network edges** are rotated in two axes (`rotateZ` by heading, `rotateY` by inclination) so they connect nodes that float on different version layers;
- the camera drifts with `requestAnimationFrame`, and the world is scaled to the viewport with a `ResizeObserver`.

All spacing, sizes and an effective `--ft` fit factor are computed per scene, so dense grids and large graphs still fit the stage.

## Verification

```bash
npx tsc --noEmit                       # zero type errors
npx tsx scripts/check-traces.ts        # 54 lessons, default inputs, scene + line + output checks
npm run build                          # production bundle
```

`check-traces.ts` reports step counts and final outputs for every lesson and fails if a line reference is out of range, a scene is malformed, a grid size does not match, a network edge points at a missing node, or a lesson produces no output.

## Adding a lesson

1. Create a `defineLesson(...)` in the appropriate `src/data/*.ts` file. Give it `id`, `title`, `level`, `group`, `blurb`, `problem`, complexity chips, an `input` spec and a `build` function.
2. Build scenes with `bars(values, tones, pointers)`, `gridScene({...})` or `networkScene({...})`.
3. Make sure the **last** step includes an `output` string.
4. Add the lesson to that file's exported array; `src/data/index.ts` re-exports it into the catalogue with an automatic code and ordering.
5. Run `npx tsx scripts/check-traces.ts` and `npx tsc --noEmit`.

## Design notes

- Warm lime accent on near-black green, Space Grotesk for language and JetBrains Mono for code, numbers and labels. Fonts are bundled, so the single-file build has no network dependency.
- Motion is layered on the same trace: bars and tiles rise in with a stagger, value badges pop as they change, active tones glow, network edges draw themselves in, and the play button carries a progress ring. Panels reveal on scroll, and every animation is transform/opacity only so it stays smooth and collapses under `prefers-reduced-motion`.
- The stage, the highlighted source line and the narration bar are always in sync by construction: they all read the same `TraceStep`.
- Inputs are bounded per lesson so every trace stays readable and fast; invalid or out-of-range input produces a specific, actionable message.
- The app is responsive: three-column studio on wide screens, a single column below 1240px, and an off-canvas curriculum drawer on tablets and phones.
