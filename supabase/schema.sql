-- ============================================================================
-- Willow & Leaf Tea House — Supabase schema
-- Run once in: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
--
-- BEFORE RUNNING: replace OWNER_EMAIL_HERE (see step 0) with the email you
-- will use to sign in as the shop owner / admin.
-- ============================================================================

-- 0) Owner / admin allow-list ------------------------------------------------
create table if not exists public.admins (
  email text primary key
);

alter table public.admins enable row level security;
revoke all on table public.admins from anon, authenticated;

insert into public.admins (email)
values ('OWNER_EMAIL_HERE')
on conflict (email) do nothing;

-- 1) Helper: is the signed-in user an admin? ---------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 2) Messages from the "Send us a note" form --------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  phone text check (phone is null or char_length(phone) between 1 and 40),
  message text not null check (char_length(message) between 1 and 4000),
  user_id uuid references auth.users(id) on delete set null,
  user_email text check (user_email is null or char_length(user_email) between 3 and 254)
);

create index if not exists messages_created_at_idx
  on public.messages (created_at desc);

alter table public.messages enable row level security;

-- Anyone (guest or signed-in customer) can send a message.
drop policy if exists "Anyone can send a message" on public.messages;
create policy "Anyone can send a message"
  on public.messages for insert
  to anon, authenticated
  with check (
    (user_id is null and user_email is null)
    or (
      user_id = auth.uid()
      and lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

-- Only admins can read or delete messages.
drop policy if exists "Admins can read messages" on public.messages;
create policy "Admins can read messages"
  on public.messages for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can delete messages" on public.messages;
create policy "Admins can delete messages"
  on public.messages for delete
  to authenticated
  using (public.is_admin());

grant insert on table public.messages to anon, authenticated;
grant select, delete on table public.messages to authenticated;

-- 3) Customers (one row per signed-up account, filled automatically) ---------
create table if not exists public.customers (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz
);

alter table public.customers enable row level security;

drop policy if exists "Admins can read customers" on public.customers;
create policy "Admins can read customers"
  on public.customers for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Users can read their own profile" on public.customers;
create policy "Users can read their own profile"
  on public.customers for select
  to authenticated
  using (auth.uid() = id);

grant select on table public.customers to authenticated;

-- 4) Auto-create a customer row for every new auth account -------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.customers (id, email, full_name, avatar_url, created_at, last_sign_in_at)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url',
    new.created_at,
    new.last_sign_in_at
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5) Keep last_sign_in_at in sync --------------------------------------------
create or replace function public.handle_user_sign_in()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.customers
     set last_sign_in_at = new.last_sign_in_at,
         email = coalesce(new.email, customers.email)
   where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_sign_in on auth.users;
create trigger on_auth_user_sign_in
  after update of last_sign_in_at on auth.users
  for each row execute function public.handle_user_sign_in();

-- 6) Backfill any accounts that already exist when this script is run --------
insert into public.customers (id, email, full_name, avatar_url, created_at, last_sign_in_at)
select
  u.id,
  u.email,
  coalesce(
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(u.email, ''), '@', 1)
  ),
  u.raw_user_meta_data ->> 'avatar_url',
  u.created_at,
  u.last_sign_in_at
from auth.users u
on conflict (id) do nothing;

-- Done. You can verify in Table Editor: messages, customers, admins.
