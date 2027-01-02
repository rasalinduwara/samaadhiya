import { useEffect, useMemo, useState } from 'react';
import type { ArtworkMeta } from '../types';
import { useCatalog } from './useCatalog';
import { hasBookPdfAccess, loadEntitlements, type StoredEntitlements } from '../data/entitlements';
import { loadFills } from '../store/persistence';
import { useAdminConfig, type AccessOverride } from '../lib/adminConfig';

export const FREE_CUSTOM_SAVE_LIMIT = 3;
export const FREE_PALETTE_COUNT = 4;

/**
 * Deterministic 50/50 free-vs-paid split across all 105 mandalas (53 Free / 52 Paid):
 * - 100% of Gentle (simple) artworks are free (27/27)
 * - Balanced (medium): 15 free / 10 paid (10 in Sri Lanka + 1 per world country)
 * - Intricate (higher complex): 8 free / 18 paid (3 in Sri Lanka + 1 per world country)
 * - Deep Focus (highest complex): 3 free / 24 paid (3 taste-makers in Sri Lanka)
 */
export function buildFreeArtworkIds(
  artworks: ArtworkMeta[],
  freeOverrides?: Record<string, AccessOverride>,
): Set<string> {
  const freeIds = new Set<string>();
  const byColTier = new Map<string, ArtworkMeta[]>();

  for (const art of artworks) {
    if (art.tier === 'gentle') {
      freeIds.add(art.id);
      continue;
    }
    const key = `${art.collectionId}:${art.tier}`;
    const list = byColTier.get(key) ?? [];
    list.push(art);
    byColTier.set(key, list);
  }

  for (const [key, list] of byColTier) {
    const tier = key.split(':')[1] as ArtworkMeta['tier'];
    let freeQuota = 0;
    if (tier === 'balanced') {
      freeQuota = list.length <= 2 ? 1 : Math.round(list.length * 0.67);
    } else if (tier === 'intricate') {
      freeQuota = list.length <= 2 ? 1 : 3;
    } else if (tier === 'deep-focus') {
      freeQuota = list.length > 5 ? 3 : 0;
    }
    for (let i = 0; i < Math.min(freeQuota, list.length); i++) {
      freeIds.add(list[i].id);
    }
  }

  if (freeOverrides) {
    for (const [id, mode] of Object.entries(freeOverrides)) {
      if (mode === 'free') freeIds.add(id);
      else if (mode === 'paid') freeIds.delete(id);
    }
  }

  return freeIds;
}

export function isPremiumArtwork(art: ArtworkMeta, freeIds?: Set<string>): boolean {
  if (freeIds) return !freeIds.has(art.id);
  if (art.tier === 'gentle') return false;
  return art.tier === 'deep-focus';
}

/**
 * Checks whether an artwork is unlocked for coloring.
 * Grandfathering guarantee: if the user already has saved coloring progress for
 * this artwork on their device, it ALWAYS stays unlocked so no work is ever lost.
 */
export function isArtworkUnlocked(
  art: ArtworkMeta,
  entitlements: StoredEntitlements,
  freeIds?: Set<string>,
): boolean {
  if (!isPremiumArtwork(art, freeIds)) return true;
  if (entitlements.sanctuary?.active) return true;
  if (
    entitlements.books['complex-mandalas-world'] &&
    (art.tier === 'intricate' || art.tier === 'deep-focus')
  ) {
    return true;
  }
  // Grandfather any artwork the user already started coloring on this device
  if (Object.keys(loadFills(art.id)).length > 0) return true;
  return false;
}

export function useEntitlements() {
  const { artworks } = useCatalog();
  const { freeOverrides } = useAdminConfig();
  const [entitlements, setEntitlements] = useState<StoredEntitlements>(() => loadEntitlements());
  const freeIds = useMemo(
    () => (artworks ? buildFreeArtworkIds(artworks, freeOverrides) : undefined),
    [artworks, freeOverrides],
  );

  useEffect(() => {
    const sync = () => setEntitlements(loadEntitlements());
    window.addEventListener('samaadhiya:entitlements-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('samaadhiya:entitlements-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const isSanctuary = Boolean(entitlements.sanctuary?.active);

  /**
   * True when the user can print or download blank outlines for this artwork:
   * - All free artworks (and grandfathered progress) are always printable
   * - Sanctuary members and Printable PDF Edition buyers can print paid plates
   * - $8 Online-only E-Book buyers can color & save watermarked colored PNGs,
   *   but cannot print or download blank outlines of paid book plates.
   */
  const canPrintArtwork = (art: ArtworkMeta): boolean => {
    if (!isPremiumArtwork(art, freeIds)) return true;
    if (isSanctuary) return true;
    if (hasBookPdfAccess('complex-mandalas-world', entitlements)) return true;
    if (Object.keys(loadFills(art.id)).length > 0 && !entitlements.books['complex-mandalas-world']) {
      return true;
    }
    return false;
  };

  return {
    entitlements,
    isSanctuary,
    freeIds,
    isArtworkUnlocked: (art: ArtworkMeta) => isArtworkUnlocked(art, entitlements, freeIds),
    canPrintArtwork,
    hasBookPdfAccess: (bookId: string) => hasBookPdfAccess(bookId, entitlements),
  };
}
