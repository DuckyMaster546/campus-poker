-- Campus Poker v2 Schema
-- Tables: sessions, session_players, highlights, invites
-- Realtime enabled on: sessions, session_players, highlights

create extension if not exists pgcrypto;

-- Auto-update updated_at trigger function (SECURITY INVOKER, locked search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Poker Sessions (each table has a unique 6-char join_code like UCL482)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  join_code text not null,
  title text not null,
  campus text not null default 'ucla',
  location text not null default '',
  mode text not null default 'play_chips'
    check (mode in ('play_chips', 'friendly_ledger')),
  default_buy_in integer not null default 100
    check (default_buy_in > 0),
  status text not null default 'active'
    check (status in ('active', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sessions_join_code_format
    check (join_code ~ '^[A-Z0-9]{6}$')
);

create unique index if not exists idx_sessions_join_code
  on public.sessions (join_code);

create index if not exists idx_sessions_campus_created
  on public.sessions (campus, created_at desc);

drop trigger if exists trg_sessions_updated_at on public.sessions;
create trigger trg_sessions_updated_at
  before update on public.sessions
  for each row execute function public.set_updated_at();

-- 2. Session Players (each player seated at a table)
create table if not exists public.session_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  display_name text not null,
  buy_ins integer not null default 1
    check (buy_ins >= 0),
  total_buy_in integer not null default 100
    check (total_buy_in >= 0),
  final_stack integer not null default 100
    check (final_stack >= 0),
  joined_via_qr boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_session_players_session_id
  on public.session_players (session_id);

drop trigger if exists trg_session_players_updated_at on public.session_players;
create trigger trg_session_players_updated_at
  before update on public.session_players
  for each row execute function public.set_updated_at();

-- 3. Highlights (logged hands, bad beats, bluffs, table quotes)
create table if not exists public.highlights (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions(id) on delete cascade,
  campus text not null default 'ucla',
  type text not null
    check (type in ('crazy_hand', 'bad_beat', 'insane_bluff', 'table_quote')),
  player_name text not null,
  cards jsonb not null default '[]'::jsonb,
  pot_size integer
    check (pot_size is null or pot_size >= 0),
  caption text not null,
  reactions_json jsonb not null default '{"fire":0,"skull":0,"clown":0}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_highlights_session_id
  on public.highlights (session_id);

create index if not exists idx_highlights_campus_created
  on public.highlights (campus, created_at desc);

-- 4. Invites (Partiful-style campus poker invites)
create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  campus text not null default 'ucla',
  title text not null,
  location text not null default '',
  starts_at text not null,
  max_seats integer not null default 8
    check (max_seats >= 2 and max_seats <= 100),
  host_name text not null default 'Host',
  mode text not null default 'play_chips'
    check (mode in ('play_chips', 'friendly_ledger')),
  starting_chips integer not null default 100
    check (starting_chips > 0),
  notes text not null default '',
  rsvps_json jsonb not null default '[]'::jsonb,
  waitlist_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_invites_campus_created
  on public.invites (campus, created_at desc);

-- Explicit Data API grants for anon and authenticated roles
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.sessions to anon, authenticated;
grant select, insert, update, delete on public.session_players to anon, authenticated;
grant select, insert, update, delete on public.highlights to anon, authenticated;
grant select, insert, update, delete on public.invites to anon, authenticated;

-- Enable Row-Level Security (RLS) on all tables
alter table public.sessions enable row level security;
alter table public.session_players enable row level security;
alter table public.highlights enable row level security;
alter table public.invites enable row level security;

-- RLS Policies: play-chips join-code collaboration (no mandatory login)
-- Sessions
drop policy if exists "sessions_select_public" on public.sessions;
create policy "sessions_select_public"
  on public.sessions for select
  to anon, authenticated
  using (join_code is not null);

drop policy if exists "sessions_insert_public" on public.sessions;
create policy "sessions_insert_public"
  on public.sessions for insert
  to anon, authenticated
  with check (char_length(title) > 0 and join_code ~ '^[A-Z0-9]{6}$');

drop policy if exists "sessions_update_public" on public.sessions;
create policy "sessions_update_public"
  on public.sessions for update
  to anon, authenticated
  using (join_code is not null)
  with check (char_length(title) > 0 and join_code ~ '^[A-Z0-9]{6}$');

-- Session Players
drop policy if exists "session_players_select_public" on public.session_players;
create policy "session_players_select_public"
  on public.session_players for select
  to anon, authenticated
  using (session_id is not null);

drop policy if exists "session_players_insert_public" on public.session_players;
create policy "session_players_insert_public"
  on public.session_players for insert
  to anon, authenticated
  with check (char_length(display_name) > 0 and buy_ins >= 0 and final_stack >= 0);

drop policy if exists "session_players_update_public" on public.session_players;
create policy "session_players_update_public"
  on public.session_players for update
  to anon, authenticated
  using (session_id is not null)
  with check (char_length(display_name) > 0 and buy_ins >= 0 and final_stack >= 0);

drop policy if exists "session_players_delete_public" on public.session_players;
create policy "session_players_delete_public"
  on public.session_players for delete
  to anon, authenticated
  using (session_id is not null);

-- Highlights
drop policy if exists "highlights_select_public" on public.highlights;
create policy "highlights_select_public"
  on public.highlights for select
  to anon, authenticated
  using (campus is not null);

drop policy if exists "highlights_insert_public" on public.highlights;
create policy "highlights_insert_public"
  on public.highlights for insert
  to anon, authenticated
  with check (char_length(player_name) > 0 and char_length(caption) > 0);

drop policy if exists "highlights_update_public" on public.highlights;
create policy "highlights_update_public"
  on public.highlights for update
  to anon, authenticated
  using (campus is not null)
  with check (char_length(player_name) > 0 and char_length(caption) > 0);

-- Invites
drop policy if exists "invites_select_public" on public.invites;
create policy "invites_select_public"
  on public.invites for select
  to anon, authenticated
  using (campus is not null);

drop policy if exists "invites_insert_public" on public.invites;
create policy "invites_insert_public"
  on public.invites for insert
  to anon, authenticated
  with check (char_length(title) > 0 and max_seats >= 2);

drop policy if exists "invites_update_public" on public.invites;
create policy "invites_update_public"
  on public.invites for update
  to anon, authenticated
  using (campus is not null)
  with check (char_length(title) > 0 and max_seats >= 2);

-- Enable Realtime publication on live tables
alter table public.sessions replica identity full;
alter table public.session_players replica identity full;
alter table public.highlights replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sessions'
  ) then
    alter publication supabase_realtime add table public.sessions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'session_players'
  ) then
    alter publication supabase_realtime add table public.session_players;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'highlights'
  ) then
    alter publication supabase_realtime add table public.highlights;
  end if;
end
$$;
