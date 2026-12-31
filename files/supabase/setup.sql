-- SmartPark database setup.
-- Paste the whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once: it keeps existing rows.

-- ---------------------------------------------------------------- tables
do $$ begin
  create type public.slot_status as enum ('empty', 'occupied', 'booked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.booking_status as enum ('active', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.parking_areas (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id) on delete cascade,
  name text not null,
  total_slots integer not null default 0,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.parking_slots (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references public.parking_areas(id) on delete cascade,
  slot_number integer not null,
  status public.slot_status not null default 'empty',
  x float, y float, width float, height float,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (area_id, slot_number)
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_id uuid not null references public.parking_slots(id),
  area_id uuid not null references public.parking_areas(id),
  booked_at timestamptz not null default now(),
  duration_minutes integer not null default 60,
  status public.booking_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.bookings add column if not exists fine_amount numeric not null default 0;
alter table public.bookings add column if not exists vehicle_no text;
alter table public.bookings add column if not exists ended_at timestamptz;

-- The database itself refuses two active bookings for one bay.
create unique index if not exists bookings_one_active_per_slot
  on public.bookings (slot_id) where status = 'active';
create index if not exists bookings_user_idx on public.bookings (user_id, booked_at desc);

-- -------------------------------------------------------------- triggers
create or replace function public.update_updated_at_column()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists update_profiles_updated_at on public.profiles;
create trigger update_profiles_updated_at before update on public.profiles
  for each row execute function public.update_updated_at_column();
drop trigger if exists update_slots_updated_at on public.parking_slots;
create trigger update_slots_updated_at before update on public.parking_slots
  for each row execute function public.update_updated_at_column();
drop trigger if exists update_bookings_updated_at on public.bookings;
create trigger update_bookings_updated_at before update on public.bookings
  for each row execute function public.update_updated_at_column();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Anyone who signed up before this file was run gets a profile too.
insert into public.profiles (user_id, full_name, email)
select id, raw_user_meta_data->>'full_name', email from auth.users
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------- access
-- Signed-in users can read. They cannot write to these tables directly:
-- every change goes through the functions below, which check the rules.
alter table public.profiles      enable row level security;
alter table public.locations     enable row level security;
alter table public.parking_areas enable row level security;
alter table public.parking_slots enable row level security;
alter table public.bookings      enable row level security;

-- Clears older policies on the five SmartPark tables (some let anyone edit bays).
do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'locations', 'parking_areas', 'parking_slots', 'bookings')
  loop execute format('drop policy %I on public.%I', p.policyname, p.tablename); end loop;
end $$;

create policy "read own profile"  on public.profiles      for select to authenticated using (auth.uid() = user_id);
create policy "read locations"    on public.locations     for select to authenticated using (true);
create policy "read areas"        on public.parking_areas for select to authenticated using (true);
create policy "read slots"        on public.parking_slots for select to authenticated using (true);
create policy "read own bookings" on public.bookings      for select to authenticated using (auth.uid() = user_id);

revoke all on public.profiles, public.locations, public.parking_areas, public.parking_slots, public.bookings
  from anon, authenticated;
grant select on public.profiles, public.locations, public.parking_areas, public.parking_slots, public.bookings
  to authenticated;
grant all on public.profiles, public.locations, public.parking_areas, public.parking_slots, public.bookings
  to service_role;

-- ------------------------------------------------------------- functions
create or replace function public.book_slot(p_slot uuid, p_minutes integer, p_vehicle text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.parking_slots; new_id uuid; plate text;
begin
  if auth.uid() is null then raise exception 'Sign in to book a bay.'; end if;
  if p_minutes is null or p_minutes < 30 or p_minutes > 1440 then
    raise exception 'Choose between 30 minutes and 24 hours.';
  end if;
  plate := upper(regexp_replace(coalesce(p_vehicle, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(plate) not between 4 and 12 then raise exception 'Enter a valid vehicle number.'; end if;

  -- The row lock makes simultaneous requests for one bay wait their turn.
  select * into s from public.parking_slots where id = p_slot for update;
  if not found then raise exception 'That bay does not exist.'; end if;
  if s.status <> 'empty' then raise exception 'That bay was just taken. Pick another one.'; end if;

  update public.parking_slots set status = 'booked' where id = s.id;
  insert into public.bookings (user_id, slot_id, area_id, duration_minutes, vehicle_no)
  values (auth.uid(), s.id, s.area_id, p_minutes, plate) returning id into new_id;
  return new_id;
end $$;

-- Ends a stay, frees the bay and returns the fine: Rs 100 per started hour of overtime.
create or replace function public.end_booking(p_booking uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare b public.bookings; due timestamptz; fine numeric := 0;
begin
  select * into b from public.bookings
    where id = p_booking and user_id = auth.uid() and status = 'active' for update;
  if not found then raise exception 'This booking is not active.'; end if;
  due := b.booked_at + make_interval(mins => b.duration_minutes);
  if now() > due then fine := ceil(extract(epoch from now() - due) / 3600) * 100; end if;
  update public.bookings set status = 'completed', fine_amount = fine, ended_at = now() where id = b.id;
  update public.parking_slots set status = 'empty' where id = b.slot_id and status = 'booked';
  return fine;
end $$;

create or replace function public.extend_booking(p_booking uuid, p_minutes integer)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings
    where id = p_booking and user_id = auth.uid() and status = 'active' for update;
  if not found then raise exception 'This booking is not active.'; end if;
  if now() > b.booked_at + make_interval(mins => b.duration_minutes) then
    raise exception 'Time is already up. End the stay to settle the fine.';
  end if;
  if p_minutes is null or p_minutes < 30 or b.duration_minutes + p_minutes > 1440 then
    raise exception 'A stay can be 24 hours at most.';
  end if;
  update public.bookings set duration_minutes = duration_minutes + p_minutes where id = b.id;
end $$;

create or replace function public.cancel_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings
    where id = p_booking and user_id = auth.uid() and status = 'active' for update;
  if not found then raise exception 'This booking is not active.'; end if;
  if now() > b.booked_at + interval '15 minutes' then
    raise exception 'You can cancel only in the first 15 minutes. End the stay instead.';
  end if;
  update public.bookings set status = 'cancelled', ended_at = now() where id = b.id;
  update public.parking_slots set status = 'empty' where id = b.slot_id and status = 'booked';
end $$;

-- Stores the bays found in a photo, in order: true means taken.
-- It never changes a bay somebody has booked, and never deletes booking history.
create or replace function public.save_scan(p_area uuid, p_taken boolean[])
returns void language plpgsql security definer set search_path = public as $$
declare n integer := coalesce(cardinality(p_taken), 0);
begin
  if auth.uid() is null then raise exception 'Sign in to update the map.'; end if;
  if n < 1 or n > 500 then raise exception 'A scan needs between 1 and 500 bays.'; end if;
  perform 1 from public.parking_areas where id = p_area for update;
  if not found then raise exception 'That parking area does not exist.'; end if;

  insert into public.parking_slots as t (area_id, slot_number, status)
  select p_area, b.number, (case when b.taken then 'occupied' else 'empty' end)::public.slot_status
  from unnest(p_taken) with ordinality as b(taken, number)
  on conflict (area_id, slot_number) do update
    set status = case when t.status = 'booked' then t.status else excluded.status end;

  delete from public.parking_slots s
  where s.area_id = p_area and s.slot_number > n
    and not exists (select 1 from public.bookings b where b.slot_id = s.id);

  update public.parking_areas
    set total_slots = (select count(*) from public.parking_slots where area_id = p_area)
    where id = p_area;
end $$;

revoke execute on function public.book_slot(uuid, integer, text), public.end_booking(uuid),
  public.extend_booking(uuid, integer), public.cancel_booking(uuid),
  public.save_scan(uuid, boolean[]) from public, anon, authenticated;
grant execute on function public.book_slot(uuid, integer, text), public.end_booking(uuid),
  public.extend_booking(uuid, integer), public.cancel_booking(uuid),
  public.save_scan(uuid, boolean[]) to authenticated;

-- ---------------------------------------------------------- live updates
do $$ begin
  alter publication supabase_realtime add table public.parking_slots;
exception when duplicate_object or undefined_object then null; end $$;

-- ----------------------------------------------------------- sample data
-- Added only while there are no locations. Edit these to your own places.
do $$ declare loc uuid; area uuid; l record; a record; begin
  if exists (select 1 from public.locations) then return; end if;
  for l in select * from (values
    ('Central Station',   'Chennai',    'Station Road',      '[["Ground floor",24],["Level 1",24],["Level 2",16]]'::jsonb),
    ('Riverside Mall',    'Chennai',    'River Road',        '[["Basement 1",32],["Basement 2",24]]'),
    ('Tech Park East',    'Bengaluru',  'Outer Ring Road',   '[["Block A",24],["Block B",24]]'),
    ('City Hospital',     'Coimbatore', 'Avinashi Road',     '[["Visitors",16],["Staff side",16]]'),
    ('Airport Terminal',  'Hyderabad',  'Terminal Approach', '[["Short stay",24],["Long stay",32]]'),
    ('Old Market Square', 'Madurai',    'Market Street',     '[["Open lot",16]]')
  ) as v(name, city, address, areas) loop
    insert into public.locations (name, city, address) values (l.name, l.city, l.address) returning id into loc;
    for a in select e->>0 as name, (e->>1)::int as bays from jsonb_array_elements(l.areas) e loop
      insert into public.parking_areas (location_id, name, total_slots)
      values (loc, a.name, a.bays) returning id into area;
      insert into public.parking_slots (area_id, slot_number, status)
      select area, n, (case when (n * 7 + length(l.name) + length(a.name)) % 11 < 5 then 'occupied' else 'empty' end)::public.slot_status
      from generate_series(1, a.bays) n;
    end loop;
  end loop;
end $$;

-- What you should see on a new project: 6 locations, 12 areas, 272 bays.
-- If you already had your own locations, you see those counts instead.
select
  (select count(*) from public.locations)     as locations,
  (select count(*) from public.parking_areas) as areas,
  (select count(*) from public.parking_slots) as bays;
