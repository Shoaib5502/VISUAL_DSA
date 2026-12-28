import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Check, Copy, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import Scene3D from "./components/Scene3D";
import CodePanel from "./components/CodePanel";
import { CommandPalette, Sidebar, Topbar, useInitialLessonId } from "./components/Chrome";
import { catalog, findLesson, groups, totalLessons } from "./data";
import type { CatalogLesson } from "./data";
import type { Lesson, TraceStep } from "./types";

const STORAGE_KEY = "dsa3d-visited-v1";
const SPEEDS = [0.5, 1, 2, 4];
const BASE_DELAY = 820;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Adds `is-in` to every `.reveal` descendant as it scrolls into view. */
function useReveal<T extends HTMLElement>(dep: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>(".reveal"));
    if (!els.length) return;
    if (typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [dep]);
  return ref;
}

function loadVisited(): Set<string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) return new Set(parsed.filter((x): x is string => typeof x === "string"));
  } catch {
    /* private mode or corrupt storage — start clean */
  }
  return new Set<string>();
}

/* ------------------------------------------------------------------ */
/*  Small UI pieces                                                    */
/* ------------------------------------------------------------------ */

function TraceError({ message }: { message: string }) {
  return (
    <div className="trace-error" role="alert">
      <span className="error-mark">!</span>
      <b>Couldn’t build that trace</b>
      <p>{message}</p>
      <span className="trace-error-hint">Check the input format hint, then press “Run trace” again.</span>
    </div>
  );
}

function InputCard({
  lesson,
  draft,
  onDraft,
  onRun,
  onDefault,
}: {
  lesson: CatalogLesson;
  draft: string;
  onDraft: (v: string) => void;
  onRun: () => void;
  onDefault: () => void;
}) {
  const preset = !!lesson.input.preset;
  return (
    <article className="io-card input-card">
      <div className="io-head">
        <span className="eyebrow">Input</span>
        <span className={`io-chip ${preset ? "is-preset" : ""}`}>{preset ? "preset scenario" : "editable"}</span>
      </div>
      {preset ? (
        <pre className="input-area is-preset" tabIndex={0}>
          {lesson.input.default}
        </pre>
      ) : (
        <textarea
          className="input-area"
          value={draft}
          onChange={(e) => onDraft(e.target.value)}
          rows={lesson.input.multiline ? 4 : 3}
          spellCheck={false}
          aria-label="Lesson input"
        />
      )}
      <p className="io-hint">{lesson.input.hint}</p>
      {!preset && (
        <div className="io-actions">
          <button type="button" className="run-btn" onClick={onRun}>
            <Play size={13} fill="currentColor" strokeWidth={0} />
            Run trace
          </button>
          <button type="button" className="ghost-btn" onClick={onDefault} title="Restore the example input">
            <RotateCcw size={13} />
            Default
          </button>
        </div>
      )}
    </article>
  );
}

function OutputCard({ output, error }: { output: string | null; error: string | null }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setCopied(false);
  }, [output]);
  const copy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <article className={`io-card output-card ${error ? "has-error" : ""}`}>
      <div className="io-head">
        <span className="eyebrow">Output</span>
        <div className="output-head-right">
          <span className="io-chip">return value</span>
          {output && !error && (
            <button type="button" className="copy-btn mini" onClick={copy} title="Copy output">
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          )}
        </div>
      </div>
      <div key={error ? "error" : output ?? "empty"} className={`output-value ${output && !error ? "has-output" : ""}`}>
        {error ? "—" : output ?? "—"}
      </div>
      <div className="output-foot">
        <span className={`output-pip ${error ? "is-error" : output ? "is-live" : ""}`} />
        {error
          ? "The trace could not be built. Output stays empty."
          : output
            ? "The latest value returned by the algorithm."
            : "Nothing has been returned yet. Keep playing, or scrub forward."}
      </div>
    </article>
  );
}

function LessonNotes({ lesson }: { lesson: CatalogLesson }) {
  return (
    <section className="notes-section" aria-label="Lesson notes">
      <div className="notes-head reveal" style={{ "--i": 0 } as CSSProperties}>
        <div>
          <span className="eyebrow">Lesson notes</span>
          <h2>Read the idea. Then read the code.</h2>
        </div>
        <span className="notes-meta">
          {lesson.codeId} · {lesson.group}
        </span>
      </div>
      <div className="notes-grid">
        <article className="note-card reveal" style={{ "--i": 1 } as CSSProperties}>
          <span className="note-num">01</span>
          <h3>Why it works</h3>
          <ul className="note-list">
            {lesson.points.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </article>
        <article className="note-card pitfall-card reveal" style={{ "--i": 2 } as CSSProperties}>
          <span className="note-num">02</span>
          <h3>Where people trip</h3>
          <p>{lesson.pitfall}</p>
        </article>
        <article className="note-card reveal" style={{ "--i": 3 } as CSSProperties}>
          <span className="note-num">03</span>
          <h3>How to read the stage</h3>
          <ul className="note-list reading-list">
            <li>
              <span className="read-dot tone-active" /> The bright bar, tile or badge is what the highlighted code line is touching now.
            </li>
            <li>
              <span className="read-dot tone-compare" /> Amber is a comparison or candidate. Blue is the current path or window.
            </li>
            <li>
              <span className="read-dot tone-bad" /> Dimmed and rose elements are discarded, blocked or already handled.
            </li>
            <li>
              <span className="read-dot tone-found" /> Teal and cyan are settled answers. Drag the stage to orbit, and use the camera tools top-right.
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  App                                                                */
/* ------------------------------------------------------------------ */

export default function App() {
  const initialId = useInitialLessonId();
  const initial = findLesson(initialId);
  const [activeId, setActiveId] = useState(initial.id);
  const [draft, setDraft] = useState(initial.input.default);
  const [applied, setApplied] = useState(initial.input.default);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [visited, setVisited] = useState<Set<string>>(loadVisited);

  const lesson = findLesson(activeId);
  const preset = !!lesson.input.preset;
  const contentRef = useReveal<HTMLDivElement>(lesson.id);

  const trace = useMemo<{ steps: TraceStep[]; error: string | null }>(() => {
    try {
      const steps = lesson.run(applied);
      if (!Array.isArray(steps) || steps.length === 0) {
        throw new Error("The lesson returned no steps for this input.");
      }
      return { steps, error: null };
    } catch (err) {
      return { steps: [], error: err instanceof Error ? err.message : String(err) };
    }
  }, [lesson, applied]);

  const steps = trace.steps;
  const total = steps.length;
  const safeIndex = total ? clamp(stepIndex, 0, total - 1) : 0;
  const step = total ? steps[safeIndex] : null;

  const output = useMemo(() => {
    for (let i = Math.min(safeIndex, total - 1); i >= 0; i--) {
      const value = steps[i]?.output;
      if (value !== undefined) return value;
    }
    return null;
  }, [steps, safeIndex, total]);

  const explored = useMemo(() => [...visited].filter((id) => catalog.some((l) => l.id === id)).length, [visited]);

  /* reset timeline whenever the lesson or applied input changes */
  useEffect(() => {
    setStepIndex(0);
    setPlaying(trace.error === null && trace.steps.length > 1);
  }, [lesson.id, applied, trace]);

  /* record visits + document title */
  useEffect(() => {
    setVisited((prev) => {
      if (prev.has(lesson.id)) return prev;
      const next = new Set(prev);
      next.add(lesson.id);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
    document.title = `${lesson.title} · dsa3d`;
  }, [lesson.id, lesson.title]);

  /* auto-play timer */
  useEffect(() => {
    if (!playing || total < 2) return;
    if (safeIndex >= total - 1) {
      setPlaying(false);
      return;
    }
    const delay = Math.max(60, Math.round(BASE_DELAY / speed));
    const timer = window.setTimeout(() => {
      setStepIndex((i) => Math.min(total - 1, i + 1));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [playing, safeIndex, total, speed]);

  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const selectLesson = (id: string) => {
    setSidebarOpen(false);
    setPaletteOpen(false);
    if (id === activeRef.current) return;
    const next = findLesson(id);
    activeRef.current = next.id;
    setActiveId(next.id);
    setDraft(next.input.default);
    setApplied(next.input.default);
    setStepIndex(0);
    try {
      window.history.replaceState(null, "", `#${next.id}`);
    } catch {
      /* ignore */
    }
  };

  /* deep links: react to in-page hash changes (back/forward, pasted #lesson URLs) */
  useEffect(() => {
    const applyHash = () => {
      const id = decodeURIComponent(window.location.hash.replace(/^#\/?/, ""));
      if (!id || id === activeRef.current) return;
      const found = catalog.find((l) => l.id === id);
      if (found) selectLesson(found.id);
    };
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("popstate", applyHash);
    return () => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("popstate", applyHash);
    };
    // selectLesson is stable for the lifetime of the app because it only touches refs and setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runTrace = () => {
    if (preset) return;
    setApplied(draft);
    setStepIndex(0);
    if (trace.error === null && trace.steps.length > 1) setPlaying(true);
  };

  const restoreDefault = () => {
    if (preset) return;
    setDraft(lesson.input.default);
    setApplied(lesson.input.default);
    setStepIndex(0);
  };

  const togglePlay = () => {
    if (!step || total < 2) return;
    if (safeIndex >= total - 1) {
      setStepIndex(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };

  const goStep = (delta: number) => {
    if (!step) return;
    setPlaying(false);
    setStepIndex((i) => clamp(i + delta, 0, total - 1));
  };

  const restart = () => {
    if (!step) return;
    setStepIndex(0);
    setPlaying(total > 1);
  };

  /* keyboard shortcuts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setSidebarOpen(false);
        return;
      }
      if (paletteOpen) return;
      if (e.key === " " && !target?.closest("button, a")) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goStep(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goStep(-1);
      } else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) {
        if (!target?.closest("button, a")) restart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const disabled = !step || total < 2 || !!trace.error;
  const progressPct = total > 1 ? (safeIndex / (total - 1)) * 100 : 0;
  const RING_C = 157.08;
  const ringOffset = RING_C * (1 - progressPct / 100);
  const lvlClass = `lvl-${lesson.level.toLowerCase()}`;
  const presetName = preset ? "preset" : "editable";

  return (
    <div className="app-shell">
      <div className="ambient" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <Sidebar
        groups={groups}
        activeId={activeId}
        visited={visited}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelect={selectLesson}
      />
      {sidebarOpen && <div className="sidebar-backdrop" role="presentation" onClick={() => setSidebarOpen(false)} />}

      <div className="main-col">
        <Topbar lesson={lesson} explored={explored} onMenu={() => setSidebarOpen(true)} onSearch={() => setPaletteOpen(true)} />

        <main className="content lesson-enter" key={lesson.id} ref={contentRef}>
          <section className="hero" aria-labelledby="lesson-title">
            <div className="hero-copy stagger">
              <div className="hero-eyebrow" style={{ "--i": 0 } as CSSProperties}>
                <span className={`lvl-chip ${lvlClass}`}>{lesson.level}</span>
                <span className="hero-eyebrow-text">
                  {lesson.group} <i>·</i> lesson {lesson.codeId} <i>·</i> {presetName} input
                </span>
              </div>
              <h1 id="lesson-title" style={{ "--i": 1 } as CSSProperties}>
                {lesson.title}
              </h1>
              <p className="hero-blurb" style={{ "--i": 2 } as CSSProperties}>
                {lesson.blurb}
              </p>
              <p className="hero-problem" style={{ "--i": 3 } as CSSProperties}>
                <span>Problem</span>
                {lesson.problem}
              </p>
            </div>
            <div className="hero-stats stagger" aria-label="Complexity and pattern">
              <div className="stat" style={{ "--i": 4 } as CSSProperties}>
                <span className="stat-label">Time</span>
                <b>{lesson.time}</b>
              </div>
              <div className="stat" style={{ "--i": 5 } as CSSProperties}>
                <span className="stat-label">Space</span>
                <b>{lesson.space}</b>
              </div>
              <div className="stat stat-wide" style={{ "--i": 6 } as CSSProperties}>
                <span className="stat-label">Pattern</span>
                <b>{lesson.pattern}</b>
              </div>
            </div>
          </section>

          <section className="lab" aria-label="Interactive lesson workspace">
            <div className="lab-left">
              <section className="scene-card reveal" style={{ "--i": 0 } as CSSProperties}>
                <div className="scene-stage">
                  {trace.error ? <TraceError message={trace.error} /> : step ? <Scene3D scene={step.scene} resetKey={lesson.id} pulseKey={safeIndex} /> : <TraceError message="No scene is available." />}
                </div>

                <div className="now-bar" aria-live="polite">
                  {trace.error || !step ? (
                    <>
                      <span className="line-badge mono">L—</span>
                      <div className="now-copy">
                        <div className="now-title">Waiting for a valid input</div>
                        <p className="now-detail">The 3D stage, code highlight and timers wake up as soon as the trace builds successfully.</p>
                      </div>
                      <span className="now-count mono">00 / 00</span>
                    </>
                  ) : (
                    <>
                      <span className="line-badge mono" key={`line-${step.line}`}>
                        L{step.line}
                      </span>
                      <div className="now-copy">
                        <div className="now-title" key={`title-${safeIndex}`}>
                          {step.title}
                        </div>
                        <p className="now-detail" key={`detail-${safeIndex}`}>
                          {step.detail}
                        </p>
                      </div>
                      <span className="now-count mono" key={`count-${safeIndex}`}>
                        {String(safeIndex + 1).padStart(2, "0")} <em>/ {String(total).padStart(2, "0")}</em>
                      </span>
                    </>
                  )}
                </div>

                <div className="controls">
                  <div className="scrub-wrap">
                    <input
                      className="scrub"
                      type="range"
                      min={0}
                      max={Math.max(0, total - 1)}
                      step={1}
                      value={safeIndex}
                      disabled={!total || !!trace.error}
                      onChange={(e) => {
                        setPlaying(false);
                        setStepIndex(Number(e.target.value));
                      }}
                      style={{ "--pct": `${progressPct}%` } as CSSProperties}
                      aria-label="Scrub through trace steps"
                    />
                  </div>
                  <div className="control-row">
                    <button type="button" className="ctrl-btn" onClick={() => goStep(-1)} disabled={disabled || safeIndex === 0} title="Previous step (←)" aria-label="Previous step">
                      <SkipBack size={16} />
                    </button>
                    <div className="play-wrap">
                      <svg className="play-ring" viewBox="0 0 58 58" width="58" height="58" aria-hidden="true">
                        <circle className="ring-bg" cx="29" cy="29" r="25" />
                        <circle
                          className="ring-fg"
                          cx="29"
                          cy="29"
                          r="25"
                          style={{ strokeDashoffset: ringOffset } as CSSProperties}
                        />
                      </svg>
                      <button
                        type="button"
                        className={`play-btn ${playing ? "is-playing" : ""}`}
                        onClick={togglePlay}
                        disabled={disabled}
                        title={playing ? "Pause (Space)" : safeIndex >= total - 1 ? "Replay (Space)" : "Play (Space)"}
                        aria-label={playing ? "Pause trace" : "Play trace"}
                      >
                        {playing ? <Pause size={18} fill="currentColor" strokeWidth={0} /> : <Play size={18} fill="currentColor" strokeWidth={0} />}
                      </button>
                    </div>
                    <button type="button" className="ctrl-btn" onClick={() => goStep(1)} disabled={disabled || safeIndex >= total - 1} title="Next step (→)" aria-label="Next step">
                      <SkipForward size={16} />
                    </button>
                    <button type="button" className="ctrl-btn ghost" onClick={restart} disabled={disabled || safeIndex === 0} title="Restart from step 1 (R)" aria-label="Restart trace">
                      <RotateCcw size={15} />
                    </button>
                    <div className="control-spacer" />
                    <div className="speed-group" role="group" aria-label="Playback speed">
                      {SPEEDS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`speed-btn ${speed === s ? "is-active" : ""}`}
                          onClick={() => setSpeed(s)}
                          aria-pressed={speed === s}
                          title={`${s}× playback speed`}
                        >
                          {s}×
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <div className="io-row reveal" style={{ "--i": 1 } as CSSProperties}>
                <InputCard lesson={lesson} draft={draft} onDraft={setDraft} onRun={runTrace} onDefault={restoreDefault} />
                <OutputCard output={output} error={trace.error} />
              </div>
            </div>

            <CodePanel
              lesson={lesson}
              activeLine={trace.error ? null : step?.line ?? null}
              vars={step?.vars}
              className="reveal"
              style={{ "--i": 1 } as CSSProperties}
            />
          </section>

          <LessonNotes lesson={lesson} />

          <footer className="app-footer">
            <span>
              <b>dsa3d</b> · learn algorithms in three dimensions
            </span>
            <span>
              {totalLessons} visual lessons <i>·</i> <kbd>Space</kbd> play/pause <i>·</i> <kbd>←</kbd>
              <kbd>→</kbd> step <i>·</i> <kbd>⌘K</kbd> search
            </span>
          </footer>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onSelect={selectLesson} />
    </div>
  );
}

/* keep the type import intentional for editors that hide unused type imports */
export type { Lesson };
