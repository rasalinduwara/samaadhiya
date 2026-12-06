/**
 * Normalizes every SVG in public/artworks and writes catalog.json.
 *
 * - Strips hardcoded fill colors / inline styles from regions (fill-rule is kept).
 * - Ensures every fillable region is a strictly closed <path> ending with Z.
 * - Ensures every region has a unique sequential id="region-001" and data-region-id="region-001".
 * - Validates region counts against the declared complexity tier.
 * - Writes public/artworks/catalog.json with top-level World Collections metadata.
 *
 * Run with: npx tsx scripts/normalizeSvgs.ts
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORLD_COLLECTIONS } from './worldCollections.ts';

type Tier = 'gentle' | 'balanced' | 'intricate' | 'deep-focus';
type ComplexityTierLabel = 'Gentle' | 'Balanced' | 'Intricate' | 'Deep Focus';

const TIER_RANGES: Record<Tier, [number, number]> = {
  gentle: [20, 50],
  balanced: [60, 150],
  intricate: [160, 350],
  'deep-focus': [400, 100000],
};
const TIER_LABELS: Record<Tier, ComplexityTierLabel> = {
  gentle: 'Gentle',
  balanced: 'Balanced',
  intricate: 'Intricate',
  'deep-focus': 'Deep Focus',
};
const TIER_ORDER: Tier[] = ['gentle', 'balanced', 'intricate', 'deep-focus'];
const TIERS = new Set<string>(TIER_ORDER);

interface CatalogEntry {
  id: string;
  title: string;
  collectionId: string;
  complexityTier: ComplexityTierLabel;
  symmetryAxes: number;
  regionCount: number;
  svgPath: string;
  tier: Tier;
  category: string;
  symGroupCount: number;
  folds: number;
  file: string;
}

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return m?.[1];
}

function unescapeAttr(s: string): string {
  return s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

function titleFromId(id: string): string {
  return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = join(here, '..', 'public', 'artworks');
  const files = readdirSync(dir).filter((f) => f.endsWith('.svg'));
  const entries: (CatalogEntry & { order: number })[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const id = file.replace(/\.svg$/, '');
    const original = readFileSync(join(dir, file), 'utf8');
    const rootTag = /<svg\b[^>]*>/.exec(original)?.[0];
    if (!rootTag) {
      errors.push(`${file}: missing <svg> root`);
      continue;
    }
    const tier = (attr(rootTag, 'data-tier') ?? 'balanced') as Tier;
    if (!TIERS.has(tier)) errors.push(`${file}: unknown tier "${tier}"`);

    const seen = new Set<string>();
    const groups = new Set<string>();
    let counter = 0;

    const normalized = original.replace(/<(path|circle|ellipse|polygon|rect)\b([^>]*?)\/>/g, (whole, tag: string, body: string) => {
      if (!/data-region-id=|data-fillable=/.test(body) && tag !== 'path') return whole;
      counter++;
      if (tag !== 'path') {
        errors.push(`${file}: fillable element #${counter} is <${tag}> instead of closed <path>`);
      }
      let b = body.replace(/\sfill="[^"]*"/g, '').replace(/\sstyle="[^"]*"/g, '');
      const expectedId = `region-${String(counter).padStart(3, '0')}`;
      b = b.replace(/\sid="[^"]*"/g, '').replace(/\sdata-region-id="[^"]*"/g, '');
      b = ` id="${expectedId}" data-region-id="${expectedId}"${b}`;
      seen.add(expectedId);
      const group = attr(b, 'data-sym-group');
      if (group) groups.add(group);
      if (tag === 'path') {
        const d = attr(b, 'd') ?? '';
        if (!/z\s*$/i.test(d.trim())) errors.push(`${file}: region ${expectedId} is not a closed path`);
      }
      return `<${tag}${b}/>`;
    });

    if (normalized !== original) writeFileSync(join(dir, file), normalized, 'utf8');

    const [min, max] = TIER_RANGES[tier] ?? [0, Infinity];
    if (seen.size < min || seen.size > max) {
      errors.push(`${file}: ${seen.size} regions is outside the ${tier} range (${min}-${max})`);
    }

    const folds = Number(attr(rootTag, 'data-folds') ?? 8);
    const collectionId = attr(rootTag, 'data-collection') ?? 'sri-lanka';

    entries.push({
      id,
      title: unescapeAttr(attr(rootTag, 'data-title') ?? titleFromId(id)),
      collectionId,
      complexityTier: TIER_LABELS[tier],
      symmetryAxes: folds,
      regionCount: seen.size,
      svgPath: `/artworks/${file}`,
      tier,
      category: attr(rootTag, 'data-category') ?? 'minimalist',
      symGroupCount: groups.size,
      folds,
      file: `artworks/${file}`,
      order: Number(attr(rootTag, 'data-order') ?? 999),
    });
  }

  if (errors.length) {
    console.error('SVG normalization failed:\n  ' + errors.join('\n  '));
    process.exit(1);
  }

  entries.sort((a, b) => a.order - b.order || TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  const catalog = {
    version: 2,
    generatedAt: new Date().toISOString().slice(0, 10),
    collections: WORLD_COLLECTIONS,
    artworks: entries.map(({ order: _order, ...rest }) => rest),
  };
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log(`Normalized ${entries.length} artworks across ${WORLD_COLLECTIONS.length} World Collections → public/artworks/catalog.json`);
}

main();
