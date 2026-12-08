/**
 * Parametric SVG mandala generator for Samaadhiya.
 *
 * Composes concentric rings of mathematical motifs (lotus petals, scallops,
 * star spikes, diamonds, lenses, beads, segmented bands) into guaranteed-closed,
 * fillable SVG regions. Every region carries `data-region-id` and
 * `data-sym-group` so the studio can fill single regions or whole radial groups.
 *
 * Layering contract: each motif ring first lays down "background" sectors whose
 * radial boundaries run exactly along motif centerlines; the motifs are then
 * painted on top, hiding those boundaries. Every visible gap is therefore its
 * own closed, clickable region.
 *
 * Run with: npx tsx scripts/generateMandalas.ts
 */
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Tier = 'gentle' | 'balanced' | 'intricate' | 'deep-focus';
export type Category = 'botanical' | 'sacred-geometry' | 'celestial' | 'heritage-lanka' | 'minimalist';

type MotifKind =
  | 'sectors'
  | 'petals'
  | 'scallops'
  | 'spikes'
  | 'diamonds'
  | 'lenses'
  | 'beads'
  | 'band'
  | 'arches'
  | 'chevrons'
  | 'crescents'
  | 'teardrops'
  | 'sunbursts'
  | 'trellis'
  | 'crowns'
  | 'sakura'
  | 'zellige'
  | 'meander';

interface ArtworkSpec {
  id: string;
  title: string;
  tier: Tier;
  category: Category;
  collectionId?: string;
  fixedFolds?: number;
  minRegions?: number;
  signatureMotifs?: MotifKind[];
}

interface Region {
  kind: 'path' | 'circle';
  d?: string;
  cx?: number;
  cy?: number;
  r?: number;
  group: string;
  evenOdd?: boolean;
}

const C = 500;
const R_MAX = 482;
const TOP = -Math.PI / 2;

export const TIER_RANGES: Record<Tier, [number, number]> = {
  gentle: [20, 50],
  balanced: [60, 150],
  intricate: [160, 350],
  'deep-focus': [400, 900],
};

// ---------------------------------------------------------------------------
// Catalog of artworks (curated titles; geometry is procedurally generated)
// ---------------------------------------------------------------------------
export const ARTWORKS: ArtworkSpec[] = [
  // ---- World Collections (6 starter countries · 1 Gentle + 1 Intricate/Deep Focus each) ----
  {
    id: 'still-pond-nelum',
    title: 'Still Pond Nelum',
    tier: 'gentle',
    category: 'heritage-lanka',
    collectionId: 'sri-lanka',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['petals', 'scallops'],
  },
  {
    id: 'sandakada-pahana',
    title: 'Sandakada Pahana',
    tier: 'deep-focus',
    category: 'heritage-lanka',
    collectionId: 'sri-lanka',
    fixedFolds: 16,
    signatureMotifs: ['petals', 'arches', 'beads', 'scallops', 'crowns'],
  },
  {
    id: 'sakura-crest',
    title: 'Sakura Crest',
    tier: 'gentle',
    category: 'botanical',
    collectionId: 'japan',
    fixedFolds: 10,
    minRegions: 25,
    signatureMotifs: ['sakura', 'beads'],
  },
  {
    id: 'asanoha-star-lattice',
    title: 'Asanoha Star Lattice',
    tier: 'intricate',
    category: 'sacred-geometry',
    collectionId: 'japan',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['trellis', 'diamonds', 'chevrons', 'lenses'],
  },
  {
    id: 'courtyard-tile',
    title: 'Courtyard Tile',
    tier: 'gentle',
    category: 'sacred-geometry',
    collectionId: 'morocco',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['zellige', 'arches'],
  },
  {
    id: 'marrakech-zellige-star',
    title: 'Marrakech Zellige Star',
    tier: 'deep-focus',
    category: 'sacred-geometry',
    collectionId: 'morocco',
    fixedFolds: 16,
    signatureMotifs: ['zellige', 'trellis', 'arches', 'diamonds', 'beads'],
  },
  {
    id: 'morning-rangoli',
    title: 'Morning Rangoli',
    tier: 'gentle',
    category: 'botanical',
    collectionId: 'india',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['teardrops', 'petals'],
  },
  {
    id: 'sacred-kolam-weave',
    title: 'Sacred Kolam Weave',
    tier: 'intricate',
    category: 'sacred-geometry',
    collectionId: 'india',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['trellis', 'teardrops', 'crowns', 'beads'],
  },
  {
    id: 'talavera-bloom',
    title: 'Talavera Bloom',
    tier: 'gentle',
    category: 'botanical',
    collectionId: 'mexico',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['crowns', 'scallops'],
  },
  {
    id: 'puebla-ceramic-rosette',
    title: 'Puebla Ceramic Rosette',
    tier: 'intricate',
    category: 'botanical',
    collectionId: 'mexico',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['crowns', 'petals', 'arches', 'beads'],
  },
  {
    id: 'cycladic-sun',
    title: 'Cycladic Sun',
    tier: 'gentle',
    category: 'celestial',
    collectionId: 'greece',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['sunbursts', 'meander'],
  },
  {
    id: 'aegean-meander-ring',
    title: 'Aegean Meander Ring',
    tier: 'intricate',
    category: 'sacred-geometry',
    collectionId: 'greece',
    fixedFolds: 16,
    minRegions: 180,
    signatureMotifs: ['meander', 'sunbursts', 'chevrons', 'sectors'],
  },

  // ---- Expanded World Collections (6 additional artworks per country → 8 each across all 4 tiers) ----
  // Japan
  {
    id: 'seigaiha-wave',
    title: 'Seigaiha Wave',
    tier: 'gentle',
    category: 'minimalist',
    collectionId: 'japan',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['scallops', 'band'],
  },
  {
    id: 'kiku-chrysanthemum',
    title: 'Kiku Chrysanthemum',
    tier: 'balanced',
    category: 'botanical',
    collectionId: 'japan',
    fixedFolds: 12,
    signatureMotifs: ['sakura', 'petals', 'beads'],
  },
  {
    id: 'kyoto-lantern',
    title: 'Kyoto Lantern',
    tier: 'balanced',
    category: 'minimalist',
    collectionId: 'japan',
    fixedFolds: 8,
    signatureMotifs: ['arches', 'lenses', 'scallops'],
  },
  {
    id: 'kumiko-lattice',
    title: 'Kumiko Lattice',
    tier: 'intricate',
    category: 'sacred-geometry',
    collectionId: 'japan',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['trellis', 'chevrons', 'diamonds', 'lenses'],
  },
  {
    id: 'shoji-blossom-vault',
    title: 'Shoji Blossom Vault',
    tier: 'deep-focus',
    category: 'botanical',
    collectionId: 'japan',
    fixedFolds: 16,
    signatureMotifs: ['sakura', 'trellis', 'arches', 'beads', 'scallops'],
  },
  {
    id: 'imperial-mon-wheel',
    title: 'Imperial Mon Wheel',
    tier: 'deep-focus',
    category: 'sacred-geometry',
    collectionId: 'japan',
    fixedFolds: 16,
    signatureMotifs: ['sakura', 'petals', 'crowns', 'lenses', 'beads'],
  },

  // Morocco
  {
    id: 'riad-fountain',
    title: 'Riad Fountain',
    tier: 'gentle',
    category: 'minimalist',
    collectionId: 'morocco',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['arches', 'scallops'],
  },
  {
    id: 'fez-star-medallion',
    title: 'Fez Star Medallion',
    tier: 'balanced',
    category: 'sacred-geometry',
    collectionId: 'morocco',
    fixedFolds: 8,
    signatureMotifs: ['zellige', 'diamonds', 'beads'],
  },
  {
    id: 'atlas-archway',
    title: 'Atlas Archway',
    tier: 'balanced',
    category: 'sacred-geometry',
    collectionId: 'morocco',
    fixedFolds: 12,
    signatureMotifs: ['arches', 'chevrons', 'lenses'],
  },
  {
    id: 'casablanca-mosaic',
    title: 'Casablanca Mosaic',
    tier: 'intricate',
    category: 'sacred-geometry',
    collectionId: 'morocco',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['zellige', 'trellis', 'arches', 'diamonds'],
  },
  {
    id: 'chefchaouen-bloom',
    title: 'Chefchaouen Bloom',
    tier: 'intricate',
    category: 'botanical',
    collectionId: 'morocco',
    fixedFolds: 16,
    minRegions: 180,
    signatureMotifs: ['arches', 'petals', 'zellige', 'beads'],
  },
  {
    id: 'alhambra-star-vault',
    title: 'Alhambra Star Vault',
    tier: 'deep-focus',
    category: 'sacred-geometry',
    collectionId: 'morocco',
    fixedFolds: 16,
    signatureMotifs: ['zellige', 'trellis', 'chevrons', 'crowns', 'beads'],
  },

  // India
  {
    id: 'diya-lamp-ring',
    title: 'Diya Lamp Ring',
    tier: 'gentle',
    category: 'botanical',
    collectionId: 'india',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['teardrops', 'petals'],
  },
  {
    id: 'jaipur-jharokha',
    title: 'Jaipur Jharokha',
    tier: 'balanced',
    category: 'sacred-geometry',
    collectionId: 'india',
    fixedFolds: 10,
    signatureMotifs: ['arches', 'crowns', 'beads'],
  },
  {
    id: 'paisley-courtyard',
    title: 'Paisley Courtyard',
    tier: 'balanced',
    category: 'botanical',
    collectionId: 'india',
    fixedFolds: 8,
    signatureMotifs: ['teardrops', 'scallops', 'lenses'],
  },
  {
    id: 'temple-yantra-bloom',
    title: 'Temple Yantra Bloom',
    tier: 'intricate',
    category: 'sacred-geometry',
    collectionId: 'india',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['spikes', 'diamonds', 'lenses', 'petals'],
  },
  {
    id: 'varanasi-lotus-wheel',
    title: 'Varanasi Lotus Wheel',
    tier: 'deep-focus',
    category: 'botanical',
    collectionId: 'india',
    fixedFolds: 16,
    signatureMotifs: ['petals', 'teardrops', 'arches', 'crowns', 'beads'],
  },
  {
    id: 'madurai-kolam-sanctum',
    title: 'Madurai Kolam Sanctum',
    tier: 'deep-focus',
    category: 'sacred-geometry',
    collectionId: 'india',
    fixedFolds: 16,
    signatureMotifs: ['trellis', 'diamonds', 'teardrops', 'scallops', 'beads'],
  },

  // Mexico
  {
    id: 'cempasuchil-petal',
    title: 'Cempasúchil Petal',
    tier: 'gentle',
    category: 'botanical',
    collectionId: 'mexico',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['petals', 'scallops'],
  },
  {
    id: 'oaxaca-sun-tile',
    title: 'Oaxaca Sun Tile',
    tier: 'balanced',
    category: 'celestial',
    collectionId: 'mexico',
    fixedFolds: 10,
    signatureMotifs: ['sunbursts', 'crowns', 'beads'],
  },
  {
    id: 'papel-picado-ring',
    title: 'Papel Picado Ring',
    tier: 'balanced',
    category: 'sacred-geometry',
    collectionId: 'mexico',
    fixedFolds: 12,
    signatureMotifs: ['chevrons', 'diamonds', 'scallops'],
  },
  {
    id: 'guadalajara-glaze',
    title: 'Guadalajara Glaze',
    tier: 'intricate',
    category: 'botanical',
    collectionId: 'mexico',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['petals', 'arches', 'teardrops', 'beads'],
  },
  {
    id: 'aztec-solar-stone',
    title: 'Aztec Solar Stone',
    tier: 'deep-focus',
    category: 'celestial',
    collectionId: 'mexico',
    fixedFolds: 16,
    signatureMotifs: ['sunbursts', 'chevrons', 'spikes', 'diamonds', 'beads'],
  },
  {
    id: 'puebla-cathedral-tile',
    title: 'Puebla Cathedral Tile',
    tier: 'deep-focus',
    category: 'botanical',
    collectionId: 'mexico',
    fixedFolds: 16,
    signatureMotifs: ['crowns', 'petals', 'arches', 'trellis', 'beads'],
  },

  // Greece
  {
    id: 'olive-wreath',
    title: 'Olive Wreath',
    tier: 'gentle',
    category: 'botanical',
    collectionId: 'greece',
    fixedFolds: 8,
    minRegions: 25,
    signatureMotifs: ['lenses', 'scallops'],
  },
  {
    id: 'santorini-dome',
    title: 'Santorini Dome',
    tier: 'balanced',
    category: 'minimalist',
    collectionId: 'greece',
    fixedFolds: 8,
    signatureMotifs: ['arches', 'meander', 'beads'],
  },
  {
    id: 'delphi-sun-disc',
    title: 'Delphi Sun Disc',
    tier: 'balanced',
    category: 'celestial',
    collectionId: 'greece',
    fixedFolds: 12,
    signatureMotifs: ['sunbursts', 'spikes', 'band'],
  },
  {
    id: 'minoan-rosette',
    title: 'Minoan Rosette',
    tier: 'intricate',
    category: 'botanical',
    collectionId: 'greece',
    fixedFolds: 12,
    minRegions: 180,
    signatureMotifs: ['petals', 'meander', 'scallops', 'lenses'],
  },
  {
    id: 'parthenon-frieze-wheel',
    title: 'Parthenon Frieze Wheel',
    tier: 'deep-focus',
    category: 'sacred-geometry',
    collectionId: 'greece',
    fixedFolds: 16,
    signatureMotifs: ['meander', 'arches', 'chevrons', 'crowns', 'beads'],
  },
  {
    id: 'aegean-compass-vault',
    title: 'Aegean Compass Vault',
    tier: 'deep-focus',
    category: 'celestial',
    collectionId: 'greece',
    fixedFolds: 16,
    signatureMotifs: ['sunbursts', 'meander', 'diamonds', 'spikes', 'beads'],
  },

  // ---- Classic Studio Library ----
  // Gentle
  { id: 'lotus-dawn', title: 'Lotus Dawn', tier: 'gentle', category: 'botanical' },
  { id: 'quiet-circle', title: 'Quiet Circle', tier: 'gentle', category: 'minimalist' },
  { id: 'first-star', title: 'First Star', tier: 'gentle', category: 'celestial' },
  { id: 'seed-of-calm', title: 'Seed of Calm', tier: 'gentle', category: 'sacred-geometry' },
  { id: 'nelum-bloom', title: 'Nelum Bloom', tier: 'gentle', category: 'heritage-lanka', collectionId: 'sri-lanka' },
  { id: 'single-breath', title: 'Single Breath', tier: 'gentle', category: 'minimalist' },
  { id: 'jasmine-whisper', title: 'Jasmine Whisper', tier: 'gentle', category: 'botanical' },
  { id: 'moonrise', title: 'Moonrise', tier: 'gentle', category: 'celestial' },
  { id: 'bodhi-leaf', title: 'Bodhi Leaf', tier: 'gentle', category: 'heritage-lanka', collectionId: 'sri-lanka', signatureMotifs: ['teardrops', 'arches'] },
  { id: 'crescent-tide', title: 'Crescent Tide', tier: 'gentle', category: 'celestial', signatureMotifs: ['crescents', 'beads'] },
  { id: 'pebble-ripples', title: 'Pebble Ripples', tier: 'gentle', category: 'minimalist', signatureMotifs: ['chevrons', 'band'] },
  { id: 'frangipani-bloom', title: 'Frangipani Bloom', tier: 'gentle', category: 'botanical', signatureMotifs: ['teardrops', 'petals'] },
  { id: 'horizon-calm', title: 'Horizon Calm', tier: 'gentle', category: 'minimalist', signatureMotifs: ['crowns', 'band'] },
  { id: 'sunlit-petal', title: 'Sunlit Petal', tier: 'gentle', category: 'celestial', signatureMotifs: ['sunbursts', 'beads'] },
  { id: 'cinnamon-blossom', title: 'Cinnamon Blossom', tier: 'gentle', category: 'heritage-lanka', collectionId: 'sri-lanka', signatureMotifs: ['crowns', 'teardrops'] },
  { id: 'moss-garden', title: 'Moss Garden', tier: 'gentle', category: 'botanical', signatureMotifs: ['trellis', 'scallops'] },
  // Balanced
  { id: 'morning-bloom', title: 'Morning Bloom', tier: 'balanced', category: 'botanical' },
  { id: 'golden-ratio', title: 'Golden Ratio', tier: 'balanced', category: 'sacred-geometry' },
  { id: 'solstice', title: 'Solstice', tier: 'balanced', category: 'celestial' },
  { id: 'still-water', title: 'Still Water', tier: 'balanced', category: 'minimalist' },
  { id: 'fern-wheel', title: 'Fern Wheel', tier: 'balanced', category: 'botanical' },
  { id: 'kandyan-liyawel', title: 'Kandyan Liyawel', tier: 'balanced', category: 'heritage-lanka' },
  { id: 'vesica-calm', title: 'Vesica Calm', tier: 'balanced', category: 'sacred-geometry' },
  { id: 'temple-torana', title: 'Temple Torana', tier: 'balanced', category: 'heritage-lanka', signatureMotifs: ['arches', 'beads'] },
  { id: 'ember-chevron', title: 'Ember Chevron', tier: 'balanced', category: 'sacred-geometry', signatureMotifs: ['chevrons', 'diamonds'] },
  { id: 'eclipse-halo', title: 'Eclipse Halo', tier: 'balanced', category: 'celestial', signatureMotifs: ['crescents', 'spikes'] },
  { id: 'monsoon-drops', title: 'Monsoon Drops', tier: 'balanced', category: 'botanical', signatureMotifs: ['teardrops', 'scallops'] },
  { id: 'stone-zen', title: 'Stone Zen', tier: 'balanced', category: 'minimalist', signatureMotifs: ['trellis', 'band'] },
  { id: 'mihintale-steps', title: 'Mihintale Steps', tier: 'balanced', category: 'heritage-lanka', signatureMotifs: ['crowns', 'arches'] },
  { id: 'prism-weave', title: 'Prism Weave', tier: 'balanced', category: 'sacred-geometry', signatureMotifs: ['trellis', 'diamonds'] },
  { id: 'helios-wheel', title: 'Helios Wheel', tier: 'balanced', category: 'celestial', signatureMotifs: ['sunbursts', 'crescents'] },
  // Intricate
  { id: 'stained-glass-lotus', title: 'Stained Glass Lotus', tier: 'intricate', category: 'botanical' },
  { id: 'sigiriya-lotus', title: 'Sigiriya Lotus', tier: 'intricate', category: 'heritage-lanka' },
  { id: 'sri-yantra-echo', title: 'Sri Yantra Echo', tier: 'intricate', category: 'sacred-geometry' },
  { id: 'starfield', title: 'Starfield', tier: 'intricate', category: 'celestial' },
  { id: 'banyan-shade', title: 'Banyan Shade', tier: 'intricate', category: 'botanical' },
  { id: 'pethikada-bloom', title: 'Pethikada Bloom', tier: 'intricate', category: 'heritage-lanka' },
  { id: 'aurora-wheel', title: 'Aurora Wheel', tier: 'intricate', category: 'celestial' },
  { id: 'open-sky', title: 'Open Sky', tier: 'intricate', category: 'minimalist' },
  { id: 'kandy-esala', title: 'Kandy Esala', tier: 'intricate', category: 'heritage-lanka', signatureMotifs: ['arches', 'chevrons', 'beads'] },
  { id: 'sacred-torus', title: 'Sacred Torus', tier: 'intricate', category: 'sacred-geometry', signatureMotifs: ['chevrons', 'lenses', 'diamonds'] },
  { id: 'lunar-chronicle', title: 'Lunar Chronicle', tier: 'intricate', category: 'celestial', signatureMotifs: ['crescents', 'arches', 'beads'] },
  { id: 'dewdrop-canopy', title: 'Dewdrop Canopy', tier: 'intricate', category: 'botanical', signatureMotifs: ['teardrops', 'scallops', 'petals'] },
  { id: 'galle-lace', title: 'Galle Lace', tier: 'intricate', category: 'heritage-lanka', signatureMotifs: ['trellis', 'crowns', 'beads'] },
  { id: 'harmonic-lattice', title: 'Harmonic Lattice', tier: 'intricate', category: 'sacred-geometry', signatureMotifs: ['trellis', 'chevrons', 'lenses'] },
  { id: 'equinox-corona', title: 'Equinox Corona', tier: 'intricate', category: 'celestial', signatureMotifs: ['sunbursts', 'crescents', 'arches'] },
  { id: 'quiet-pavilion', title: 'Quiet Pavilion', tier: 'intricate', category: 'minimalist', signatureMotifs: ['arches', 'trellis', 'band'] },
  // Deep Focus
  { id: 'anuradhapura-moonstone', title: 'Anuradhapura Moonstone', tier: 'deep-focus', category: 'heritage-lanka' },
  { id: 'thousand-petals', title: 'Thousand Petals', tier: 'deep-focus', category: 'botanical' },
  { id: 'metatrons-hush', title: "Metatron's Hush", tier: 'deep-focus', category: 'sacred-geometry' },
  { id: 'nebula-garden', title: 'Nebula Garden', tier: 'deep-focus', category: 'celestial' },
  { id: 'polonnaruwa-wheel', title: 'Polonnaruwa Wheel', tier: 'deep-focus', category: 'heritage-lanka' },
  { id: 'dalada-halo', title: 'Dalada Halo', tier: 'deep-focus', category: 'heritage-lanka' },
  { id: 'cathedral-rose', title: 'Cathedral Rose', tier: 'deep-focus', category: 'sacred-geometry' },
  { id: 'midnight-orchard', title: 'Midnight Orchard', tier: 'deep-focus', category: 'botanical' },
  { id: 'ruwanwelisaya-halo', title: 'Ruwanwelisaya Halo', tier: 'deep-focus', category: 'heritage-lanka', signatureMotifs: ['arches', 'teardrops', 'beads', 'chevrons'] },
  { id: 'constellation-vault', title: 'Constellation Vault', tier: 'deep-focus', category: 'celestial', signatureMotifs: ['crescents', 'spikes', 'beads', 'arches'] },
  { id: 'labyrinth-bloom', title: 'Labyrinth Bloom', tier: 'deep-focus', category: 'sacred-geometry', signatureMotifs: ['chevrons', 'diamonds', 'lenses', 'arches'] },
  { id: 'rainforest-crown', title: 'Rainforest Crown', tier: 'deep-focus', category: 'botanical', signatureMotifs: ['teardrops', 'scallops', 'petals', 'arches'] },
  { id: 'kelaniya-lotus', title: 'Kelaniya Lotus', tier: 'deep-focus', category: 'heritage-lanka', signatureMotifs: ['crowns', 'arches', 'teardrops', 'beads'] },
  { id: 'supernova-rose', title: 'Supernova Rose', tier: 'deep-focus', category: 'celestial', signatureMotifs: ['sunbursts', 'crescents', 'spikes', 'beads'] },
  { id: 'crystal-cathedral', title: 'Crystal Cathedral', tier: 'deep-focus', category: 'sacred-geometry', signatureMotifs: ['trellis', 'chevrons', 'diamonds', 'arches'] },
  { id: 'bamboo-sanctuary', title: 'Bamboo Sanctuary', tier: 'deep-focus', category: 'botanical', signatureMotifs: ['trellis', 'teardrops', 'crowns', 'scallops'] },
];

// ---------------------------------------------------------------------------
// Deterministic RNG
// ---------------------------------------------------------------------------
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

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type Rng = () => number;
const pick = <T,>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;
const range = (rng: Rng, min: number, max: number): number => min + rng() * (max - min);
const intRange = (rng: Rng, min: number, max: number): number => Math.floor(range(rng, min, max + 1));

function weighted<T extends string>(rng: Rng, weights: Partial<Record<T, number>>): T {
  const entries = Object.entries(weights) as [T, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [k, w] of entries) {
    roll -= w;
    if (roll <= 0) return k;
  }
  return entries[entries.length - 1]![0];
}

// ---------------------------------------------------------------------------
// Geometry helpers (viewBox 0 0 1000 1000, centered at C,C)
// ---------------------------------------------------------------------------
const fx = (n: number): string => (Math.round(n * 100) / 100).toString();
const P = (r: number, a: number): string => `${fx(C + r * Math.cos(a))} ${fx(C + r * Math.sin(a))}`;

function annularSector(r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  if (r0 < 0.5) {
    return `M ${C} ${C} L ${P(r1, a0)} A ${fx(r1)} ${fx(r1)} 0 ${large} 1 ${P(r1, a1)} Z`;
  }
  return (
    `M ${P(r1, a0)} A ${fx(r1)} ${fx(r1)} 0 ${large} 1 ${P(r1, a1)} ` +
    `L ${P(r0, a1)} A ${fx(r0)} ${fx(r0)} 0 ${large} 0 ${P(r0, a0)} Z`
  );
}

function circlePath(r: number): string {
  return `M ${fx(C - r)} ${C} a ${fx(r)} ${fx(r)} 0 1 0 ${fx(2 * r)} 0 a ${fx(r)} ${fx(r)} 0 1 0 ${fx(-2 * r)} 0 Z`;
}

function annulus(r0: number, r1: number): string {
  return `${circlePath(r1)} ${circlePath(r0)}`;
}

type PetalStyle = 'lotus' | 'round' | 'lens';

function petal(r0: number, r1: number, a: number, w: number, style: PetalStyle): string {
  const dr = r1 - r0;
  if (style === 'lens') {
    const rm = r0 + dr * 0.5;
    return `M ${P(r0, a)} Q ${P(rm, a - w * 2)} ${P(r1, a)} Q ${P(rm, a + w * 2)} ${P(r0, a)} Z`;
  }
  if (style === 'round') {
    return (
      `M ${P(r0, a - w)} C ${P(r0 + dr * 0.35, a - w * 1.2)} ${P(r1, a - w * 0.95)} ${P(r1, a)} ` +
      `C ${P(r1, a + w * 0.95)} ${P(r0 + dr * 0.35, a + w * 1.2)} ${P(r0, a + w)} ` +
      `A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w)} Z`
    );
  }
  return (
    `M ${P(r0, a - w)} C ${P(r0 + dr * 0.45, a - w * 1.18)} ${P(r0 + dr * 0.8, a - w * 0.45)} ${P(r1, a)} ` +
    `C ${P(r0 + dr * 0.8, a + w * 0.45)} ${P(r0 + dr * 0.45, a + w * 1.18)} ${P(r0, a + w)} ` +
    `A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w)} Z`
  );
}

function spike(r0: number, r1: number, a: number, w: number): string {
  return `M ${P(r0, a - w)} L ${P(r1, a)} L ${P(r0, a + w)} A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w)} Z`;
}

function diamond(r0: number, r1: number, a: number, w: number): string {
  const rm = (r0 + r1) / 2;
  return `M ${P(r0, a)} L ${P(rm, a - w)} L ${P(r1, a)} L ${P(rm, a + w)} Z`;
}

function scallop(r0: number, r1: number, a0: number, a1: number): string {
  // Cubic with both control points at rc peaks at ≈ 0.25*r0 + 0.75*rc.
  const rc = (r1 + 1 - 0.25 * r0) / 0.75;
  return `M ${P(r0, a0)} C ${P(rc, a0)} ${P(rc, a1)} ${P(r0, a1)} A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a0)} Z`;
}

// ---------------------------------------------------------------------------
// Ring builders
// ---------------------------------------------------------------------------
interface RingCtx {
  regions: Region[];
  rng: Rng;
  ring: number;
  r0: number;
  r1: number;
  folds: number;
  offset: number;
  detail: number; // probability of optional embellishments
  maxSub: number;
}

const ang = (ctx: RingCtx, k: number, shift = 0): number => TOP + ctx.offset + ((k + shift) * 2 * Math.PI) / ctx.folds;

function addPath(ctx: RingCtx, d: string, group: string, evenOdd = false): void {
  ctx.regions.push({ kind: 'path', d, group: `ring${ctx.ring}_${group}`, evenOdd });
}

function addCircle(ctx: RingCtx, r: number, a: number, radius: number, group: string): void {
  ctx.regions.push({
    kind: 'circle',
    cx: Math.round((C + r * Math.cos(a)) * 100) / 100,
    cy: Math.round((C + r * Math.sin(a)) * 100) / 100,
    r: Math.round(radius * 100) / 100,
    group: `ring${ctx.ring}_${group}`,
  });
}

/** Background sectors whose boundaries lie on motif centerlines (k) and optionally half-steps. */
function backgroundSectors(ctx: RingCtx, r1: number, halfSteps: boolean): void {
  const parts = halfSteps ? 2 : 1;
  const n = ctx.folds * parts;
  for (let i = 0; i < n; i++) {
    const a0 = ang(ctx, i / parts);
    const a1 = ang(ctx, (i + 1) / parts);
    addPath(ctx, annularSector(ctx.r0, r1, a0, a1), halfSteps ? (i % 2 ? 'bgB' : 'bgA') : 'bg');
  }
}

function buildSectors(ctx: RingCtx): void {
  const sub = intRange(ctx.rng, 1, ctx.maxSub);
  const dr = (ctx.r1 - ctx.r0) / sub;
  for (let j = 0; j < sub; j++) {
    const shift = j % 2 === 1 && ctx.rng() < 0.6 ? 0.5 : 0;
    for (let k = 0; k < ctx.folds; k++) {
      addPath(
        ctx,
        annularSector(ctx.r0 + dr * j, ctx.r0 + dr * (j + 1), ang(ctx, k, shift), ang(ctx, k + 1, shift)),
        `s${j}`,
      );
    }
  }
}

function buildPetals(ctx: RingCtx, styles: PetalStyle[]): void {
  const { rng, r0, r1, folds } = ctx;
  const step = (2 * Math.PI) / folds;
  const style = pick(rng, styles);
  const back = rng() < ctx.detail * 0.8;
  backgroundSectors(ctx, r1, back);
  const w = (step / 2) * (style === 'round' ? 0.82 : 0.9);
  if (back) {
    for (let k = 0; k < folds; k++) addPath(ctx, petal(r0, r1 - (r1 - r0) * 0.12, ang(ctx, k, 0.5), w * 0.8, style), 'back');
  }
  for (let k = 0; k < folds; k++) addPath(ctx, petal(r0, r1, ang(ctx, k), w, style), 'petal');
  if (rng() < ctx.detail) {
    const dr = r1 - r0;
    for (let k = 0; k < folds; k++) {
      addPath(ctx, petal(r0 + dr * 0.1, r1 - dr * 0.28, ang(ctx, k), w * 0.48, style === 'lens' ? 'lens' : 'lotus'), 'inner');
    }
    if (rng() < ctx.detail * 0.7) {
      for (let k = 0; k < folds; k++) {
        const rr = Math.min(dr * 0.06, (r0 + dr * 0.25) * Math.sin(w * 0.18));
        if (rr > 2) addCircle(ctx, r0 + dr * 0.27, ang(ctx, k), rr, 'innerDot');
      }
    }
  }
  if (!back && rng() < ctx.detail * 0.6) {
    const dr = r1 - r0;
    const rm = r0 + dr * 0.82;
    const rr = Math.min(dr * 0.08, rm * Math.sin(step / 2) * 0.22);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k, 0.5), rr, 'gapDot');
  }
}

function buildScallops(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  backgroundSectors(ctx, r1, false);
  for (let k = 0; k < folds; k++) addPath(ctx, scallop(r0, r1, ang(ctx, k, -0.5), ang(ctx, k, 0.5)), 'scallop');
  const inner = rng() < ctx.detail;
  if (inner) {
    for (let k = 0; k < folds; k++) {
      addPath(ctx, scallop(r0, r0 + dr * 0.55, ang(ctx, k, -0.32), ang(ctx, k, 0.32)), 'innerScallop');
    }
  }
  if (rng() < ctx.detail * 0.8) {
    const rm = r0 + dr * (inner ? 0.76 : 0.5);
    const rr = Math.min(dr * 0.09, rm * Math.sin(Math.PI / folds) * 0.3);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k), rr, 'dot');
  }
}

function buildSpikes(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * range(rng, 0.7, 1);
  for (let k = 0; k < folds; k++) addPath(ctx, spike(r0, r1, ang(ctx, k), w), 'spike');
  if (rng() < ctx.detail) {
    for (let k = 0; k < folds; k++) addPath(ctx, spike(r0, r0 + dr * 0.6, ang(ctx, k), w * 0.5), 'innerSpike');
  }
  if (rng() < ctx.detail * 0.8) {
    const rm = r0 + dr * 0.72;
    const rr = Math.min(dr * 0.08, rm * Math.sin(step / 2) * 0.25);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k, 0.5), rr, 'starDot');
  }
}

function buildDiamonds(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * range(rng, 0.6, 0.95);
  for (let k = 0; k < folds; k++) addPath(ctx, diamond(r0, r1, ang(ctx, k), w), 'diamond');
  if (rng() < ctx.detail) {
    for (let k = 0; k < folds; k++) addPath(ctx, diamond(r0 + dr * 0.25, r1 - dr * 0.25, ang(ctx, k), w * 0.45), 'innerDiamond');
  }
  if (rng() < ctx.detail * 0.7) {
    const rm = r0 + dr * 0.5;
    const rr = Math.min(dr * 0.09, rm * Math.sin(step / 2) * 0.22);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k, 0.5), rr, 'gapDot');
  }
}

function buildLenses(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  const half = rng() < ctx.detail * 0.7;
  backgroundSectors(ctx, r1, half);
  if (half) {
    for (let k = 0; k < folds; k++) addPath(ctx, petal(r0 + dr * 0.25, r1, ang(ctx, k, 0.5), step * 0.16, 'lens'), 'backLens');
  }
  for (let k = 0; k < folds; k++) addPath(ctx, petal(r0, r1, ang(ctx, k), step * 0.24, 'lens'), 'lens');
  if (rng() < ctx.detail) {
    for (let k = 0; k < folds; k++) addPath(ctx, petal(r0 + dr * 0.18, r1 - dr * 0.18, ang(ctx, k), step * 0.11, 'lens'), 'innerLens');
  }
}

function buildBeads(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  addPath(ctx, annulus(r0, r1), 'beadBand', true);
  const count = folds * (rng() < 0.5 ? 1 : 2);
  const rm = (r0 + r1) / 2;
  const rr = Math.min(dr * 0.38, rm * Math.sin(Math.PI / count) * 0.8);
  for (let k = 0; k < count; k++) {
    const a = TOP + ctx.offset + (k * 2 * Math.PI) / count;
    addCircle(ctx, rm, a, rr, 'bead');
  }
  if (rng() < ctx.detail * 0.5) {
    for (let k = 0; k < count; k++) {
      const a = TOP + ctx.offset + (k * 2 * Math.PI) / count;
      addCircle(ctx, rm, a, rr * 0.45, 'beadCore');
    }
  }
}

function buildBand(ctx: RingCtx): void {
  addPath(ctx, annulus(ctx.r0, ctx.r1), 'band', true);
}

/** Pointed temple / gothic ogee arch. */
function ogeeArch(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  return (
    `M ${P(r0, a - w)} C ${P(r0 + dr * 0.52, a - w * 1.15)} ${P(r0 + dr * 0.72, a - w * 0.14)} ${P(r1, a)} ` +
    `C ${P(r0 + dr * 0.72, a + w * 0.14)} ${P(r0 + dr * 0.52, a + w * 1.15)} ${P(r0, a + w)} ` +
    `A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w)} Z`
  );
}

function buildArches(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * 0.94;
  for (let k = 0; k < folds; k++) addPath(ctx, ogeeArch(r0, r1, ang(ctx, k), w), 'arch');
  if (rng() < Math.max(0.4, ctx.detail)) {
    for (let k = 0; k < folds; k++) addPath(ctx, ogeeArch(r0, r0 + dr * 0.62, ang(ctx, k), w * 0.58), 'innerArch');
  }
  if (rng() < ctx.detail * 0.85) {
    const rm = r0 + dr * 0.32;
    const rr = Math.min(dr * 0.09, rm * Math.sin(w * 0.35));
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k), rr, 'archDot');
  }
}

/** Interlocking radial chevron band. */
function chevron(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  return (
    `M ${P(r0, a - w)} L ${P(r0 + dr * 0.52, a)} L ${P(r0, a + w)} ` +
    `L ${P(r0 + dr * 0.48, a + w)} L ${P(r1, a)} L ${P(r0 + dr * 0.48, a - w)} Z`
  );
}

function buildChevrons(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * 0.96;
  for (let k = 0; k < folds; k++) addPath(ctx, chevron(r0, r1, ang(ctx, k), w), 'chevron');
  if (rng() < Math.max(0.35, ctx.detail)) {
    for (let k = 0; k < folds; k++) addPath(ctx, spike(r0, r0 + dr * 0.48, ang(ctx, k), w * 0.7), 'chevronBase');
  }
  if (rng() < ctx.detail * 0.8) {
    const rm = r0 + dr * 0.78;
    const rr = Math.min(dr * 0.08, rm * Math.sin(step / 2) * 0.25);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k, 0.5), rr, 'chevronDot');
  }
}

/** Lunar crescent arc cradling a subtle star dot. */
function crescent(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  const rMid = r0 + dr * 0.56;
  return (
    `M ${P(r1 - dr * 0.08, a - w * 0.85)} ` +
    `Q ${P(r0 + dr * 0.06, a)} ${P(r1 - dr * 0.08, a + w * 0.85)} ` +
    `Q ${P(rMid, a)} ${P(r1 - dr * 0.08, a - w * 0.85)} Z`
  );
}

function buildCrescents(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * 0.92;
  for (let k = 0; k < folds; k++) addPath(ctx, crescent(r0, r1, ang(ctx, k), w), 'crescent');
  const rm = r0 + dr * 0.76;
  const rr = Math.min(dr * 0.14, rm * Math.sin(step / 2) * 0.36);
  if (rr > 2.5) {
    for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k), rr, 'moonOrb');
  }
  if (rng() < ctx.detail * 0.75 && rr > 4) {
    for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k), rr * 0.45, 'moonCore');
  }
}

/** Organic Bodhi-leaf / teardrop motif. */
function teardrop(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  return (
    `M ${P(r0 + dr * 0.06, a)} ` +
    `C ${P(r0 + dr * 0.08, a - w * 1.25)} ${P(r0 + dr * 0.62, a - w * 0.95)} ${P(r1, a)} ` +
    `C ${P(r0 + dr * 0.62, a + w * 0.95)} ${P(r0 + dr * 0.08, a + w * 1.25)} ${P(r0 + dr * 0.06, a)} Z`
  );
}

function buildTeardrops(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * 0.85;
  for (let k = 0; k < folds; k++) addPath(ctx, teardrop(r0, r1, ang(ctx, k), w), 'teardrop');
  if (rng() < Math.max(0.4, ctx.detail)) {
    for (let k = 0; k < folds; k++) {
      addPath(ctx, teardrop(r0 + dr * 0.16, r1 - dr * 0.24, ang(ctx, k), w * 0.46), 'innerDrop');
    }
  }
  if (rng() < ctx.detail * 0.75) {
    const rm = r0 + dr * 0.74;
    const rr = Math.min(dr * 0.08, rm * Math.sin(step / 2) * 0.24);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k, 0.5), rr, 'dropDew');
  }
}

/** Flared solar sunburst ray. */
function sunRay(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  return (
    `M ${P(r0, a - w * 0.7)} ` +
    `Q ${P(r0 + dr * 0.45, a - w * 0.22)} ${P(r1, a)} ` +
    `Q ${P(r0 + dr * 0.45, a + w * 0.22)} ${P(r0, a + w * 0.7)} ` +
    `A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w * 0.7)} Z`
  );
}

function buildSunbursts(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, true);
  const w = (step / 2) * 0.92;
  for (let k = 0; k < folds; k++) addPath(ctx, sunRay(r0, r1, ang(ctx, k), w), 'sunRay');
  for (let k = 0; k < folds; k++) addPath(ctx, sunRay(r0, r0 + dr * 0.68, ang(ctx, k, 0.5), w * 0.62), 'minorRay');
  if (rng() < ctx.detail * 0.85) {
    const rm = r0 + dr * 0.82;
    const rr = Math.min(dr * 0.075, rm * Math.sin(step / 2) * 0.22);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k, 0.5), rr, 'sunBead');
  }
}

/** Woven geometric trellis of interlocking kite facets. */
function buildTrellis(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  const rMid = r0 + dr * 0.5;
  backgroundSectors(ctx, r1, true);
  // Lower and upper offset diamond weave
  const w = (step / 2) * 0.5;
  for (let k = 0; k < folds; k++) {
    addPath(ctx, diamond(r0, rMid, ang(ctx, k), w), 'trellisLow');
    addPath(ctx, diamond(rMid, r1, ang(ctx, k, 0.5), w), 'trellisHigh');
  }
  if (rng() < ctx.detail * 0.8) {
    const rr = Math.min(dr * 0.085, rMid * Math.sin(step / 2) * 0.24);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rMid, ang(ctx, k), rr, 'trellisNode');
  }
}

/** Three-lobed lotus crown / temple trefoil finial. */
function trefoilCrown(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  return (
    `M ${P(r0, a - w)} ` +
    `Q ${P(r0 + dr * 0.58, a - w * 1.05)} ${P(r0 + dr * 0.64, a - w * 0.42)} ` +
    `Q ${P(r1, a - w * 0.22)} ${P(r1, a)} ` +
    `Q ${P(r1, a + w * 0.22)} ${P(r0 + dr * 0.64, a + w * 0.42)} ` +
    `Q ${P(r0 + dr * 0.58, a + w * 1.05)} ${P(r0, a + w)} ` +
    `A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w)} Z`
  );
}

function buildCrowns(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * 0.9;
  for (let k = 0; k < folds; k++) addPath(ctx, trefoilCrown(r0, r1, ang(ctx, k), w), 'crown');
  if (rng() < Math.max(0.4, ctx.detail)) {
    for (let k = 0; k < folds; k++) addPath(ctx, trefoilCrown(r0, r0 + dr * 0.56, ang(ctx, k), w * 0.54), 'innerCrown');
  }
  if (rng() < ctx.detail * 0.8) {
    const rm = r0 + dr * 0.74;
    const rr = Math.min(dr * 0.08, rm * Math.sin(step / 2) * 0.24);
    if (rr > 2.5) for (let k = 0; k < folds; k++) addCircle(ctx, rm, ang(ctx, k), rr, 'crownGem');
  }
}

/** Japanese Sakura cherry-blossom petal with a gentle central notch. */
function sakuraPetal(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  const rNotch = r1 - dr * 0.14;
  return (
    `M ${P(r0, a - w * 0.65)} ` +
    `C ${P(r0 + dr * 0.42, a - w * 1.15)} ${P(r1, a - w * 0.88)} ${P(r1, a - w * 0.22)} ` +
    `L ${P(rNotch, a)} ` +
    `L ${P(r1, a + w * 0.22)} ` +
    `C ${P(r1, a + w * 0.88)} ${P(r0 + dr * 0.42, a + w * 1.15)} ${P(r0, a + w * 0.65)} ` +
    `A ${fx(r0)} ${fx(r0)} 0 0 0 ${P(r0, a - w * 0.65)} Z`
  );
}

function buildSakura(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, false);
  const w = (step / 2) * 0.88;
  for (let k = 0; k < folds; k++) addPath(ctx, sakuraPetal(r0, r1, ang(ctx, k), w), 'sakura');
  if (rng() < Math.max(0.35, ctx.detail)) {
    for (let k = 0; k < folds; k++) addPath(ctx, sakuraPetal(r0, r0 + dr * 0.54, ang(ctx, k), w * 0.48), 'innerSakura');
  }
}

/** Moroccan Zellige interlocking star-kite polygon. */
function zelligeStar(r0: number, r1: number, a: number, w: number): string {
  const dr = r1 - r0;
  const rWaist = r0 + dr * 0.44;
  const rShoulder = r0 + dr * 0.72;
  return (
    `M ${P(r0, a)} L ${P(rWaist, a - w * 0.88)} L ${P(rShoulder, a - w * 0.36)} ` +
    `L ${P(r1, a)} L ${P(rShoulder, a + w * 0.36)} L ${P(rWaist, a + w * 0.88)} Z`
  );
}

function buildZellige(ctx: RingCtx): void {
  const { rng, r0, r1, folds } = ctx;
  const dr = r1 - r0;
  const step = (2 * Math.PI) / folds;
  backgroundSectors(ctx, r1, true);
  const w = (step / 2) * 0.94;
  for (let k = 0; k < folds; k++) addPath(ctx, zelligeStar(r0, r1, ang(ctx, k), w), 'zelligeStar');
  for (let k = 0; k < folds; k++) addPath(ctx, diamond(r0 + dr * 0.48, r1, ang(ctx, k, 0.5), w * 0.42), 'zelligeKite');
  if (rng() < ctx.detail * 0.85) {
    for (let k = 0; k < folds; k++) addPath(ctx, diamond(r0 + dr * 0.2, r0 + dr * 0.72, ang(ctx, k), w * 0.32), 'zelligeCore');
  }
}

/** Classical Aegean stepped meander / Greek-key radial tile. */
function meanderTile(r0: number, r1: number, a0: number, a1: number): string {
  const da = a1 - a0;
  const dr = r1 - r0;
  const rMid1 = r0 + dr * 0.35;
  const rMid2 = r0 + dr * 0.68;
  return (
    `M ${P(r0, a0 + da * 0.12)} L ${P(rMid2, a0 + da * 0.12)} ` +
    `L ${P(rMid2, a0 + da * 0.76)} L ${P(rMid1, a0 + da * 0.76)} ` +
    `L ${P(rMid1, a0 + da * 0.42)} L ${P(r1, a0 + da * 0.42)} ` +
    `L ${P(r1, a0 + da * 0.88)} L ${P(r0, a0 + da * 0.88)} Z`
  );
}

function buildMeander(ctx: RingCtx): void {
  const { r0, r1, folds } = ctx;
  const dr = r1 - r0;
  backgroundSectors(ctx, r1, false);
  for (let k = 0; k < folds; k++) {
    addPath(ctx, meanderTile(r0 + dr * 0.1, r1 - dr * 0.1, ang(ctx, k), ang(ctx, k + 1)), 'meanderKey');
  }
}

// ---------------------------------------------------------------------------
// Center medallions
// ---------------------------------------------------------------------------
function buildCenter(regions: Region[], rng: Rng, rc: number, folds: number, detail: number): void {
  const ctx: RingCtx = { regions, rng, ring: 0, r0: rc * 0.34, r1: rc, folds, offset: 0, detail, maxSub: 1 };
  const style = rng();
  if (style < 0.35 && detail < 0.3) {
    regions.push({ kind: 'path', d: annulus(rc * 0.45, rc), group: 'center_ring', evenOdd: true });
    regions.push({ kind: 'circle', cx: C, cy: C, r: rc * 0.45, group: 'center_core' });
    return;
  }
  regions.push({ kind: 'circle', cx: C, cy: C, r: rc * 0.34, group: 'center_core' });
  const n = folds >= 12 ? folds / 2 : folds;
  const cctx: RingCtx = { ...ctx, folds: Math.max(6, n), ring: 0 };
  if (style < 0.7) buildPetals(cctx, ['lotus', 'round']);
  else buildSpikes(cctx);
  if (rng() < detail) {
    regions.push({ kind: 'circle', cx: C, cy: C, r: rc * 0.16, group: 'center_eye' });
  }
}

// ---------------------------------------------------------------------------
// Composition
// ---------------------------------------------------------------------------
interface TierConfig {
  folds: number[];
  rings: [number, number];
  detail: number;
  maxSub: number;
  centerFrac: [number, number];
}

const TIER_CONFIG: Record<Tier, TierConfig> = {
  gentle: { folds: [6, 8], rings: [2, 3], detail: 0.12, maxSub: 1, centerFrac: [0.2, 0.28] },
  balanced: { folds: [8, 10, 12], rings: [3, 5], detail: 0.35, maxSub: 2, centerFrac: [0.15, 0.2] },
  intricate: { folds: [12, 16], rings: [5, 7], detail: 0.6, maxSub: 2, centerFrac: [0.12, 0.16] },
  'deep-focus': { folds: [16, 20, 24], rings: [7, 9], detail: 0.85, maxSub: 3, centerFrac: [0.1, 0.13] },
};

const CATEGORY_WEIGHTS: Record<Category, Partial<Record<MotifKind, number>>> = {
  botanical: { petals: 5, scallops: 3, beads: 1, sectors: 1, lenses: 1, band: 0.6 },
  'sacred-geometry': { spikes: 3, diamonds: 3, lenses: 2, sectors: 2, band: 1 },
  celestial: { spikes: 4, beads: 2.5, sectors: 1, diamonds: 1.5, scallops: 1, band: 0.7 },
  'heritage-lanka': { petals: 5, scallops: 2.5, beads: 2, sectors: 1, band: 1 },
  minimalist: { sectors: 3, band: 1.5, petals: 2, beads: 1, scallops: 1.2 },
};

const PETAL_STYLES: Record<Category, PetalStyle[]> = {
  botanical: ['lotus', 'round', 'round'],
  'sacred-geometry': ['lens', 'lotus'],
  celestial: ['lotus', 'lens'],
  'heritage-lanka': ['lotus', 'lotus', 'round'],
  minimalist: ['round', 'lens'],
};

const RING_WEIGHT: Record<MotifKind, number> = {
  sectors: 0.8,
  petals: 1.25,
  scallops: 0.9,
  spikes: 1.1,
  diamonds: 1,
  lenses: 1.1,
  beads: 0.55,
  band: 0.22,
  arches: 1.25,
  chevrons: 0.95,
  crescents: 1.1,
  teardrops: 1.2,
  sunbursts: 1.15,
  trellis: 1.1,
  crowns: 1.2,
  sakura: 1.25,
  zellige: 1.25,
  meander: 0.9,
};

function compose(spec: ArtworkSpec, rng: Rng): { regions: Region[]; folds: number } {
  const cfg = TIER_CONFIG[spec.tier];
  const baseFolds = spec.fixedFolds ?? pick(rng, cfg.folds);
  const ringCount = intRange(rng, cfg.rings[0], cfg.rings[1]);
  const kinds: MotifKind[] = [];
  const sig = spec.signatureMotifs ?? [];
  for (let i = 0; i < ringCount; i++) {
    let k: MotifKind;
    if (sig.length > 0 && i < sig.length) {
      k = sig[i]!;
    } else if (sig.length > 0 && rng() < 0.45) {
      k = pick(rng, sig);
    } else {
      k = weighted<MotifKind>(rng, CATEGORY_WEIGHTS[spec.category]);
    }
    let guard = 0;
    while (guard++ < 10 && (kinds[i - 1] === k || (k === 'band' && (i === 0 || kinds[i - 1] === 'beads')))) {
      k = weighted<MotifKind>(rng, CATEGORY_WEIGHTS[spec.category]);
    }
    kinds.push(k);
  }
  const rc = R_MAX * range(rng, cfg.centerFrac[0], cfg.centerFrac[1]);
  const weights = kinds.map((k) => RING_WEIGHT[k] * range(rng, 0.85, 1.15));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const regions: Region[] = [];
  buildCenter(regions, rng, rc, baseFolds, cfg.detail);

  let r = rc;
  kinds.forEach((kind, i) => {
    const dr = ((R_MAX - rc) * weights[i]!) / totalW;
    const t = i / Math.max(1, ringCount - 1);
    let folds = baseFolds;
    if (spec.tier === 'deep-focus' || spec.tier === 'intricate') {
      if (t < 0.25 && baseFolds >= 16) folds = baseFolds / 2;
      else if (t > 0.7 && spec.tier === 'deep-focus' && rng() < 0.5) folds = baseFolds * 2;
    }
    const ctx: RingCtx = {
      regions,
      rng,
      ring: i + 1,
      r0: r,
      r1: r + dr,
      folds,
      offset: rng() < 0.5 ? 0 : Math.PI / folds,
      detail: cfg.detail,
      maxSub: cfg.maxSub,
    };
    switch (kind) {
      case 'sectors':
        buildSectors(ctx);
        break;
      case 'petals':
        buildPetals(ctx, PETAL_STYLES[spec.category]);
        break;
      case 'scallops':
        buildScallops(ctx);
        break;
      case 'spikes':
        buildSpikes(ctx);
        break;
      case 'diamonds':
        buildDiamonds(ctx);
        break;
      case 'lenses':
        buildLenses(ctx);
        break;
      case 'beads':
        buildBeads(ctx);
        break;
      case 'band':
        buildBand(ctx);
        break;
      case 'arches':
        buildArches(ctx);
        break;
      case 'chevrons':
        buildChevrons(ctx);
        break;
      case 'crescents':
        buildCrescents(ctx);
        break;
      case 'teardrops':
        buildTeardrops(ctx);
        break;
      case 'sunbursts':
        buildSunbursts(ctx);
        break;
      case 'trellis':
        buildTrellis(ctx);
        break;
      case 'crowns':
        buildCrowns(ctx);
        break;
      case 'sakura':
        buildSakura(ctx);
        break;
      case 'zellige':
        buildZellige(ctx);
        break;
      case 'meander':
        buildMeander(ctx);
        break;
    }
    r += dr;
  });
  return { regions, folds: baseFolds };
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function circlePathAt(cx: number, cy: number, r: number): string {
  return `M ${fx(cx - r)} ${fx(cy)} a ${fx(r)} ${fx(r)} 0 1 0 ${fx(2 * r)} 0 a ${fx(r)} ${fx(r)} 0 1 0 ${fx(-2 * r)} 0 Z`;
}

function toSvg(spec: ArtworkSpec, regions: Region[], folds: number, order: number): string {
  const lines = regions.map((reg, i) => {
    const id = `region-${String(i + 1).padStart(3, '0')}`;
    const common = `id="${id}" data-region-id="${id}" data-sym-group="${reg.group}"`;
    const d = reg.kind === 'circle' ? circlePathAt(reg.cx!, reg.cy!, reg.r!) : reg.d!;
    return `<path ${common}${reg.evenOdd ? ' fill-rule="evenodd"' : ''} d="${d}"/>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" data-title="${escapeAttr(spec.title)}" data-tier="${spec.tier}" data-category="${spec.category}" data-collection="${spec.collectionId ?? 'sri-lanka'}" data-folds="${folds}" data-order="${order}">`,
    `<style>[data-region-id]{fill:#F5F1E8;stroke:#2C2926;stroke-width:1.4;stroke-linejoin:round}</style>`,
    `<g class="mandala-regions">`,
    ...lines,
    `</g>`,
    `</svg>`,
    '',
  ].join('\n');
}

export function generateArtwork(spec: ArtworkSpec): { svg: string; regionCount: number; folds: number } {
  const [tierMin, max] = TIER_RANGES[spec.tier];
  const min = Math.max(tierMin, spec.minRegions ?? tierMin);
  const baseSeed = hashString(spec.id);
  for (let attempt = 0; attempt < 800; attempt++) {
    const rng = mulberry32(baseSeed + attempt * 7919);
    const { regions, folds } = compose(spec, rng);
    if (regions.length >= min && regions.length <= max) {
      return { svg: toSvg(spec, regions, folds, ARTWORKS.indexOf(spec)), regionCount: regions.length, folds };
    }
  }
  throw new Error(`Could not generate "${spec.id}" within ${min}-${max} regions`);
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = join(here, '..', 'public', 'artworks');
  mkdirSync(outDir, { recursive: true });
  const keep = new Set(ARTWORKS.map((a) => `${a.id}.svg`));
  for (const f of readdirSync(outDir)) {
    if (f.endsWith('.svg') && !keep.has(f) && f.startsWith('gen-')) unlinkSync(join(outDir, f));
  }
  for (const spec of ARTWORKS) {
    const { svg, regionCount } = generateArtwork(spec);
    writeFileSync(join(outDir, `${spec.id}.svg`), svg, 'utf8');
    console.log(`  ✓ ${spec.id.padEnd(26)} ${spec.tier.padEnd(11)} ${String(regionCount).padStart(4)} regions`);
  }
  console.log(`Generated ${ARTWORKS.length} mandalas → public/artworks`);
}

main();
