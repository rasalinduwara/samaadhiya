/**
 * Normalizes every SVG in public/artworks and writes catalog.json.
 *
 * - Strips hardcoded fill colors / inline styles from regions (fill-rule is kept).
 * - Ensures every region has a unique, deterministic `data-region-id`.
 * - Validates that every <path> region is closed (ends with Z).
 * - Validates region counts against the declared complexity tier.
 *
 * Run with: npx tsx scripts/normalizeSvgs.ts
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Tier = 'gentle' | 'balanced' | 'intricate' | 'deep-focus';

const TIER_RANGES: Record<Tier, [number, number]> = {
  gentle: [20, 50],
  balanced: [60, 150],
  intricate: [160, 350],
  'deep-focus': [400, 100000],
};
const TIER_ORDER: Tier[] = ['gentle', 'balanced', 'intricate', 'deep-focus'];
const TIERS = new Set<string>(TIER_ORDER);

interface CatalogEntry {
  id: string;
  title: string;
  tier: Tier;
  category: string;
  regionCount: number;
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
      let b = body.replace(/\sfill="[^"]*"/g, '').replace(/\sstyle="[^"]*"/g, '');
      let regionId = attr(b, 'data-region-id');
      if (!regionId || seen.has(regionId)) {
        regionId = `r_${String(counter).padStart(3, '0')}`;
        while (seen.has(regionId)) regionId = `${regionId}_x`;
        b = b.replace(/\sdata-region-id="[^"]*"/, '');
        b = ` data-region-id="${regionId}"${b}`;
      }
      seen.add(regionId);
      const group = attr(b, 'data-sym-group');
      if (group) groups.add(group);
      if (tag === 'path') {
        const d = attr(b, 'd') ?? '';
        if (!/z\s*$/i.test(d.trim())) errors.push(`${file}: region ${regionId} is not a closed path`);
      }
      return `<${tag}${b}/>`;
    });

    if (normalized !== original) writeFileSync(join(dir, file), normalized, 'utf8');

    const [min, max] = TIER_RANGES[tier] ?? [0, Infinity];
    if (seen.size < min || seen.size > max) {
      errors.push(`${file}: ${seen.size} regions is outside the ${tier} range (${min}-${max})`);
    }

    entries.push({
      id,
      title: unescapeAttr(attr(rootTag, 'data-title') ?? titleFromId(id)),
      tier,
      category: attr(rootTag, 'data-category') ?? 'minimalist',
      regionCount: seen.size,
      symGroupCount: groups.size,
      folds: Number(attr(rootTag, 'data-folds') ?? 0),
      file: `artworks/${file}`,
      order: Number(attr(rootTag, 'data-order') ?? 999),
    });
  }

  if (errors.length) {
    console.error('SVG normalization failed:\n  ' + errors.join('\n  '));
    process.exit(1);
  }

  entries.sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || a.order - b.order);
  const catalog = {
    version: 1,
    generatedAt: new Date().toISOString().slice(0, 10),
    artworks: entries.map(({ order: _order, ...rest }) => rest),
  };
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log(`Normalized ${entries.length} artworks → public/artworks/catalog.json`);
}

main();
