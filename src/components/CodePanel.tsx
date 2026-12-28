import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import type { Lesson, VarItem } from "../types";

const KEYWORDS = new Set([
  "def",
  "return",
  "for",
  "while",
  "if",
  "elif",
  "else",
  "in",
  "not",
  "and",
  "or",
  "break",
  "continue",
  "None",
  "True",
  "False",
  "inf",
  "import",
  "from",
  "as",
  "class",
  "nonlocal",
  "lambda",
  "pass",
  "is",
  "with",
  "yield",
]);

const BUILTINS = new Set([
  "range",
  "len",
  "max",
  "min",
  "sum",
  "sorted",
  "reversed",
  "print",
  "set",
  "list",
  "dict",
  "int",
  "str",
  "abs",
  "deque",
  "isqrt",
  "float",
  "enumerate",
  "bin",
  "lru_cache",
  "Node",
  "TrieNode",
]);

const TOKEN_RE =
  /(#.*$|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:def|return|for|while|if|elif|else|in|not|and|or|break|continue|None|True|False|inf|import|from|as|class|nonlocal|lambda|pass|is|with|yield)\b|\b(?:range|len|max|min|sum|sorted|reversed|print|set|list|dict|int|str|abs|deque|isqrt|float|enumerate|bin|lru_cache|Node|TrieNode)\b|\b\d+(?:\.\d+)?\b)/g;

function highlightLine(text: string): ReactNode[] {
  const pieces = text.split(TOKEN_RE);
  return pieces.map((piece, i) => {
    if (!piece) return null;
    let cls = "";
    if (piece.startsWith("#")) cls = "tok-com";
    else if (piece.startsWith('"') || piece.startsWith("'")) cls = "tok-str";
    else if (KEYWORDS.has(piece)) cls = "tok-kw";
    else if (BUILTINS.has(piece)) cls = "tok-fn";
    else if (/^\d/.test(piece)) cls = "tok-num";
    return (
      <span key={i} className={cls}>
        {piece}
      </span>
    );
  });
}

export default function CodePanel({
  lesson,
  activeLine,
  vars,
  className = "",
  style,
}: {
  lesson: Lesson;
  activeLine: number | null;
  vars?: VarItem[];
  className?: string;
  style?: CSSProperties;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [lesson.id]);

  useEffect(() => {
    const box = scrollRef.current;
    if (!box || activeLine === null) return;
    const el = box.querySelector<HTMLElement>(".code-line.is-active");
    if (!el) return;
    const target = el.offsetTop - box.clientHeight * 0.34;
    box.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }, [activeLine, lesson.id]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lesson.code.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const lineList = vars && vars.length ? vars.slice(0, 6) : [];

  return (
    <aside className={`code-card ${className}`} style={style} aria-label="Code trace and live state">
      <div className="code-head">
        <div className="code-head-left">
          <span className="code-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="code-label">source</span>
          <span className="code-lang">python-like</span>
        </div>
        <button type="button" className="copy-btn" onClick={copy} title="Copy code">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>

      <div className="code-scroll" ref={scrollRef} tabIndex={0} aria-label={`Source code for ${lesson.title}`}>
        <div className="code-lines">
          {lesson.code.map((line, i) => {
            const isActive = activeLine === i + 1;
            return (
              <div
                key={i}
                className={`code-line ${isActive ? "is-active" : ""}`}
                data-line={i + 1}
                style={{ "--i": i } as CSSProperties}
              >
                <span className="ln" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <code className="src">{line ? highlightLine(line) : " "}</code>
                {isActive && <span className="run-pip" aria-hidden="true" />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="watch-panel">
        <div className="watch-head">
          <span className="eyebrow">Watch</span>
          <span className="watch-sub">live state at the current line</span>
        </div>
        {lineList.length > 0 ? (
          <div className="watch-grid">
            {lineList.map((v) => (
              <div key={`${v.label}-${String(v.value)}`} className={`watch-item tone-${v.tone ?? "neutral"}`}>
                <span className="watch-label">{v.label}</span>
                <span className="watch-value">{String(v.value)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="watch-empty">Step forward and the variables touched by this line will appear here.</div>
        )}
      </div>
    </aside>
  );
}
