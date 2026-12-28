import type { Lesson, Level } from "../types";
import { easyLessons } from "./easy";
import { medium1Lessons } from "./medium1";
import { medium2Lessons } from "./medium2";
import { advanced1Lessons } from "./advanced1";
import { advanced2Lessons } from "./advanced2";
import { advanced3Lessons } from "./advanced3";
import { advanced4Lessons } from "./advanced4";
import { advanced5Lessons } from "./advanced5";

export interface CatalogLesson extends Lesson {
  codeId: string;
  order: number;
  levelNumber: number;
}

const raw: Lesson[] = [
  ...easyLessons,
  ...medium1Lessons,
  ...medium2Lessons,
  ...advanced1Lessons,
  ...advanced2Lessons,
  ...advanced3Lessons,
  ...advanced4Lessons.slice(0, 2),
  ...advanced5Lessons.slice(0, 1),
  ...advanced4Lessons.slice(2),
  ...advanced5Lessons.slice(1),
];

const SHORT: Record<Level, string> = { Easy: "E", Medium: "M", Advanced: "A" };

const counters: Record<Level, number> = { Easy: 0, Medium: 0, Advanced: 0 };
export const catalog: CatalogLesson[] = raw.map((lesson, order) => {
  const levelNumber = ++counters[lesson.level];
  return {
    ...lesson,
    order,
    levelNumber,
    codeId: `${SHORT[lesson.level]}${String(levelNumber).padStart(2, "0")}`,
  };
});

export interface LevelGroup {
  level: Level;
  short: string;
  accent: string;
  lessons: CatalogLesson[];
}

export const LEVELS: { level: Level; short: string; accent: string }[] = [
  { level: "Easy", short: "E", accent: "#c8f56a" },
  { level: "Medium", short: "M", accent: "#ffb05a" },
  { level: "Advanced", short: "A", accent: "#8ab8ff" },
];

export const groups: LevelGroup[] = LEVELS.map((l) => ({
  ...l,
  lessons: catalog.filter((x) => x.level === l.level),
}));

export const totalLessons = catalog.length;

export function findLesson(id: string): CatalogLesson {
  return catalog.find((l) => l.id === id) ?? catalog.find((l) => l.id === "sorting") ?? catalog[0];
}

export function lessonByCode(code: string): CatalogLesson | undefined {
  return catalog.find((l) => l.codeId === code);
}
