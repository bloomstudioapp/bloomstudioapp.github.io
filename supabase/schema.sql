-- ============================================================
-- Bloom Studio · схема Supabase
-- Выполните целиком в Supabase → SQL Editor → Run.
-- Скрипт идемпотентный: повторный запуск безопасен.
--
-- ВАЖНО: если таблицы profiles / posts уже были созданы ранее
-- с другой структурой колонок, сначала выполните блок ниже,
-- затем весь скрипт заново:
--
-- drop table if exists public.order_events, public.reviews, public.messages,
--   public.conversation_reads, public.conversations, public.notifications,
--   public.orders, public.services, public.products, public.works,
--   public.stories, public.follows, public.saved_posts, public.comments,
--   public.post_likes, public.posts, public.profiles cascade;
-- ============================================================

create extension if not exists pgcrypto;

-- Если в public уже лежат таблицы profiles/posts от прежней попытки с другой
-- структурой колонок — удаляем их (и зависимые), чтобы создать схему заново.
do $$
begin
  if (exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'profiles')
      and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_url'))
     or (exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'posts')
      and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'posts' and column_name = 'images')) then
    drop table if exists public.order_events, public.reviews, public.messages, public.conversation_reads,
      public.conversations, public.notifications, public.orders, public.services, public.products,
      public.works, public.stories, public.follows, public.saved_posts, public.comments,
      public.post_likes, public.posts, public.profiles cascade;
  end if;
end $$;

-- ---------- 1. Таблицы ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Новый автор',
  handle text not null unique,
  bio text not null default '',
  dirs text[] not null default '{}',
  links jsonb not null default '[]'::jsonb,
  avatar_url text,
  cover_url text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists cover_url text;

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null default '',
  images text[] not null default '{}',
  category text not null default '',
  tags text[] not null default '{}',
  visibility text not null default 'all' check (visibility in ('all', 'followers', 'private')),
  created_at timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_user_idx on public.posts (user_id);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

create table if not exists public.saved_posts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  caption text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists stories_expires_idx on public.stories (expires_at);

create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  collection text not null default 'Без коллекции',
  category text not null default '',
  image_url text not null,
  likes integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  price integer not null check (price > 0),
  category text not null default 'Handmade',
  image_url text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  price_from integer not null check (price_from > 0),
  price_to integer check (price_to is null or price_to >= price_from),
  term text not null default 'По договорённости',
  examples text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('product', 'service')),
  ref_id uuid,
  title text not null,
  price integer not null check (price >= 0),
  status text not null default 'new' check (status in ('new', 'accepted', 'declined', 'done', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> seller_id)
);
create index if not exists orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index if not exists orders_seller_idx on public.orders (seller_id, created_at desc);

create table if not exists public.order_events (
  id bigserial primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  text text not null check (char_length(text) between 5 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists reviews_seller_idx on public.reviews (seller_id, created_at desc);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_a <> user_b)
);
create unique index if not exists conversations_pair_key on public.conversations (least(user_a, user_b), greatest(user_a, user_b));

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  text text not null default '',
  image_url text,
  audio_url text,
  audio_dur integer,
  video_url text,
  video_dur integer,
  ref_type text check (ref_type in ('product', 'service')),
  ref_id uuid,
  reply jsonb,
  created_at timestamptz not null default now(),
  check (text <> '' or image_url is not null or audio_url is not null or video_url is not null or ref_id is not null)
);
create index if not exists messages_conv_idx on public.messages (conversation_id, created_at);
alter table public.messages replica identity full;
alter table public.messages add column if not exists reply jsonb;
alter table public.messages add column if not exists audio_url text;
alter table public.messages add column if not exists audio_dur integer;
alter table public.messages add column if not exists video_url text;
alter table public.messages add column if not exists video_dur integer;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'public.messages'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%image_url%' loop
    execute 'alter table public.messages drop constraint ' || quote_ident(c.conname);
  end loop;
  alter table public.messages add constraint messages_content_check check (text <> '' or image_url is not null or audio_url is not null or video_url is not null or ref_id is not null);
end $$;

create table if not exists public.conversation_reads (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default 'epoch',
  primary key (conversation_id, user_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,
  text text not null default '',
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'work', 'product', 'service', 'user')),
  target_id uuid not null,
  reason text not null,
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);
create index if not exists reports_target_idx on public.reports (target_type, target_id);

-- ---------- 2. Функции и триггеры ----------

-- профиль создаётся автоматически после регистрации
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  h text;
  i int := 0;
begin
  base := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'handle', split_part(coalesce(new.email, 'author'), '@', 1), 'author'), '[^a-zA-Z0-9_]', '', 'g'));
  if length(base) < 3 then base := 'author'; end if;
  base := left(base, 16);
  h := base;
  while exists (select 1 from public.profiles where handle = h) loop
    i := i + 1;
    h := base || i::text;
  end loop;
  insert into public.profiles (id, name, handle)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Новый автор'),
    h
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- профили для уже существующих пользователей auth
insert into public.profiles (id, name, handle)
select u.id,
       coalesce(nullif(trim(u.raw_user_meta_data->>'name'), ''), nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Новый автор'),
       left(lower(regexp_replace(coalesce(split_part(u.email, '@', 1), 'author'), '[^a-zA-Z0-9_]', '', 'g')), 16) || '_' || left(u.id::text, 4)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- журнал статусов заказа
create or replace function public.log_order_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.order_events (order_id, status) values (new.id, new.status);
  return new;
end $$;

drop trigger if exists orders_log_insert on public.orders;
create trigger orders_log_insert
  after insert on public.orders
  for each row execute function public.log_order_event();

drop trigger if exists orders_log_update on public.orders;
create trigger orders_log_update
  after update of status on public.orders
  for each row execute function public.log_order_event();

-- допустимые переходы статусов заказа
create or replace function public.validate_order_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = old.status then
    return new;
  end if;
  if auth.uid() = old.seller_id then
    if not ((old.status = 'new' and new.status in ('accepted', 'declined'))
         or (old.status = 'accepted' and new.status = 'done')) then
      raise exception 'Продавец не может перевести заказ из статуса «%» в «%»', old.status, new.status;
    end if;
  elsif auth.uid() = old.buyer_id then
    if not (old.status = 'done' and new.status = 'completed') then
      raise exception 'Покупатель может только подтвердить получение выполненного заказа';
    end if;
  else
    raise exception 'Нет прав на изменение заказа';
  end if;
  if new.buyer_id <> old.buyer_id or new.seller_id <> old.seller_id then
    raise exception 'Нельзя менять участников заказа';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists orders_validate_update on public.orders;
create trigger orders_validate_update
  before update on public.orders
  for each row execute function public.validate_order_update();

-- отзыв: только покупатель, только после завершённого заказа, один раз
create or replace function public.validate_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = new.order_id;
  if o.id is null then
    raise exception 'Заказ не найден';
  end if;
  if o.buyer_id <> auth.uid() then
    raise exception 'Отзыв может оставить только покупатель';
  end if;
  if o.status <> 'completed' then
    raise exception 'Отзыв доступен только после завершения заказа';
  end if;
  new.seller_id := o.seller_id;
  new.buyer_id := o.buyer_id;
  return new;
end $$;

drop trigger if exists reviews_validate on public.reviews;
create trigger reviews_validate
  before insert on public.reviews
  for each row execute function public.validate_review();

-- проверка участия в беседе для RLS
create or replace function public.is_conversation_member(p_conv uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conv and (c.user_a = auth.uid() or c.user_b = auth.uid())
  );
$$;
revoke all on function public.is_conversation_member(uuid) from public;
grant execute on function public.is_conversation_member(uuid) to authenticated;

-- удаление собственного аккаунта (вызывается из «Настройки → Удалить аккаунт»)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Требуется вход';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- 3. Права и RLS ----------

grant usage on schema public to authenticated;

do $$
declare r record;
begin
  for r in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', r.tablename);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', r.tablename);
    execute format('revoke all on table public.%I from anon', r.tablename);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (true);
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- follows
drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select to authenticated using (true);
drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert to authenticated with check (follower_id = auth.uid());
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete to authenticated using (follower_id = auth.uid());

-- posts
drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated using (
  visibility = 'all'
  or user_id = auth.uid()
  or (visibility = 'followers' and exists (
    select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = posts.user_id
  ))
);
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated using (user_id = auth.uid());

-- post_likes
drop policy if exists post_likes_select on public.post_likes;
create policy post_likes_select on public.post_likes for select to authenticated using (true);
drop policy if exists post_likes_insert on public.post_likes;
create policy post_likes_insert on public.post_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists post_likes_delete on public.post_likes;
create policy post_likes_delete on public.post_likes for delete to authenticated using (user_id = auth.uid());

-- comments
drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select to authenticated using (true);
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated with check (user_id = auth.uid());
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated using (user_id = auth.uid());

-- saved_posts
drop policy if exists saved_posts_select on public.saved_posts;
create policy saved_posts_select on public.saved_posts for select to authenticated using (user_id = auth.uid());
drop policy if exists saved_posts_insert on public.saved_posts;
create policy saved_posts_insert on public.saved_posts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists saved_posts_delete on public.saved_posts;
create policy saved_posts_delete on public.saved_posts for delete to authenticated using (user_id = auth.uid());

-- stories
drop policy if exists stories_select on public.stories;
create policy stories_select on public.stories for select to authenticated using (expires_at > now());
drop policy if exists stories_insert on public.stories;
create policy stories_insert on public.stories for insert to authenticated with check (user_id = auth.uid());
drop policy if exists stories_delete on public.stories;
create policy stories_delete on public.stories for delete to authenticated using (user_id = auth.uid());

-- works / products / services — читают все, меняет только автор
do $$
declare t text;
begin
  foreach t in array array['works', 'products', 'services'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = auth.uid())', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = auth.uid())', t || '_delete', t);
  end loop;
end $$;

-- orders
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select to authenticated using (buyer_id = auth.uid() or seller_id = auth.uid());
drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders for insert to authenticated with check (buyer_id = auth.uid() and status = 'new');
drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders for update to authenticated using (buyer_id = auth.uid() or seller_id = auth.uid()) with check (buyer_id = auth.uid() or seller_id = auth.uid());

-- order_events: пишутся только триггерами
drop policy if exists order_events_select on public.order_events;
create policy order_events_select on public.order_events for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (o.buyer_id = auth.uid() or o.seller_id = auth.uid()))
);

-- reviews
drop policy if exists reviews_select on public.reviews;
create policy reviews_select on public.reviews for select to authenticated using (true);
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert to authenticated with check (buyer_id = auth.uid());

-- conversations / messages / reads
drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations for select to authenticated using (user_a = auth.uid() or user_b = auth.uid());
drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations for insert to authenticated with check (user_a = auth.uid() or user_b = auth.uid());

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated using (public.is_conversation_member(conversation_id));
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id));
drop policy if exists messages_delete on public.messages;
create policy messages_delete on public.messages for delete to authenticated using (sender_id = auth.uid());

drop policy if exists conversation_reads_select on public.conversation_reads;
create policy conversation_reads_select on public.conversation_reads for select to authenticated using (public.is_conversation_member(conversation_id));
drop policy if exists conversation_reads_insert on public.conversation_reads;
create policy conversation_reads_insert on public.conversation_reads for insert to authenticated with check (user_id = auth.uid() and public.is_conversation_member(conversation_id));
drop policy if exists conversation_reads_update on public.conversation_reads;
create policy conversation_reads_update on public.conversation_reads for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- notifications
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications for insert to authenticated with check (actor_id = auth.uid());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- reports: пользователь видит и создаёт только свои жалобы
drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select to authenticated using (user_id = auth.uid());
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (user_id = auth.uid());

-- ---------- 3b. Гостевой просмотр (роль anon, только чтение) ----------

do $$
declare t text;
begin
  foreach t in array array['profiles', 'follows', 'posts', 'post_likes', 'comments', 'stories', 'works', 'products', 'services', 'reviews'] loop
    execute format('grant select on public.%I to anon', t);
  end loop;
end $$;

drop policy if exists profiles_anon_select on public.profiles;
create policy profiles_anon_select on public.profiles for select to anon using (true);
drop policy if exists follows_anon_select on public.follows;
create policy follows_anon_select on public.follows for select to anon using (true);
drop policy if exists posts_anon_select on public.posts;
create policy posts_anon_select on public.posts for select to anon using (visibility = 'all');
drop policy if exists post_likes_anon_select on public.post_likes;
create policy post_likes_anon_select on public.post_likes for select to anon using (exists (select 1 from public.posts p where p.id = post_id and p.visibility = 'all'));
drop policy if exists comments_anon_select on public.comments;
create policy comments_anon_select on public.comments for select to anon using (exists (select 1 from public.posts p where p.id = post_id and p.visibility = 'all'));
drop policy if exists stories_anon_select on public.stories;
create policy stories_anon_select on public.stories for select to anon using (expires_at > now());
drop policy if exists works_anon_select on public.works;
create policy works_anon_select on public.works for select to anon using (true);
drop policy if exists products_anon_select on public.products;
create policy products_anon_select on public.products for select to anon using (true);
drop policy if exists services_anon_select on public.services;
create policy services_anon_select on public.services for select to anon using (true);
drop policy if exists reviews_anon_select on public.reviews;
create policy reviews_anon_select on public.reviews for select to anon using (true);

-- ---------- 4. Storage: бакет bloom ----------

insert into storage.buckets (id, name, public)
values ('bloom', 'bloom', true)
on conflict (id) do update set public = true;

drop policy if exists bloom_read on storage.objects;
create policy bloom_read on storage.objects for select using (bucket_id = 'bloom');

drop policy if exists bloom_upload on storage.objects;
create policy bloom_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'bloom' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists bloom_update on storage.objects;
create policy bloom_update on storage.objects for update to authenticated
  using (bucket_id = 'bloom' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists bloom_delete on storage.objects;
create policy bloom_delete on storage.objects for delete to authenticated
  using (bucket_id = 'bloom' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- 5. Realtime ----------

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'follows', 'posts', 'post_likes', 'comments', 'saved_posts', 'stories',
    'works', 'products', 'services', 'orders', 'order_events', 'reviews',
    'conversations', 'messages', 'conversation_reads', 'notifications'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;
      when others then null;
    end;
  end loop;
end $$;
