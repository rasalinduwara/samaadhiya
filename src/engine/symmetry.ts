export interface Point {
  x: number;
  y: number;
}

/** A rotation (optionally preceded by a reflection) around a center. */
export interface Transform2D {
  cos: number;
  sin: number;
  mirror: boolean;
}

/**
 * Builds the set of radial transforms for N folds.
 * With mirroring, each fold also gets a reflected copy (negating dy before rotation),
 * producing 2N transforms in total.
 */
export function buildTransforms(folds: number, mirror: boolean): Transform2D[] {
  const n = Math.max(1, Math.floor(folds));
  const out: Transform2D[] = [];
  for (let k = 0; k < n; k++) {
    const theta = (2 * Math.PI * k) / n;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    out.push({ cos, sin, mirror: false });
    if (mirror) out.push({ cos, sin, mirror: true });
  }
  return out;
}

/** Applies a transform: x_k = cx + dx·cosθ − dy·sinθ, y_k = cy + dx·sinθ + dy·cosθ. */
export function applyTransform(t: Transform2D, p: Point, center: Point): Point {
  const dx = p.x - center.x;
  const dy = (t.mirror ? -1 : 1) * (p.y - center.y);
  return {
    x: center.x + dx * t.cos - dy * t.sin,
    y: center.y + dx * t.sin + dy * t.cos,
  };
}

export function getSymmetricPoints(p: Point, center: Point, folds: number, mirror: boolean): Point[] {
  return buildTransforms(folds, mirror).map((t) => applyTransform(t, p, center));
}
