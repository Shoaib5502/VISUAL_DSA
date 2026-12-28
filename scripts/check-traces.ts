import { catalog } from "../src/data";
import type { Scene, TraceStep } from "../src/types";

/**
 * Headless smoke test for every lesson's default input.
 * Run with:  npx tsx scripts/check-traces.ts
 */

interface Problem {
  code: string;
  message: string;
}

const problems: Problem[] = [];
const warnings: Problem[] = [];

function checkScene(code: string, step: TraceStep, index: number, scene: Scene): string | null {
  if (!scene || typeof scene !== "object") return "missing scene";
  if (scene.kind === "array") {
    if (!Array.isArray(scene.cells) || scene.cells.length === 0) return "array scene has no cells";
    for (const p of scene.pointers ?? []) {
      if (!Number.isInteger(p.index) || p.index < 0 || p.index >= scene.cells.length) {
        // Pointers at index −1 can be intentional placeholders; flag only truly invalid negatives below −1.
        if (p.index < -1) return `pointer ${p.label} has index ${p.index}`;
        if (p.index === -1) warnings.push({ code, message: `step ${index + 1}: pointer ${p.label} at index −1 (will be skipped in 3D)` });
      }
    }
  } else if (scene.kind === "grid") {
    if (scene.cells.length !== scene.rows * scene.cols) return `grid has ${scene.cells.length} cells but ${scene.rows}×${scene.cols}`;
    for (const p of scene.pointers ?? []) {
      if (p.r < 0 || p.r >= scene.rows || p.c < 0 || p.c >= scene.cols) return `grid pointer ${p.label} out of bounds`;
    }
  } else if (scene.kind === "network") {
    const ids = new Set<string>();
    for (const node of scene.nodes) {
      const key = String(node.id);
      if (ids.has(key)) return `duplicate network node id ${key}`;
      ids.add(key);
      if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return `node ${key} has non-finite coordinates`;
    }
    for (const edge of scene.edges) {
      if (!ids.has(String(edge.from)) || !ids.has(String(edge.to))) {
        return `edge ${String(edge.from)}→${String(edge.to)} references a missing node`;
      }
    }
  } else {
    return `unknown scene kind`;
  }
  return null;
}

for (const lesson of catalog) {
  try {
    const steps = lesson.run(lesson.input.default);
    const code = lesson.codeId;
    if (!Array.isArray(steps)) {
      problems.push({ code, message: "run() did not return an array" });
      continue;
    }
    if (steps.length === 0) {
      problems.push({ code, message: "run() returned zero steps" });
      continue;
    }
    if (!lesson.code.length) problems.push({ code, message: "empty code listing" });
    let outputs = 0;
    let nullLineFound = false;
    steps.forEach((step, i) => {
      if (!Number.isInteger(step.line) || step.line < 1 || step.line > lesson.code.length) {
        problems.push({ code, message: `step ${i + 1}: line ${step.line} is outside 1…${lesson.code.length}` });
      }
      if (!step.title || !step.detail) problems.push({ code, message: `step ${i + 1}: missing title/detail` });
      if (step.output !== undefined) outputs++;
      const activeLine = lesson.code[step.line - 1];
      if (!activeLine) nullLineFound = true;
      const err = checkScene(code, step, i, step.scene);
      if (err) problems.push({ code, message: `step ${i + 1}: ${err}` });
    });
    if (outputs === 0) problems.push({ code, message: "no step provides an output" });
    if (nullLineFound) problems.push({ code, message: "a step points at a blank code line" });
    const lastOutputStep = [...steps].reverse().find((s) => s.output !== undefined);
    console.log(`${code.padEnd(4)} ${lesson.title.padEnd(28)} ${String(steps.length).padStart(3)} steps   last output: ${lastOutputStep ? lastOutputStep.output : "—"}`);
  } catch (err) {
    problems.push({ code: lesson.codeId, message: err instanceof Error ? `${err.message}` : String(err) });
    console.log(`${lesson.codeId.padEnd(4)} ${lesson.title.padEnd(28)} FAILED: ${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log(`\n${catalog.length} lessons tested · ${problems.length} problem(s) · ${warnings.length} warning(s)`);
if (problems.length) {
  console.log("\nPROBLEMS:");
  for (const p of problems) console.log(`  ${p.code}: ${p.message}`);
}
if (warnings.length) {
  console.log("\nFirst 10 warnings:");
  for (const w of warnings.slice(0, 10)) console.log(`  ${w.code}: ${w.message}`);
}

if (catalog.length !== 54) {
  console.log(`\nCATALOG SIZE: expected 54 lessons, found ${catalog.length}`);
  process.exitCode = 1;
}
if (problems.length) process.exitCode = 1;
