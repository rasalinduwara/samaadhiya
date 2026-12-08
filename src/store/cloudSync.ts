import { getSupabase, hasPendingOrStoredAuth, isCloudConfigured } from '../lib/supabase';
import type { Palette } from '../constants/palettes';
import type { FillState } from '../types';
import { loadAllSaved, saveFills } from './persistence';
import { useStudioStore } from './useStudioStore';

interface CloudArtworkRow {
  artwork_id: string;
  fills: FillState;
  updated_at: string;
}

interface CloudPaletteRow {
  palette_id: string;
  name: string;
  colors: string[];
  updated_at: string;
}

let authUnsubscribe: (() => void) | null = null;
let authListenerReady = false;
let lastSyncedUserId: string | null = null;

function redirectUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

async function ensureAuthListener(): Promise<void> {
  if (authListenerReady || !isCloudConfigured) return;
  const supabase = await getSupabase();
  if (!supabase || authListenerReady) return;
  authListenerReady = true;

  const handleSession = (userId: string | null, email: string | null) => {
    const store = useStudioStore.getState();
    store.setAuthUser(userId, email);
    if (userId && userId !== lastSyncedUserId) {
      lastSyncedUserId = userId;
      void syncAll();
    } else if (!userId) {
      lastSyncedUserId = null;
      store.setSyncStatus('idle');
    }
  };

  const { data } = await supabase.auth.getSession();
  handleSession(data.session?.user?.id ?? null, data.session?.user?.email ?? null);

  const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
    handleSession(session?.user?.id ?? null, session?.user?.email ?? null);
  });
  authUnsubscribe = () => {
    sub.subscription.unsubscribe();
    authListenerReady = false;
    authUnsubscribe = null;
  };
}

export async function signInWithGoogle(): Promise<string | null> {
  const supabase = await getSupabase();
  if (!supabase) return 'Cloud sync is not configured yet.';
  await ensureAuthListener();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: redirectUrl() },
  });
  return error ? error.message : null;
}

export async function signInWithMagicLink(email: string): Promise<string | null> {
  const supabase = await getSupabase();
  if (!supabase) return 'Cloud sync is not configured yet.';
  const clean = email.trim();
  if (!clean) return 'Please enter your email address.';
  await ensureAuthListener();
  const { error } = await supabase.auth.signInWithOtp({
    email: clean,
    options: { emailRedirectTo: redirectUrl() },
  });
  return error ? error.message : null;
}

export async function signOutCloud(): Promise<void> {
  const supabase = await getSupabase();
  if (!supabase) return;
  await supabase.auth.signOut();
  const s = useStudioStore.getState();
  s.setAuthUser(null, null);
  s.setSyncStatus('idle');
}

export async function pushArtwork(artworkId: string, fills: FillState, updatedAt: number): Promise<void> {
  const { userId, setSyncStatus } = useStudioStore.getState();
  if (!isCloudConfigured || !userId) return;
  const supabase = await getSupabase();
  if (!supabase) return;
  setSyncStatus('syncing');
  try {
    if (Object.keys(fills).length === 0) {
      const { error } = await supabase.from('user_artworks').delete().eq('user_id', userId).eq('artwork_id', artworkId);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('user_artworks').upsert(
        {
          user_id: userId,
          artwork_id: artworkId,
          fills,
          updated_at: new Date(updatedAt).toISOString(),
        },
        { onConflict: 'user_id,artwork_id' },
      );
      if (error) throw error;
    }
    setSyncStatus('synced');
  } catch {
    setSyncStatus('error');
  }
}

export async function pushPalette(palette: Palette): Promise<void> {
  const { userId, setSyncStatus } = useStudioStore.getState();
  if (!isCloudConfigured || !userId) return;
  const supabase = await getSupabase();
  if (!supabase) return;
  setSyncStatus('syncing');
  try {
    const { error } = await supabase.from('user_palettes').upsert(
      {
        user_id: userId,
        palette_id: palette.id,
        name: palette.name,
        colors: [...palette.colors],
        updated_at: new Date(palette.updatedAt ?? Date.now()).toISOString(),
      },
      { onConflict: 'user_id,palette_id' },
    );
    if (error) throw error;
    setSyncStatus('synced');
  } catch {
    setSyncStatus('error');
  }
}

export async function removeCloudPalette(paletteId: string): Promise<void> {
  const { userId, setSyncStatus } = useStudioStore.getState();
  if (!isCloudConfigured || !userId) return;
  const supabase = await getSupabase();
  if (!supabase) return;
  setSyncStatus('syncing');
  try {
    const { error } = await supabase.from('user_palettes').delete().eq('user_id', userId).eq('palette_id', paletteId);
    if (error) throw error;
    setSyncStatus('synced');
  } catch {
    setSyncStatus('error');
  }
}

/** Two-way smart merge by updatedAt timestamp for artworks and custom palettes. */
export async function syncAll(): Promise<void> {
  const store = useStudioStore.getState();
  if (!isCloudConfigured || !store.userId) return;
  const supabase = await getSupabase();
  if (!supabase) return;
  const userId = store.userId;
  store.setSyncStatus('syncing');

  try {
    // 1. Sync artworks
    const { data: artRows, error: artErr } = await supabase
      .from('user_artworks')
      .select('artwork_id, fills, updated_at')
      .eq('user_id', userId);
    if (artErr) throw artErr;

    const localArts = loadAllSaved();
    const cloudMap = new Map<string, { fills: FillState; updatedAt: number }>();
    for (const row of (artRows ?? []) as CloudArtworkRow[]) {
      cloudMap.set(row.artwork_id, { fills: row.fills ?? {}, updatedAt: Date.parse(row.updated_at) || 0 });
    }

    const toPushArts: { user_id: string; artwork_id: string; fills: FillState; updated_at: string }[] = [];
    let localChanged = false;

    for (const [id, cloud] of cloudMap) {
      const local = localArts[id];
      if (!local || cloud.updatedAt > local.updatedAt) {
        saveFills(id, cloud.fills, cloud.updatedAt);
        localChanged = true;
      }
    }
    for (const [id, local] of Object.entries(localArts)) {
      const cloud = cloudMap.get(id);
      if (!cloud || local.updatedAt > cloud.updatedAt) {
        toPushArts.push({
          user_id: userId,
          artwork_id: id,
          fills: local.fills,
          updated_at: new Date(local.updatedAt).toISOString(),
        });
      }
    }
    if (toPushArts.length) {
      const { error } = await supabase.from('user_artworks').upsert(toPushArts, { onConflict: 'user_id,artwork_id' });
      if (error) throw error;
    }

    // 2. Sync custom palettes
    const { data: palRows, error: palErr } = await supabase
      .from('user_palettes')
      .select('palette_id, name, colors, updated_at')
      .eq('user_id', userId);
    if (palErr) throw palErr;

    const localPalettes = useStudioStore.getState().customPalettes;
    const merged = new Map<string, Palette>();
    for (const p of localPalettes) merged.set(p.id, p);

    const toPushPalettes: { user_id: string; palette_id: string; name: string; colors: string[]; updated_at: string }[] = [];
    const cloudPalMap = new Map<string, Palette>();
    for (const row of (palRows ?? []) as CloudPaletteRow[]) {
      const cp: Palette = {
        id: row.palette_id,
        name: row.name,
        colors: Array.isArray(row.colors) ? row.colors : [],
        custom: true,
        updatedAt: Date.parse(row.updated_at) || 0,
      };
      cloudPalMap.set(cp.id, cp);
      const local = merged.get(cp.id);
      if (!local || (cp.updatedAt ?? 0) > (local.updatedAt ?? 0)) {
        merged.set(cp.id, cp);
        localChanged = true;
      }
    }
    for (const p of localPalettes) {
      const cloud = cloudPalMap.get(p.id);
      if (!cloud || (p.updatedAt ?? 0) > (cloud.updatedAt ?? 0)) {
        toPushPalettes.push({
          user_id: userId,
          palette_id: p.id,
          name: p.name,
          colors: [...p.colors],
          updated_at: new Date(p.updatedAt ?? Date.now()).toISOString(),
        });
      }
    }
    if (toPushPalettes.length) {
      const { error } = await supabase.from('user_palettes').upsert(toPushPalettes, { onConflict: 'user_id,palette_id' });
      if (error) throw error;
    }

    const sortedPalettes = [...merged.values()].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    useStudioStore.getState().setCustomPalettes(sortedPalettes);
    if (localChanged) useStudioStore.getState().bumpSyncVersion();
    useStudioStore.getState().setSyncStatus('synced');
  } catch {
    useStudioStore.getState().setSyncStatus('error');
  }
}

/**
 * Initializes Supabase auth only when an existing session or OAuth callback is detected,
 * keeping the initial bundle light for local-first visitors.
 */
export function initCloudAuth(): () => void {
  if (!isCloudConfigured) return () => undefined;
  if (hasPendingOrStoredAuth()) {
    void ensureAuthListener();
  }
  return () => {
    authUnsubscribe?.();
  };
}
