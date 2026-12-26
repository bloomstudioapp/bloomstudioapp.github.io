-- Bloom Studio: рубрики «Хочу такое», складчина, бартер, аукцион, паспорта, шёпот, подарки, тема недели, хроника
alter table public.posts add column if not exists before_after boolean not null default false;
alter table public.posts add column if not exists theme_key text;
alter table public.products add column if not exists secret boolean not null default false;
alter table public.services add column if not exists secret boolean not null default false;
alter table public.profiles add column if not exists flags jsonb not null default '{}'::jsonb;
alter table public.order_events add column if not exists kind text not null default 'status';
alter table public.order_events add column if not exists text text;
alter table public.order_events add column if not exists image_url text;
alter table public.order_events add column if not exists audio_url text;
alter table public.order_events add column if not exists audio_dur integer;
alter table public.order_events add column if not exists user_id uuid references public.profiles(id) on delete set null;

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  budget integer,
  deadline text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
create table if not exists public.pools (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  image_url text,
  price integer not null default 0,
  target integer not null default 3,
  deadline timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.pool_members (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid not null references public.pools(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (pool_id, user_id)
);
create table if not exists public.barter_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  want text not null default '',
  image_url text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
create table if not exists public.barter_offers (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.barter_items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create table if not exists public.auctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  image_url text,
  start_price integer not null default 0,
  step integer not null default 100,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists public.auction_bids (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.auctions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  created_at timestamptz not null default now()
);
create table if not exists public.passports (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  order_id uuid references public.orders(id) on delete set null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default '',
  story text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.whispers (
  id uuid primary key default gen_random_uuid(),
  to_user_id uuid not null references public.profiles(id) on delete cascade,
  question text not null,
  answer text,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.gift_wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create table if not exists public.gift_pledges (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references public.gift_wishes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  created_at timestamptz not null default now(),
  unique (wish_id, user_id)
);
create table if not exists public.theme_votes (
  id uuid primary key default gen_random_uuid(),
  theme_key text not null,
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (theme_key, user_id)
);

do $$ declare t text; begin
  foreach t in array array['wishes','pools','pool_members','barter_items','barter_offers','auctions','auction_bids','gift_wishes','gift_pledges','theme_votes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = auth.uid())', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = auth.uid())', t || '_delete', t);
  end loop;
end $$;

drop policy if exists barter_offers_owner_update on public.barter_offers;
create policy barter_offers_owner_update on public.barter_offers for update to authenticated
  using (exists (select 1 from public.barter_items i where i.id = item_id and i.user_id = auth.uid()))
  with check (true);

alter table public.passports enable row level security;
drop policy if exists passports_select on public.passports;
create policy passports_select on public.passports for select to anon, authenticated using (true);
drop policy if exists passports_insert on public.passports;
create policy passports_insert on public.passports for insert to authenticated with check (author_id = auth.uid());

alter table public.whispers enable row level security;
drop policy if exists whispers_select on public.whispers;
create policy whispers_select on public.whispers for select to anon, authenticated using (answer is not null or to_user_id = auth.uid());
drop policy if exists whispers_insert on public.whispers;
create policy whispers_insert on public.whispers for insert to authenticated with check (to_user_id <> auth.uid());
drop policy if exists whispers_update on public.whispers;
create policy whispers_update on public.whispers for update to authenticated using (to_user_id = auth.uid()) with check (to_user_id = auth.uid());

drop policy if exists order_events_chron_insert on public.order_events;
create policy order_events_chron_insert on public.order_events for insert to authenticated
  with check (kind = 'chron' and user_id = auth.uid() and exists (select 1 from public.orders o where o.id = order_id and o.seller_id = auth.uid()));

do $$ declare t text; begin
  foreach t in array array['wishes','pools','pool_members','barter_items','barter_offers','auctions','auction_bids','passports','whispers','gift_wishes','gift_pledges','theme_votes'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when others then null;
    end;
  end loop;
end $$;

-- Права доступа к новым таблицам (без этого REST отдаёт 401 permission denied)
grant select on public.wishes, public.pools, public.pool_members, public.barter_items, public.barter_offers, public.auctions, public.auction_bids, public.passports, public.whispers, public.gift_wishes, public.gift_pledges, public.theme_votes to anon;
grant select, insert, update, delete on public.wishes, public.pools, public.pool_members, public.barter_items, public.barter_offers, public.auctions, public.auction_bids, public.passports, public.whispers, public.gift_wishes, public.gift_pledges, public.theme_votes to authenticated;
grant all on public.wishes, public.pools, public.pool_members, public.barter_items, public.barter_offers, public.auctions, public.auction_bids, public.passports, public.whispers, public.gift_wishes, public.gift_pledges, public.theme_votes to service_role;
