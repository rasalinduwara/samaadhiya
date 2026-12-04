import { describe, expect, it } from 'vitest';
import { applyTransform, buildTransforms, getSymmetricPoints } from './symmetry';

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('symmetry', () => {
  const c = { x: 100, y: 100 };

  it('creates N transforms, or 2N with mirroring', () => {
    expect(buildTransforms(8, false)).toHaveLength(8);
    expect(buildTransforms(12, true)).toHaveLength(24);
  });

  it('first transform is identity', () => {
    const p = applyTransform(buildTransforms(6, false)[0]!, { x: 130, y: 90 }, c);
    close(p.x, 130);
    close(p.y, 90);
  });

  it('rotates by 90° with 4 folds', () => {
    const pts = getSymmetricPoints({ x: 110, y: 100 }, c, 4, false);
    close(pts[1]!.x, 100);
    close(pts[1]!.y, 110);
    close(pts[2]!.x, 90);
    close(pts[2]!.y, 100);
  });

  it('keeps every copy at the same distance from center', () => {
    const p = { x: 137, y: 64 };
    const r = Math.hypot(p.x - c.x, p.y - c.y);
    for (const q of getSymmetricPoints(p, c, 24, true)) close(Math.hypot(q.x - c.x, q.y - c.y), r);
  });

  it('mirror copy reflects across the horizontal axis before rotation', () => {
    const pts = getSymmetricPoints({ x: 120, y: 90 }, c, 6, true);
    close(pts[1]!.x, 120);
    close(pts[1]!.y, 110);
  });
});
