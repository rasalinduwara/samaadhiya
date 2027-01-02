-- Samaadhiya — Admin Panel Phase 2 Schema (Supabase Postgres)
-- Safe to run multiple times (idempotent).
-- Adds:
--   1. public.admin_config (live Free/Paid artwork overrides & Daily Mandala pick)
--   2. public.vip_keys (complimentary VIP Sanctuary / E-Book gift keys)
--   3. public.license_events (verified Gumroad & VIP license activation log)
--   4. Owner-locked RPCs for live user/sync stats + Worker VIP/event helpers

-- Helper: checks whether the current JWT belongs to the Samaadhiya owner
create or replace function public.is_samaadhiya_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'rasalinduwara@gmail.com';
$$;

-- 1. Live site configuration overrides (public read, owner-only write)
create table if not exists public.admin_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.admin_config enable row level security;

drop policy if exists "Public can read admin_config" on public.admin_config;
create policy "Public can read admin_config"
  on public.admin_config for select
  using (true);

drop policy if exists "Admin can manage admin_config" on public.admin_config;
create policy "Admin can manage admin_config"
  on public.admin_config for all
  using (public.is_samaadhiya_admin())
  with check (public.is_samaadhiya_admin());

-- 2. Complimentary VIP keys (owner-only table access; verified via RPC)
create table if not exists public.vip_keys (
  code text primary key,
  label text not null default '',
  recipient_email text not null default '',
  product_type text not null default 'sanctuary' check (product_type in ('sanctuary', 'flagshipBook')),
  variant text not null default 'Complimentary VIP',
  active boolean not null default true,
  uses_count integer not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table public.vip_keys enable row level security;

drop policy if exists "Admin can manage vip_keys" on public.vip_keys;
create policy "Admin can manage vip_keys"
  on public.vip_keys for all
  using (public.is_samaadhiya_admin())
  with check (public.is_samaadhiya_admin());

-- 3. Verified license activation log (owner-only read/delete; written via Worker RPC)
create table if not exists public.license_events (
  id uuid primary key default gen_random_uuid(),
  license_key_masked text not null,
  product_type text not null,
  product_id text not null default '',
  buyer_email text not null default '',
  variant text not null default '',
  recurrence text not null default '',
  source text not null default 'gumroad' check (source in ('gumroad', 'vip')),
  created_at timestamptz not null default now()
);

create index if not exists idx_license_events_created_at
  on public.license_events (created_at desc);

alter table public.license_events enable row level security;

drop policy if exists "Admin can read license_events" on public.license_events;
create policy "Admin can read license_events"
  on public.license_events for select
  using (public.is_samaadhiya_admin());

drop policy if exists "Admin can delete license_events" on public.license_events;
create policy "Admin can delete license_events"
  on public.license_events for delete
  using (public.is_samaadhiya_admin());

-- 4. RPC: Verify a single VIP key by exact code (used by /api/verify-license Worker)
create or replace function public.verify_vip_key(
  p_code text,
  p_increment boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.vip_keys%rowtype;
  v_clean text := upper(trim(coalesce(p_code, '')));
begin
  if length(v_clean) < 8 then
    return jsonb_build_object('ok', false, 'found', false);
  end if;

  select * into v_row
  from public.vip_keys
  where upper(code) = v_clean
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'found', false);
  end if;

  if not v_row.active then
    return jsonb_build_object('ok', false, 'found', true, 'revoked', true);
  end if;

  if p_increment then
    update public.vip_keys
    set uses_count = uses_count + 1,
        last_used_at = now()
    where code = v_row.code;
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'product_type', v_row.product_type,
    'variant', v_row.variant,
    'recipient_email', v_row.recipient_email,
    'label', v_row.label
  );
end;
$$;

grant execute on function public.verify_vip_key(text, boolean) to anon, authenticated;

-- 5. RPC: Record a verified license activation event (used by /api/verify-license Worker)
create or replace function public.log_license_event(
  p_license_key_masked text,
  p_product_type text,
  p_product_id text default '',
  p_buyer_email text default '',
  p_variant text default '',
  p_recurrence text default '',
  p_source text default 'gumroad'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if trim(coalesce(p_license_key_masked, '')) = '' or trim(coalesce(p_product_type, '')) = '' then
    return;
  end if;
  if p_source not in ('gumroad', 'vip') then
    return;
  end if;

  insert into public.license_events (
    license_key_masked,
    product_type,
    product_id,
    buyer_email,
    variant,
    recurrence,
    source
  ) values (
    left(trim(p_license_key_masked), 48),
    left(trim(p_product_type), 32),
    left(trim(coalesce(p_product_id, '')), 64),
    left(trim(coalesce(p_buyer_email, '')), 160),
    left(trim(coalesce(p_variant, '')), 120),
    left(trim(coalesce(p_recurrence, '')), 48),
    p_source
  );
end;
$$;

grant execute on function public.log_license_event(text, text, text, text, text, text, text) to anon, authenticated;

-- 6. RPC: Owner-only live Supabase user & cloud-sync metrics
create or replace function public.get_admin_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_total_users integer;
  v_total_artworks integer;
  v_total_palettes integer;
  v_users jsonb;
begin
  if not public.is_samaadhiya_admin() then
    raise exception 'Unauthorized';
  end if;

  select count(*)::integer into v_total_users from auth.users;
  select count(*)::integer into v_total_artworks from public.user_artworks;
  select count(*)::integer into v_total_palettes from public.user_palettes;

  select coalesce(
    jsonb_agg(row_to_json(u_row) order by u_row.created_at desc),
    '[]'::jsonb
  )
  into v_users
  from (
    select
      u.id,
      coalesce(u.email, '') as email,
      u.created_at,
      u.last_sign_in_at,
      coalesce(a.artworks_count, 0) as artworks_count,
      coalesce(p.palettes_count, 0) as palettes_count
    from auth.users u
    left join (
      select user_id, count(*)::integer as artworks_count
      from public.user_artworks
      group by user_id
    ) a on a.user_id = u.id
    left join (
      select user_id, count(*)::integer as palettes_count
      from public.user_palettes
      group by user_id
    ) p on p.user_id = u.id
    order by u.created_at desc
    limit 100
  ) u_row;

  return jsonb_build_object(
    'total_users', v_total_users,
    'total_synced_artworks', v_total_artworks,
    'total_custom_palettes', v_total_palettes,
    'users', v_users
  );
end;
$$;

grant execute on function public.get_admin_dashboard_stats() to authenticated;

-- 7. Explicit table-level privileges (protected by RLS policies above)
grant select on public.admin_config to anon, authenticated;
grant insert, update, delete on public.admin_config to authenticated;
grant select, insert, update, delete on public.vip_keys to authenticated;
grant select, delete on public.license_events to authenticated;
