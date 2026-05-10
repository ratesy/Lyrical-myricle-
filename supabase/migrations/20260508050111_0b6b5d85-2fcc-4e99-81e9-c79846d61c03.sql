-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "Profiles are viewable by everyone"
  on public.profiles for select using (true);
create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Tracks (rated library)
create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  lyrics text not null default '',
  rating int not null default 0 check (rating between 0 and 5),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tracks enable row level security;

create policy "Public tracks viewable by everyone"
  on public.tracks for select using (is_public or auth.uid() = user_id);
create policy "Users insert own tracks"
  on public.tracks for insert with check (auth.uid() = user_id);
create policy "Users update own tracks"
  on public.tracks for update using (auth.uid() = user_id);
create policy "Users delete own tracks"
  on public.tracks for delete using (auth.uid() = user_id);

-- Collabs
create table public.collabs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  lyrics_excerpt text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table public.collabs enable row level security;

create policy "Collabs viewable by everyone"
  on public.collabs for select using (true);
create policy "Users insert own collabs"
  on public.collabs for insert with check (auth.uid() = user_id);
create policy "Users update own collabs"
  on public.collabs for update using (auth.uid() = user_id);
create policy "Users delete own collabs"
  on public.collabs for delete using (auth.uid() = user_id);

-- Collab responses
create table public.collab_responses (
  id uuid primary key default gen_random_uuid(),
  collab_id uuid not null references public.collabs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.collab_responses enable row level security;

create policy "Responses viewable by everyone"
  on public.collab_responses for select using (true);
create policy "Authenticated users insert responses"
  on public.collab_responses for insert with check (auth.uid() = user_id);
create policy "Users delete own responses"
  on public.collab_responses for delete using (auth.uid() = user_id);
create policy "Users update own responses"
  on public.collab_responses for update using (auth.uid() = user_id);