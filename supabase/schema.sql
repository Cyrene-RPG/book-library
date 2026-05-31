-- Run this in Supabase Dashboard → SQL Editor

create table if not exists public.libraries (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our Library',
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz not null default now()
);

create table if not exists public.library_members (
  library_id uuid not null references public.libraries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (library_id, user_id)
);

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_library_id uuid references public.libraries(id) on delete set null,
  display_name text,
  updated_at timestamptz not null default now()
);

create table if not exists public.books (
  id bigint generated always as identity primary key,
  library_id uuid not null references public.libraries(id) on delete cascade,
  isbn13 text,
  title text not null,
  subtitle text,
  authors jsonb not null default '[]'::jsonb,
  publisher text,
  published_year integer,
  page_count integer,
  cover_url text,
  work_id text,
  format text not null default 'paperback',
  status text not null default 'owned',
  location text,
  rating integer check (rating is null or (rating >= 1 and rating <= 5)),
  notes text,
  copy_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists books_library_isbn_unique
  on public.books (library_id, isbn13) where isbn13 is not null;

create index if not exists books_library_id_idx on public.books (library_id);

alter table public.libraries enable row level security;
alter table public.library_members enable row level security;
alter table public.profiles enable row level security;
alter table public.books enable row level security;

create or replace function public.is_library_member(lib_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.library_members
    where library_id = lib_id and user_id = auth.uid()
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_library_id uuid;
begin
  insert into public.libraries (name) values ('Our Library') returning id into new_library_id;
  insert into public.library_members (library_id, user_id, role)
  values (new_library_id, new.id, 'owner');
  insert into public.profiles (user_id, active_library_id)
  values (new.id, new_library_id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.join_library_by_code(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  lib_id uuid;
begin
  select id into lib_id from public.libraries
  where invite_code = upper(trim(code));
  if lib_id is null then
    raise exception 'Invalid invite code';
  end if;
  insert into public.library_members (library_id, user_id, role)
  values (lib_id, auth.uid(), 'member')
  on conflict do nothing;
  insert into public.profiles (user_id, active_library_id)
  values (auth.uid(), lib_id)
  on conflict (user_id) do update set active_library_id = lib_id, updated_at = now();
  return lib_id;
end;
$$;

create or replace function public.ensure_user_library()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  lib_id uuid;
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;
  select lm.library_id into lib_id
  from public.library_members lm
  where lm.user_id = uid
  limit 1;
  if lib_id is not null then
    return lib_id;
  end if;
  insert into public.libraries (name) values ('Our Library') returning id into lib_id;
  insert into public.library_members (library_id, user_id, role)
  values (lib_id, uid, 'owner');
  insert into public.profiles (user_id, active_library_id)
  values (uid, lib_id)
  on conflict (user_id) do update set active_library_id = lib_id, updated_at = now();
  return lib_id;
end;
$$;

-- RLS policies
drop policy if exists "Members can view library" on public.libraries;
create policy "Members can view library"
  on public.libraries for select
  using (public.is_library_member(id));

drop policy if exists "Members can view memberships" on public.library_members;
create policy "Members can view memberships"
  on public.library_members for select
  using (public.is_library_member(library_id));

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
  on public.profiles for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Members can view books" on public.books;
create policy "Members can view books"
  on public.books for select
  using (public.is_library_member(library_id));

drop policy if exists "Members can insert books" on public.books;
create policy "Members can insert books"
  on public.books for insert
  with check (public.is_library_member(library_id));

drop policy if exists "Members can update books" on public.books;
create policy "Members can update books"
  on public.books for update
  using (public.is_library_member(library_id));

drop policy if exists "Members can delete books" on public.books;
create policy "Members can delete books"
  on public.books for delete
  using (public.is_library_member(library_id));

-- Realtime (optional): enable replication for books in Supabase Dashboard → Database → Replication
