import type { Point } from './symmetry';

/** A quadratic Bézier segment. A segment where from === ctrl === to represents a dot. */
export interface QuadSegment {
  from: Point;
  ctrl: Point;
  to: Point;
}

const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Damped midpoint quadratic smoothing.
 *
 * Each raw pointer sample pulls a damped "pen" position toward it; segments are drawn
 * from the previous midpoint to the new midpoint using the previous pen position as
 * the control point. This yields continuous, tangent-smooth strokes.
 *
 * damping: 0 = follows the pointer exactly, values near 1 = heavy smoothing.
 */
export class StrokeSmoother {
  private last: Point | null = null;
  private lastMid: Point | null = null;
  private readonly damping: number;

  constructor(damping = 0.4) {
    this.damping = Math.min(0.95, Math.max(0, damping));
  }

  push(raw: Point): QuadSegment | null {
    if (!this.last || !this.lastMid) {
      const p = { x: raw.x, y: raw.y };
      this.last = p;
      this.lastMid = p;
      return { from: p, ctrl: p, to: p };
    }
    const k = 1 - this.damping;
    const pen: Point = {
      x: this.last.x + (raw.x - this.last.x) * k,
      y: this.last.y + (raw.y - this.last.y) * k,
    };
    const m = mid(this.last, pen);
    const seg: QuadSegment = { from: this.lastMid, ctrl: this.last, to: m };
    this.last = pen;
    this.lastMid = m;
    return seg;
  }

  /** Finishes the stroke, closing the gap to the final raw point. */
  end(finalRaw?: Point): QuadSegment | null {
    if (!this.last || !this.lastMid) return null;
    const to = finalRaw ?? this.last;
    const seg: QuadSegment = { from: this.lastMid, ctrl: this.last, to };
    this.last = null;
    this.lastMid = null;
    if (seg.from.x === to.x && seg.from.y === to.y && seg.ctrl.x === to.x && seg.ctrl.y === to.y) return null;
    return seg;
  }
}

/** Converts a full list of raw points into smoothed segments (used for replay). */
export function smoothStroke(points: readonly Point[], damping = 0.4): QuadSegment[] {
  const s = new StrokeSmoother(damping);
  const out: QuadSegment[] = [];
  for (const p of points) {
    const seg = s.push(p);
    if (seg) out.push(seg);
  }
  const last = points[points.length - 1];
  const tail = s.end(last);
  if (tail && points.length > 1) out.push(tail);
  return out;
}

export function isDot(seg: QuadSegment): boolean {
  return seg.from.x === seg.to.x && seg.from.y === seg.to.y && seg.ctrl.x === seg.to.x && seg.ctrl.y === seg.to.y;
}
