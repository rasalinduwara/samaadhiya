export type Tier = 'gentle' | 'balanced' | 'intricate' | 'deep-focus';
export type ComplexityTierLabel = 'Gentle' | 'Balanced' | 'Intricate' | 'Deep Focus';
export type Category = 'botanical' | 'sacred-geometry' | 'celestial' | 'heritage-lanka' | 'minimalist';

export interface WorldCollection {
  id: string;
  country: string;
  title: string;
  culturalNote: string;
  accentColor: string;
  defaultPalette: readonly string[];
}

export interface ArtworkMeta {
  id: string;
  title: string;
  collectionId: string;
  complexityTier: ComplexityTierLabel;
  symmetryAxes: number;
  regionCount: number;
  svgPath: string;
  // Internal / compatibility metadata
  tier: Tier;
  category: Category;
  symGroupCount: number;
  folds: number;
  file: string;
}

export interface Catalog {
  version: number;
  generatedAt: string;
  collections: WorldCollection[];
  artworks: ArtworkMeta[];
}

/** A user's coloring progress: region id → hex color. */
export type FillState = Record<string, string>;

export const TIER_INFO: Record<Tier, { label: ComplexityTierLabel; time: string; blurb: string }> = {
  gentle: { label: 'Gentle', time: '3–5 min', blurb: 'Bold shapes, low effort' },
  balanced: { label: 'Balanced', time: '10–15 min', blurb: 'Classic layered rings' },
  intricate: { label: 'Intricate', time: '20–40 min', blurb: 'Fine, stained-glass detail' },
  'deep-focus': { label: 'Deep Focus', time: '45+ min', blurb: 'Dense designs made for zooming' },
};

export const TIER_ORDER: Tier[] = ['gentle', 'balanced', 'intricate', 'deep-focus'];

export const CATEGORY_INFO: Record<Category, string> = {
  botanical: 'Botanical',
  'sacred-geometry': 'Sacred Geometry',
  celestial: 'Celestial',
  'heritage-lanka': 'Heritage (Lanka)',
  minimalist: 'Minimalist',
};

export const CATEGORY_ORDER: Category[] = ['heritage-lanka', 'botanical', 'sacred-geometry', 'celestial', 'minimalist'];

export interface ExportOption {
  id: string;
  label: string;
  hint?: string;
  /** Return `false` when gated so post-export gratitude toast is skipped. */
  run: () => Promise<boolean | void>;
}
