-- Campus Poker v3: .edu Auth Profiles & Table Clips Storage
-- Adds public.profiles linked to auth.users, auto-profile trigger in private schema,
-- and public Storage bucket 'table-clips' with clean RLS policies.

-- 1. Private schema for SECURITY DEFINER auth trigger (not exposed via Data API)
create schema if not exists private;
revoke all on schema private from public;

-- 2. Public Profiles table (verified campus identity)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player',
  email text,
  university text not null default 'ucla'
    check (university in ('ucla', 'usc', 'berkeley', 'stanford')),
  edu_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_university_verified
  on public.profiles (university, edu_verified);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Explicit grants for Data API exposure
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- RLS on public.profiles
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_public" on public.profiles;
create policy "profiles_select_public"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Auto-create profile when a user signs up via Supabase Auth (.edu OTP)
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_domain text;
  v_university text := 'ucla';
  v_verified boolean := false;
  v_name text;
begin
  v_email := lower(trim(coalesce(new.email, '')));
  if position('@' in v_email) > 0 then
    v_domain := split_part(v_email, '@', 2);
  else
    v_domain := '';
  end if;

  if v_domain = 'ucla.edu' or v_domain like '%.ucla.edu' then
    v_university := 'ucla';
    v_verified := true;
  elsif v_domain = 'usc.edu' or v_domain like '%.usc.edu' then
    v_university := 'usc';
    v_verified := true;
  elsif v_domain = 'berkeley.edu' or v_domain like '%.berkeley.edu' then
    v_university := 'berkeley';
    v_verified := true;
  elsif v_domain = 'stanford.edu' or v_domain like '%.stanford.edu' then
    v_university := 'stanford';
    v_verified := true;
  end if;

  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(initcap(split_part(v_email, '@', 1)), ''),
    'Player'
  );

  insert into public.profiles (id, display_name, email, university, edu_verified)
  values (new.id, v_name, nullif(v_email, ''), v_university, v_verified)
  on conflict (id) do update set
    email = excluded.email,
    university = case when excluded.edu_verified then excluded.university else public.profiles.university end,
    edu_verified = public.profiles.edu_verified or excluded.edu_verified,
    updated_at = now();

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 4. Supabase Storage bucket for Table Cam video clips (public streaming, 50MB limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'table-clips',
  'table-clips',
  true,
  52428800,
  array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS policies on storage.objects for 'table-clips'
drop policy if exists "table_clips_select_public" on storage.objects;
create policy "table_clips_select_public"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'table-clips');

drop policy if exists "table_clips_insert_authenticated" on storage.objects;
create policy "table_clips_insert_authenticated"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'table-clips'
    and (select auth.uid()) is not null
  );

drop policy if exists "table_clips_update_own" on storage.objects;
create policy "table_clips_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'table-clips'
    and owner = (select auth.uid())
  )
  with check (
    bucket_id = 'table-clips'
    and owner = (select auth.uid())
  );

drop policy if exists "table_clips_delete_own" on storage.objects;
create policy "table_clips_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'table-clips'
    and owner = (select auth.uid())
  );
