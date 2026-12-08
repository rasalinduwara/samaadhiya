import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isCloudConfigured = Boolean(url && anonKey);

let clientPromise: Promise<SupabaseClient | null> | null = null;

/**
 * Checks whether the browser already has a persisted Supabase auth session
 * or is returning from an OAuth / Magic Link callback, so we avoid downloading
 * the Supabase SDK upfront for anonymous local-only visitors.
 */
export function hasPendingOrStoredAuth(): boolean {
  if (!isCloudConfigured || typeof window === 'undefined') return false;
  const hash = window.location.hash;
  const search = window.location.search;
  if (
    hash.includes('access_token=') ||
    hash.includes('refresh_token=') ||
    search.includes('code=') ||
    search.includes('token_hash=')
  ) {
    return true;
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        return true;
      }
    }
  } catch {
    /* ignore storage errors */
  }
  return false;
}

/** Lazily loads @supabase/supabase-js and returns the singleton client. */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!isCloudConfigured) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(url!, anonKey!, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }),
    );
  }
  return clientPromise;
}
