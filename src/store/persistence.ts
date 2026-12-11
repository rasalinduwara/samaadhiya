import type { FillState } from '../types';
import type { GeneratorParams } from '../engine/mandalaGenerator';

const ART_PREFIX = 'samaadhiya_art_';

export interface SavedArt {
  fills: FillState;
  updatedAt: number;
}

export function loadFills(artworkId: string): FillState {
  try {
    const raw = localStorage.getItem(ART_PREFIX + artworkId);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<SavedArt>;
    return parsed.fills && typeof parsed.fills === 'object' ? parsed.fills : {};
  } catch {
    return {};
  }
}

export function saveFills(artworkId: string, fills: FillState, updatedAt = Date.now()): number {
  try {
    if (Object.keys(fills).length === 0) {
      localStorage.removeItem(ART_PREFIX + artworkId);
    } else {
      const data: SavedArt = { fills, updatedAt };
      localStorage.setItem(ART_PREFIX + artworkId, JSON.stringify(data));
    }
  } catch {
    /* storage full or unavailable — coloring continues in memory */
  }
  return updatedAt;
}

/** All saved artworks: id → saved record. */
export function loadAllSaved(): Record<string, SavedArt> {
  const out: Record<string, SavedArt> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(ART_PREFIX)) continue;
      const parsed = JSON.parse(localStorage.getItem(key) ?? 'null') as SavedArt | null;
      if (parsed?.fills && Object.keys(parsed.fills).length) out[key.slice(ART_PREFIX.length)] = parsed;
    }
  } catch {
    /* ignore */
  }
  return out;
}

export function createDebounced<T extends unknown[]>(fn: (...args: T) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: T | null = null;
  const run = (...args: T) => {
    pending = args;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (pending) fn(...pending);
      pending = null;
    }, ms);
  };
  run.flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (pending) fn(...pending);
    pending = null;
  };
  return run;
}

// ---------------------------------------------------------------------------
// IndexedDB (for larger binary saves such as the freehand canvas)
// ---------------------------------------------------------------------------
const DB_NAME = 'samaadhiya';
const STORE = 'kv';
let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

export async function idbSet(key: string, value: Blob | null): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      if (value) tx.objectStore(STORE).put(value, key);
      else tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}

export async function idbGet(key: string): Promise<Blob | undefined> {
  try {
    const db = await openDb();
    return await new Promise<Blob | undefined>((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Saved Freehand Drawings (metadata in localStorage + PNG blobs in IndexedDB)
// ---------------------------------------------------------------------------
const DRAWINGS_KEY = 'samaadhiya_drawings';

export interface SavedDrawingMeta {
  id: string;
  title: string;
  updatedAt: number;
  folds: number;
  mirror: boolean;
}

export function loadDrawingList(): SavedDrawingMeta[] {
  try {
    const raw = localStorage.getItem(DRAWINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedDrawingMeta[]) : [];
  } catch {
    return [];
  }
}

export async function saveNamedDrawing(meta: SavedDrawingMeta, blob: Blob): Promise<SavedDrawingMeta[]> {
  await idbSet(`drawing_${meta.id}`, blob);
  const existing = loadDrawingList().filter((d) => d.id !== meta.id);
  const next = [meta, ...existing].sort((a, b) => b.updatedAt - a.updatedAt);
  try {
    localStorage.setItem(DRAWINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

export async function loadNamedDrawingBlob(id: string): Promise<Blob | undefined> {
  return idbGet(`drawing_${id}`);
}

export async function deleteNamedDrawing(id: string): Promise<SavedDrawingMeta[]> {
  await idbSet(`drawing_${id}`, null);
  const next = loadDrawingList().filter((d) => d.id !== id);
  try {
    localStorage.setItem(DRAWINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

// ---------------------------------------------------------------------------
// Saved Generated Mandalas (params + fills in localStorage — tiny JSON)
// ---------------------------------------------------------------------------
const CUSTOM_MANDALAS_KEY = 'samaadhiya_saved_custom_mandalas_v1';

export interface SavedCustomMandala {
  id: string;
  title: string;
  params: GeneratorParams;
  fills: FillState;
  regionCount: number;
  updatedAt: number;
}

export function loadSavedCustomMandalas(): SavedCustomMandala[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MANDALAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedCustomMandala[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomMandalaItem(item: SavedCustomMandala): SavedCustomMandala[] {
  const existing = loadSavedCustomMandalas().filter((m) => m.id !== item.id);
  const next = [item, ...existing].sort((a, b) => b.updatedAt - a.updatedAt);
  try {
    localStorage.setItem(CUSTOM_MANDALAS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

export function deleteSavedCustomMandala(id: string): SavedCustomMandala[] {
  const next = loadSavedCustomMandalas().filter((m) => m.id !== id);
  try {
    localStorage.setItem(CUSTOM_MANDALAS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}
