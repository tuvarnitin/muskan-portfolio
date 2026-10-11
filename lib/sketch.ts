/** Pure drawing model + renderer. No React, no DOM globals except Canvas contexts passed in. */

export type ToolKind = "pencil" | "charcoal" | "eraser";

export interface SketchPoint {
  x: number; // logical coordinates (0..LOGICAL_W)
  y: number; // logical coordinates (0..LOGICAL_H)
  p: number; // pressure 0..1 (0.5 when the device reports none)
}

export interface Stroke {
  id: number;
  tool: ToolKind;
  color: string;
  width: number; // logical units
  opacity: number; // 0..1 (used by charcoal)
  points: SketchPoint[];
}

export const LOGICAL_W = 1000;
export const LOGICAL_H = 625;
export const PAPER_COLOR = "#FAF7F0";

/** Small deterministic PRNG so replaying a stroke always yields identical grain. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draw the part of `stroke` from point index `from` onward.
 * Segment i (between points[i-1] and points[i]) is drawn independently and deterministically,
 * so incremental drawing while the pointer moves matches a full replay exactly.
 */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, from = 0): void {
  const pts = stroke.points;
  if (pts.length === 0) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const start = Math.max(0, from);
  for (let i = start; i < pts.length; i++) {
    const b = pts[i];
    if (!b) continue;
    const a = i === 0 ? b : (pts[i - 1] ?? b);
    drawSegment(ctx, stroke, a, b, i);
  }
  ctx.restore();
}

function drawSegment(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  a: SketchPoint,
  b: SketchPoint,
  index: number,
): void {
  const pressure = (a.p + b.p) / 2;
  if (s.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#000";
    ctx.lineWidth = s.width;
    line(ctx, a, b);
    return;
  }
  ctx.globalCompositeOperation = "source-over";

  if (s.tool === "pencil") {
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = Math.max(0.6, s.width * (0.65 + 0.7 * pressure));
    line(ctx, a, b);
    return;
  }

  // Charcoal: scatter many tiny low-alpha specks along the segment for a soft, grainy edge.
  const rand = mulberry32(s.id * 9973 + index * 131);
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const radius = (s.width * (0.7 + 0.6 * pressure)) / 2;
  const spacing = Math.max(1.5, radius * 0.35);
  const steps = Math.max(1, Math.ceil(dist / spacing));
  ctx.fillStyle = s.color;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const cx = a.x + (b.x - a.x) * t;
    const cy = a.y + (b.y - a.y) * t;
    const specks = Math.max(3, Math.round(radius * 0.9));
    for (let j = 0; j < specks; j++) {
      const ang = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      ctx.globalAlpha = s.opacity * (0.1 + rand() * 0.28);
      const size = 0.5 + rand() * 1.4;
      ctx.fillRect(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, size, size);
    }
  }
}

function line(ctx: CanvasRenderingContext2D, a: SketchPoint, b: SketchPoint): void {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  // a zero-length segment still draws a round dot with lineCap = round
  ctx.lineTo(b.x + (a.x === b.x && a.y === b.y ? 0.01 : 0), b.y);
  ctx.stroke();
}

/** Replay an entire history onto a (transparent) context. Order matters for the eraser. */
export function renderAll(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[]): void {
  for (const s of strokes) drawStroke(ctx, s);
}

/* ---------- doodle stamps (generated as ordinary strokes, so undo/redo/export just work) ---------- */

export function doodlePoints(kind: "star" | "spiral" | "heart", cx: number, cy: number, size: number): SketchPoint[] {
  const pts: SketchPoint[] = [];
  const add = (x: number, y: number) => pts.push({ x, y, p: 0.5 });
  if (kind === "star") {
    const vertex = (i: number): [number, number] => {
      const ang = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      return [cx + Math.cos(ang) * size, cy + Math.sin(ang) * size];
    };
    for (let i = 0; i < 5; i++) {
      const [x0, y0] = vertex(i);
      const [x1, y1] = vertex(i + 1);
      for (let t = 0; t < 1; t += 0.1) add(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
    const [lx, ly] = vertex(5);
    add(lx, ly);
  } else if (kind === "spiral") {
    for (let t = 0; t < 4 * Math.PI; t += 0.15) {
      const r = (t / (4 * Math.PI)) * size;
      add(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
    }
  } else {
    for (let t = 0; t <= Math.PI * 2 + 0.05; t += 0.08) {
      const x = 16 * Math.sin(t) ** 3;
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      add(cx + (x * size) / 17, cy + (y * size) / 17);
    }
  }
  return pts;
}
