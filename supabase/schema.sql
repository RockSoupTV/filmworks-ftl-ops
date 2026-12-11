-- ============================================================================
-- FilmWorks Fort Lauderdale Executive Ops — Supabase PostgreSQL Schema & RLS
-- Paste this into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Invite-Only Executive Allowlist (Only emails listed here can access data)
create table if not exists public.allowed_executives (
  email text primary key,
  full_name text not null,
  role text not null default 'executive' check (role in ('admin', 'executive', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Seed your initial admin email (add additional executives here anytime)
insert into public.allowed_executives (email, full_name, role)
values
  ('brian@rocksoup.tv', 'Brian D''Antoni', 'admin'),
  ('rocksoupagency@gmail.com', 'FilmWorks Agency Admin', 'admin')
on conflict (email) do nothing;

-- Helper function checking if current signed-in user is allowlisted
create or replace function public.is_allowed_executive()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.allowed_executives
    where lower(email) = lower(auth.jwt() ->> 'email')
      and active = true
  );
$$;

-- 2. Private Vendor Notes & Preferred Tier Overrides (layered over 110 seeded vendors)
create table if not exists public.vendor_notes (
  vendor_name text primary key,
  preferred_tier text,
  meeting_status text default 'Not Contacted',
  private_notes text,
  updated_by text,
  updated_at timestamptz not null default now()
);

-- 3. Shared Executive Vendor Meeting Calendar
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  vendor_name text not null,
  department text not null,
  exec_host text not null,
  meeting_date date not null,
  meeting_time text not null,
  format text not null default 'Zoom / Video Call',
  status text not null default 'Scheduled',
  notes text,
  created_by text,
  created_at timestamptz not null default now()
);

-- 4. Ongoing & Upcoming South Florida Events
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  county text not null default 'Broward',
  event_type text not null default 'Film & Industry',
  event_date date not null,
  event_time text not null default '18:00',
  venue text not null,
  notes text,
  rsvp_emails text[] not null default '{}',
  created_by text,
  created_at timestamptz not null default now()
);

-- 5. Daily Intelligence Feed (Automated 7 AM ET Cron + Field Tips)
create table if not exists public.daily_briefings (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'Taxes & Rebates',
  title text not null,
  summary text not null,
  source_url text,
  source_label text default 'Daily Briefing · 7:00 AM ET',
  created_by text default 'Daily AI Bot',
  created_at timestamptz not null default now()
);

-- 6. The Sundaze Gazette Story Queue (Mirrors Sundaze Gazette Newsroom Sheet)
create table if not exists public.gazette_pitches (
  id uuid primary key default gen_random_uuid(),
  story_code text not null,
  status text not null default 'Idea (From App)',
  category text not null default 'Entertainment',
  title text not null,
  angle text not null,
  source_url text,
  owner text,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on every table
alter table public.allowed_executives enable row level security;
alter table public.vendor_notes enable row level security;
alter table public.meetings enable row level security;
alter table public.events enable row level security;
alter table public.daily_briefings enable row level security;
alter table public.gazette_pitches enable row level security;

-- Lock every table strictly to allowlisted executives
create policy "Allowlisted read allowlist" on public.allowed_executives
  for select using (public.is_allowed_executive());

create policy "Allowlisted full access vendor_notes" on public.vendor_notes
  for all using (public.is_allowed_executive()) with check (public.is_allowed_executive());

create policy "Allowlisted full access meetings" on public.meetings
  for all using (public.is_allowed_executive()) with check (public.is_allowed_executive());

create policy "Allowlisted full access events" on public.events
  for all using (public.is_allowed_executive()) with check (public.is_allowed_executive());

create policy "Allowlisted full access daily_briefings" on public.daily_briefings
  for all using (public.is_allowed_executive()) with check (public.is_allowed_executive());

create policy "Allowlisted full access gazette_pitches" on public.gazette_pitches
  for all using (public.is_allowed_executive()) with check (public.is_allowed_executive());
