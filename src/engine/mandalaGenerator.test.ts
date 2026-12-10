import { describe, expect, it } from 'vitest';
import { generateCustomMandala, type GeneratorParams } from './mandalaGenerator';

describe('mandalaGenerator', () => {
  it('generates strictly closed sequential region paths in viewBox 0 0 1000 1000', () => {
    const res = generateCustomMandala({ symmetry: 8, detail: 2, motif: 'lotus', seed: 42 });
    expect(res.svg).toContain('viewBox="0 0 1000 1000"');
    expect(res.regionCount).toBeGreaterThan(30);
    expect(res.symGroupCount).toBeGreaterThan(3);

    const paths = [...res.svg.matchAll(/<path\s+[^>]*d="([^"]+)"[^>]*\/>/g)];
    expect(paths.length).toBe(res.regionCount);
    for (const m of paths) {
      expect(m[1]!.trim().endsWith('Z')).toBe(true);
    }
    expect(res.svg).toContain('id="region-001"');
    expect(res.svg).toContain(`data-region-id="region-${String(res.regionCount).padStart(3, '0')}"`);
  });

  it('is deterministic for identical parameters and distinct across seeds', () => {
    const base: GeneratorParams = { symmetry: 12, detail: 3, motif: 'geometric', seed: 7 };
    const a = generateCustomMandala(base);
    const b = generateCustomMandala(base);
    const c = generateCustomMandala({ ...base, seed: 8 });
    expect(a.svg).toBe(b.svg);
    expect(a.svg).not.toBe(c.svg);
  });

  it('scales region count monotonically with detail level', () => {
    const gentle = generateCustomMandala({ symmetry: 8, detail: 1, motif: 'heritage', seed: 10 });
    const deep = generateCustomMandala({ symmetry: 16, detail: 4, motif: 'heritage', seed: 10 });
    expect(deep.regionCount).toBeGreaterThan(gentle.regionCount * 3);
  });
});
