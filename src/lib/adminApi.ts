import { getSupabase } from './supabase';
import {
  invalidateAdminConfig,
  type AccessOverride,
  type DailyMandalaOverride,
} from './adminConfig';

export interface AdminUserStat {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  artworks_count: number;
  palettes_count: number;
}

export interface AdminDashboardStats {
  total_users: number;
  total_synced_artworks: number;
  total_custom_palettes: number;
  users: AdminUserStat[];
}

export interface VipKeyRow {
  code: string;
  label: string;
  recipient_email: string;
  product_type: 'sanctuary' | 'flagshipBook';
  variant: string;
  active: boolean;
  uses_count: number;
  last_used_at: string | null;
  created_at: string;
  revoked_at: string | null;
}

export interface LicenseEventRow {
  id: string;
  license_key_masked: string;
  product_type: string;
  product_id: string;
  buyer_email: string;
  variant: string;
  recurrence: string;
  source: 'gumroad' | 'vip';
  created_at: string;
}

const VIP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateVipCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => VIP_ALPHABET[b % VIP_ALPHABET.length]).join('');
  return `SAMA-VIP-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export async function fetchAdminDashboardStats(): Promise<{
  data: AdminDashboardStats | null;
  error: string | null;
}> {
  const supabase = await getSupabase();
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('get_admin_dashboard_stats');
  if (error) return { data: null, error: error.message };
  return { data: data as AdminDashboardStats, error: null };
}

export async function fetchVipKeys(): Promise<{ data: VipKeyRow[]; error: string | null }> {
  const supabase = await getSupabase();
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('vip_keys')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as VipKeyRow[], error: null };
}

export async function createVipKey(input: {
  label: string;
  recipientEmail: string;
  productType: 'sanctuary' | 'flagshipBook';
  variant: string;
}): Promise<{ data: VipKeyRow | null; error: string | null }> {
  const supabase = await getSupabase();
  if (!supabase) return { data: null, error: 'Supabase is not configured.' };
  const code = generateVipCode();
  const { data, error } = await supabase
    .from('vip_keys')
    .insert({
      code,
      label: input.label.trim() || 'Complimentary Guest',
      recipient_email: input.recipientEmail.trim(),
      product_type: input.productType,
      variant: input.variant.trim() || 'Complimentary VIP',
      active: true,
    })
    .select()
    .single();
  if (error) return { data: null, error: error.message };
  return { data: data as VipKeyRow, error: null };
}

export async function setVipKeyActive(
  code: string,
  active: boolean,
): Promise<{ error: string | null }> {
  const supabase = await getSupabase();
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('vip_keys')
    .update({
      active,
      revoked_at: active ? null : new Date().toISOString(),
    })
    .eq('code', code);
  return { error: error ? error.message : null };
}

export async function fetchLicenseEvents(
  limit = 50,
): Promise<{ data: LicenseEventRow[]; error: string | null }> {
  const supabase = await getSupabase();
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('license_events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as LicenseEventRow[], error: null };
}

export async function saveFreeOverrides(
  freeOverrides: Record<string, AccessOverride>,
  currentDaily: DailyMandalaOverride | null,
): Promise<{ error: string | null }> {
  const supabase = await getSupabase();
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('admin_config').upsert(
    {
      key: 'free_overrides',
      value: freeOverrides,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' },
  );
  if (!error) {
    invalidateAdminConfig({ freeOverrides, dailyOverride: currentDaily });
  }
  return { error: error ? error.message : null };
}

export async function saveDailyOverride(
  dailyOverride: DailyMandalaOverride | null,
  currentFreeOverrides: Record<string, AccessOverride>,
): Promise<{ error: string | null }> {
  const supabase = await getSupabase();
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('admin_config').upsert(
    {
      key: 'daily_mandala_override',
      value: dailyOverride ?? {},
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' },
  );
  if (!error) {
    invalidateAdminConfig({ freeOverrides: currentFreeOverrides, dailyOverride });
  }
  return { error: error ? error.message : null };
}
