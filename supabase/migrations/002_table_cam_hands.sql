-- Campus Poker v3: Table Cam + QR Private Hole Cards
-- Tables: table_hands, hand_hole_cards
-- Realtime enabled on both tables

-- 1. Table Hands (logged hands with board cards, winner, AI summary, and clip)
create table if not exists public.table_hands (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  hand_number integer not null default 1
    check (hand_number >= 1),
  board_cards jsonb not null default '[]'::jsonb,
  winner_name text,
  winner_university text,
  winner_hand_rank text,
  clip_url text,
  ai_summary text not null default '',
  revealed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_table_hands_session_hand
  on public.table_hands (session_id, hand_number desc);

create index if not exists idx_table_hands_revealed
  on public.table_hands (revealed_at desc)
  where revealed_at is not null;

-- 2. Private Hole Cards locked in per player per hand
create table if not exists public.hand_hole_cards (
  id uuid primary key default gen_random_uuid(),
  hand_id uuid not null references public.table_hands(id) on delete cascade,
  player_name text not null,
  university text not null default 'ucla',
  cards jsonb not null default '[]'::jsonb,
  locked_at timestamptz not null default now()
);

create unique index if not exists idx_hand_hole_cards_hand_player
  on public.hand_hole_cards (hand_id, player_name);

create index if not exists idx_hand_hole_cards_hand_id
  on public.hand_hole_cards (hand_id);

-- Explicit Data API grants
grant select, insert, update, delete on public.table_hands to anon, authenticated;
grant select, insert, update, delete on public.hand_hole_cards to anon, authenticated;

-- Enable Row-Level Security
alter table public.table_hands enable row level security;
alter table public.hand_hole_cards enable row level security;

-- RLS Policies: play-chips QR table collaboration
drop policy if exists "table_hands_select_public" on public.table_hands;
create policy "table_hands_select_public"
  on public.table_hands for select
  to anon, authenticated
  using (session_id is not null);

drop policy if exists "table_hands_insert_public" on public.table_hands;
create policy "table_hands_insert_public"
  on public.table_hands for insert
  to anon, authenticated
  with check (session_id is not null and hand_number >= 1);

drop policy if exists "table_hands_update_public" on public.table_hands;
create policy "table_hands_update_public"
  on public.table_hands for update
  to anon, authenticated
  using (session_id is not null)
  with check (session_id is not null and hand_number >= 1);

drop policy if exists "hand_hole_cards_select_public" on public.hand_hole_cards;
create policy "hand_hole_cards_select_public"
  on public.hand_hole_cards for select
  to anon, authenticated
  using (hand_id is not null);

drop policy if exists "hand_hole_cards_insert_public" on public.hand_hole_cards;
create policy "hand_hole_cards_insert_public"
  on public.hand_hole_cards for insert
  to anon, authenticated
  with check (hand_id is not null and char_length(player_name) > 0 and char_length(university) > 0);

drop policy if exists "hand_hole_cards_update_public" on public.hand_hole_cards;
create policy "hand_hole_cards_update_public"
  on public.hand_hole_cards for update
  to anon, authenticated
  using (hand_id is not null)
  with check (hand_id is not null and char_length(player_name) > 0 and char_length(university) > 0);

-- Enable Realtime on both new tables
alter table public.table_hands replica identity full;
alter table public.hand_hole_cards replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'table_hands'
  ) then
    alter publication supabase_realtime add table public.table_hands;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'hand_hole_cards'
  ) then
    alter publication supabase_realtime add table public.hand_hole_cards;
  end if;
end
$$;
