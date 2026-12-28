import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ArrowDown, ArrowUp, Check, CornerDownLeft, Menu, Search, X } from "lucide-react";
import type { CatalogLesson, LevelGroup } from "../data";
import { catalog, findLesson, totalLessons } from "../data";

/* ------------------------------------------------------------------ */
/*  Brand                                                              */
/* ------------------------------------------------------------------ */

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" width="34" height="34" fill="none">
        <polygon points="18,2.5 32.5,10 18,17.5 3.5,10" fill="currentColor" opacity="0.96" />
        <polygon points="3.5,10 18,17.5 18,33.5 3.5,26" fill="currentColor" opacity="0.62" />
        <polygon points="32.5,10 32.5,26 18,33.5 18,17.5" fill="currentColor" opacity="0.32" />
        <polygon points="18,2.5 32.5,10 32.5,26 18,33.5 3.5,26 3.5,10" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Sidebar                                                            */
/* ------------------------------------------------------------------ */

interface SidebarProps {
  groups: LevelGroup[];
  activeId: string;
  visited: Set<string>;
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}

export function Sidebar({ groups, activeId, visited, open, onClose, onSelect }: SidebarProps) {
  const [query, setQuery] = useState("");
  const total = groups.reduce((n, g) => n + g.lessons.length, 0);
  const explored = [...visited].filter((id) => catalog.some((l) => l.id === id)).length;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        lessons: g.lessons.filter(
          (l) =>
            l.title.toLowerCase().includes(q) ||
            l.group.toLowerCase().includes(q) ||
            l.problem.toLowerCase().includes(q) ||
            l.codeId.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.lessons.length > 0);
  }, [groups, query]);
  const pct = total ? Math.min(100, (explored / total) * 100) : 0;
  const noResults = query.trim() !== "" && filtered.length === 0;

  return (
    <aside className={`sidebar ${open ? "is-open" : ""}`} aria-label="Curriculum">
      <div className="side-head">
        <div className="brand">
          <BrandMark />
          <div className="brand-copy">
            <div className="brand-name">
              dsa<b>3d</b>
            </div>
            <div className="brand-sub">DSA, in depth</div>
          </div>
        </div>
        <button type="button" className="icon-btn side-close" onClick={onClose} aria-label="Close curriculum">
          <X size={18} />
        </button>
      </div>

      <div className="side-progress">
        <div className="progress-top">
          <span className="eyebrow">Your progress</span>
          <span className="progress-num">
            <b>{explored}</b>
            <span>/ {total} explored</span>
          </span>
        </div>
        <div className="progress-bar">
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="progress-note">
          {explored === 0 ? "Pick any topic. Every lesson plays instantly." : explored >= total ? "Every topic explored. Now go teach it to someone." : "Keep going — each lesson is one visual idea."}
        </p>
      </div>

      <div className="side-search">
        <Search size={14} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter the curriculum"
          aria-label="Filter the curriculum"
          spellCheck={false}
        />
        {query && (
          <button type="button" className="side-search-clear" onClick={() => setQuery("")} aria-label="Clear filter">
            <X size={13} />
          </button>
        )}
      </div>

      <nav className="side-scroll" aria-label="Lessons">
        {filtered.map((g, gi) => {
          const base = filtered.slice(0, gi).reduce((n, x) => n + x.lessons.length, 0);
          return (
          <div key={g.level} className="topic-group">
            <div className={`topic-group-head lvl-${g.level.toLowerCase()}`}>
              <span className="level-dot" />
              <span className="level-name">{g.level}</span>
              <span className="group-count">{g.lessons.length}</span>
            </div>
            {g.lessons.map((l, idx) => {
              const active = l.id === activeId;
              const seen = visited.has(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  className={`topic-row ${active ? "is-active" : ""} ${seen ? "is-seen" : ""}`}
                  onClick={() => onSelect(l.id)}
                  aria-current={active ? "page" : undefined}
                  title={`${l.title} — ${l.problem}`}
                  style={{ "--i": base + idx } as CSSProperties}
                >
                  <span className="topic-num">{l.codeId}</span>
                  <span className="topic-name">{l.title}</span>
                  {seen && !active && <Check size={13} className="topic-check" />}
                </button>
              );
            })}
          </div>
          );
        })}
        {noResults && (
          <div className="side-empty">
            <b>No topic matches “{query.trim()}”.</b>
            <span>Try “graph”, “tree”, “DP”, “prime” or a lesson code like M07.</span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                onSelect("sorting");
              }}
            >
              Jump to Sorting →
            </button>
          </div>
        )}
      </nav>

      <div className="side-foot">
        <span>
          <kbd>Space</kbd> play / pause
        </span>
        <span>
          <kbd>←</kbd>
          <kbd>→</kbd> step
        </span>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/*  Top bar                                                            */
/* ------------------------------------------------------------------ */

export function Topbar({
  lesson,
  explored,
  onMenu,
  onSearch,
}: {
  lesson: CatalogLesson;
  explored: number;
  onMenu: () => void;
  onSearch: () => void;
}) {
  return (
    <header className="topbar">
      <button type="button" className="icon-btn menu-btn" onClick={onMenu} aria-label="Open curriculum">
        <Menu size={19} />
      </button>
      <span className="topbar-brand" aria-hidden="true">
        dsa<b>3d</b>
      </span>
      <div className="crumb">
        <span className="crumb-root">Visual Lab</span>
        <span className="crumb-sep">/</span>
        <span className={`crumb-cur lvl-${lesson.level.toLowerCase()}`}>{lesson.group}</span>
        <span className="crumb-here">{lesson.title}</span>
      </div>
      <div className="topbar-right">
        <button type="button" className="search-trigger" onClick={onSearch} aria-label="Search lessons">
          <Search size={15} />
          <span className="search-label">Search {totalLessons} visual lessons</span>
          <kbd>⌘K</kbd>
        </button>
        <span className="top-explored" title="Lessons you have opened">
          <b>{explored}</b>
          <span>/ {totalLessons}</span>
        </span>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/*  Command palette                                                    */
/* ------------------------------------------------------------------ */

const FEATURED = ["sorting", "binary-search", "dfs", "dijkstra", "knapsack", "segment-tree", "lca", "digit-dp"];

function matches(l: CatalogLesson, q: string): boolean {
  const hay = `${l.title} ${l.group} ${l.problem} ${l.blurb} ${l.codeId} ${l.level} ${l.pattern}`.toLowerCase();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((w) => hay.includes(w));
}

export function CommandPalette({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setIndex(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) {
      const featured = FEATURED.map((id) => catalog.find((l) => l.id === id)).filter(Boolean) as CatalogLesson[];
      return (featured.length ? featured : catalog.slice(0, 8));
    }
    const list = catalog.filter((l) => matches(l, q));
    return list
      .sort((a, b) => {
        const at = a.title.toLowerCase();
        const bt = b.title.toLowerCase();
        const aStarts = at.startsWith(q.toLowerCase()) ? 0 : 1;
        const bStarts = bt.startsWith(q.toLowerCase()) ? 0 : 1;
        return aStarts - bStarts || a.order - b.order;
      })
      .slice(0, 12);
  }, [query]);

  const safeIndex = Math.min(index, Math.max(0, results.length - 1));

  useEffect(() => {
    if (index >= results.length) setIndex(Math.max(0, results.length - 1));
  }, [results.length, index]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(".palette-row.is-active");
    el?.scrollIntoView({ block: "nearest" });
  }, [safeIndex, open]);

  if (!open) return null;

  const choose = (id: string) => {
    onSelect(id);
    onClose();
  };
  const q = query.trim();
  const title = q ? `${results.length} result${results.length === 1 ? "" : "s"}` : "Featured routes";

  return (
    <div
      className="palette-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search visual lessons">
        <div className="palette-input-row">
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (results[safeIndex]) choose(results[safeIndex].id);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Search 54 lessons — try “tree”, “dp”, “shortest path”…"
            aria-label="Search lessons"
            spellCheck={false}
          />
          <button type="button" className="palette-esc" onClick={onClose} aria-label="Close search">
            <X size={15} />
          </button>
        </div>
        <div className="palette-list" ref={listRef}>
          <div className="palette-group-label">{title}</div>
          {results.map((l, i) => (
            <button
              key={l.id}
              type="button"
              className={`palette-row ${i === safeIndex ? "is-active" : ""}`}
              onMouseEnter={() => setIndex(i)}
              onClick={() => choose(l.id)}
              style={{ "--i": i } as CSSProperties}
            >
              <span className="palette-code">{l.codeId}</span>
              <span className="palette-main">
                <span className="palette-title">{l.title}</span>
                <span className="palette-prob">{l.problem}</span>
              </span>
              <span className={`palette-meta lvl-${l.level.toLowerCase()}`}>{l.level}</span>
            </button>
          ))}
          {results.length === 0 && (
            <div className="palette-empty">
              <b>No lessons match “{query.trim()}”.</b>
              <span>Search words from the topic name, problem or pattern — e.g. “sliding”, “topological” or “digit DP”.</span>
              <button type="button" onClick={() => setQuery("")}>
                Clear search
              </button>
            </div>
          )}
        </div>
        <div className="palette-foot">
          <span>
            <kbd>
              <ArrowUp size={11} />
            </kbd>
            <kbd>
              <ArrowDown size={11} />
            </kbd>
            navigate
          </span>
          <span>
            <kbd>
              <CornerDownLeft size={11} />
            </kbd>
            open lesson
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
        </div>
      </div>
    </div>
  );
}

export function useInitialLessonId(): string {
  const fromHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, ""));
  return fromHash && catalog.some((l) => l.id === fromHash) ? fromHash : findLesson("sorting").id;
}
