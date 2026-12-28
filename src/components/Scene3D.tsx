import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { Orbit, RotateCcw } from "lucide-react";
import type { ArrayScene, GridScene, NetworkScene, Scene, Tone } from "../types";
import { skinFor, type Skin } from "../lib/skins";

/* ------------------------------------------------------------------ */
/*  Tiny helpers                                                       */
/* ------------------------------------------------------------------ */

const st = (obj: Record<string, string | number>) => obj as CSSProperties;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const unicodeMinus = (s: string) => s.replace(/-/g, "\u2212");

function labelOf(v: string | number): string {
  if (typeof v === "number") return Number.isFinite(v) ? unicodeMinus(String(v)) : v > 0 ? "∞" : "−∞";
  return unicodeMinus(v);
}

const TONE_LABEL: Record<Tone, string> = {
  idle: "Ready",
  muted: "Out of play",
  active: "Current",
  compare: "Comparing",
  good: "Done / chosen",
  bad: "Discarded / conflict",
  found: "Answer / found",
  special: "Waiting / frontier",
  path: "Path / window",
  source: "Source",
};
const TONE_ORDER: Tone[] = ["active", "compare", "found", "good", "special", "path", "source", "bad", "muted"];

function tonesInScene(scene: Scene): Tone[] {
  const found = new Set<Tone>();
  if (scene.kind === "array") {
    scene.cells.forEach((c) => found.add(c.tone));
    scene.pointers?.forEach((p) => found.add(p.tone ?? "compare"));
  } else if (scene.kind === "grid") {
    scene.cells.forEach((c) => found.add(c.tone));
    scene.pointers?.forEach((p) => found.add(p.tone ?? "compare"));
  } else {
    scene.nodes.forEach((n) => found.add(n.tone ?? "idle"));
    scene.edges.forEach((e) => found.add(e.tone ?? "idle"));
  }
  const useful = [...found].filter((t) => t !== "idle" && t !== "muted");
  const list: Tone[] = useful.length ? useful : [...found].filter((t) => t === "idle");
  return TONE_ORDER.filter((t) => list.includes(t)).slice(0, 4);
}

function originForScene(scene: Scene | null): string {
  if (!scene) return "58%";
  if (scene.kind === "array") return "61%";
  if (scene.kind === "grid") return scene.rows >= 7 ? "50%" : "53%";
  const maxZ = scene.nodes.reduce((m, n) => Math.max(m, n.z ?? 0), 0);
  return `${57 + Math.min(7, (maxZ / 86) * 2.6)}%`;
}

function kindMeta(scene: Scene | null): string {
  if (!scene) return "VISUALIZER";
  if (scene.kind === "array") return `ARRAY · ${scene.cells.length} CELL${scene.cells.length === 1 ? "" : "S"}`;
  if (scene.kind === "grid") return `GRID · ${scene.rows} × ${scene.cols}`;
  return `NETWORK · ${scene.nodes.length} NODE${scene.nodes.length === 1 ? "" : "S"}`;
}

/* ------------------------------------------------------------------ */
/*  Primitives                                                         */
/* ------------------------------------------------------------------ */

function Cuboid(props: {
  x: number;
  y: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  tone?: Tone;
  className?: string;
  i?: number;
}) {
  const { x, y, z = 0, w, d, h, tone = "idle", className = "", i = 0 } = props;
  if (h <= 0.01) return null;
  return (
    <div className="cub-enter" style={st({ "--i": i })}>
      <div
        className={`cuboid ${className} tone-${tone}`}
        style={st({ "--x": `${x}px`, "--y": `${y}px`, "--z": `${z}px` })}
      >
        <div
          className="face top"
          style={{ width: `${w}px`, height: `${d}px`, marginLeft: `${-w / 2}px`, marginTop: `${-d / 2}px`, transform: `translate3d(0px, 0px, ${h}px)` }}
        />
        <div
          className="face front"
          style={{ width: `${w}px`, height: `${h}px`, marginLeft: `${-w / 2}px`, marginTop: `${-h / 2}px`, transform: `translate3d(0px, ${d / 2}px, ${h / 2}px) rotateX(-90deg)` }}
        />
        <div
          className="face right"
          style={{ width: `${d}px`, height: `${h}px`, marginLeft: `${-d / 2}px`, marginTop: `${-h / 2}px`, transform: `translate3d(${w / 2}px, 0px, ${h / 2}px) rotateZ(-90deg) rotateX(-90deg)` }}
        />
        <div
          className="face left"
          style={{ width: `${d}px`, height: `${h}px`, marginLeft: `${-d / 2}px`, marginTop: `${-h / 2}px`, transform: `translate3d(${-w / 2}px, 0px, ${h / 2}px) rotateZ(90deg) rotateX(-90deg)` }}
        />
      </div>
    </div>
  );
}

type BillboardProps = {
  x: number;
  y: number;
  z: number;
  className: string;
  tone?: Tone;
  children: React.ReactNode;
  title?: string;
  i?: number;
};

function Billboard({ x, y, z, className, tone = "idle", children, title, i = 0 }: BillboardProps) {
  return (
    <div
      className={`billboard ${className} tone-${tone}`}
      style={st({ "--x": `${x}px`, "--y": `${y}px`, "--z": `${z}px`, "--i": i })}
      title={title}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Array scene                                                        */
/* ------------------------------------------------------------------ */

function ArrayView({ scene, skin }: { scene: ArrayScene; skin: Skin }) {
  const n = scene.cells.length;
  const pitch = n <= 1 ? 74 : Math.min(62, 600 / n);
  const w0 = Math.max(11, Math.min(42, pitch * 0.62));
  const d0 = Math.max(11, Math.min(38, pitch * 0.58));
  // Books are slim spines; everything else keeps the block footprint.
  const w = skin === "books" ? Math.min(w0, 22) : w0;
  const d = skin === "books" ? Math.min(d0, 30) : d0;
  const maxAbs = scene.cells.reduce((m, c) => (typeof c.value === "number" && Number.isFinite(c.value) ? Math.max(m, Math.abs(c.value)) : m), 0);
  const heights = scene.cells.map((c) => {
    const raw = c.h !== undefined ? c.h : typeof c.value === "number" ? (maxAbs > 0 ? Math.abs(c.value) / maxAbs : 0.4) : 0.5;
    return 14 + clamp(raw, 0.06, 1) * 124;
  });
  const xs = scene.cells.map((_, i) => (i - (n - 1) / 2) * pitch);
  const seen = new Map<number, number>();

  return (
    <>
      {scene.cells.map((c, i) => {
        const h = heights[i];
        const x = xs[i];
        const tone = c.tone;
        // Active cells physically lift off their stand so the eye tracks the comparison.
        const lift = tone === "active" || tone === "compare" || tone === "found" || tone === "good" ? 16 : 0;
        return (
          <div key={`spot-${i}`}>
            <div
              className="object-shadow"
              style={st({ width: `${w * 1.7}px`, height: `${d * 1.5}px`, "--x": `${x}px`, "--y": "0px", "--z": "0.3px" })}
            />
            <div
              className={`floor-halo tone-${tone}`}
              style={st({ width: `${w * 2.1}px`, height: `${d * 2.3}px`, "--x": `${x}px`, "--y": "0px", "--z": "0.8px" })}
            />
            <Cuboid x={x} y={0} z={0} w={w + 10} d={d + 10} h={5} tone="muted" className={`array-plinth skin-${skin}`} i={i} />
            <Cuboid x={x} y={0} z={5 + lift} w={w} d={d} h={h} tone={tone} className={`array-bar skin-${skin}`} i={i} />
            {labelOf(c.value) !== "" && (
              <Billboard x={x} y={0} z={h + 23 + 5 + lift} className="value-bill" tone={tone} title={String(c.value)} i={i}>
                <span className="pop-now" key={`${i}-${labelOf(c.value)}`}>
                  {labelOf(c.value)}
                </span>
              </Billboard>
            )}
            {!scene.hideFloor && !c.hideFloorKey && (
              <Billboard x={x} y={d / 2 + 12} z={2.5} className="floor-key" i={i}>
                <span>{c.key ?? i}</span>
              </Billboard>
            )}
          </div>
        );
      })}
      {scene.pointers?.map((p, k) => {
        if (p.index < 0 || p.index >= n) return null;
        const count = seen.get(p.index) ?? 0;
        seen.set(p.index, count + 1);
        const tone = p.tone ?? "compare";
        return (
          <Billboard
            key={`ptr-${p.label}-${k}`}
            x={xs[p.index]}
            y={d / 2 + 34 + count * 22}
            z={6}
            className="pointer-bill"
            tone={tone}
            title={p.label}
            i={n + k}
          >
            <span className="pop-now">{p.label}</span>
          </Billboard>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Grid scene                                                         */
/* ------------------------------------------------------------------ */

function GridView({ scene, skin }: { scene: GridScene; skin: Skin }) {
  const { rows, cols, cells } = scene;
  const pitch = cols <= 3 && rows <= 3 ? 92 : Math.max(24, Math.min(56, 496 / cols, 292 / rows));
  const tileW = pitch * 0.84;
  const xOf = (c: number) => (c - (cols - 1) / 2) * pitch;
  const yOf = (r: number) => (r - (rows - 1) / 2) * pitch;
  const seen = new Map<string, number>();

  return (
    <>
      {cells.map((cell, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const x = xOf(c);
        const y = yOf(r);
        const thickness = 8 + clamp(cell.h ?? 0, 0, 1) * 52;
        const label = labelOf(cell.value);
        return (
          <div key={`tile-${r}-${c}`}>
            <div
              className={`floor-halo tone-${cell.tone}`}
              style={st({ width: `${pitch * 1.25}px`, height: `${pitch * 1.25}px`, "--x": `${x}px`, "--y": `${y}px`, "--z": "0.2px" })}
            />
            <Cuboid x={x} y={y} z={0} w={tileW} d={tileW} h={thickness} tone={cell.tone} className={`grid-tile skin-${skin}`} i={i} />
            {label !== "" && cell.value !== undefined && cell.value !== null && (
              <Billboard
                x={x}
                y={y}
                z={thickness + 22}
                className={`grid-value ${label.length > 4 ? "small" : ""}`}
                tone={cell.tone}
                title={label}
                i={i}
              >
                <span className="pop-now" key={`${r}-${c}-${label}`}>
                  {label}
                </span>
              </Billboard>
            )}
          </div>
        );
      })}
      {pitch >= 33 &&
        scene.rowLabels?.map((lab, r) =>
          lab !== "" ? (
            <Billboard key={`rl-${r}`} x={xOf(-0.82)} y={yOf(r)} z={22} className="axis-bill" i={cells.length + r}>
              <span>{lab}</span>
            </Billboard>
          ) : null
        )}
      {pitch >= 33 &&
        scene.colLabels?.map((lab, c) =>
          lab !== "" ? (
            <Billboard key={`cl-${c}`} x={xOf(c)} y={yOf(-0.86)} z={22} className="axis-bill" i={cells.length + rows + c}>
              <span>{lab}</span>
            </Billboard>
          ) : null
        )}
      {scene.pointers?.map((p, k) => {
        if (p.r < 0 || p.r >= rows || p.c < 0 || p.c >= cols) return null;
        const key = `${p.r},${p.c}`;
        const count = seen.get(key) ?? 0;
        seen.set(key, count + 1);
        const thickness = 8 + clamp(cells[p.r * cols + p.c].h ?? 0, 0, 1) * 52;
        return (
          <Billboard
            key={`gp-${k}`}
            x={xOf(p.c)}
            y={yOf(p.r)}
            z={thickness + 50 + count * 21}
            className="pointer-bill grid-pointer"
            tone={p.tone ?? "compare"}
            i={cells.length + 12 + k}
          >
            <span className="pop-now">{p.label}</span>
          </Billboard>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Network scene                                                      */
/* ------------------------------------------------------------------ */

function NetworkView({ scene, skin }: { scene: NetworkScene; skin: Skin }) {
  const byId = new Map<string, (typeof scene.nodes)[number]>();
  for (const n of scene.nodes) byId.set(String(n.id), n);
  const NODE = 40;
  const NODE_H = 14;

  return (
    <>
      {scene.labels?.map((lab, i) => (
        <Billboard
          key={`sl-${i}`}
          x={lab.x}
          y={lab.y}
          z={lab.z ?? 0}
          className={lab.variant === "plain" ? "scene-tag-plain" : "scene-tag-bill"}
          tone={lab.tone ?? "idle"}
          i={i + 2}
        >
          <span>{lab.text}</span>
        </Billboard>
      ))}
      {scene.nodes.map((n, idx) => {
        const z0 = n.z ?? 0;
        const tone = n.tone ?? "idle";
        return (
          <div key={`node-${String(n.id)}`}>
            <div
              className={`floor-halo net-halo tone-${tone}`}
              style={st({ width: `${NODE * 1.9}px`, height: `${NODE * 1.9}px`, "--x": `${n.x}px`, "--y": `${n.y}px`, "--z": `${z0 + 0.7}px` })}
            />
            <Cuboid x={n.x} y={n.y} z={z0} w={NODE} d={NODE} h={NODE_H} tone={tone} className={`net-pedestal skin-${skin}`} i={idx} />
            <Billboard x={n.x} y={n.y} z={z0 + 48} className="net-badge" tone={tone} i={idx}>
              <span className="net-label">{n.label}</span>
              {n.tag && <span className="net-tag">{n.tag}</span>}
            </Billboard>
          </div>
        );
      })}
      {scene.edges.map((e, i) => {
        const a = byId.get(String(e.from));
        const b = byId.get(String(e.to));
        if (!a || !b) return null;
        const zA = (a.z ?? 0) + 7;
        const zB = (b.z ?? 0) + 7;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = zB - zA;
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len < 1) return null;
        const theta = (Math.atan2(dy, dx) * 180) / Math.PI;
        const phi = (-Math.asin(clamp(dz / len, -1, 1)) * 180) / Math.PI;
        const tone = e.tone ?? "idle";
        const wLabel = e.label ?? (e.weight !== undefined ? String(e.weight) : undefined);
        const midZ = (zA + zB) / 2 + 24;
        return (
          <div key={`edge-${i}`}>
            <div
              className={`net-edge tone-${tone}`}
              style={st({
                width: `${len}px`,
                transform: `translate3d(${a.x}px, ${a.y}px, ${zA}px) rotateZ(${theta}deg) rotateY(${phi}deg)`,
                "--i": Math.min(scene.nodes.length + i, 10),
              })}
            >
              <span className="edge-line" />
              {e.directed && <span className="net-edge-arrow" />}
            </div>
            {wLabel !== undefined && wLabel !== "" && (
              <Billboard
                x={(a.x + b.x) / 2}
                y={(a.y + b.y) / 2}
                z={midZ}
                className="edge-weight"
                tone={tone}
                i={scene.nodes.length + i}
              >
                <span className="pop-now">{wLabel}</span>
              </Billboard>
            )}
          </div>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Renderer root                                                      */
/* ------------------------------------------------------------------ */

export default function Scene3D({ scene, resetKey, pulseKey }: { scene: Scene | null; resetKey: string; pulseKey?: number }) {
  const skin: Skin = scene ? skinFor(resetKey, scene.kind) : "blocks";
  const shellRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const shellSize = useRef({ w: 720, h: 360 });
  const cam = useRef({ yaw: -20, tilt: 58 });
  const drag = useRef<{ x: number; y: number; yaw: number; tilt: number } | null>(null);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [autoRotate, setAutoRotate] = useState(!reduced);
  const autoRef = useRef(autoRotate);
  const [fit, setFit] = useState(1);

  useEffect(() => {
    autoRef.current = autoRotate;
  }, [autoRotate]);

  const applyCamera = (yaw: number, tilt: number) => {
    const el = shellRef.current;
    if (!el) return;
    el.style.setProperty("--yaw", `${yaw.toFixed(2)}deg`);
    el.style.setProperty("--iyaw", `${(-yaw).toFixed(2)}deg`);
    el.style.setProperty("--tilt", `${tilt.toFixed(2)}deg`);
    el.style.setProperty("--itilt", `${(-tilt).toFixed(2)}deg`);
  };

  useEffect(() => {
    cam.current.yaw = -20;
    cam.current.tilt = 58;
    applyCamera(-20, 58);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    let raf = 0;
    let last = "";
    const tick = (t: number) => {
      const driftY = autoRef.current ? Math.sin(t * 0.00028) * 4.6 : 0;
      const driftT = autoRef.current ? Math.sin(t * 0.00019 + 0.8) * 1.1 : 0;
      const yaw = cam.current.yaw + driftY;
      const tilt = cam.current.tilt + driftT;
      const sig = `${yaw.toFixed(2)}|${tilt.toFixed(2)}`;
      if (sig !== last) {
        last = sig;
        applyCamera(yaw, tilt);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      shellSize.current = { w: rect.width, h: rect.height };
      setFit(clamp(rect.width / 760, 0.58, 1.04));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const setSpot = (e: { clientX: number; clientY: number }) => {
    const el = shellRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    el.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
    el.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    setSpot(e);
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { x: e.clientX, y: e.clientY, yaw: cam.current.yaw, tilt: cam.current.tilt };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    setSpot(e);
    const d = drag.current;
    if (!d) return;
    cam.current.yaw = clamp(d.yaw + (e.clientX - d.x) * 0.32, -50, 50);
    cam.current.tilt = clamp(d.tilt - (e.clientY - d.y) * 0.26, 32, 76);
    applyCamera(cam.current.yaw, cam.current.tilt);
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const resetView = () => {
    cam.current.yaw = -20;
    cam.current.tilt = 58;
    applyCamera(-20, 58);
  };

  const legend = scene ? tonesInScene(scene) : [];
  const lf = 11.6 / Math.max(fit, 0.72);
  const origin = originForScene(scene);
  const worldFit = fit * (scene?.kind === "grid" ? 0.86 : scene?.kind === "network" && scene.nodes.length > 7 ? 0.9 : 1);

  return (
    <div
      className="scene-shell"
      ref={shellRef}
      style={st({
        "--lf": `${lf.toFixed(2)}px`,
        "--yaw": "-20deg",
        "--iyaw": "20deg",
        "--tilt": "58deg",
        "--itilt": "-58deg",
      })}
    >
      <div
        className="scene-view"
        ref={viewRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="img"
        aria-label={scene?.caption ?? "Interactive 3D algorithm scene. Drag to orbit."}
      >
        <div
          className="scene-world"
          style={st({ top: origin, "--ft": worldFit })}
        >
          <div className="floor-plane" />
          <div className="floor-glow" />
          <div className="floor-sweep" />
          {scene?.kind === "array" && <ArrayView scene={scene} skin={skin} />}
          {scene?.kind === "grid" && <GridView scene={scene} skin={skin} />}
          {scene?.kind === "network" && <NetworkView scene={scene} skin={skin} />}
        </div>
      </div>

      <div className="stage-aurora" aria-hidden="true">
        <i />
        <i />
      </div>
      <div className="scene-spot" aria-hidden="true" />
      {typeof pulseKey === "number" && <div key={pulseKey} className="step-flash" aria-hidden="true" />}

      <div className="scene-hud">
        <span className="live-dot" />
        <span className="hud-live">LIVE 3D</span>
        <span className="hud-meta">{kindMeta(scene)}</span>
        {scene?.caption && <span className="hud-caption">{scene.caption}</span>}
      </div>

      <div className="scene-tools">
        <button
          type="button"
          className={`scene-tool ${autoRotate ? "is-on" : ""}`}
          onClick={() => setAutoRotate((v) => !v)}
          aria-pressed={autoRotate}
          title={autoRotate ? "Pause orbit drift" : "Play orbit drift"}
        >
          <Orbit size={15} strokeWidth={1.9} />
          <span>Orbit</span>
        </button>
        <button type="button" className="scene-tool" onClick={resetView} title="Reset camera">
          <RotateCcw size={15} strokeWidth={1.9} />
          <span>Reset view</span>
        </button>
      </div>

      {legend.length > 0 && (
        <div className="scene-legend">
          {legend.map((t) => (
            <span key={t} className="legend-item">
              <i className={`legend-dot tone-${t}`} />
              {TONE_LABEL[t]}
            </span>
          ))}
        </div>
      )}
      <span className="orbit-hint">drag to orbit</span>
    </div>
  );
}
