import { describe, expect, it } from 'vitest';
import { StrokeSmoother, isDot, smoothStroke } from './smoothing';

describe('smoothing', () => {
  it('first push produces a dot segment', () => {
    const s = new StrokeSmoother(0.4);
    const seg = s.push({ x: 5, y: 5 });
    expect(seg && isDot(seg)).toBe(true);
  });

  it('segments are continuous (each starts where the previous ended)', () => {
    const pts = Array.from({ length: 30 }, (_, i) => ({ x: i * 4, y: Math.sin(i / 3) * 20 }));
    const segs = smoothStroke(pts, 0.4).filter((s) => !isDot(s));
    for (let i = 1; i < segs.length; i++) {
      expect(segs[i]!.from.x).toBeCloseTo(segs[i - 1]!.to.x, 9);
      expect(segs[i]!.from.y).toBeCloseTo(segs[i - 1]!.to.y, 9);
    }
  });

  it('stroke ends exactly at the final raw point', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 10 },
      { x: 30, y: 30 },
    ];
    const segs = smoothStroke(pts, 0.5);
    const last = segs[segs.length - 1]!;
    expect(last.to).toEqual({ x: 30, y: 30 });
  });

  it('zero damping follows the pointer', () => {
    const s = new StrokeSmoother(0);
    s.push({ x: 0, y: 0 });
    const seg = s.push({ x: 10, y: 0 })!;
    expect(seg.to).toEqual({ x: 5, y: 0 });
  });

  it('a single tap produces only a dot', () => {
    const segs = smoothStroke([{ x: 3, y: 4 }]);
    expect(segs).toHaveLength(1);
    expect(isDot(segs[0]!)).toBe(true);
  });
});
