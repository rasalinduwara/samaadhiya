import { useEffect, useState } from 'react';

export type AccessOverride = 'free' | 'paid';

export interface DailyMandalaOverride {
  date: string; // YYYY-MM-DD (local date)
  artworkId: string;
}

export interface AdminConfigState {
  freeOverrides: Record<string, AccessOverride>;
  dailyOverride: DailyMandalaOverride | null;
}

const EMPTY_CONFIG: AdminConfigState = {
  freeOverrides: {},
  dailyOverride: null,
};

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

let cachedConfig: AdminConfigState | null = null;
let inflightPromise: Promise<AdminConfigState> | null = null;

export function todayLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseRows(rows: Array<{ key?: unknown; value?: unknown }>): AdminConfigState {
  const freeOverrides: Record<string, AccessOverride> = {};
  let dailyOverride: DailyMandalaOverride | null = null;

  for (const row of rows) {
    if (row.key === 'free_overrides' && row.value && typeof row.value === 'object' && !Array.isArray(row.value)) {
      for (const [id, val] of Object.entries(row.value as Record<string, unknown>)) {
        if (val === 'free' || val === 'paid') {
          freeOverrides[id] = val;
        }
      }
    } else if (row.key === 'daily_mandala_override' && row.value && typeof row.value === 'object') {
      const v = row.value as Record<string, unknown>;
      if (typeof v.date === 'string' && typeof v.artworkId === 'string' && v.date && v.artworkId) {
        dailyOverride = { date: v.date, artworkId: v.artworkId };
      }
    }
  }

  return { freeOverrides, dailyOverride };
}

/**
 * Fetches live public admin overrides directly via lightweight REST (no Supabase SDK download).
 * Gracefully falls back to empty overrides if offline or if Phase 2 tables are not yet migrated.
 */
export function loadAdminConfig(force = false): Promise<AdminConfigState> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return Promise.resolve(EMPTY_CONFIG);
  }
  if (cachedConfig && !force) {
    return Promise.resolve(cachedConfig);
  }
  if (inflightPromise && !force) {
    return inflightPromise;
  }

  inflightPromise = fetch(`${SUPABASE_URL}/rest/v1/admin_config?select=key,value`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  })
    .then(async (res) => {
      if (!res.ok) return EMPTY_CONFIG;
      const rows = (await res.json()) as Array<{ key?: unknown; value?: unknown }>;
      if (!Array.isArray(rows)) return EMPTY_CONFIG;
      const parsed = parseRows(rows);
      cachedConfig = parsed;
      return parsed;
    })
    .catch(() => cachedConfig ?? EMPTY_CONFIG)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function invalidateAdminConfig(next?: AdminConfigState): void {
  cachedConfig = next ?? null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('samaadhiya:admin-config-change'));
  }
}

export function useAdminConfig(): AdminConfigState {
  const [config, setConfig] = useState<AdminConfigState>(() => cachedConfig ?? EMPTY_CONFIG);

  useEffect(() => {
    let alive = true;
    const refresh = (force = false) => {
      void loadAdminConfig(force).then((next) => {
        if (alive) setConfig(next);
      });
    };

    refresh(false);

    const onChange = () => {
      if (cachedConfig) {
        setConfig(cachedConfig);
      } else {
        refresh(true);
      }
    };

    window.addEventListener('samaadhiya:admin-config-change', onChange);
    return () => {
      alive = false;
      window.removeEventListener('samaadhiya:admin-config-change', onChange);
    };
  }, []);

  return config;
}
