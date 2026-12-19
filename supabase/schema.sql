create type user_role as enum ('driver', 'passenger', 'both');
create type ride_status as enum ('open', 'full', 'in_progress', 'completed', 'cancelled');
create type request_status as enum ('pending', 'accepted', 'declined', 'cancelled');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique check (email like '%@strathmore.edu'),
  phone text,
  role user_role not null default 'passenger',
  home_area text,
  home_lat double precision,
  home_lng double precision,
  created_at timestamptz not null default now()
);

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references profiles(id) on delete cascade,
  make text not null,
  model text not null,
  plate text not null unique,
  seats int not null check (seats between 1 and 8)
);

create table rides (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references profiles(id) on delete cascade,
  origin_name text not null,
  origin_lat double precision not null,
  origin_lng double precision not null,
  destination_name text not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  departs_at timestamptz not null,
  seats_total int not null check (seats_total > 0),
  seats_available int not null check (seats_available >= 0),
  cost_per_seat numeric(10,2) not null default 0,
  status ride_status not null default 'open',
  created_at timestamptz not null default now()
);

create table ride_requests (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references rides(id) on delete cascade,
  passenger_id uuid not null references profiles(id) on delete cascade,
  status request_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (ride_id, passenger_id)
);

create table ratings (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references rides(id) on delete cascade,
  rater_id uuid not null references profiles(id) on delete cascade,
  ratee_id uuid not null references profiles(id) on delete cascade,
  score int not null check (score between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (ride_id, rater_id, ratee_id)
);

create table hail_groups (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  pickup_name text not null,
  destination_name text not null,
  departs_at timestamptz not null,
  estimated_fare numeric(10,2) not null,
  max_members int not null default 4 check (max_members between 2 and 6),
  created_at timestamptz not null default now()
);

create table hail_group_members (
  group_id uuid not null references hail_groups(id) on delete cascade,
  member_id uuid not null references profiles(id) on delete cascade,
  share_amount numeric(10,2),
  primary key (group_id, member_id)
);