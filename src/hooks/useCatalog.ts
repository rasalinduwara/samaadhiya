import { useEffect, useState } from 'react';
import type { ArtworkMeta, Catalog, WorldCollection } from '../types';
import { assetUrl } from '../engine/svgColoring';
import { todayLocalDateKey, type DailyMandalaOverride } from '../lib/adminConfig';

let catalogPromise: Promise<Catalog> | null = null;

export function loadCatalog(): Promise<Catalog> {
  if (!catalogPromise) {
    catalogPromise = fetch(assetUrl('artworks/catalog.json')).then((r) => {
      if (!r.ok) throw new Error('Catalog failed to load');
      return r.json() as Promise<Catalog>;
    });
    catalogPromise.catch(() => {
      catalogPromise = null;
    });
  }
  return catalogPromise;
}

export function useCatalog(): {
  artworks: ArtworkMeta[] | null;
  collections: WorldCollection[];
  error: string | null;
} {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then((c) => alive && setCatalog(c))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Could not load artworks'));
    return () => {
      alive = false;
    };
  }, []);
  return {
    artworks: catalog?.artworks ?? null,
    collections: catalog?.collections ?? [],
    error,
  };
}

/** The daily mandala — stable for a calendar day, always chosen from the free Gentle tier unless overridden by admin. */
export function pickDailyMandala(
  artworks: ArtworkMeta[],
  date = new Date(),
  dailyOverride?: DailyMandalaOverride | null,
): ArtworkMeta | undefined {
  if (dailyOverride && dailyOverride.date === todayLocalDateKey(date)) {
    const picked = artworks.find((a) => a.id === dailyOverride.artworkId);
    if (picked) return picked;
  }
  const pool = artworks.filter((a) => a.tier === 'gentle');
  const list = pool.length ? pool : artworks;
  if (!list.length) return undefined;
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86_400_000);
  return list[(day * 7 + date.getFullYear()) % list.length];
}
