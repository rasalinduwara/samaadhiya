import type { ArtworkMeta } from '../types';
import type { StoredEntitlements } from './entitlements';

export type BookFormatId = 'online' | 'square' | 'a4-single' | 'bundle';

export interface BookFormatOption {
  id: BookFormatId;
  access: 'online' | 'pdf';
  label: string;
  shortLabel: string;
  spec: string;
  pages: number;
  priceUsd: number;
  badge?: string;
}

export interface PrintableBook {
  id: string;
  title: string;
  subtitle: string;
  tagline: string;
  description: string;
  artworkCount: number;
  tiers: string;
  collectionIds: string[];
  featured?: boolean;
  /** Live Gumroad product URL when published; omit while a folio is coming soon. */
  gumroadUrl?: string;
  /** Artwork IDs from catalog.json used for the cover emblem and interactive "Look Inside" preview */
  previewArtworkIds: string[];
  formats: BookFormatOption[];
}

export const PRINTABLE_BOOKS: PrintableBook[] = [
  {
    id: 'complex-mandalas-world',
    title: 'Complex Mandalas of the World',
    subtitle: 'Deep Focus Collector Edition',
    tagline:
      '53 intricate & deep-focus true-vector mandalas across 6 cultural traditions — available in Square 8.5×8.5 in and marker-safe A4 Single-Sided editions.',
    description:
      'Compiled directly from Samaadhiya’s true-vector archive across Sri Lanka, Japan, Morocco, India, Mexico, and Greece. Every printable plate is calibrated with crisp 1.3pt dark charcoal outlines on pure white paper, generous 0.75-inch framing margins, and a quiet one-line cultural note.',
    artworkCount: 53,
    tiers: 'Intricate & Deep Focus',
    collectionIds: ['sri-lanka', 'japan', 'morocco', 'india', 'mexico', 'greece'],
    featured: true,
    gumroadUrl: 'https://rasalind.gumroad.com/l/complex-mandalas-world',
    previewArtworkIds: [
      'anuradhapura-moonstone',
      'shoji-blossom-vault',
      'alhambra-star-vault',
      'madurai-kolam-sanctum',
    ],
    formats: [
      {
        id: 'online',
        access: 'online',
        label: 'Online Digital Edition',
        shortLabel: 'Online Edition',
        spec: 'Color all 53 plates online (no PDF download) + license key',
        pages: 53,
        priceUsd: 8,
        badge: 'Half Price',
      },
      {
        id: 'square',
        access: 'pdf',
        label: 'Square 8.5 × 8.5 in PDF',
        shortLabel: 'Square PDF',
        spec: '61-page true-vector printable PDF + includes online access',
        pages: 61,
        priceUsd: 16,
      },
      {
        id: 'a4-single',
        access: 'pdf',
        label: 'A4 Single-Sided PDF',
        shortLabel: 'A4 Single',
        spec: '112-page marker-safe PDF with blank backs + online access',
        pages: 112,
        priceUsd: 19,
        badge: 'Marker-safe',
      },
      {
        id: 'bundle',
        access: 'pdf',
        label: 'Complete Print Bundle',
        shortLabel: 'Full Bundle',
        spec: 'Both Square & A4 printable PDFs + includes online access',
        pages: 173,
        priceUsd: 24,
        badge: 'Best Value',
      },
    ],
  },
  {
    id: 'sri-lanka-heritage',
    title: 'Lotus & Moonstone',
    subtitle: 'Sri Lanka Heritage Folio',
    tagline: 'Carved Sandakada Pahana rings, Kandyan Liyawel vines, and temple lotus geometry.',
    description:
      'Inspired by Anuradhapura stone carvings and highland floral motifs. Ideal for colored pencils, fineliners, and slow afternoons.',
    artworkCount: 24,
    tiers: 'Balanced → Deep Focus',
    collectionIds: ['sri-lanka'],
    previewArtworkIds: ['anuradhapura-moonstone', 'kandyan-liyawel', 'sigiriya-lotus'],
    formats: [
      {
        id: 'online',
        access: 'online',
        label: 'Color Online',
        shortLabel: 'Online',
        spec: '24 curated plates',
        pages: 24,
        priceUsd: 5,
      },
      {
        id: 'square',
        access: 'pdf',
        label: 'Square PDF',
        shortLabel: 'Square PDF',
        spec: 'True-vector Square PDF',
        pages: 38,
        priceUsd: 10,
      },
      {
        id: 'a4-single',
        access: 'pdf',
        label: 'A4 Single-Sided',
        shortLabel: 'A4 Single',
        spec: 'Marker-safe A4 PDF',
        pages: 70,
        priceUsd: 12,
      },
    ],
  },
  {
    id: 'japan-zen-lattice',
    title: 'Kumiko & Sakura',
    subtitle: 'Japan Zen Folio',
    tagline: 'Cedar woodwork lattices, chrysanthemum crests, and quiet Kyoto temple symmetry.',
    description:
      'Precision geometric star grids paired with gentle botanical petals — crafted for meditative focus and crisp fine-tip pens.',
    artworkCount: 8,
    tiers: 'Gentle → Deep Focus',
    collectionIds: ['japan'],
    previewArtworkIds: ['shoji-blossom-vault', 'asanoha-star-lattice', 'kiku-chrysanthemum'],
    formats: [
      {
        id: 'online',
        access: 'online',
        label: 'Color Online',
        shortLabel: 'Online',
        spec: '8 curated plates',
        pages: 8,
        priceUsd: 5,
      },
      {
        id: 'square',
        access: 'pdf',
        label: 'Square PDF',
        shortLabel: 'Square PDF',
        spec: 'True-vector Square PDF',
        pages: 9,
        priceUsd: 10,
      },
      {
        id: 'a4-single',
        access: 'pdf',
        label: 'A4 Single-Sided',
        shortLabel: 'A4 Single',
        spec: 'Marker-safe A4 PDF',
        pages: 13,
        priceUsd: 12,
      },
    ],
  },
  {
    id: 'morocco-zellige-stars',
    title: 'Courtyard Zellige',
    subtitle: 'Morocco Geometric Folio',
    tagline: 'Interlacing star rosettes, Alhambra vaults, and Fez tilework medallions.',
    description:
      'Crisp 8-, 12-, and 16-fold Islamic geometric tessellations calibrated for jewel-toned palettes.',
    artworkCount: 8,
    tiers: 'Gentle → Deep Focus',
    collectionIds: ['morocco'],
    previewArtworkIds: ['alhambra-star-vault', 'marrakech-zellige-star', 'fez-star-medallion'],
    formats: [
      {
        id: 'online',
        access: 'online',
        label: 'Color Online',
        shortLabel: 'Online',
        spec: '8 curated plates',
        pages: 8,
        priceUsd: 5,
      },
      {
        id: 'square',
        access: 'pdf',
        label: 'Square PDF',
        shortLabel: 'Square PDF',
        spec: 'True-vector Square PDF',
        pages: 9,
        priceUsd: 10,
      },
      {
        id: 'a4-single',
        access: 'pdf',
        label: 'A4 Single-Sided',
        shortLabel: 'A4 Single',
        spec: 'Marker-safe A4 PDF',
        pages: 13,
        priceUsd: 12,
      },
    ],
  },
  {
    id: 'india-sacred-kolam',
    title: 'Sacred Kolam & Yantra',
    subtitle: 'India Meditative Folio',
    tagline: 'Threshold kolam weaves, temple yantra blooms, and Diwali lamp rings.',
    description:
      'Radiating devotional geometry designed for unhurried contemplation online or on paper.',
    artworkCount: 8,
    tiers: 'Gentle → Deep Focus',
    collectionIds: ['india'],
    previewArtworkIds: ['madurai-kolam-sanctum', 'temple-yantra-bloom', 'sacred-kolam-weave'],
    formats: [
      {
        id: 'online',
        access: 'online',
        label: 'Color Online',
        shortLabel: 'Online',
        spec: '8 curated plates',
        pages: 8,
        priceUsd: 5,
      },
      {
        id: 'square',
        access: 'pdf',
        label: 'Square PDF',
        shortLabel: 'Square PDF',
        spec: 'True-vector Square PDF',
        pages: 9,
        priceUsd: 10,
      },
      {
        id: 'a4-single',
        access: 'pdf',
        label: 'A4 Single-Sided',
        shortLabel: 'A4 Single',
        spec: 'Marker-safe A4 PDF',
        pages: 13,
        priceUsd: 12,
      },
    ],
  },
];

/** Returns the curated artworks belonging to a given book volume. */
export function getBookArtworks(book: PrintableBook, artworks: ArtworkMeta[]): ArtworkMeta[] {
  if (book.id === 'complex-mandalas-world') {
    return artworks.filter((a) => a.tier === 'intricate' || a.tier === 'deep-focus');
  }
  const inCol = artworks.filter((a) => book.collectionIds.includes(a.collectionId));
  if (book.id === 'sri-lanka-heritage') {
    return inCol.filter((a) => a.tier !== 'gentle').slice(0, book.artworkCount);
  }
  return inCol.slice(0, book.artworkCount);
}

/** True when a user has unlocked this book via Sanctuary membership or a book license key. */
export function isBookUnlocked(bookId: string, entitlements: StoredEntitlements): boolean {
  if (entitlements.sanctuary?.active) return true;
  return Boolean(entitlements.books[bookId]);
}

/** Returns all book volumes currently unlocked for this user. */
export function getUnlockedBooks(entitlements: StoredEntitlements): PrintableBook[] {
  return PRINTABLE_BOOKS.filter((b) => isBookUnlocked(b.id, entitlements));
}
