import type { ArtworkMeta, WorldCollection } from '../types';
import { DEFAULT_OG_IMAGE, SITE_URL } from '../components/SeoHead';

const COUNTRY_ADJECTIVE: Record<string, string> = {
  'sri-lanka': 'Sri Lankan',
  japan: 'Japanese',
  morocco: 'Moroccan',
  india: 'Indian',
  mexico: 'Mexican',
  greece: 'Greek',
};

const CATEGORY_MOTIF: Record<string, string> = {
  Botanical: 'botanical',
  'Sacred Geometry': 'sacred geometry',
  Celestial: 'celestial',
  Heritage: 'heritage',
  Minimalist: 'minimalist',
};

/**
 * Builds a descriptive, human-readable accessible label for SVG thumbnails and
 * interactive artwork previews, e.g.:
 * "Still Pond Nelum — 8-fold Gentle Sri Lankan heritage mandala"
 */
export function getArtworkAccessibleLabel(artwork: ArtworkMeta, collection?: WorldCollection): string {
  const origin = collection
    ? (COUNTRY_ADJECTIVE[collection.id] ?? collection.country)
    : undefined;
  const motif = CATEGORY_MOTIF[artwork.category];
  const parts = [`${artwork.symmetryAxes}-fold`, artwork.complexityTier];
  if (origin) parts.push(origin);
  if (motif) parts.push(motif);
  return `${artwork.title} — ${parts.join(' ')} mandala`;
}

export function buildStudioJsonLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Samaadhiya Freehand Radial Symmetry Studio',
    url: `${SITE_URL}/studio`,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires HTML5 Canvas support',
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    description:
      'Draw symmetrical mandalas freely in your browser with live radial mirroring, smooth Bezier brushwork, ambient soundscapes, and high-resolution export — completely free and ad-free.',
    image: DEFAULT_OG_IMAGE,
  };
}

export function buildCollectionJsonLd(
  collection: WorldCollection,
  artworks: ArtworkMeta[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${collection.country} Mandala Collection — ${collection.title}`,
    description: collection.culturalNote,
    url: `${SITE_URL}/collections/${collection.id}`,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Samaadhiya',
      url: SITE_URL,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: artworks.length,
      itemListElement: artworks.slice(0, 24).map((art, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${SITE_URL}/art/${art.id}`,
        name: art.title,
      })),
    },
  };
}

export function buildArtworkJsonLd(
  artwork: ArtworkMeta,
  description: string,
  collection?: WorldCollection,
): Record<string, unknown> {
  const culturalTheme = collection ? `${collection.title} (${collection.country})` : artwork.category;
  return {
    '@context': 'https://schema.org',
    '@type': 'VisualArtwork',
    name: artwork.title,
    artform: 'Mandala',
    artMedium: 'Interactive Digital SVG',
    genre: culturalTheme,
    about: culturalTheme,
    description,
    url: `${SITE_URL}/art/${artwork.id}`,
    image: DEFAULT_OG_IMAGE,
    isAccessibleForFree: true,
    creator: {
      '@type': 'Organization',
      name: 'Samaadhiya',
      url: SITE_URL,
    },
  };
}
