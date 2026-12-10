/**
 * Pure, browser-safe parametric SVG mandala generator for Samaadhiya.
 *
 * Generates guaranteed-closed, fillable <path data-region-id="region-NNN" data-sym-group="...">
 * SVG mandalas in viewBox="0 0 1000 1000" so users can create one-of-a-kind
 * mandalas in real time and color or export them immediately.
 */

export type GeneratorMotif = 'lotus' | 'geometric' | 'celestial' | 'heritage' | 'minimal';
export type GeneratorSymmetry = 6 | 8 | 10 | 12 | 16 | 24;
export type GeneratorDetail = 1 | 2 | 3 | 4;

export interface GeneratorParams {
  symmetry: GeneratorSymmetry;
  detail: GeneratorDetail;
  motif: GeneratorMotif;
  seed: number;
}

export interface GeneratedMandala {
  svg: string;
  regionCount: number;
  symGroupCount: number;
  params: GeneratorParams;
}

export const SYMMETRY_CHOICES: readonly GeneratorSymmetry[] = [6, 8, 10, 12, 16, 24];

export const DETAIL_LABELS: Record<GeneratorDetail, string> = {
  1: 'Gentle',
  2: 'Balanced',
  3: 'Intricate',
  4: 'Deep Focus',
};

export const MOTIF_LABELS: Record<GeneratorMotif, string> = {
  lotus: 'Lotus & Botanical',
  geometric: 'Sacred Geometry',
  celestial: 'Celestial',
  heritage: 'Temple Heritage',
  minimal: 'Minimalist',
};

const C = 500;
const R_MAX = 478;
const TOP = -Math.PI / 2;

type Rng = () => number;
type RingMotif = 'petals' | 'scallops' | 'spikes' | 'diamonds' | 'lenses' | 'beads' | 'arches' | 'sectors' | 'band';

interface RegionItem {
  d: string;
  group: string;
  evenOdd?: boolean;
}

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fx = (n: number): string => String(Math.round(n * 100) / 100);
const P = (r: number, a: number): string => `${fx(C + r * Math.cos(a))} ${fx(C + r * Math.sin(a))}`;

function circlePath(cx: number, cy: number, r: number): string {
  const x0 = fx(cx - r);
  const y0 = fx(cy);
  const r2 = fx(r * 2);
  const rs = fx(r);
  return `M ${x0} ${y0} a ${rs} ${rs} 0 1 0 ${r2} 0 a ${rs} ${rs} 0 1 0 -${r2} 0 Z`;
}

function annulusPath(r0: number, r1: number): string {
  return `${circlePath(C, C, r1)} ${circlePath(C, C, r0)}`;
}

function annularSector(r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return (
    `M ${P(r1, a0)} A ${fx(r1)} ${fx(r1)} 0 ${large} 1 ${P(r1, a1)} ` +
    `L ${P(r0, a1)} A ${fx(r0)} ${fx(r0)} 0 ${large} 0 ${P(r0, a0)} Z`
  );
}

function petalPath(r0: number, r1: number, a: number, w: number, style: 'lotus' | 'lens' | 'round'): string {
  const dr = r1 - r0;
  const f = style === 'round' ? 1.05 : style === 'lens' ? 0.65 : 0.85;
  const c1 = style === 'round' ? 0.42 : 0.35;
  const c2 = style === 'round' ? 0.98 : 0.72;
  const base = style === 'lens' ? w * 0.25 : w * 0.65;
  return (
    `M ${P(r0, a - base)} ` +
    `C ${P(r0 + dr * c1, a - w * f)} ${P(r0 + dr * c2, a - w * f * 0.72)} ${P(r1, a)} ` +
    `C ${P(r0 + dr * c2, a + w * f * 0.72)} ${P(r0 + dr * c1, a + w * f)} ${P(r0, a + base)} ` +
    `A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - base)} Z`
  );
}

function scallopPath(r0: number, r1: number, a0: number, a1: number): string {
  const rc = (r1 + 1 - 0.25 * r0) / 0.75;
  return `M ${P(r0, a0)} C ${P(rc, a0)} ${P(rc, a1)} ${P(r0, a1)} A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a0)} Z`;
}

function spikePath(r0: number, r1: number, a: number, w: number): string {
  return `M ${P(r0, a - w)} L ${P(r1, a)} L ${P(r0, a + w)} A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w)} Z`;
}

function diamondPath(r0: number, r1: number, a: number, w: number): string {
  const rm = (r0 + r1) / 2;
  return `M ${P(r0, a)} L ${P(rm, a - w)} L ${P(r1, a)} L ${P(rm, a + w)} Z`;
}

function archPath(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  return (
    `M ${P(r0, a - w)} L ${P(r0 + dr * 0.56, a - w)} ` +
    `Q ${P(r0 + dr * 0.9, a - w * 0.45)} ${P(r1, a)} ` +
    `Q ${P(r0 + dr * 0.9, a + w * 0.45)} ${P(r0 + dr * 0.56, a + w)} ` +
    `L ${P(r0, a + w)} A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w)} Z`
  );
}

const MOTIF_POOLS: Record<GeneratorMotif, readonly RingMotif[]> = {
  lotus: ['petals', 'scallops', 'petals', 'beads', 'lenses'],
  geometric: ['diamonds', 'spikes', 'lenses', 'sectors', 'arches'],
  celestial: ['spikes', 'beads', 'diamonds', 'scallops', 'lenses'],
  heritage: ['petals', 'arches', 'scallops', 'beads', 'band'],
  minimal: ['sectors', 'band', 'petals', 'scallops', 'beads'],
};

const DETAIL_RINGS: Record<GeneratorDetail, { rings: number; density: number }> = {
  1: { rings: 2, density: 0.15 },
  2: { rings: 4, density: 0.4 },
  3: { rings: 5, density: 0.65 },
  4: { rings: 7, density: 0.85 },
};

export function generateCustomMandala(params: GeneratorParams): GeneratedMandala {
  const { symmetry: folds, detail, motif, seed } = params;
  const rng = mulberry32((seed * 2654435761) ^ (folds * 31) ^ (detail * 97) ^ motif.charCodeAt(0));
  const { rings: ringCount, density } = DETAIL_RINGS[detail];
  const pool = MOTIF_POOLS[motif];

  const regions: RegionItem[] = [];
  const add = (d: string, group: string, evenOdd = false) => regions.push({ d, group, evenOdd });
  const addBead = (r: number, a: number, radius: number, group: string) => {
    if (radius < 2.2) return;
    add(circlePath(C + r * Math.cos(a), C + r * Math.sin(a), radius), group);
  };

  // Center medallion
  const rc = detail === 1 ? 105 : detail === 2 ? 84 : detail === 3 ? 72 : 62;
  add(circlePath(C, C, rc * 0.36), 'center_core');
  const centerFolds = Math.max(6, folds >= 16 ? Math.floor(folds / 2) : folds);
  const cStep = (2 * Math.PI) / centerFolds;
  for (let k = 0; k < centerFolds; k++) {
    const a0 = TOP + k * cStep;
    const a1 = TOP + (k + 1) * cStep;
    add(annularSector(rc * 0.36, rc, a0, a1), 'center_bg');
  }
  for (let k = 0; k < centerFolds; k++) {
    const a = TOP + k * cStep;
    const w = (cStep / 2) * 0.84;
    if (motif === 'geometric' || motif === 'celestial') {
      add(spikePath(rc * 0.36, rc, a, w * 0.72), 'center_motif');
    } else {
      add(petalPath(rc * 0.36, rc, a, w, motif === 'minimal' ? 'round' : 'lotus'), 'center_motif');
    }
  }

  // Choose ring motifs with no two identical consecutive rings
  const chosen: RingMotif[] = [];
  for (let i = 0; i < ringCount; i++) {
    let pick = pool[Math.floor(rng() * pool.length)]!;
    if (i > 0 && pick === chosen[i - 1]) {
      pick = pool[(pool.indexOf(pick) + 1) % pool.length]!;
    }
    chosen.push(pick);
  }

  const weights = chosen.map((m) => (m === 'band' ? 0.35 : m === 'beads' ? 0.55 : 1));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let rCursor = rc;

  for (let ringIdx = 0; ringIdx < chosen.length; ringIdx++) {
    const kind = chosen[ringIdx]!;
    const dr = ((R_MAX - rc) * weights[ringIdx]!) / totalWeight;
    const r0 = rCursor;
    const r1 = ringIdx === chosen.length - 1 ? R_MAX : rCursor + dr;
    rCursor = r1;

    const ringFolds = ringIdx === 0 && folds >= 24 ? 12 : folds;
    const step = (2 * Math.PI) / ringFolds;
    const offset = ringIdx % 2 === 1 ? step / 2 : 0;
    const ang = (k: number, shift = 0) => TOP + offset + (k + shift) * step;
    const g = (name: string) => `ring${ringIdx + 1}_${name}`;

    if (kind === 'band') {
      add(annulusPath(r0, r1), g('band'), true);
      continue;
    }

    // Background sectors ensure zero unfillable gaps
    const bgSplit = density > 0.5 && kind === 'petals';
    const parts = bgSplit ? 2 : 1;
    for (let i = 0; i < ringFolds * parts; i++) {
      add(annularSector(r0, r1, ang(i / parts), ang((i + 1) / parts)), g(bgSplit ? (i % 2 ? 'bgB' : 'bgA') : 'bg'));
    }

    if (kind === 'sectors') {
      if (density > 0.45) {
        const rm = (r0 + r1) / 2;
        for (let k = 0; k < ringFolds; k++) {
          add(annularSector(rm, r1, ang(k, 0.5), ang(k + 1, 0.5)), g('outerSector'));
        }
      }
    } else if (kind === 'petals') {
      const style = motif === 'geometric' ? 'lens' : motif === 'minimal' ? 'round' : 'lotus';
      const w = (step / 2) * 0.88;
      if (bgSplit) {
        for (let k = 0; k < ringFolds; k++) {
          add(petalPath(r0, r1 - dr * 0.14, ang(k, 0.5), w * 0.78, style), g('backPetal'));
        }
      }
      for (let k = 0; k < ringFolds; k++) {
        add(petalPath(r0, r1, ang(k), w, style), g('petal'));
      }
      if (rng() < density) {
        for (let k = 0; k < ringFolds; k++) {
          add(petalPath(r0 + dr * 0.12, r1 - dr * 0.3, ang(k), w * 0.46, 'lotus'), g('innerPetal'));
        }
      }
    } else if (kind === 'scallops') {
      for (let k = 0; k < ringFolds; k++) {
        add(scallopPath(r0, r1, ang(k, -0.5), ang(k, 0.5)), g('scallop'));
      }
      if (rng() < density) {
        const rm = r0 + dr * 0.52;
        const rr = Math.min(dr * 0.14, rm * Math.sin(step / 2) * 0.32);
        for (let k = 0; k < ringFolds; k++) addBead(rm, ang(k), rr, g('dot'));
      }
    } else if (kind === 'spikes') {
      const w = (step / 2) * 0.82;
      for (let k = 0; k < ringFolds; k++) add(spikePath(r0, r1, ang(k), w), g('spike'));
      if (rng() < density) {
        for (let k = 0; k < ringFolds; k++) add(spikePath(r0, r0 + dr * 0.56, ang(k), w * 0.48), g('innerSpike'));
      }
    } else if (kind === 'diamonds') {
      const w = (step / 2) * 0.86;
      for (let k = 0; k < ringFolds; k++) add(diamondPath(r0, r1, ang(k), w), g('diamond'));
      if (rng() < density) {
        for (let k = 0; k < ringFolds; k++) {
          add(diamondPath(r0 + dr * 0.2, r1 - dr * 0.2, ang(k), w * 0.48), g('innerDiamond'));
        }
      }
    } else if (kind === 'lenses') {
      const w = (step / 2) * 0.85;
      for (let k = 0; k < ringFolds; k++) add(petalPath(r0, r1, ang(k), w, 'lens'), g('lens'));
      if (rng() < density) {
        const rm = r0 + dr * 0.5;
        const rr = Math.min(dr * 0.12, rm * Math.sin(step / 2) * 0.24);
        for (let k = 0; k < ringFolds; k++) addBead(rm, ang(k, 0.5), rr, g('bead'));
      }
    } else if (kind === 'arches') {
      const w = (step / 2) * 0.88;
      for (let k = 0; k < ringFolds; k++) add(archPath(r0, r1, ang(k), w), g('arch'));
      if (rng() < density) {
        for (let k = 0; k < ringFolds; k++) add(archPath(r0, r1 - dr * 0.26, ang(k), w * 0.54), g('innerArch'));
      }
    } else if (kind === 'beads') {
      const rm = (r0 + r1) / 2;
      const rr = Math.min(dr * 0.34, rm * Math.sin(step / 2) * 0.64);
      for (let k = 0; k < ringFolds; k++) addBead(rm, ang(k), rr, g('bead'));
    }
  }

  const groupSet = new Set<string>();
  const pathMarkup = regions
    .map((reg, idx) => {
      const id = `region-${String(idx + 1).padStart(3, '0')}`;
      groupSet.add(reg.group);
      const rule = reg.evenOdd ? ' fill-rule="evenodd"' : '';
      return `<path id="${id}" data-region-id="${id}" data-sym-group="${reg.group}"${rule} d="${reg.d}"/>`;
    })
    .join('\n');

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" data-custom="true">\n` +
    `<g class="mandala-regions">\n${pathMarkup}\n</g>\n</svg>`;

  return {
    svg,
    regionCount: regions.length,
    symGroupCount: groupSet.size,
    params,
  };
}
