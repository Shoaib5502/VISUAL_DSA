export type Level = "Easy" | "Medium" | "Advanced";

export type Tone =
  | "idle"
  | "muted"
  | "active"
  | "compare"
  | "good"
  | "bad"
  | "found"
  | "special"
  | "path"
  | "source";

export interface Pointer {
  label: string;
  index: number;
  tone?: Tone;
}

export interface ArrayCell {
  value: string | number;
  tone: Tone;
  /** Normalised 0..1 bar height. If absent it is derived from the value. */
  h?: number;
  /** Optional floor key (defaults to the index). */
  key?: string;
  hideFloorKey?: boolean;
}

export interface ArrayScene {
  kind: "array";
  cells: ArrayCell[];
  pointers?: Pointer[];
  hideFloor?: boolean;
  caption?: string;
}

export interface GridCell {
  value: string | number;
  tone: Tone;
  /** Normalised 0..1 extra tile height. */
  h?: number;
}

export interface GridPointer {
  label: string;
  r: number;
  c: number;
  tone?: Tone;
}

export interface GridScene {
  kind: "grid";
  rows: number;
  cols: number;
  cells: GridCell[];
  pointers?: GridPointer[];
  rowLabels?: string[];
  colLabels?: string[];
  caption?: string;
}

export type NetId = string | number;

export interface NetNode {
  id: NetId;
  label: string;
  /** Secondary, smaller text in the node badge. */
  tag?: string;
  x: number;
  y: number;
  /** Height of the layer on which this node floats. Defaults to 0. */
  z?: number;
  tone?: Tone;
}

export interface NetEdge {
  from: NetId;
  to: NetId;
  tone?: Tone;
  weight?: string | number;
  label?: string;
  directed?: boolean;
}

export interface SceneLabel {
  text: string;
  x: number;
  y: number;
  z?: number;
  tone?: Tone;
  /** "pill" for badges, "plain" for quiet text. */
  variant?: "pill" | "plain";
}

export interface NetworkScene {
  kind: "network";
  nodes: NetNode[];
  edges: NetEdge[];
  labels?: SceneLabel[];
  caption?: string;
}

export type Scene = ArrayScene | GridScene | NetworkScene;

export interface VarItem {
  label: string;
  value: string | number;
  tone?: Tone;
}

export interface TraceStep {
  /** 1-based line number in the lesson's code. */
  line: number;
  title: string;
  detail: string;
  scene: Scene;
  vars?: VarItem[];
  output?: string;
}

export interface LessonInput {
  default: string;
  hint: string;
  multiline?: boolean;
  /** Preset scenarios cannot be edited, but still show their data. */
  preset?: boolean;
}

export interface LessonMeta {
  id: string;
  title: string;
  level: Level;
  group: string;
  blurb: string;
  problem: string;
  time: string;
  space: string;
  pattern: string;
  input: LessonInput;
  points: string[];
  pitfall: string;
}

export interface Lesson extends LessonMeta {
  code: string[];
  run: (input: string) => TraceStep[];
}

export interface LevelInfo {
  label: Level;
  short: string;
  accent: string;
  count: number;
}
