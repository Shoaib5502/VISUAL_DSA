import type { Lesson, Pointer, Tone, TraceStep, VarItem } from "../types";
import {
  arrayScene,
  bars,
  defineLesson,
  isqrt,
  parseInts,
  parseOneInt,
  parts,
  isPrime,
} from "../lib/engine";
/* ------------------------------------------------------------------ */
/*  Local helpers                                                      */
/* ------------------------------------------------------------------ */

const minus = "\u2212";
const fmt = (n: number | string): string => {
  if (typeof n === "string") return n;
  if (n === -Infinity) return `${minus}∞`;
  if (n === Infinity) return "∞";
  return String(n).replace("-", minus);
};
const numsText = (arr: number[]): string => `[${arr.join(", ")}]`;
const boolText = (b: boolean): string => (b ? "True" : "False");

const out = (
  line: number,
  title: string,
  detail: string,
  scene: TraceStep["scene"],
  vars?: TraceStep["vars"],
  output?: string
): TraceStep => ({ line, title, detail, scene, vars, output });

/* ================================================================== */
/*  E01 — Arrays                                                       */
/* ================================================================== */

const arrays = defineLesson(
  {
    id: "arrays",
    title: "Arrays",
    level: "Easy",
    group: "Foundations",
    blurb:
      "An array is a row of numbered lockers. Walk it once, carry two running answers, and you have solved a surprising number of interview classics.",
    problem: "Second largest element in one pass",
    time: "O(n)",
    space: "O(1)",
    pattern: "Single-pass scan",
    input: {
      default: "7, 2, 9, 4, 9, 1, 5, 8",
      hint: "2–12 integers, comma or space separated. Duplicates are welcome.",
    },
    points: [
      "best and second only ever move forward in value.",
      "`elif second < x < best` keeps the runner-up distinct from the maximum.",
      "A single pass means O(1) extra memory.",
    ],
    pitfall: "Initialize with −∞, not 0: an all-negative array is still a valid array.",
  },
  `
def second_largest(arr):
    best = second = -inf
    for i in range(len(arr)):
        if arr[i] > best:
            second, best = best, arr[i]
        elif second < arr[i] < best:
            second = arr[i]
    return second if second != -inf else None
`,
  (input, at) => {
    const arr = parseInts(input, "array");
    const n = arr.length;
    if (n < 2) throw new Error("Give the array at least two values.");
    if (n > 12) throw new Error("Keep the array to 12 values or fewer so the 3D bars stay readable.");

    const steps: TraceStep[] = [];
    let best = -Infinity;
    let second = -Infinity;
    let bestIdx = -1;
    let secondIdx = -1;

    const ptrs = (i: number, extra: Record<number, Tone> = {}): Pointer[] => {
      const p: Pointer[] = [];
      if (bestIdx >= 0) p.push({ label: "best", index: bestIdx, tone: "good" });
      if (secondIdx >= 0) p.push({ label: "2nd", index: secondIdx, tone: "special" });
      if (i >= 0) p.push({ label: "i", index: i, tone: extra[i] ?? "compare" });
      return p;
    };
    const view = (i: number, over: Record<number, Tone> = {}): ReturnType<typeof bars> => {
      const tones: Tone[] = arr.map((_, k) => {
        if (over[k]) return over[k] as Tone;
        if (k === i) return "active";
        return "idle";
      });
      return bars(arr, tones, ptrs(i, over), { heights: undefined });
    };
    const v = (extra: VarItem[] = []): VarItem[] => [
      { label: "best", value: fmt(best), tone: "good" },
      { label: "second", value: fmt(second), tone: "special" },
      ...extra,
    ];

    steps.push(
      out(
        at("best = second ="),
        "Two empty hands",
        "best and second start below every possible value. Nothing has been scanned yet.",
        bars(arr, "idle"),
        [
          { label: "best", value: fmt(best), tone: "good" },
          { label: "second", value: fmt(second), tone: "special" },
          { label: "seen", value: 0 },
        ]
      )
    );

    for (let i = 0; i < n; i++) {
      const x = arr[i];
      steps.push(
        out(
          at("for i in range(len(arr))"),
          `Visit arr[${i}] = ${x}`,
          `The loop hands us the next value. Carried answers: best = ${fmt(best)}, second = ${fmt(second)}.`,
          view(i),
          v([{ label: "i", value: i, tone: "compare" }, { label: "arr[i]", value: x }])
        )
      );

      if (x > best) {
        steps.push(
          out(
            at("if arr[i] > best"),
            `${x} beats the current best`,
            `${x} > ${fmt(best)}, so this is a new largest value. Describe the branch before executing its body.`,
            view(i, { [i]: "compare" }),
            v([{ label: "arr[i]", value: x, tone: "compare" }])
          )
        );
        second = best;
        secondIdx = bestIdx;
        best = x;
        bestIdx = i;
        steps.push(
          out(
            at("second, best = best, arr[i]"),
            "Demote the old champion",
            `The old best (${fmt(second) || minus + "∞"}) becomes second, and ${x} becomes best. One assignment, two updated answers.`,
            view(i, { [i]: "found", [bestIdx]: "found" }),
            v([{ label: "arr[i]", value: x, tone: "found" }])
          )
        );
      } else {
        const cond = second < x && x < best;
        steps.push(
          out(
            at("elif second < arr[i] < best"),
            "Can it be the runner-up?",
            cond
              ? `${fmt(second)} < ${x} < ${fmt(best)} → yes. It is smaller than best but larger than the current second.`
              : `${x} is not strictly between ${fmt(second)} and ${fmt(best)}. Duplicates of best or small values do not change second.`,
            view(i, { [i]: cond ? "compare" : "idle" }),
            v([{ label: "arr[i]", value: x, tone: "compare" }])
          )
        );
        if (cond) {
          second = x;
          secondIdx = i;
          steps.push(
            out(
              at("second = arr[i]"),
              `New second largest: ${x}`,
              `Assign second = ${x}. best stays ${fmt(best)}.`,
              view(i, { [i]: "special" }),
              v([{ label: "arr[i]", value: x, tone: "special" }])
            )
          );
        }
      }
    }

    const finalTones: Tone[] = arr.map((_, k) => {
      if (k === bestIdx) return "good";
      if (k === secondIdx) return "special";
      return "muted";
    });
    const finalPtrs: Pointer[] = [];
    if (bestIdx >= 0) finalPtrs.push({ label: "best", index: bestIdx, tone: "good" });
    if (secondIdx >= 0) finalPtrs.push({ label: "2nd", index: secondIdx, tone: "special" });
    const result = second === -Infinity ? "None — no distinct second largest" : String(second);
    steps.push(
      out(
        at("return second if"),
        second === -Infinity ? "No distinct runner-up" : "Return the runner-up",
        second === -Infinity
          ? "second is still −∞: every value was equal to the maximum. The function returns None."
          : `best = ${fmt(best)} at index ${bestIdx}; second = ${second} at index ${secondIdx}.`,
        bars(arr, finalTones, finalPtrs),
        [
          { label: "best", value: fmt(best), tone: "good" },
          { label: "second", value: fmt(second), tone: "special" },
          { label: "n", value: n },
          { label: "passes", value: 1 },
        ],
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E02 — Strings                                                      */
/* ================================================================== */

const strings = defineLesson(
  {
    id: "strings",
    title: "Strings",
    level: "Easy",
    group: "Foundations",
    blurb:
      "Strings are arrays wearing a costume. Two pointers walking toward each other can reverse, compare or validate them in linear time.",
    problem: "Reverse a string in place",
    time: "O(n)",
    space: "O(n)",
    pattern: "Two pointers",
    input: {
      default: "ALGORITHM",
      hint: "A short word of 2–14 characters (whitespace is ignored).",
    },
    points: [
      "Swap the outer pair, then move both pointers inward.",
      "The middle character of an odd-length string is already in place.",
      "Only half the characters are touched.",
    ],
    pitfall: "Strings are immutable in many languages — convert to a list of characters before swapping.",
  },
  `
def reverse_string(s):
    chars = list(s)
    left, right = 0, len(chars) - 1
    while left < right:
        chars[left], chars[right] = chars[right], chars[left]
        left += 1
        right -= 1
    return "".join(chars)
`,
  (input, at) => {
    const raw = input.replace(/\s+/g, "");
    if (!raw) throw new Error("Type a short string to reverse.");
    if (raw.includes("|")) throw new Error("This lesson takes one plain string, no '|' separator.");
    const chars = [...raw];
    const n = chars.length;
    if (n < 2) throw new Error("Use at least two characters.");
    if (n > 14) throw new Error("Keep the string to 14 characters or fewer for the 3D stage.");
    const steps: TraceStep[] = [];
    let left = 0;
    let right = n - 1;
    const heights = Array<number>(n).fill(0.5);

    const tonesFor = (l: number, r: number, active: number[] = []): Tone[] =>
      chars.map((_, i) =>
        active.includes(i) ? "compare" : i < l || i > r ? "good" : i === l || i === r ? "compare" : "idle"
      );
    const ptr = (l: number, r: number, active: number[] = []): Pointer[] => {
      const p: Pointer[] = [];
      if (l <= r) p.push({ label: "left", index: l, tone: "compare" });
      if (r >= 0) p.push({ label: "right", index: r, tone: "compare" });
      for (const i of active) p.push({ label: "swap", index: i, tone: "active" });
      return p;
    };
    const sceneNow = (active: number[] = []) =>
      bars(chars, tonesFor(left, right, active), ptr(left, right, active), { heights });

    steps.push(
      out(
        at("chars = list(s)"),
        "Make the characters mutable",
        `Turn "${raw}" into a list so positions can be swapped.`,
        bars(chars, "idle", [], { heights, caption: "characters" }),
        [{ label: "s", value: `"${raw}"` }]
      )
    );
    steps.push(
      out(
        at("left, right = 0"),
        "Place the two pointers",
        `left starts at index 0, right starts at the last index ${n - 1}.`,
        sceneNow(),
        [
          { label: "left", value: 0, tone: "compare" },
          { label: "right", value: n - 1, tone: "compare" },
        ]
      )
    );

    while (true) {
      const enter = left < right;
      if (!enter) {
        steps.push(
          out(
            at("while left < right"),
            "The pointers met",
            left === right
              ? `left = right = ${left}: the middle character has no partner and is already in place.`
              : `left (${left}) has crossed right (${right}). Every pair has been swapped.`,
            sceneNow(),
            [
              { label: "left", value: left, tone: "compare" },
              { label: "right", value: right, tone: "compare" },
            ]
          )
        );
        break;
      }
      steps.push(
        out(
          at("while left < right"),
          `left = ${left}, right = ${right}`,
          `left < right, so positions ${left} and ${right} still need swapping.`,
          sceneNow(),
          [
            { label: "left", value: left, tone: "compare" },
            { label: "right", value: right, tone: "compare" },
          ]
        )
      );
      const l = left;
      const r = right;
      [chars[l], chars[r]] = [chars[r], chars[l]];
      steps.push(
        out(
          at("chars[left], chars[right] ="),
          `Swap '${chars[r]}' and '${chars[l]}'`,
          `The tuple assignment exchanges the two outer characters. Current string: "${chars.join("")}".`,
          bars(
            chars,
            chars.map((_, i) => (i === l || i === r ? "found" : i < l || i > r ? "good" : "idle")),
            [
              { label: "left", index: l, tone: "active" },
              { label: "right", index: r, tone: "active" },
            ],
            { heights }
          ),
          [
            { label: "left", value: l, tone: "active" },
            { label: "right", value: r, tone: "active" },
            { label: "string", value: `"${chars.join("")}"` },
          ],
          `"${chars.join("")}"`
        )
      );
      left += 1;
      right -= 1;
      steps.push(
        out(
          at("left += 1"),
          "Shrink the window",
          `left moves to ${left}; right moves to ${right}. The next outer pair is now on the pointers.`,
          sceneNow(),
          [
            { label: "left", value: left, tone: "compare" },
            { label: "right", value: right, tone: "compare" },
          ]
        )
      );
    }

    const result = `"${chars.join("")}"`;
    steps.push(
      out(
        at("return"),
        "Join and return",
        `"".join(chars) rebuilds the reversed string ${result}.`,
        bars(chars, "good", [], { heights }),
        [{ label: "result", value: result, tone: "good" }],
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E03 — Linear search                                                */
/* ================================================================== */

const linearSearch = defineLesson(
  {
    id: "linear-search",
    title: "Linear Search",
    level: "Easy",
    group: "Searching",
    blurb:
      "The honest search: inspect every element from left to right until the target shows up. It works on unsorted data and is the baseline every other search improves on.",
    problem: "Find an element in an unsorted array",
    time: "O(n)",
    space: "O(1)",
    pattern: "Scan",
    input: {
      default: "5, 2, 9, 1, 7, 3 | 7",
      hint: "array | target. Up to 14 integers; target is any integer.",
    },
    points: [
      "Each comparison rules out exactly one element.",
      "Return immediately on the first match.",
      "If the loop finishes, the target is absent — return −1.",
    ],
    pitfall: "Return −1 (not 0) for “not found”, because index 0 is a valid answer.",
  },
  `
def linear_search(arr, target):
    for i in range(len(arr)):
        if arr[i] == target:
            return i
    return -1
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: array | target.");
    const arr = parseInts(p[0], "array");
    const targetList = parseInts(p[1], "target");
    if (targetList.length !== 1) throw new Error("Put one target value after the '|'.");
    const target = targetList[0];
    const n = arr.length;
    if (n < 2) throw new Error("Add at least two numbers.");
    if (n > 14) throw new Error("Keep the array to 14 values or fewer.");
    const steps: TraceStep[] = [];
    const ptr = (i: number, tone: Tone = "compare"): Pointer[] =>
      i >= 0 ? [{ label: "i", index: i, tone }] : [];

    steps.push(
      out(
        at("for i in range(len(arr))"),
        "Start scanning",
        `Looking for ${target} in ${numsText(arr)}. No comparisons have been made yet.`,
        bars(arr, "idle"),
        [
          { label: "target", value: target, tone: "compare" },
          { label: "comparisons", value: 0 },
        ]
      )
    );

    let found = -1;
    for (let i = 0; i < n; i++) {
      const tones: Tone[] = arr.map((_, k) => (k < i ? "muted" : k === i ? "compare" : "idle"));
      steps.push(
        out(
          at("for i in range(len(arr))"),
          `Move the pointer to index ${i}`,
          `Values before index ${i} have already been ruled out. Compare arr[${i}] = ${arr[i]} with ${target} next.`,
          bars(arr, tones, ptr(i)),
          [
            { label: "i", value: i, tone: "compare" },
            { label: "arr[i]", value: arr[i] },
            { label: "target", value: target, tone: "compare" },
          ]
        )
      );
      steps.push(
        out(
          at("if arr[i] == target"),
          `${arr[i]} == ${target}?`,
          arr[i] === target
            ? `Yes! ${arr[i]} equals ${target}. The answer is index ${i}.`
            : `${arr[i]} is not ${target}. Discard this position and continue.`,
          bars(
            arr,
            arr.map((_, k) => (k < i ? "muted" : k === i ? (arr[i] === target ? "found" : "bad") : "idle")),
            ptr(i),
            arr[i] === target ? {} : { caption: "comparing…" }
          ),
          [
            { label: "i", value: i, tone: "compare" },
            { label: "arr[i]", value: arr[i] },
            { label: "comparisons", value: i + 1 },
          ]
        )
      );
      if (arr[i] === target) {
        found = i;
        steps.push(
          out(
            at("return i"),
            "Found it — return immediately",
            `arr[${i}] = ${target}. Return ${i}; there is no need to look at the remaining values.`,
            bars(
              arr,
              arr.map((_, k) => (k === i ? "found" : k < i ? "muted" : "muted")),
              [{ label: "i", index: i, tone: "found" }]
            ),
            [
              { label: "i", value: i, tone: "found" },
              { label: "comparisons", value: i + 1 },
              { label: "answer", value: i, tone: "found" },
            ],
            String(i)
          )
        );
        break;
      }
    }
    if (found === -1) {
      steps.push(
        out(
          at("return -1"),
          "Target is not here",
          `The loop finished without a match. ${target} does not occur in the array, so return −1.`,
          bars(arr, "muted", []),
          [
            { label: "target", value: target, tone: "compare" },
            { label: "comparisons", value: n },
            { label: "answer", value: -1, tone: "bad" },
          ],
          "-1"
        )
      );
    }
    return steps;
  }
);

/* ================================================================== */
/*  E04 — Binary search                                                */
/* ================================================================== */

const binarySearch = defineLesson(
  {
    id: "binary-search",
    title: "Binary Search",
    level: "Easy",
    group: "Searching",
    blurb:
      "Sorted data lets you throw away half of the possibilities with a single comparison. That is the whole trick behind O(log n).",
    problem: "Find a target in a sorted array",
    time: "O(log n)",
    space: "O(1)",
    pattern: "Divide & conquer",
    input: {
      default: "2, 5, 8, 12, 16, 23, 38, 56, 72, 91 | 23",
      hint: "sorted array | target (up to 14 numbers).",
    },
    points: [
      "The answer, if present, always lies inside the active window [lo, hi].",
      "After comparing arr[mid], one side is discarded for good.",
      "The window shrinks by half each iteration, giving O(log n).",
    ],
    pitfall: "Binary search needs a sorted array. Use mid = lo + (hi − lo) // 2 to avoid overflow in typed languages.",
  },
  `
def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: sorted array | target.");
    const arr = parseInts(p[0], "array");
    const t = parseInts(p[1], "target");
    if (t.length !== 1) throw new Error("Put exactly one target value after the '|'.");
    const target = t[0];
    const n = arr.length;
    if (n < 2) throw new Error("Give the sorted array at least two values.");
    if (n > 14) throw new Error("Keep the array to 14 values or fewer.");
    for (let i = 1; i < n; i++) {
      if (arr[i] < arr[i - 1]) {
        throw new Error(`Binary search needs sorted data, but arr[${i}] = ${arr[i]} is smaller than arr[${i - 1}] = ${arr[i - 1]}.`);
      }
    }
    const steps: TraceStep[] = [];
    let lo = 0;
    let hi = n - 1;
    let comparisons = 0;

    const view = (ex: { lo: number; hi: number; mid?: number; found?: number; bad?: number[] }, pointers: Pointer[], caption = "sorted array") => {
      const tones: Tone[] = arr.map((_, i) => {
        if (ex.found === i) return "found";
        if (ex.bad?.includes(i)) return "muted";
        if (i < ex.lo || i > ex.hi) return "muted";
        if (i === ex.mid) return "compare";
        return "idle";
      });
      return bars(arr, tones, pointers, { caption });
    };
    const ptr = (): Pointer[] => {
      const ps: Pointer[] = [];
      if (lo <= hi) {
        ps.push({ label: "lo", index: lo, tone: "good" });
        ps.push({ label: "hi", index: hi, tone: "special" });
      }
      return ps;
    };
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "lo", value: lo, tone: "good" },
      { label: "hi", value: hi, tone: "special" },
      ...extra,
    ];

    steps.push(
      out(
        at("lo, hi = 0"),
        "Open the whole array",
        `The active window is [0, ${n - 1}]. ${target} could be anywhere inside it.`,
        view({ lo: 0, hi: n - 1 }, [{ label: "lo", index: 0, tone: "good" }, { label: "hi", index: n - 1, tone: "special" }]),
        vars([{ label: "target", value: target, tone: "compare" }])
      )
    );

    let answer: number | null = null;
    while (lo <= hi) {
      steps.push(
        out(
          at("while lo <= hi"),
          "Is the window still non-empty?",
          `lo = ${lo}, hi = ${hi} → lo ≤ hi, so there are ${hi - lo + 1} candidate(s) left.`,
          view({ lo, hi }, ptr(), `active window · ${hi - lo + 1} left`),
          vars()
        )
      );
      const mid = Math.floor((lo + hi) / 2);
      steps.push(
        out(
          at("mid = (lo + hi) // 2"),
          `Probe the middle: mid = ${mid}`,
          `(lo + hi) // 2 = (${lo} + ${hi}) // 2 = ${mid}. arr[${mid}] = ${arr[mid]}.`,
          view({ lo, hi, mid }, [...ptr(), { label: "mid", index: mid, tone: "compare" }], "choose the middle"),
          vars([{ label: "mid", value: mid, tone: "compare" }, { label: "arr[mid]", value: arr[mid] }])
        )
      );
      comparisons++;
      const cmp = arr[mid] === target;
      steps.push(
        out(
          at("if arr[mid] == target"),
          `${arr[mid]} == ${target}?`,
          cmp
            ? `Equal! The search succeeds at index ${mid}.`
            : arr[mid] < target
              ? `${arr[mid]} < ${target}: the entire left side (0…${mid}) is too small, so lo will move right.`
              : `${arr[mid]} > ${target}: the entire right side (${mid}…${n - 1}) is too large, so hi will move left.`,
          view({ lo, hi, mid }, [...ptr(), { label: "mid", index: mid, tone: "compare" }]),
          vars([{ label: "mid", value: mid, tone: "compare" }, { label: "comparisons", value: comparisons }])
        )
      );
      if (cmp) {
        answer = mid;
        steps.push(
          out(
            at("return mid"),
            "Found — return mid",
            `arr[${mid}] = ${target}. Return the index ${mid}.`,
            view({ lo, hi, mid, found: mid }, [{ label: "mid", index: mid, tone: "found" }], "found"),
            vars([{ label: "answer", value: mid, tone: "found" }, { label: "comparisons", value: comparisons }]),
            String(mid)
          )
        );
        break;
      } else if (arr[mid] < target) {
        const old = mid;
        lo = mid + 1;
        steps.push(
          out(
            at("lo = mid + 1"),
            "Discard the left half",
            `${arr[old]} < ${target}, so indices 0…${old} cannot contain the target. New window: [${lo}, ${hi}].`,
            view({ lo, hi, bad: [old] }, ptr(), "left half discarded"),
            vars([{ label: "comparisons", value: comparisons }])
          )
        );
      } else {
        const old = mid;
        hi = mid - 1;
        steps.push(
          out(
            at("hi = mid - 1"),
            "Discard the right half",
            `${arr[old]} > ${target}, so indices ${old}…${n - 1} cannot contain the target. New window: [${lo}, ${hi}].`,
            view({ lo, hi, bad: [old] }, ptr(), "right half discarded"),
            vars([{ label: "comparisons", value: comparisons }])
          )
        );
      }
    }

    if (answer === null) {
      steps.push(
        out(
          at("while lo <= hi"),
          "Window is empty",
          `lo = ${lo} and hi = ${hi}; lo > hi, so there is nothing left to check.`,
          view({ lo, hi }, [], "empty window"),
          vars([{ label: "comparisons", value: comparisons }])
        )
      );
      steps.push(
        out(
          at("return -1"),
          "Not present",
          `${target} is not in the array. Return −1.`,
          bars(arr, "muted", [], { caption: "search space exhausted" }),
          vars([{ label: "answer", value: -1, tone: "bad" }, { label: "comparisons", value: comparisons }]),
          "-1"
        )
      );
    }
    return steps;
  }
);

/* ================================================================== */
/*  E05 — Sorting (Bubble sort)                                        */
/* ================================================================== */

const sorting = defineLesson(
  {
    id: "sorting",
    title: "Sorting",
    level: "Easy",
    group: "Sorting",
    blurb:
      "Sorting puts data in an order your future self can exploit. Bubble sort is the slowest classic — and the clearest window into comparisons, swaps and invariants.",
    problem: "Bubble sort",
    time: "O(n²)",
    space: "O(1)",
    pattern: "Adjacent swaps",
    input: {
      default: "5, 2, 9, 1, 7, 3, 8, 4",
      hint: "3–12 integers. The trace sorts whatever you type.",
    },
    points: [
      "After pass i, the largest i+1 values sit in their final positions on the right.",
      "A pass with zero swaps proves the array is sorted — stop early.",
      "Bubble sort is stable and in-place.",
    ],
    pitfall: "The inner loop must stop before the already-sorted tail, or you waste comparisons.",
  },
  `
def bubble_sort(arr):
    n = len(arr)
    for i in range(n - 1):
        swapped = False
        for j in range(n - 1 - i):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
                swapped = True
        if not swapped:
            break
    return arr
`,
  (input, at) => {
    const arr = parseInts(input, "array");
    const n = arr.length;
    if (n < 3) throw new Error("Give the array at least 3 values.");
    if (n > 12) throw new Error("Keep the array to 12 values or fewer for a readable bubble sort.");
    const steps: TraceStep[] = [];
    let lockedFrom = n;
    let comparisons = 0;
    let swaps = 0;
    let brokeEarly = false;
    let passes = 0;

    const sceneOf = (over: Record<number, Tone> = {}, pointers: Pointer[] = [], caption?: string) => {
      const tones: Tone[] = arr.map((_, k) => (k >= lockedFrom ? "good" : over[k] ?? "idle"));
      return bars(arr, tones, pointers, { caption });
    };
    const ptrs = (j: number, tone: Tone = "compare"): Pointer[] => [
      { label: "j", index: j, tone },
      { label: "j+1", index: j + 1, tone },
    ];

    steps.push(
      out(
        at("n = len(arr)"),
        "Ready to bubble",
        `We have ${n} values. Each pass pushes the largest unsorted value to the right edge of the unsorted region.`,
        sceneOf({}, [], "input"),
        [{ label: "n", value: n }, { label: "passes", value: 0 }]
      )
    );

    for (let i = 0; i < n - 1; i++) {
      passes = i + 1;
      const unsortedEnd = n - 1 - i;
      steps.push(
        out(
          at("for i in range(n - 1)"),
          `Pass ${i + 1} begins`,
          `Walk j from 0 to ${n - 2 - i}. The largest value in arr[0..${unsortedEnd}] will land at index ${unsortedEnd}. Swap flag starts False.`,
          sceneOf({}, [{ label: "end", index: unsortedEnd, tone: "special" }], `pass ${i + 1} · unsorted 0…${unsortedEnd}`),
          [{ label: "pass", value: i + 1 }, { label: "end", value: unsortedEnd, tone: "special" }]
        )
      );
      let swapped = false;
      let didSwapThisPass = false;
      for (let j = 0; j < n - 1 - i; j++) {
        comparisons++;
        const a = arr[j];
        const b = arr[j + 1];
        const needSwap = a > b;
        steps.push(
          out(
            at("if arr[j] > arr[j + 1]"),
            `Compare ${a} and ${b}`,
            needSwap ? `${a} > ${b}, so these two are out of order and must swap.` : `${a} ≤ ${b}; they are already in order. Move j one step right.`,
            sceneOf({ [j]: "compare", [j + 1]: "compare" }, ptrs(j), `pass ${i + 1} · comparison ${comparisons}`),
            [
              { label: "i", value: i },
              { label: "j", value: j, tone: "compare" },
              { label: "swapped", value: boolText(swapped) },
              { label: "comparisons", value: comparisons },
            ]
          )
        );
        if (needSwap) {
          swaps++;
          swapped = true;
          didSwapThisPass = true;
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          steps.push(
            out(
              at("arr[j], arr[j + 1] ="),
              `Swap ${a} ↔ ${b}`,
              `${b} bubbles left, ${a} bubbles one step toward its final home. swapped becomes True.`,
              sceneOf({ [j]: "found", [j + 1]: "found" }, ptrs(j, "found"), `swap #${swaps}`),
              [
                { label: "i", value: i },
                { label: "j", value: j, tone: "found" },
                { label: "swapped", value: "True", tone: "found" },
                { label: "swaps", value: swaps },
              ]
            )
          );
        }
      }
      lockedFrom = unsortedEnd;
      if (!didSwapThisPass) {
        brokeEarly = true;
        steps.push(
          out(
            at("break"),
            "Zero swaps — stop early",
            `Pass ${i + 1} made no swaps. That can only happen when every adjacent pair is in order, so the whole array is sorted.`,
            sceneOf({}, [], "sorted — early exit"),
            [
              { label: "pass", value: i + 1, tone: "good" },
              { label: "swaps", value: swaps },
              { label: "early exit", value: "True", tone: "good" },
            ]
          )
        );
        break;
      }
    }

    const result = numsText(arr);
    steps.push(
      out(
        at("return arr"),
        "Sorted!",
        `${comparisons} comparisons and ${swaps} swaps in ${brokeEarly ? passes : n - 1} pass${(brokeEarly ? passes : n - 1) === 1 ? "" : "es"}. Every element is now on the correct side of every other.`,
        bars(arr, "good", [], { caption: brokeEarly ? "sorted (early exit)" : "sorted after n−1 passes" }),
        [
          { label: "comparisons", value: comparisons },
          { label: "swaps", value: swaps },
          { label: "passes", value: passes },
          { label: "n", value: n },
        ],
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E06 — Greedy (minimum coins)                                       */
/* ================================================================== */

const greedy = defineLesson(
  {
    id: "greedy",
    title: "Greedy Algorithms",
    level: "Easy",
    group: "Greedy",
    blurb:
      "A greedy algorithm commits to the best-looking choice right now and never looks back. When the problem has the right structure, that local bet is provably optimal.",
    problem: "Make change with the fewest coins",
    time: "O(n log n + answer)",
    space: "O(n)",
    pattern: "Pick the largest first",
    input: {
      default: "1, 2, 5, 10, 20, 50, 100, 200 | 289",
      hint: "coins | amount. Positive integers; keep amount ≤ 500. The classic coin system is canonical, so greedy is optimal.",
    },
    points: [
      "Sorting descending makes the biggest usable coin available first.",
      "Repeat that coin while the remaining amount supports it.",
      "Greedy is only optimal for coin systems with the right structure — the classic 1, 2, 5… system is.",
    ],
    pitfall: "For arbitrary denominations (for example 1, 3, 4 with amount 6) greedy can fail. There you need dynamic programming.",
  },
  `
def coin_change(coins, amount):
    coins.sort(reverse=True)
    chosen = []
    for coin in coins:
        while amount >= coin:
            amount -= coin
            chosen.append(coin)
    return chosen if amount == 0 else None
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: coins | amount.");
    const coins = parseInts(p[0], "coins");
    const amtList = parseInts(p[1], "amount");
    if (amtList.length !== 1) throw new Error("Put one amount after the '|'.");
    const originalAmount = amtList[0];
    if (coins.length < 1 || coins.length > 8) throw new Error("Use between 1 and 8 coin denominations.");
    if (coins.some((c) => c <= 0)) throw new Error("Coin denominations must be positive whole numbers.");
    if (originalAmount < 0) throw new Error("The amount cannot be negative.");
    if (originalAmount > 500) throw new Error("Keep the amount ≤ 500 so the animated trace stays manageable.");
    coins.sort((a, b) => b - a);
    const n = coins.length;
    const heights = coins.map((_, i) => 0.3 + (0.65 * (n - i)) / n);
    const steps: TraceStep[] = [];
    let amount = originalAmount;
    const chosen: number[] = [];
    const picked = new Set<number>();

    const baseTones = (view: { current?: number; currentTone?: Tone; highlightPicked?: boolean } = {}): Tone[] =>
      coins.map((c, i) => {
        if (view.current === i) return view.currentTone ?? "active";
        if (view.highlightPicked && picked.has(i)) return "good";
        if (c > amount) return "muted";
        if (picked.has(i)) return "good";
        return "idle";
      });
    const scene = (view: { current?: number; currentTone?: Tone; pointers?: Pointer[]; caption?: string; highlightPicked?: boolean } = {}) =>
      bars(coins, baseTones(view), view.pointers ?? [], { heights, caption: view.caption, hideFloor: false });
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "amount", value: amount, tone: "compare" },
      { label: "chosen", value: chosen.length ? chosen.join(" + ") : "—" },
      ...extra,
    ];

    steps.push(
      out(
        at("coins.sort(reverse=True)"),
        "Biggest coins first",
        `Sorted denominations: ${coins.join(", ")}. Greedy always reaches for the largest coin that still fits.`,
        scene({ caption: "coins sorted descending" }),
        vars([{ label: "target", value: originalAmount, tone: "special" }])
      )
    );

    for (let i = 0; i < n; i++) {
      const coin = coins[i];
      steps.push(
        out(
          at("for coin in coins"),
          `Consider the ${coin}-coin`,
          `Remaining amount is ${amount}. Can we use at least one ${coin}? That is exactly what the while condition checks.`,
          scene({ current: i, currentTone: "compare", pointers: [{ label: "coin", index: i, tone: "compare" }] }),
          vars([{ label: "coin", value: coin, tone: "compare" }])
        )
      );
      while (amount >= coin) {
        if (chosen.length > 120) {
          throw new Error("This input needs too many coins for the animated trace. Try a smaller amount.");
        }
        steps.push(
          out(
            at("while amount >= coin"),
            `Use another ${coin}`,
            `amount = ${amount} ≥ ${coin}. Take one ${coin}.`,
            scene({ current: i, currentTone: "compare", pointers: [{ label: "coin", index: i, tone: "compare" }] }),
            vars([{ label: "coin", value: coin, tone: "compare" }, { label: "take?", value: "yes", tone: "good" }])
          )
        );
        amount -= coin;
        steps.push(
          out(
            at("amount -= coin"),
            `Subtract ${coin}`,
            `amount becomes ${amount}. The coin is now part of our answer.`,
            scene({ current: i, currentTone: "active" }),
            vars([{ label: "coin", value: coin }])
          )
        );
        chosen.push(coin);
        picked.add(i);
        steps.push(
          out(
            at("chosen.append(coin)"),
            "Lock in the coin",
            `chosen = [${chosen.join(", ")}]. Remaining amount: ${amount}.`,
            scene({ current: i, currentTone: "active", pointers: [{ label: "used", index: i, tone: "active" }] }),
            vars([{ label: "coin", value: coin }]),
            chosen.join(" + ")
          )
        );
      }
    }

    const result = amount === 0 ? (chosen.length ? chosen.join(" + ") : "[] (amount is 0)") : "None — amount cannot be formed";
    steps.push(
      out(
        at("return chosen if"),
        amount === 0 ? "Exact change" : "Change not possible",
        amount === 0
          ? `amount is 0. Greedy used ${chosen.length} coin${chosen.length === 1 ? "" : "s"}: ${result}.`
          : `amount is still ${amount}; with these coins no exact payment exists, so the function returns None.`,
        scene({ highlightPicked: true, caption: "chosen coins" }),
        vars([
          { label: "target", value: originalAmount, tone: "special" },
          { label: "coins used", value: chosen.length, tone: "good" },
          { label: "leftover", value: amount, tone: amount === 0 ? "good" : "bad" },
        ]),
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E07 — Prefix sum array                                             */
/* ================================================================== */

const prefixSum = defineLesson(
  {
    id: "prefix-sum",
    title: "Prefix Sum Array",
    level: "Easy",
    group: "Range queries",
    blurb:
      "Pay O(n) once to precompute cumulative sums, then answer any range-sum query in O(1). A perfect first example of trading preprocessing for speed.",
    problem: "Range sum in O(1) after O(n) preprocessing",
    time: "O(n) build · O(1) query",
    space: "O(n)",
    pattern: "Precomputation",
    input: {
      default: "3, 1, 4, 1, 5, 9, 2, 6 | 2 5",
      hint: "array | l r, with 0-based inclusive indices l ≤ r.",
    },
    points: [
      "pref[0] = 0, and pref[i+1] = pref[i] + arr[i].",
      "arr[l…r] sums to pref[r+1] − pref[l].",
      "The padded zero at pref[0] removes all boundary cases.",
    ],
    pitfall: "The 0-based inclusive query [l, r] maps to prefix indices l and r+1 — not l−1 and r.",
  },
  `
def prefix_sum(arr, l, r):
    n = len(arr)
    pref = [0] * (n + 1)
    for i in range(n):
        pref[i + 1] = pref[i] + arr[i]
    return pref[r + 1] - pref[l]
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: array | l r.");
    const arr = parseInts(p[0], "array");
    const q = parseInts(p[1], "query");
    if (q.length !== 2) throw new Error("Put two indices, l and r, after the '|'.");
    const [l, r] = q;
    const n = arr.length;
    if (n < 2) throw new Error("Give the array at least two values.");
    if (n > 12) throw new Error("Keep the array to 12 values or fewer.");
    if (l < 0 || r >= n || l > r || !Number.isInteger(l) || !Number.isInteger(r)) {
      throw new Error(`Query indices must satisfy 0 ≤ l ≤ r < ${n}.`);
    }
    const prefFinal = [0];
    for (let i = 0; i < n; i++) prefFinal.push(prefFinal[i] + arr[i]);
    const prefMax = Math.max(1, ...prefFinal.map((x) => Math.abs(x)));
    const prefH = (v: number) => (v === 0 ? 0.1 : 0.14 + 0.82 * Math.sqrt(Math.abs(v) / prefMax));
    const arrMax = Math.max(1, ...arr.map((x) => Math.abs(x)));
    const arrH = arr.map((v) => (v === 0 ? 0.1 : 0.14 + 0.82 * Math.sqrt(Math.abs(v) / arrMax)));
    const pref: number[] = Array<number>(n + 1).fill(0);
    const steps: TraceStep[] = [];
    const keys = Array.from({ length: n + 1 }, (_, i) => i);

    steps.push(
      out(
        at("n = len(arr)"),
        "Here is the input",
        `arr = ${numsText(arr)}. We will answer the sum of arr[${l}…${r}].`,
        bars(arr, "idle", [], { heights: arrH, caption: "input array" }),
        [
          { label: "n", value: n },
          { label: "query", value: `[${l}, ${r}]`, tone: "special" },
        ]
      )
    );
    steps.push(
      out(
        at("pref = [0]"),
        "Make room for n + 1 sums",
        `pref has ${n + 1} entries; pref[0] is the empty prefix. We will fill pref[1] through pref[${n}].`,
        bars(pref, pref.map(() => "idle"), [], { heights: pref.map(prefH), caption: "prefix sums" }),
        [{ label: "pref[0]", value: 0 }]
      )
    );

    for (let i = 0; i < n; i++) {
      steps.push(
        out(
          at("for i in range(n)"),
          `Write pref[${i + 1}]`,
          `pref[${i + 1}] = pref[${i}] + arr[${i}] = ${pref[i]} + ${arr[i]} = ${pref[i] + arr[i]}.`,
          bars(
            pref,
            pref.map((_, k) => (k === i + 1 ? "active" : k <= i ? "good" : "idle")),
            [{ label: "write", index: i + 1, tone: "active" }],
            { heights: pref.map(prefH), caption: "prefix sums" }
          ),
          [
            { label: "i", value: i, tone: "active" },
            { label: "arr[i]", value: arr[i] },
            { label: "pref[i]", value: pref[i] },
            { label: "pref[i+1]", value: pref[i + 1], tone: "active" },
          ]
        )
      );
      pref[i + 1] = pref[i] + arr[i];
      steps.push(
        out(
          at("pref[i + 1] = pref[i] + arr[i]"),
          `pref[${i + 1}] = ${pref[i + 1]}`,
          `The running sum now covers arr[0…${i}]. This value is stored once and reused by every query.`,
          bars(
            pref,
            pref.map((_, k) => (k === i + 1 ? "found" : k <= i + 1 ? "good" : "idle")),
            [{ label: "write", index: i + 1, tone: "found" }],
            { heights: pref.map(prefH), caption: "prefix sums" }
          ),
          [
            { label: "i", value: i },
            { label: "arr[i]", value: arr[i] },
            { label: "pref[i+1]", value: pref[i + 1], tone: "found" },
          ]
        )
      );
    }

    const result = pref[r + 1] - pref[l];
    steps.push(
      out(
        at("return pref[r + 1] - pref[l]"),
        `Answer [${l}, ${r}] in O(1)`,
        `pref[${r + 1}] − pref[${l}] = ${pref[r + 1]} − ${pref[l]} = ${result}. Two lookups and one subtraction — no loop over the range.`,
        bars(
          pref,
          pref.map((_, k) =>
            k === r + 1 ? "found" : k === l ? "compare" : k > l && k <= r ? "special" : "idle"
          ),
          [
            { label: "pref[l]", index: l, tone: "compare" },
            { label: "pref[r+1]", index: r + 1, tone: "found" },
          ],
          { heights: pref.map(prefH), caption: `pref[${r + 1}] − pref[${l}]`, hideFloor: false }
        ),
        [
          { label: "pref[r+1]", value: pref[r + 1], tone: "found" },
          { label: "pref[l]", value: pref[l], tone: "compare" },
          { label: "sum", value: result, tone: "good" },
        ],
        String(result)
      )
    );
    void keys;
    return steps;
  }
);

/* ================================================================== */
/*  E08 — Frequency array                                              */
/* ================================================================== */

const frequencyArray = defineLesson(
  {
    id: "frequency-array",
    title: "Frequency Array",
    level: "Easy",
    group: "Counting",
    blurb:
      "When values live in a small range, use the value itself as an index. Counting becomes O(1) per element and opens the door to buckets, counting sort and many string problems.",
    problem: "Count how often each value occurs",
    time: "O(n + V)",
    space: "O(V)",
    pattern: "Direct addressing",
    input: {
      default: "4, 2, 4, 1, 2, 4, 3",
      hint: "Up to 14 integers between 0 and 12. The array length is max(value) + 1.",
    },
    points: [
      "freq[x] is both the count and the address — no searching required.",
      "The array has size max(arr) + 1 because the largest value must be a valid index.",
      "This is the engine behind counting sort, anagrams and mode-finding.",
    ],
    pitfall: "If values are huge (like 10⁹) a direct freq array wastes memory — use a dictionary instead.",
  },
  `
def frequencies(arr):
    freq = [0] * (max(arr) + 1)
    for x in arr:
        freq[x] += 1
    return freq
`,
  (input, at) => {
    const arr = parseInts(input, "values");
    const n = arr.length;
    if (n < 1) throw new Error("Add at least one value.");
    if (n > 14) throw new Error("Keep the list to 14 values or fewer.");
    if (arr.some((x) => !Number.isInteger(x) || x < 0 || x > 12)) {
      throw new Error("Use whole numbers between 0 and 12 so the frequency bars stay readable.");
    }
    const m = Math.max(...arr);
    const counts = Array<number>(m + 1).fill(0);
    const finalCounts = Array<number>(m + 1).fill(0);
    for (const x of arr) finalCounts[x]++;
    const maxCount = Math.max(1, ...finalCounts);
    const heights = (cs: number[]) => cs.map((c) => (c === 0 ? 0.12 : 0.22 + 0.68 * (c / maxCount)));
    const steps: TraceStep[] = [];
    const scene = (cs: number[], over: Record<number, Tone> = {}, pointers: Pointer[] = [], caption?: string) =>
      bars(
        cs,
        cs.map((_, i) => over[i] ?? "idle"),
        pointers,
        { heights: heights(cs), caption }
      );

    steps.push(
      out(
        at("freq = [0] * (max(arr) + 1)"),
        "One slot per possible value",
        `The values are in 0…${m}, so freq has ${m + 1} cells. Floor index i counts how many times value i occurs.`,
        scene(counts, {}, [], `freq[0…${m}]`),
        [
          { label: "max value", value: m },
          { label: "freq size", value: m + 1 },
        ]
      )
    );

    for (let k = 0; k < n; k++) {
      const x = arr[k];
      steps.push(
        out(
          at("for x in arr"),
          `Read x = ${x}`,
          `The current count for value ${x} is ${counts[x]}. Value ${x} is used directly as an array index.`,
          scene(counts, { [x]: "compare" }, [{ label: "x", index: x, tone: "compare" }], "value x → address x"),
          [
            { label: "x", value: x, tone: "compare" },
            { label: "freq[x]", value: counts[x] },
            { label: "index in arr", value: k },
          ]
        )
      );
      counts[x]++;
      steps.push(
        out(
          at("freq[x] += 1"),
          `freq[${x}] becomes ${counts[x]}`,
          `Increment the ${x}-bucket. No searching or shifting is needed — direct addressing is O(1).`,
          scene(counts, { [x]: "found" }, [{ label: "x", index: x, tone: "found" }], "increment one bucket"),
          [
            { label: "x", value: x, tone: "found" },
            { label: "freq[x]", value: counts[x], tone: "found" },
            { label: "processed", value: k + 1 },
          ]
        )
      );
    }

    steps.push(
      out(
        at("return freq"),
        "Counts for every value",
        `freq = ${numsText(counts)}. Reading freq[v] now answers “how many times does v occur?” in O(1).`,
        bars(
          counts,
          counts.map((c) => (c > 0 ? "good" : "muted")),
          [],
          { heights: heights(counts), caption: "lookup table: index → count" }
        ),
        [
          { label: "freq", value: numsText(counts), tone: "good" },
          { label: "distinct", value: counts.filter((c) => c > 0).length },
        ],
        numsText(counts)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E09 — Number theory (divisors)                                     */
/* ================================================================== */

const numberTheory = defineLesson(
  {
    id: "number-theory",
    title: "Number Theory",
    level: "Easy",
    group: "Mathematics",
    blurb:
      "Arithmetic problems hide structure. Here, every divisor below √n comes with a partner above √n, so the loop only needs √n values — a pattern you will reuse for primality and beyond.",
    problem: "List all divisors in O(√n)",
    time: "O(√n)",
    space: "O(1)  answer",
    pattern: "Factor pairing",
    input: {
      default: "36",
      hint: "One whole number between 4 and 400. Try 36, 60, 49 or 97.",
    },
    points: [
      "If d divides n, then n/d is also a divisor.",
      "Only d up to √n must be tested; the partner covers the rest.",
      "Perfect squares are the one case where d = n/d, so add that divisor only once.",
    ],
    pitfall: "Loop up to isqrt(n) inclusively. For n = 36 that means d = 6 is tested, which is exactly where 6 pairs with itself.",
  },
  `
from math import isqrt
def divisors(n):
    result = []
    for d in range(1, isqrt(n) + 1):
        if n % d == 0:
            result.append(d)
            if d != n // d:
                result.append(n // d)
    result.sort()
    return result
`,
  (input, at) => {
    const n = parseOneInt(input, "n");
    if (n < 4 || n > 400) throw new Error("Use a whole number between 4 and 400 for this animation.");
    const m = isqrt(n);
    const candidates = Array.from({ length: m }, (_, i) => i + 1);
    const heights = candidates.map((_, i) => 0.3 + (0.62 * i) / Math.max(1, m - 1));
    const steps: TraceStep[] = [];
    const result: number[] = [];
    let current = -1;

    const scene = (
      ex: { cur?: number; overrideTone?: Tone; pointers?: Pointer[]; caption?: string } = {}
    ) => {
      const tones: Tone[] = candidates.map((d, i) => {
        if (ex.cur === i) return ex.overrideTone ?? "compare";
        if (i < current) return n % d === 0 ? "good" : "muted";
        return "idle";
      });
      return bars(candidates, tones, ex.pointers ?? [], {
        heights,
        hideFloor: true,
        caption: ex.caption,
      });
    };
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "d", value: current >= 0 ? current + 1 : "—", tone: "compare" },
      { label: "divisors", value: result.length ? numsText([...result].sort((a, b) => a - b)) : "—" },
      ...extra,
    ];

    steps.push(
      out(
        at("result = []"),
        `Only √n candidates`,
        `√${n} ≈ ${isqrt(n)}, so d only needs to run from 1 to ${m}. Every divisor above √n is the partner of one below it.`,
        bars(candidates, "idle", [], { heights, hideFloor: true, caption: `candidates 1…${m}` }),
        [{ label: "n", value: n, tone: "special" }]
      )
    );

    for (let idx = 0; idx < m; idx++) {
      current = idx;
      const d = idx + 1;
      steps.push(
        out(
          at("for d in range(1, isqrt(n) + 1)"),
          `Test d = ${d}`,
          `Will ${d} divide ${n}? Check the remainder.`,
          scene({ cur: idx, overrideTone: "compare", pointers: [{ label: "d", index: idx, tone: "compare" }] }),
          vars([{ label: "n % d", value: n % d, tone: n % d === 0 ? "good" : "muted" }])
        )
      );
      const divides = n % d === 0;
      const pair = Math.floor(n / d);
      steps.push(
        out(
          at("if n % d == 0"),
          divides ? `${n} % ${d} == 0` : `${n} % ${d} == ${n % d}`,
          divides
            ? `${d} divides ${n} exactly. Both ${d} and ${n} ÷ ${d} = ${pair} belong in the answer list.`
            : `${n} leaves remainder ${n % d}, so ${d} is not a divisor.`,
          scene({
            cur: idx,
            overrideTone: divides ? "found" : "muted",
            pointers: [{ label: "d", index: idx, tone: divides ? "found" : "muted" }],
          }),
          vars([{ label: "n % d", value: n % d, tone: divides ? "good" : "muted" }])
        )
      );
      if (divides) {
        result.push(d);
        steps.push(
          out(
            at("result.append(d)"),
            `Collect the small divisor`,
            `${d} is added. Its partner is n // d = ${pair}.`,
            scene({ cur: idx, overrideTone: "found", pointers: [{ label: "d", index: idx, tone: "found" }] }),
            vars([{ label: "partner", value: pair, tone: "special" }])
          )
        );
        if (d !== pair) {
          result.push(pair);
          steps.push(
            out(
              at("result.append(n // d)"),
              `Collect the partner`,
              `${d} ≠ ${pair}, so ${pair} is a different divisor and gets its own slot.`,
              scene({ cur: idx, overrideTone: "good", pointers: [{ label: "d", index: idx, tone: "good" }] }),
              vars([{ label: "partner", value: pair, tone: "special" }])
            )
          );
        } else {
          steps.push(
            out(
              at("if d != n // d"),
              "Perfect square — add it once",
              `${d} = ${pair}, so the pair collapses to a single divisor. Adding it twice would be wrong.`,
              scene({ cur: idx, overrideTone: "good", pointers: [{ label: "√n", index: idx, tone: "good" }] }),
              vars([{ label: "partner", value: pair }])
            )
          );
        }
      }
    }

    current = m;
    result.sort((a, b) => a - b);
    steps.push(
      out(
        at("result.sort()"),
        "Sort the divisors",
        `The pairs arrived out of order. Sorting gives ${numsText(result)}.`,
        scene({ caption: "every d up to √n tested" }),
        vars([{ label: "divisors", value: numsText(result), tone: "good" }])
      )
    );
    steps.push(
      out(
        at("return result"),
        `${result.length} divisors`,
        `The divisors of ${n} are ${numsText(result)}. Only ${m} candidates had to be checked.`,
        bars(
          candidates,
          candidates.map((d) => (n % d === 0 ? "good" : "muted")),
          [],
          { heights, hideFloor: true, caption: "good = divides n" }
        ),
        [
          { label: "n", value: n, tone: "special" },
          { label: "count", value: result.length, tone: "good" },
          { label: "divisors", value: numsText(result) },
        ],
        result.join(", ")
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E10 — Prime sieve                                                  */
/* ================================================================== */

const primeSieve = defineLesson(
  {
    id: "prime-sieve",
    title: "Prime Sieve",
    level: "Easy",
    group: "Mathematics",
    blurb:
      "Instead of testing each number for primality, cross out all multiples of every prime. The sieve of Eratosthenes precomputes every prime up to n in O(n log log n).",
    problem: "Sieve of Eratosthenes up to n",
    time: "O(n log log n)",
    space: "O(n)",
    pattern: "Marking multiples",
    input: {
      default: "24",
      hint: "One whole number between 2 and 36. Try 24, 30 or 50.",
    },
    points: [
      "Start crossing out at p², because smaller multiples were already removed.",
      "Only p ≤ √n needs to sieve; larger primes are already decided.",
      "Whatever is not crossed out is prime.",
    ],
    pitfall: "Start the inner loop at p*p, not at 2*p — that is what makes the sieve fast.",
  },
  `
def sieve(n):
    is_prime = [True] * (n + 1)
    is_prime[0] = is_prime[1] = False
    for p in range(2, int(n ** 0.5) + 1):
        if is_prime[p]:
            for multiple in range(p * p, n + 1, p):
                is_prime[multiple] = False
    return [i for i in range(2, n + 1) if is_prime[i]]
`,
  (input, at) => {
    const n = parseOneInt(input, "n");
    if (n < 2 || n > 36) throw new Error("Use a whole number between 2 and 36 so the 3D bars stay readable.");
    const values = Array.from({ length: n + 1 }, (_, i) => i);
    const heights = values.map((_, i) => 0.24 + (0.7 * i) / n);
    const composite = new Set<number>();
    let zeroed = false;
    let pNow = -1;
    const steps: TraceStep[] = [];
    const scene = (opts: { p?: number; pTone?: Tone; pointer?: number; last?: number; final?: boolean; caption?: string } = {}) => {
      const tones: Tone[] = values.map((_, i) => {
        if (opts.final) {
          if (i < 2) return "muted";
          return composite.has(i) ? "bad" : "found";
        }
        if (i === opts.p && opts.pTone) return opts.pTone;
        if (composite.has(i)) return "bad";
        if (zeroed && i < 2) return "bad";
        if (i === opts.last) return "compare";
        return "idle";
      });
      const pointers: Pointer[] = [];
      if (opts.pointer !== undefined && opts.pointer >= 0) {
        pointers.push({
          label: opts.pointer === opts.p ? "p" : "multiple",
          index: opts.pointer,
          tone: "compare",
        });
      }
      return bars(values, tones, pointers, {
        heights,
        hideFloor: true,
        caption: opts.caption,
      });
    };

    steps.push(
      out(
        at("is_prime = [True] * (n + 1)"),
        `A flag for every number 0…${n}`,
        "Every flag starts True. A flag is switched off when a multiple is discovered — no number is ever switched back on.",
        scene({ caption: `is_prime[0…${n}]` }),
        [{ label: "n", value: n }, { label: "candidates", value: n - 1 }]
      )
    );
    zeroed = true;
    steps.push(
      out(
        at("is_prime[0] = is_prime[1] = False"),
        "0 and 1 are not prime",
        "By definition a prime has exactly two positive divisors. Neither 0 nor 1 qualifies, so their flags start off.",
        scene({ last: 1, caption: "0 and 1 are not prime" }),
        [{ label: "n", value: n }]
      )
    );

    const root = isqrt(n);
    for (let p = 2; p <= root; p++) {
      pNow = p;
      const alive = !composite.has(p);
      steps.push(
        out(
          at("for p in range(2, int(n ** 0.5) + 1)"),
          `Consider p = ${p}`,
          `We only need primes up to √${n} ≈ ${root}. Is ${p} still flagged prime?`,
          scene({ p, pTone: "compare", pointer: p, caption: `sieve with p = ${p}` }),
          [{ label: "p", value: p, tone: "compare" }, { label: "is_prime[p]", value: boolText(alive), tone: alive ? "good" : "muted" }]
        )
      );
      steps.push(
        out(
          at("if is_prime[p]"),
          alive ? `${p} is prime — sieve with it` : `${p} is already composite`,
          alive
            ? `Cross out multiples of ${p}. Start at p² = ${p * p}, because 2p, 3p, … already had a smaller prime factor.`
            : `${p} lies in the table but is no longer prime, so it must not cross anything out.`,
          scene({ p, pTone: alive ? "active" : "bad", pointer: p }),
          [{ label: "p", value: p, tone: alive ? "active" : "bad" }]
        )
      );
      if (!alive) continue;
      for (let multiple = p * p; multiple <= n; multiple += p) {
        const was = composite.has(multiple);
        composite.add(multiple);
        steps.push(
          out(
            at("is_prime[multiple] = False"),
            was ? `${multiple} was already crossed out` : `Cross out ${multiple}`,
            was
              ? `${multiple} is a multiple of ${p} and also of a smaller prime. Its flag is already False; the loop still visits it.`
              : `${multiple} = ${p} × ${multiple / p}. It has a divisor other than 1 and itself, so it cannot be prime.`,
            scene({ p, pTone: "good", pointer: multiple, last: multiple, caption: `sieving by ${p}: start at ${p * p}` }),
            [
              { label: "p", value: p },
              { label: "multiple", value: multiple, tone: "compare" },
              { label: "newly crossed", value: composite.size - (was ? 0 : 0) },
            ]
          )
        );
      }
    }

    const primes = values.filter((v) => v >= 2 && !composite.has(v));
    steps.push(
      out(
        at("return [i for i in range(2, n + 1) if is_prime[i]]"),
        primes.length ? `${primes.length} primes remain` : "No primes in this range",
        primes.length
          ? `Every composite has a prime factor ≤ √n and was crossed out. The survivors are ${primes.join(", ")}.`
          : "No number in the range survived the sieve.",
        scene({ final: true, caption: "prime flags surviving the sieve" }),
        [
          { label: "n", value: n },
          { label: "primes", value: primes.length, tone: "found" },
          { label: "crossed out", value: composite.size, tone: "bad" },
        ],
        primes.length ? primes.join(", ") : "No primes"
      )
    );
    void pNow;
    return steps;
  }
);

/* ================================================================== */
/*  E11 — Euclid's algorithm                                           */
/* ================================================================== */

const euclid = defineLesson(
  {
    id: "euclid",
    title: "Euclid’s Algorithm",
    level: "Easy",
    group: "Mathematics",
    blurb:
      "Two thousand years old and still one of the fastest things in a coding interview. Replace (a, b) with (b, a mod b); the gcd never changes and the numbers shrink fast.",
    problem: "Greatest common divisor by repeated remainders",
    time: "O(log min(a, b))",
    space: "O(1)",
    pattern: "Euclidean reduction",
    input: {
      default: "252, 105",
      hint: "Two non-negative integers, comma separated. Not both zero. Values up to 1,000,000 are fine.",
    },
    points: [
      "gcd(a, b) = gcd(b, a mod b): every common divisor of a and b also divides a mod b.",
      "The second number strictly decreases each round, so the loop must end.",
      "When b reaches 0, the remaining a is the gcd.",
    ],
    pitfall: "The loop condition is b ≠ 0. Forgetting to update both numbers in the same order creates a cycle.",
  },
  `
def gcd(a, b):
    while b != 0:
        r = a % b
        a, b = b, r
    return a
`,
  (input, at) => {
    const v = parseInts(input, "a, b");
    if (v.length !== 2) throw new Error("Give exactly two numbers, a and b, like 252, 105.");
    let a = v[0];
    let b = v[1];
    if (a < 0 || b < 0) throw new Error("Use non-negative integers.");
    if (a > 1_000_000 || b > 1_000_000) throw new Error("Keep both values ≤ 1,000,000 for clear bar labels.");
    if (a === 0 && b === 0) throw new Error("gcd(0, 0) is not defined here. Make at least one number positive.");
    const max0 = Math.max(a, b, 1);
    const h = (x: number) => 0.1 + 0.82 * Math.sqrt(Math.max(0, x) / max0);
    const steps: TraceStep[] = [];

    const build = (vals: number[], keys: string[], tones: Tone[], caption?: string) =>
      arrayScene(
        vals.map((value, i) => ({ value, tone: tones[i], h: h(value), key: keys[i] })),
        [],
        { caption }
      );
    const show = (withR: boolean, r: number | null, aTone: Tone, bTone: Tone, rTone: Tone = "special", caption?: string) => {
      if (withR && r !== null) {
        return build([a, b, r], ["a", "b", "r"], [aTone, bTone, rTone], caption ?? "a % b leaves remainder r");
      }
      return build([a, b], ["a", "b"], [aTone, bTone], caption);
    };
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "a", value: a, tone: "special" },
      { label: "b", value: b, tone: "compare" },
      ...extra,
    ];

    let rShown: number | null = null;
    let first = true;
    while (true) {
      const enter = b !== 0;
      steps.push(
        out(
          at("while b != 0"),
          enter ? `b = ${b} ≠ 0` : "b = 0 — stop",
          enter
            ? "gcd(a, b) is unchanged if we replace a by b and b by the remainder. Keep going while there is a remainder to take."
            : `Nothing is left to take a remainder of. The gcd is the remaining a = ${a}.`,
          show(false, null, enter ? "idle" : "found", enter ? "compare" : "muted", "special", enter ? "while b ≠ 0" : "b reached 0"),
          vars([{ label: "gcd", value: enter ? "…" : a, tone: enter ? "muted" : "found" }])
        )
      );
      if (!enter) break;
      first = false;
      const r = a % b;
      rShown = r;
      steps.push(
        out(
          at("r = a % b"),
          `Remainder r = ${a} % ${b} = ${r}`,
          `${b} fits into ${a} some number of times with ${r} left over. The old pair (${a}, ${b}) is kept for one more instruction.`,
          show(true, r, "idle", "compare", "special", "take the remainder"),
          vars([{ label: "r", value: r, tone: "special" }, { label: "a // b", value: Math.floor(a / b) }])
        )
      );
      const oldA = a;
      const oldB = b;
      a = oldB;
      b = r;
      rShown = null;
      steps.push(
        out(
          at("a, b = b, r"),
          `Replace (${oldA}, ${oldB}) → (${a}, ${b})`,
          `gcd(${oldA}, ${oldB}) = gcd(${oldB}, ${r}) because any common divisor of a and b also divides a mod b. The pair gets smaller without changing the gcd.`,
          show(false, null, "found", b === 0 ? "muted" : "compare", "special", "replace a with b, b with r"),
          vars([{ label: "r", value: r }])
        )
      );
      if (first) first = false;
      // Guard against non-terminating logic; this can never trigger for integers.
      if (r === 0) {
        // Next iteration handles the b = 0 check.
      }
    }
    void rShown;
    const result = a;
    steps.push(
      out(
        at("return a"),
        `gcd = ${result}`,
        `When b became 0, a still held the last non-zero remainder — the greatest common divisor of the original pair.`,
        build([result], ["gcd"], ["found"], "the final gcd"),
        [{ label: "answer", value: result, tone: "found" }],
        String(result)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E12 — Modular arithmetic                                           */
/* ================================================================== */

const modularArithmetic = defineLesson(
  {
    id: "modular-arithmetic",
    title: "Modular Arithmetic",
    level: "Easy",
    group: "Mathematics",
    blurb:
      "Modulo keeps numbers small without changing answers that only matter up to a remainder. Reduce after every operation and even enormous expressions stay machine-sized.",
    problem: "Polynomial rolling hash mod m",
    time: "O(n)",
    space: "O(1)",
    pattern: "Reduce at every step",
    input: {
      default: "7, 3, 9, 1, 4 | 31 1000",
      hint: "values | base mod. 1–12 integers, base ≥ 1, modulus ≥ 2. Values may be negative — % keeps the sign in some languages.",
    },
    points: [
      "acc = (acc × base + x) mod m folds each new value into the hash.",
      "Take the remainder after every step; the final remainder is the same and the numbers never explode.",
      "In Python, % with a positive modulus always returns a value in 0…m−1.",
    ],
    pitfall: "Only reducing at the end can overflow fixed-width integers in C++ or Java. Reduce after each multiply-add.",
  },
  `
def rolling_hash(arr, base, mod):
    acc = 0
    for x in arr:
        acc = (acc * base + x) % mod
    return acc
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: values | base mod.");
    const arr = parseInts(p[0], "values");
    const bp = parseInts(p[1], "base and mod");
    if (bp.length !== 2) throw new Error("After the '|' give exactly: base mod.");
    const [base, mod] = bp;
    const n = arr.length;
    if (n < 1 || n > 12) throw new Error("Use between 1 and 12 values.");
    if (base < 1 || mod < 2) throw new Error("Base must be ≥ 1 and modulus ≥ 2.");
    const steps: TraceStep[] = [];
    let acc = 0;
    let iCur = -1;

    const scene = (i: number, toneI: Tone, caption?: string) =>
      bars(
        arr,
        arr.map((_, k) => (k < i ? "good" : k === i ? toneI : "idle")),
        i >= 0 ? [{ label: "i", index: i, tone: toneI === "idle" ? "compare" : toneI }] : [],
        { caption }
      );
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "acc", value: acc, tone: "found" },
      { label: "base", value: base },
      { label: "mod", value: mod },
      ...extra,
    ];

    steps.push(
      out(
        at("acc = 0"),
        "Start the hash at 0",
        `We will fold ${numsText(arr)} into a single number using base ${base} and modulus ${mod}.`,
        scene(-1, "idle", "input values"),
        vars()
      )
    );

    for (let i = 0; i < n; i++) {
      iCur = i;
      const x = arr[i];
      steps.push(
        out(
          at("for x in arr"),
          `Read x = ${x}`,
          `The current hash is acc = ${acc}. Next we multiply it by ${base} and add ${x}.`,
          scene(i, "active", "fold the next value"),
          vars([{ label: "x", value: x, tone: "compare" }])
        )
      );
      const old = acc;
      acc = (((acc * base + x) % mod) + mod) % mod;
      steps.push(
        out(
          at("acc = (acc * base + x) % mod"),
          `acc becomes ${acc}`,
          `(acc × base + x) mod ${mod} = (${old} × ${base} + ${x}) mod ${mod} = ${acc}. The large intermediate collapses back into 0…${mod - 1}.`,
          scene(i, "found", `acc = ${acc}`),
          vars([
            { label: "x", value: x, tone: "compare" },
            { label: "before mod", value: old * base + x },
          ]),
          String(acc)
        )
      );
    }
    void iCur;

    steps.push(
      out(
        at("return acc"),
        "Return the hash",
        `After ${n} fold${n === 1 ? "" : "s"}, the hash is ${acc}. Every intermediate stayed below ${mod}.`,
        bars(
          arr,
          arr.map((_, k) => (k === n - 1 ? "found" : "good")),
          [],
          { caption: "all values folded into acc" }
        ),
        vars([{ label: "n", value: n }]),
        String(acc)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E13 — Difference array                                             */
/* ================================================================== */

const differenceArray = defineLesson(
  {
    id: "difference-array",
    title: "Difference Array",
    level: "Easy",
    group: "Range queries",
    blurb:
      "Want to add x to every element of many ranges? Store the starts and stops instead. Each update becomes O(1), and one final prefix scan rebuilds the whole array.",
    problem: "Apply q range additions in O(n + q)",
    time: "O(n + q)",
    space: "O(n)",
    pattern: "Mark boundaries, then accumulate",
    input: {
      default: "8 | 1 5 3; 3 7 -1",
      hint: "n | l r x; l r x — each range is half-open [l, r), 0-based. x may be negative.",
    },
    points: [
      "diff[l] += x starts an addition; diff[r] −= x stops it just before r.",
      "The boundary r can equal n, which is why diff has n+1 slots.",
      "One prefix scan turns the boundary markers into the final values.",
    ],
    pitfall: "The second update is at diff[r], not diff[r−1]: the range [l, r) is half-open.",
  },
  `
def range_updates(n, updates):
    diff = [0] * (n + 1)
    for l, r, x in updates:
        diff[l] += x
        diff[r] -= x
    for i in range(1, n):
        diff[i] += diff[i - 1]
    return diff[:n]
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: n | l r x; l r x …");
    const nNums = parseInts(p[0], "n");
    if (nNums.length !== 1) throw new Error("The part before '|' must be the single number n.");
    const n = nNums[0];
    if (n < 2 || n > 12) throw new Error("Use n between 2 and 12.");
    const updateGroups = p[1].split(";").map((g) => g.trim()).filter(Boolean);
    if (updateGroups.length < 1) throw new Error("Add at least one update like 1 5 3.");
    if (updateGroups.length > 4) throw new Error("Keep it to four range updates for a clear trace.");
    const updates = updateGroups.map((g) => {
      const u = parseInts(g, "update");
      if (u.length !== 3) throw new Error(`Update "${g}" must be three numbers: l r x.`);
      const [l, r, x] = u;
      if (l < 0 || r > n || l >= r) throw new Error(`Update [${l}, ${r}) must satisfy 0 ≤ l < r ≤ ${n}.`);
      return { l, r, x };
    });
    const stages: number[][] = [];
    const diff: number[] = Array<number>(n + 1).fill(0);
    stages.push([...diff]);
    for (const u of updates) {
      diff[u.l] += u.x;
      stages.push([...diff]);
      diff[u.r] -= u.x;
      stages.push([...diff]);
    }
    for (let i = 1; i < n; i++) {
      diff[i] += diff[i - 1];
      stages.push([...diff]);
    }
    const allAbs = Math.max(1, ...stages.flat().map((x) => Math.abs(x)));
    const heightsOf = (vals: number[]) => vals.map((v) => (v === 0 ? 0.1 : 0.14 + 0.82 * Math.sqrt(Math.abs(v) / allAbs)));
    const signTone = (v: number): Tone => (v > 0 ? "good" : v < 0 ? "special" : "idle");
    const steps: TraceStep[] = [];
    let current = Array<number>(n + 1).fill(0);
    let ptrNow: Pointer[] = [];

    const scene = (over: Record<number, Tone> = {}, pointers: Pointer[] = [], caption?: string) =>
      bars(
        current,
        current.map((v, i) => over[i] ?? signTone(v)),
        pointers,
        { heights: heightsOf(current), caption }
      );

    steps.push(
      out(
        at("diff = [0] * (n + 1)"),
        `A boundary table for ${n} positions`,
        `diff has n + 1 = ${n + 1} cells so that a range ending at n still has a place to stop. All markers start at 0.`,
        scene({}, [], "difference array diff[0…n]"),
        [{ label: "n", value: n }, { label: "updates", value: updates.length }]
      )
    );

    updates.forEach((u, ui) => {
      ptrNow = [
        { label: "l", index: u.l, tone: "compare" },
        { label: "r", index: u.r, tone: "special" },
      ];
      steps.push(
        out(
          at("for l, r, x in updates"),
          `Update ${ui + 1}: add ${u.x} on [${u.l}, ${u.r})`,
          `Positions ${u.l} through ${u.r - 1} should each gain ${u.x}. Instead of touching them all, we change just two boundary cells.`,
          scene({}, ptrNow, `range add ${u.x} on [${u.l}, ${u.r})`),
          [
            { label: "l", value: u.l, tone: "compare" },
            { label: "r", value: u.r, tone: "special" },
            { label: "x", value: u.x },
          ]
        )
      );
      current[u.l] += u.x;
      steps.push(
        out(
          at("diff[l] += x"),
          `Start adding at ${u.l}`,
          `diff[${u.l}] += ${u.x} → ${current[u.l]}. From here onward the running prefix will be ${u.x} larger.`,
          scene({ [u.l]: "active" }, [{ label: "l", index: u.l, tone: "active" }], "mark the start"),
          [
            { label: "diff[l]", value: current[u.l], tone: "active" },
            { label: "meaning", value: "+" + u.x },
          ]
        )
      );
      current[u.r] -= u.x;
      steps.push(
        out(
          at("diff[r] -= x"),
          `Stop just before index ${u.r}`,
          `diff[${u.r}] -= ${u.x} → ${current[u.r]}. The half-open range [${u.l}, ${u.r}) never includes index ${u.r}, so the addition is cancelled here.`,
          scene({ [u.r]: "active" }, [{ label: "r", index: u.r, tone: "active" }], "mark the stop"),
          [
            { label: "diff[r]", value: current[u.r], tone: "active" },
            { label: "meaning", value: "-" + u.x },
          ]
        )
      );
    });

    for (let i = 1; i < n; i++) {
      const before = current[i];
      current[i] += current[i - 1];
      steps.push(
        out(
          at("diff[i] += diff[i - 1]"),
          `Accumulate at index ${i}`,
          `diff[${i}] = ${before} + diff[${i - 1}] (${current[i - 1]}) = ${current[i]}. The boundary markers are turning into real values.`,
          scene({ [i]: "active", [i - 1]: "compare" }, [{ label: "i", index: i, tone: "active" }], "prefix accumulation"),
          [
            { label: "i", value: i, tone: "active" },
            { label: "prefix", value: current[i], tone: "active" },
          ]
        )
      );
    }

    const finalValues = current.slice(0, n);
    const result = numsText(finalValues);
    steps.push(
      out(
        at("return diff[:n]"),
        "Final array after all updates",
        `Drop the sentinel at index ${n}. What remains is ${result}: each position holds the sum of every update that covered it.`,
        bars(
          finalValues,
          finalValues.map(signTone),
          [],
          { heights: heightsOf(finalValues), caption: "final values (drop the sentinel)" }
        ),
        [
          { label: "updates applied", value: updates.length, tone: "good" },
          { label: "array", value: result, tone: "found" },
        ],
        result
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E14 — Bit manipulation                                             */
/* ================================================================== */

const bitManipulation = defineLesson(
  {
    id: "bit-manipulation",
    title: "Bit Manipulation",
    level: "Easy",
    group: "Bit tricks",
    blurb:
      "Numbers are just rows of bits. The expression n & (n − 1) wipes out the lowest set bit, so repeating it counts set bits in as many steps as there are ones.",
    problem: "Count set bits with n & (n − 1)",
    time: "O(number of set bits)",
    space: "O(1)",
    pattern: "Lowest-set-bit trick",
    input: {
      default: "45",
      hint: "One whole number from 0 to 4095. The 3D stage shows it as up to 12 bits.",
    },
    points: [
      "n − 1 flips the lowest set bit to 0 and turns all lower zeros into ones.",
      "AND-ing with n therefore clears exactly that lowest set bit.",
      "Each iteration removes one 1-bit, so the loop runs popcount(n) times.",
    ],
    pitfall: "Do not use n & (n − 1) to test primality. It only strips bits; it says nothing about factors.",
  },
  `
def count_set_bits(n):
    count = 0
    while n > 0:
        n &= (n - 1)
        count += 1
    return count
`,
  (input, at) => {
    let n = parseOneInt(input, "n");
    if (n < 0 || n > 4095) throw new Error("Use a whole number from 0 to 4095.");
    const width = Math.max(8, n.toString(2).length);
    const makeBits = (x: number): number[] => {
      const a: number[] = [];
      for (let i = 0; i < width; i++) a.push((x >> i) & 1);
      return a;
    };
    let state = makeBits(n);
    let count = 0;
    const steps: TraceStep[] = [];

    const scene = (
      ex: { pointerBit?: number; toneAtPointer?: Tone; clearedBit?: number; zeroAll?: boolean } = {},
      caption?: string
    ) =>
      arrayScene(
        Array.from({ length: width }, (_, j) => {
          const bitPos = width - 1 - j;
          const bit = ex.zeroAll ? 0 : state[bitPos];
          let tone: Tone = bit ? "good" : "muted";
          if (ex.pointerBit === bitPos) tone = ex.toneAtPointer ?? "compare";
          else if (ex.clearedBit === bitPos) tone = "compare";
          return {
            value: bit,
            tone,
            h: bit ? 0.92 : 0.22,
            key: String(bitPos),
          };
        }),
        ex.pointerBit !== undefined
          ? [{ label: "lowest 1-bit", index: width - 1 - ex.pointerBit, tone: "compare" }]
          : [],
        { caption, hideFloor: false }
      );
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "n", value: `${n} = ${n.toString(2).padStart(width, "0")}`, tone: "found" },
      { label: "count", value: count, tone: "special" },
      ...extra,
    ];

    steps.push(
      out(
        at("count = 0"),
        n === 0 ? "n is already 0" : "Inspect the bits",
        n === 0
          ? "There is not a single 1-bit to remove. The while condition is already false."
          : `${n} in binary is ${n.toString(2).padStart(width, "0")}. The loop count starts at 0.`,
        scene({}, `binary of n = ${n}`),
        vars([{ label: "popcount", value: "?" }])
      )
    );

    while (n > 0) {
      const low = n & -n;
      const lowBitIndex = Math.log2(low);
      const cleared = n & (n - 1);
      steps.push(
        out(
          at("while n > 0"),
          `n = ${n} still has a 1-bit`,
          `The lowest set bit is worth ${low} (bit position ${lowBitIndex}). n > 0, so enter the loop.`,
          scene({ pointerBit: lowBitIndex }, `lowest set bit = ${low}`),
          vars([{ label: "lowest bit", value: low, tone: "compare" }])
        )
      );
      steps.push(
        out(
          at("n &= (n - 1)"),
          `Clear bit ${lowBitIndex}`,
          `n − 1 = ${n - 1} flips bit ${lowBitIndex} and everything below it. AND with the original n keeps only the higher bits, so n becomes ${cleared}.`,
          scene({ pointerBit: lowBitIndex, toneAtPointer: "compare", clearedBit: lowBitIndex }, "the lowest 1-bit is wiped out"),
          vars([{ label: "lowest bit", value: low, tone: "compare" }])
        )
      );
      n = cleared;
      state = makeBits(n);
      count++;
      steps.push(
        out(
          at("count += 1"),
          `One more set bit counted`,
          `Bit ${lowBitIndex} is gone; n is now ${n} (${n.toString(2).padStart(width, "0")}). count becomes ${count}.`,
          scene({ clearedBit: lowBitIndex, toneAtPointer: "muted" }, `counted ${low} · ${count} so far`),
          vars([{ label: "cleared", value: low }])
        )
      );
      if (lowBitIndex === -Infinity) break;
    }

    steps.push(
      out(
        at("while n > 0"),
        "No set bits remain",
        "n reached 0, so there is nothing left to strip. The loop exits immediately.",
        scene({ zeroAll: true }, "all zero"),
        vars([{ label: "loop exits", value: "n = 0" } as { label: string; value: string }])
      )
    );
    steps.push(
      out(
        at("return count"),
        `popcount(${count === 0 ? "0" : "original n"}) = ${count}`,
        `The loop ran once for every 1-bit, so the number of set bits is ${count}.`,
        scene({ zeroAll: true }, "all cleaned"),
        [
          { label: "count", value: count, tone: "found" },
          { label: "iterations", value: count },
        ],
        String(count)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E15 — Kadane's algorithm                                           */
/* ================================================================== */

const kadane = defineLesson(
  {
    id: "kadane",
    title: "Kadane’s Algorithm",
    level: "Easy",
    group: "Dynamic programming",
    blurb:
      "The best subarray ending at i is either arr[i] alone or the previous best ending at i−1 plus arr[i]. Kadane’s algorithm makes that choice in one sweep.",
    problem: "Maximum sum contiguous subarray",
    time: "O(n)",
    space: "O(1)",
    pattern: "Running best ending here",
    input: {
      default: "2, -3, 4, -1, 2, 1, -5, 4",
      hint: "2–14 integers, positive and/or negative, comma separated.",
    },
    points: [
      "cur = max(arr[i], cur + arr[i]) — extend the old window or start fresh at i.",
      "best remembers the largest cur ever seen and where that window started/ended.",
      "Negative values are handled naturally: restarting at arr[i] can be better than carrying a negative prefix.",
    ],
    pitfall: "Starting best at 0 breaks when every number is negative. Start both cur and best at arr[0].",
  },
  `
def max_subarray(nums):
    best = cur = nums[0]
    for i in range(1, len(nums)):
        cur = max(nums[i], cur + nums[i])
        if cur > best:
            best = cur
    return best
`,
  (input, at) => {
    const nums = parseInts(input, "array");
    const n = nums.length;
    if (n < 2) throw new Error("Give at least two numbers.");
    if (n > 14) throw new Error("Keep the array to 14 values or fewer.");
    const steps: TraceStep[] = [];
    let best = nums[0];
    let cur = nums[0];
    let curStart = 0;
    let bestStart = 0;
    let bestEnd = 0;
    let iNow = 0;

    const scene = (opts: { curStart: number; bestStart: number; bestEnd: number; i: number; toneI?: Tone; pointers?: Pointer[]; caption?: string } = { curStart, bestStart, bestEnd, i: iNow }) => {
      const tones: Tone[] = nums.map((_, k) => {
        if (k === opts.i) return opts.toneI ?? "compare";
        const inCur = k >= opts.curStart && k <= opts.i;
        const inBest = k >= opts.bestStart && k <= opts.bestEnd;
        if (inCur) return "path";
        if (inBest) return "good";
        return "idle";
      });
      const pointers: Pointer[] = opts.pointers ?? [];
      if (!pointers.length) {
        pointers.push({ label: "i", index: opts.i, tone: opts.toneI ?? "compare" });
        if (opts.curStart >= 0 && opts.curStart < opts.i) pointers.push({ label: "cur", index: opts.curStart, tone: "path" });
        if (opts.bestStart >= 0 && opts.i > 0) {
          pointers.push({ label: "best", index: opts.bestStart, tone: "good" });
          if (opts.bestEnd !== opts.bestStart && opts.bestEnd !== opts.i) {
            pointers.push({ label: "best end", index: opts.bestEnd, tone: "good" });
          }
        }
      }
      return bars(nums, tones, pointers, { caption: opts.caption });
    };
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "cur", value: cur, tone: "path" },
      { label: "best", value: best, tone: "good" },
      { label: "i", value: iNow, tone: "compare" },
      ...extra,
    ];

    steps.push(
      out(
        at("best = cur = nums[0]"),
        `Start with the first element: ${nums[0]}`,
        `A subarray ending at index 0 must be just nums[0]. Both cur (best ending here) and best (best overall) start at ${nums[0]}.`,
        scene({ curStart: 0, bestStart: 0, bestEnd: 0, i: 0, toneI: "found" }),
        vars()
      )
    );

    for (let i = 1; i < n; i++) {
      iNow = i;
      const x = nums[i];
      const extend = cur + x;
      const extendStart = curStart;
      const restart = x;
      const useRestart = restart > extend;
      const newCur = Math.max(restart, extend);
      const newStart = useRestart ? i : extendStart;
      // Show the decision using the old cur window and the new element.
      steps.push(
        out(
          at("cur = max(nums[i], cur + nums[i])"),
          `At i = ${i} (value ${x})`,
          `Extend the current window: ${cur} + ${x} = ${extend}. Start fresh at i: ${x}. max(${restart}, ${extend}) = ${newCur} → ${useRestart ? "start a new subarray here" : "extend the existing one"}.`,
          scene({
            curStart: newStart,
            bestStart,
            bestEnd,
            i,
            toneI: "compare",
            pointers: [
              { label: "i", index: i, tone: "compare" },
              ...(newStart !== i ? [{ label: "cur start", index: newStart, tone: "path" as Tone }] : []),
            ],
            caption: "cur window ending at i",
          }),
          vars([{ label: "nums[i]", value: x }, { label: "extend", value: extend }, { label: "fresh", value: restart }])
        )
      );
      cur = newCur;
      curStart = newStart;
      if (cur > best) {
        steps.push(
          out(
            at("if cur > best"),
            `cur = ${cur} beats best = ${best}`,
            `${cur} > ${best}, so the best window is now the one ending at index ${i}. Its sum is ${cur}.`,
            scene({
              curStart,
              bestStart,
              bestEnd: i,
              i,
              toneI: "compare",
              caption: "a new record",
            }),
            vars()
          )
        );
        best = cur;
        bestStart = curStart;
        bestEnd = i;
        steps.push(
          out(
            at("best = cur"),
            `best recorded: ${best}`,
            `The best subarray is nums[${bestStart}…${bestEnd}], a contiguous window with sum ${best}.`,
            scene({
              curStart,
              bestStart,
              bestEnd,
              i,
              toneI: "found",
              pointers: [
                { label: "best start", index: bestStart, tone: "good" },
                { label: "best end", index: bestEnd, tone: "found" },
              ],
              caption: `best window nums[${bestStart}…${bestEnd}]`,
            }),
            vars()
          )
        );
      } else {
        steps.push(
          out(
            at("if cur > best"),
            "best stays",
            `cur = ${cur} is not greater than best = ${best}. Keep extending from here; negative numbers may still be worth carrying if a big positive is coming.`,
            scene({
              curStart,
              bestStart,
              bestEnd,
              i,
              toneI: "compare",
              caption: `${best} is still the best seen`,
            }),
            vars()
          )
        );
      }
    }

    const finalTones: Tone[] = nums.map((_, k) => (k >= bestStart && k <= bestEnd ? "found" : "muted"));
    steps.push(
      out(
        at("return best"),
        `Maximum subarray sum = ${best}`,
        `The winning window is nums[${bestStart}…${bestEnd}] = [${nums.slice(bestStart, bestEnd + 1).join(", ")}]. No other contiguous subarray beats ${best}.`,
        bars(nums, finalTones, [
          { label: "start", index: bestStart, tone: "good" },
          { label: "end", index: bestEnd, tone: "found" },
        ], { caption: "maximum-sum subarray" }),
        [
          { label: "best sum", value: best, tone: "found" },
          { label: "window", value: `[${bestStart}, ${bestEnd}]`, tone: "good" },
          { label: "length", value: bestEnd - bestStart + 1 },
        ],
        String(best)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E16 — Sliding window                                               */
/* ================================================================== */

const slidingWindow = defineLesson(
  {
    id: "sliding-window",
    title: "Sliding Window",
    level: "Easy",
    group: "Arrays & windows",
    blurb:
      "A window of fixed width glides across the array. Add the element entering on the right, subtract the one leaving on the left, and every window sum costs O(1) instead of O(k).",
    problem: "Maximum sum of a fixed-size window",
    time: "O(n)",
    space: "O(1)",
    pattern: "Fixed-size window",
    input: {
      default: "2, 1, 5, 1, 3, 2, 8, 1, 4 | 3",
      hint: "array | k, where 1 ≤ k ≤ length. Negative values are allowed.",
    },
    points: [
      "Compute the first window's sum, then update it as the window slides.",
      "window += arr[right] − arr[right − k] is the whole trick.",
      "best remembers the highest window sum seen so far.",
    ],
    pitfall: "Update the window BEFORE comparing with best, and leave the loop running while right reaches the last index.",
  },
  `
def max_window_sum(arr, k):
    window = sum(arr[:k])
    best = window
    for right in range(k, len(arr)):
        window += arr[right] - arr[right - k]
        if window > best:
            best = window
    return best
`,
  (input, at) => {
    const p = parts(input);
    if (p.length !== 2) throw new Error("Use the form: array | k.");
    const arr = parseInts(p[0], "array");
    const kList = parseInts(p[1], "k");
    if (kList.length !== 1 || !Number.isInteger(kList[0])) throw new Error("Put one whole window size k after the '|'.");
    const k = kList[0];
    const n = arr.length;
    if (n < 2) throw new Error("Give the array at least two values.");
    if (n > 13) throw new Error("Keep the array to 13 values or fewer.");
    if (k < 1 || k > n) throw new Error(`Window size k must be between 1 and ${n}.`);
    const steps: TraceStep[] = [];
    let window = arr.slice(0, k).reduce((a, b) => a + b, 0);
    let best = window;
    let bestL = 0;
    let bestR = k - 1;

    const scene = (
      opts: { start: number; end: number; entering?: number; leaving?: number; pointers?: Pointer[]; caption?: string } = { start: 0, end: k - 1 }
    ) => {
      const tones: Tone[] = arr.map((_, i) => {
        if (opts.entering === i) return "compare";
        if (opts.leaving === i) return "bad";
        if (i >= opts.start && i <= opts.end) return "path";
        return "idle";
      });
      const pointers: Pointer[] = opts.pointers ?? [];
      if (!pointers.length) {
        if (opts.entering !== undefined) pointers.push({ label: "in", index: opts.entering, tone: "compare" });
        if (opts.leaving !== undefined) pointers.push({ label: "out", index: opts.leaving, tone: "bad" });
      }
      return bars(arr, tones, pointers, { caption: opts.caption });
    };
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "window", value: window, tone: "path" },
      { label: "best", value: best, tone: "good" },
      ...extra,
    ];

    steps.push(
      out(
        at("window = sum(arr[:k])"),
        `Sum the first ${k} values`,
        `arr[0…${k - 1}] = [${arr.slice(0, k).join(", ")}] adds up to window = ${window}. That is our starting window.`,
        scene({ start: 0, end: k - 1, pointers: [{ label: "start", index: 0, tone: "path" }, { label: "end", index: k - 1, tone: "path" }], caption: "first window" }),
        vars([{ label: "k", value: k }, { label: "window range", value: `[0..${k - 1}]` }])
      )
    );
    steps.push(
      out(
        at("best = window"),
        "Nothing beats the first window yet",
        `best starts as the first window's sum, ${best}.`,
        scene({ start: 0, end: k - 1, caption: "best so far = first window" }),
        vars()
      )
    );

    for (let right = k; right < n; right++) {
      const leaving = right - k;
      window += arr[right] - arr[leaving];
      const start = right - k + 1;
      steps.push(
        out(
          at("window += arr[right] - arr[right - k]"),
          `Slide right to index ${right}`,
          `Add arr[${right}] = ${arr[right]} and remove arr[${leaving}] = ${arr[leaving]}: window = ${window}. The new window is arr[${start}…${right}].`,
          scene({
            start,
            end: right,
            entering: right,
            leaving,
            caption: `slide in ${arr[right]}, slide out ${arr[leaving]}`,
          }),
          vars([{ label: "right", value: right, tone: "compare" }, { label: "left", value: leaving, tone: "bad" }, { label: "k", value: k }])
        )
      );
      if (window > best) {
        best = window;
        bestL = start;
        bestR = right;
        steps.push(
          out(
            at("best = window", 2),
            `New best: ${best}`,
            `${window} > the previous best. Record this window: arr[${bestL}…${bestR}].`,
            scene({ start, end: right, entering: right, caption: "new maximum window" }),
            vars([{ label: "right", value: right, tone: "compare" }])
          )
        );
      } else {
        steps.push(
          out(
            at("if window > best"),
            "Not better than best",
            `window = ${window} ≤ best = ${best}; best stays unchanged.`,
            scene({ start, end: right, entering: right, caption: "window did not beat best" }),
            vars([{ label: "right", value: right, tone: "compare" }])
          )
        );
      }
    }

    steps.push(
      out(
        at("return best"),
        `Maximum window sum = ${best}`,
        `The best window is arr[${bestL}…${bestR}] = [${arr.slice(bestL, bestR + 1).join(", ")}], with sum ${best}. Every window was checked in O(1) after the first.`,
        bars(
          arr,
          arr.map((_, i) => (i >= bestL && i <= bestR ? "found" : "muted")),
          [
            { label: "best start", index: bestL, tone: "good" },
            { label: "best end", index: bestR, tone: "found" },
          ],
          { caption: `best window [${bestL}…${bestR}]` }
        ),
        [
          { label: "best", value: best, tone: "found" },
          { label: "window size", value: k },
          { label: "windows checked", value: n - k + 1 },
          { label: "range", value: `[${bestL}, ${bestR}]`, tone: "good" },
        ],
        String(best)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E17 — Binary exponentiation                                        */
/* ================================================================== */

const binaryExponentiation = defineLesson(
  {
    id: "binary-exponentiation",
    title: "Binary Exponentiation",
    level: "Easy",
    group: "Mathematics",
    blurb:
      "Squaring lets you double the exponent for free. Read the exponent's bits from right to left: when a bit is 1 multiply the result, and square the base after every bit.",
    problem: "Compute base^exp mod m in O(log exp)",
    time: "O(log exp)",
    space: "O(1)",
    pattern: "Exponentiation by squaring",
    input: {
      default: "3 13 1000",
      hint: "base exp mod, three whole numbers. exp 0–255; modulus ≥ 2. Try 3 13 1000.",
    },
    points: [
      "exp's binary digits tell you which powers of base to multiply together.",
      "Each iteration squares the base, so its exponent doubles: 1, 2, 4, 8, …",
      "exp >>= 1 moves to the next bit; the loop stops when exp becomes 0.",
    ],
    pitfall: "Multiply result whenever the CURRENT low bit is 1, then square base even on the last iteration before shifting.",
  },
  `
def power_mod(base, exp, mod):
    result = 1
    base %= mod
    while exp > 0:
        if exp & 1:
            result = (result * base) % mod
        base = (base * base) % mod
        exp >>= 1
    return result
`,
  (input, at) => {
    const v = parseInts(input, "base, exp, mod");
    if (v.length !== 3) throw new Error("Give three whole numbers: base exp mod.");
    const base0 = v[0];
    const exp0 = v[1];
    const mod = v[2];
    if (exp0 < 0 || exp0 > 255) throw new Error("Keep exp between 0 and 255 so the 3D bit row stays readable.");
    if (mod < 2 || mod > 1_000_000_000) throw new Error("Modulus must be between 2 and 1,000,000,000.");
    const bitCount = Math.max(1, exp0.toString(2).length);
    const bits = Array.from({ length: bitCount }, (_, i) => (exp0 >> i) & 1);
    const steps: TraceStep[] = [];
    let base = base0;
    let exp = exp0;
    let result = 1;
    let bitIndex = 0;
    const consumed: Tone[] = Array<Tone>(bitCount).fill("idle");

    const scene = (
      ex: { activeBit?: number; toneNow?: Tone; caption?: string } = {}
    ) =>
      arrayScene(
        bits.map((b, j) => {
          let tone: Tone = consumed[j];
          if (j === ex.activeBit) tone = ex.toneNow ?? "compare";
          else if (j > (ex.activeBit ?? -1) && consumed[j] === "idle") tone = "idle";
          return { value: b, tone, h: b ? 0.92 : 0.22, key: String(j) };
        }),
        ex.activeBit !== undefined ? [{ label: "exp bit", index: ex.activeBit, tone: "compare" }] : [],
        { caption: ex.caption ?? `bits of exp (LSB first) · ${bits.join("")}` }
      );
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "base", value: base },
      { label: "exp", value: exp, tone: "compare" },
      { label: "result", value: result, tone: "found" },
      ...extra,
    ];

    steps.push(
      out(
        at("result = 1"),
        "Identity first",
        `result = 1 (the multiplicative identity). We will multiply in base^(2^i) for every set bit of exponent ${exp0} (binary ${bits.slice().reverse().join("")}).`,
        scene({ caption: "exponent bits are read right to left" }),
        vars()
      )
    );
    base = ((base0 % mod) + mod) % mod;
    steps.push(
      out(
        at("base %= mod"),
        "Keep the base modular too",
        `base %= ${mod} → ${base}. Every multiplication from now on can be reduced modulo ${mod} immediately.`,
        scene(),
        vars()
      )
    );

    while (exp > 0) {
      const bit = exp & 1;
      steps.push(
        out(
          at("while exp > 0"),
          `exp = ${exp} — still bits to read`,
          `Current bit index ${bitIndex}, whose value is ${bit}. The remaining exponent is ${exp}.`,
          scene({ activeBit: bitIndex, toneNow: "compare", caption: `bit ${bitIndex} of exp` }),
          vars([{ label: "bit", value: bit, tone: "compare" }])
        )
      );
      steps.push(
        out(
          at("if exp & 1"),
          bit === 1 ? "Low bit is 1 → multiply" : "Low bit is 0 → do not multiply",
          bit === 1
            ? `exp is odd. result = (result × base) mod ${mod} = (${result} × ${base}) mod ${mod} = ${(result * base) % mod}.`
            : `exp is even. This power of the base is not part of the product; skip the multiplication.`,
          scene({ activeBit: bitIndex, toneNow: bit === 1 ? "found" : "compare" }),
          vars([{ label: "bit", value: bit, tone: bit === 1 ? "found" : "compare" }])
        )
      );
      if (bit === 1) {
        result = (result * base) % mod;
        steps.push(
          out(
            at("result = (result * base) % mod"),
            `result = ${result}`,
            `Multiply result by the current base ${base} and reduce modulo ${mod}.`,
            scene({ activeBit: bitIndex, toneNow: "found", caption: "bit contributed to result" }),
            vars()
          )
        );
      }
      const oldBase = base;
      base = (base * base) % mod;
      steps.push(
        out(
          at("base = (base * base) % mod"),
          `Square the base: ${oldBase}² mod ${mod} = ${base}`,
          `Squaring doubles the exponent stored in base. Next bit it represents base^(2^${bitIndex + 1}).`,
          scene({ activeBit: bitIndex, toneNow: "compare" }),
          vars()
        )
      );
      exp >>= 1;
      consumed[bitIndex] = bits[bitIndex] === 1 ? "found" : "muted";
      const next = bitIndex + 1;
      bitIndex++;
      steps.push(
        out(
          at("exp >>= 1"),
          `Shift exp → ${exp}`,
          `exp >>= 1 discards the bit we just processed. Next up: ${next < bitCount ? `bit ${next} (${bits[next]})` : "no bits left"}.`,
          scene(exp > 0 ? { activeBit: next < bitCount ? next : undefined, toneNow: "compare" } : { caption: "all bits consumed" }),
          vars([{ label: "processed bit", value: bits[consumed.length - consumed.slice(next).length] ?? "—" }])
        )
      );
    }

    steps.push(
      out(
        at("while exp > 0"),
        "Exponent is 0 — done",
        "Every binary digit of the exponent has been consumed. The accumulated result is the final power.",
        scene({ caption: "all bits consumed" }),
        vars([{ label: "final result", value: result, tone: "found" }])
      )
    );
    if (mod === 1) {
      // unreachable with validation, retained for clarity
    }
    steps.push(
      out(
        at("return result"),
        `${base0}^${exp0} mod ${mod} = ${result}`,
        `The product of the selected powers of ${base0}, reduced modulo ${mod} after every step, is ${result}.`,
        arrayScene(
          bits.map((b, j) => ({ value: b, tone: b === 1 ? "good" : "muted", h: b ? 0.92 : 0.22, key: String(j) })),
          [],
          { caption: `1-bits of ${exp0} used: ${bits.map((b, j) => (b ? j : null)).filter((x) => x !== null).join(", ") || "none"}` }
        ),
        [
          { label: "base", value: base0 },
          { label: "exp", value: exp0 },
          { label: "mod", value: mod },
          { label: "answer", value: result, tone: "found" },
        ],
        String(result)
      )
    );
    return steps;
  }
);

/* ================================================================== */
/*  E18 — O(log n) factorization                                       */
/* ================================================================== */

const logNFactorization = defineLesson(
  {
    id: "log-n-factorization",
    title: "O(log n) Factorization",
    level: "Easy",
    group: "Mathematics",
    blurb:
      "With a smallest-prime-factor table precomputed, factoring n is a loop as long as its number of prime factors. Each step peels off one prime and shrinks n.",
    problem: "Prime factorization with a smallest-prime-factor table",
    time: "O(log n) after O(n log log n) preprocessing",
    space: "O(n) table · O(log n) output",
    pattern: "Repeated prime peeling",
    input: {
      default: "360",
      hint: "One whole number from 4 to 4096. Try 360, 97, 1024 or 1001.",
    },
    points: [
      "spf[x] is the smallest prime that divides x.",
      "p = spf[n] is always prime, so appending it builds the prime factorization directly.",
      "n //= p removes exactly one factor; the number of iterations equals the total count of prime factors with multiplicity.",
    ],
    pitfall: "Without the SPF table, trial division up to √n can be much slower. Precompute spf once for many queries.",
  },
  `
# spf[x] = smallest prime factor of x (precomputed)
def factorize(n, spf):
    factors = []
    while n > 1:
        p = spf[n]
        factors.append(p)
        n //= p
    return factors
`,
  (input, at) => {
    const startN = parseOneInt(input, "n");
    if (startN < 4 || startN > 4096) throw new Error("Use a whole number between 4 and 4096.");
    const smallestFactor = (x: number): number => {
      for (let d = 2; d * d <= x; d++) if (x % d === 0) return d;
      return x;
    };
    const steps: TraceStep[] = [];
    let n = startN;
    let chain = [startN];
    const factors: number[] = [];
    const hChain = (vals: number[]) => vals.map((v) => 0.12 + 0.8 * Math.sqrt(Math.max(0, v) / startN));
    const hFactors = (vals: number[]) => {
      const mx = Math.max(1, ...vals);
      return vals.map((v) => 0.34 + 0.56 * Math.sqrt(v / mx));
    };
    const chainScene = (opts: { currentLast?: boolean; done?: boolean; caption?: string } = {}) => {
      const lastIdx = chain.length - 1;
      return bars(
        chain,
        chain.map((_, i) => (i === lastIdx ? (opts.done ? "muted" : "compare") : "muted")),
        opts.done ? [] : [{ label: "n", index: lastIdx, tone: "compare" }],
        { heights: hChain(chain), caption: opts.caption ?? "n after each division" }
      );
    };
    const vars = (extra: TraceStep["vars"] = []): TraceStep["vars"] => [
      { label: "n", value: n, tone: "compare" },
      { label: "factors", value: factors.length ? factors.join(" × ") : "—" },
      ...extra,
    ];

    steps.push(
      out(
        at("factors = []"),
        "Start peeling factors",
        `n = ${startN}. The spf table is already available, so each lookup instantly names the smallest prime factor of the current n.`,
        chainScene({ caption: "remaining n" }),
        vars([{ label: "spf[n]", value: smallestFactor(n), tone: "special" }])
      )
    );

    while (n > 1) {
      steps.push(
        out(
          at("while n > 1"),
          `n = ${n} > 1`,
          `The loop keeps peeling until n reaches 1. ${n} still has at least one prime factor.`,
          bars(chain, chain.map((_, i) => (i === chain.length - 1 ? "compare" : "muted")), [{ label: "n", index: chain.length - 1, tone: "compare" }], { heights: hChain(chain), caption: "remaining n" }),
          vars()
        )
      );
      const p = smallestFactor(n);
      steps.push(
        out(
          at("p = spf[n]"),
          `spf[${n}] = ${p}`,
          `${p} is the smallest prime dividing ${n}. Being an spf entry, it is guaranteed prime.`,
          bars(chain, chain.map((_, i) => (i === chain.length - 1 ? "active" : "muted")), [{ label: "n", index: chain.length - 1, tone: "active" }], { heights: hChain(chain), caption: "look up spf[n]" }),
          vars([{ label: "p", value: p, tone: "special" }])
        )
      );
      factors.push(p);
      steps.push(
        out(
          at("factors.append(p)"),
          `Record the prime ${p}`,
          `factors = [${factors.join(", ")}]. We removed one copy of ${p} from the factorization.`,
          bars(chain, chain.map((_, i) => (i === chain.length - 1 ? "active" : "muted")), [{ label: "n", index: chain.length - 1, tone: "active" }], { heights: hChain(chain), caption: "append one prime factor" }),
          vars([{ label: "p", value: p, tone: "special" }])
        )
      );
      n /= p;
      chain = [...chain, n];
      steps.push(
        out(
          at("n //= p"),
          n === 1 ? "n reaches 1" : `n becomes ${n}`,
          n === 1
            ? `${startN} has been fully peeled: every prime factor is now in the list.`
            : `${startN} ÷ ${[...factors].reduce((a, b) => a * b, 1)} = ${n}. The remaining n is smaller, so the same loop applies.`,
          bars(chain, chain.map((_, i) => (i === chain.length - 1 ? (n === 1 ? "muted" : "active") : "muted")), n === 1 ? [] : [{ label: "n", index: chain.length - 1, tone: "active" }], { heights: hChain(chain), caption: "n after division" }),
          vars([{ label: "p", value: p }])
        )
      );
    }

    steps.push(
      out(
        at("while n > 1"),
        "n reached 1",
        "n = 1 is not greater than 1, so there is nothing left to factor. The while loop exits.",
        chainScene({ done: true, caption: "chain ends at 1" }),
        vars()
      )
    );
    const product = factors.reduce((a, b) => a * b, 1);
    steps.push(
      out(
        at("return factors"),
        `Factorization: ${factors.join(" × ")}`,
        `${factors.join(" × ")} = ${product} = ${startN}. We performed ${factors.length} division${factors.length === 1 ? "" : "s"} after the table was built.`,
        bars(factors, "good", [], { heights: hFactors(factors), caption: "prime factors in peeling order" }),
        [
          { label: "n", value: startN },
          { label: "factor count", value: factors.length, tone: "good" },
          { label: "factors", value: factors.join(" × "), tone: "found" },
        ],
        factors.join(" × ")
      )
    );
    return steps;
  }
);

/* ------------------------------------------------------------------ */

export const easyLessons: Lesson[] = [
  arrays,
  strings,
  linearSearch,
  binarySearch,
  sorting,
  greedy,
  prefixSum,
  frequencyArray,
  numberTheory,
  primeSieve,
  euclid,
  modularArithmetic,
  differenceArray,
  bitManipulation,
  kadane,
  slidingWindow,
  binaryExponentiation,
  logNFactorization,
];

void isPrime;
void minus;
