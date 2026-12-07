-- KODA Supabase Postgres Schema (Production Hardened)
-- Supports SUPABASE_URL + SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY).
-- When unset, Koda runs keyless in-memory.

create table if not exists public.koda_startups (
  id text primary key,
  name text not null,
  domain text not null,
  city text not null,
  sector text not null,
  stage text not null,
  payload jsonb not null,
  is_live_discovered boolean not null default false,
  last_synced_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_koda_startups_domain on public.koda_startups (domain);
create index if not exists idx_koda_startups_city_stage on public.koda_startups (city, stage);

create table if not exists public.koda_founders (
  id text primary key,
  startup_id text not null references public.koda_startups(id) on delete cascade,
  name text not null,
  payload jsonb not null,
  dns_checked_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_koda_founders_startup on public.koda_founders (startup_id);

create table if not exists public.koda_sync_runs (
  id uuid primary key default gen_random_uuid(),
  synced_at timestamptz not null default now(),
  ats_boards_checked integer not null default 0 check (ats_boards_checked >= 0),
  new_jobs_ingested integer not null default 0 check (new_jobs_ingested >= 0),
  new_startups_discovered integer not null default 0 check (new_startups_discovered >= 0),
  dns_verified_count integer not null default 0 check (dns_verified_count >= 0),
  summary jsonb not null default '[]'::jsonb
);

create index if not exists idx_koda_sync_runs_synced_at on public.koda_sync_runs (synced_at desc);

create table if not exists public.koda_outreach_records (
  id text primary key,
  founder_id text not null,
  startup_id text not null,
  stage text not null,
  provider text not null,
  safe_to_email text not null,
  thread_id text,
  message_id text,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_koda_outreach_founder_startup on public.koda_outreach_records (founder_id, startup_id);
create index if not exists idx_koda_outreach_updated_at on public.koda_outreach_records (updated_at desc);

-- Per-user authentication, private workspace persistence, and 30-day email verification cache
-- Accessed strictly server-side using SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY.
create table if not exists public.koda_users (
  email text primary key check (email = lower(btrim(email))),
  name text not null,
  password_hash text not null,
  provider text not null default 'email' check (provider in ('email', 'google')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Note: intentionally no FK to koda_users(email) so Google OAuth sessions can persist workspaces cleanly.
create table if not exists public.koda_user_workspaces (
  user_email text primary key check (user_email = lower(btrim(user_email))),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.koda_email_verifications (
  cache_key text primary key,
  domain text not null check (domain = lower(btrim(domain))),
  email_address text not null check (email_address = lower(btrim(email_address))),
  payload jsonb not null,
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > verified_at)
);

create index if not exists idx_koda_email_verifications_expires on public.koda_email_verifications (expires_at);
create index if not exists idx_koda_email_verifications_domain on public.koda_email_verifications (domain);

-- Auto-maintain updated_at with fixed search_path
create or replace function public.koda_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists trg_koda_startups_updated_at on public.koda_startups;
create trigger trg_koda_startups_updated_at
  before update on public.koda_startups
  for each row execute function public.koda_set_updated_at();

drop trigger if exists trg_koda_founders_updated_at on public.koda_founders;
create trigger trg_koda_founders_updated_at
  before update on public.koda_founders
  for each row execute function public.koda_set_updated_at();

drop trigger if exists trg_koda_outreach_updated_at on public.koda_outreach_records;
create trigger trg_koda_outreach_updated_at
  before update on public.koda_outreach_records
  for each row execute function public.koda_set_updated_at();

drop trigger if exists trg_koda_users_updated_at on public.koda_users;
create trigger trg_koda_users_updated_at
  before update on public.koda_users
  for each row execute function public.koda_set_updated_at();

drop trigger if exists trg_koda_user_workspaces_updated_at on public.koda_user_workspaces;
create trigger trg_koda_user_workspaces_updated_at
  before update on public.koda_user_workspaces
  for each row execute function public.koda_set_updated_at();

-- Enable Row Level Security across all public tables
alter table public.koda_startups enable row level security;
alter table public.koda_founders enable row level security;
alter table public.koda_sync_runs enable row level security;
alter table public.koda_outreach_records enable row level security;
alter table public.koda_users enable row level security;
alter table public.koda_user_workspaces enable row level security;
alter table public.koda_email_verifications enable row level security;

-- Public catalog read policies (explicit TO anon, authenticated)
drop policy if exists "Public read startups" on public.koda_startups;
create policy "Public read startups" on public.koda_startups
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read founders" on public.koda_founders;
create policy "Public read founders" on public.koda_founders
  for select
  to anon, authenticated
  using (true);

-- Least-privilege role grants
revoke insert, update, delete, truncate on public.koda_startups, public.koda_founders from anon, authenticated;
grant select on public.koda_startups, public.koda_founders to anon, authenticated;

revoke all on table
  public.koda_sync_runs,
  public.koda_outreach_records,
  public.koda_users,
  public.koda_user_workspaces,
  public.koda_email_verifications
from anon, authenticated;

grant all on table
  public.koda_startups,
  public.koda_founders,
  public.koda_sync_runs,
  public.koda_outreach_records,
  public.koda_users,
  public.koda_user_workspaces,
  public.koda_email_verifications
to service_role;
