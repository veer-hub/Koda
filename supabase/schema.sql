-- Optional Supabase Postgres schema for persisting live-synced startups,
-- founders, sync audit runs, and encrypted outreach records.
-- When SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are unset, Koda runs keyless in-memory.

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
  ats_boards_checked integer not null default 0,
  new_jobs_ingested integer not null default 0,
  new_startups_discovered integer not null default 0,
  dns_verified_count integer not null default 0,
  summary jsonb not null default '[]'::jsonb
);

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

-- Enable Row Level Security (server API routes use service role; public read allowed on catalog)
alter table public.koda_startups enable row level security;
alter table public.koda_founders enable row level security;
alter table public.koda_sync_runs enable row level security;
alter table public.koda_outreach_records enable row level security;

create policy "Public read startups" on public.koda_startups
  for select using (true);

create policy "Public read founders" on public.koda_founders
  for select using (true);
