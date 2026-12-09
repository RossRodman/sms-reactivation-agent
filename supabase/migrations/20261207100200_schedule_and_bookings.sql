create extension if not exists btree_gist with schema extensions;

create table public.staff (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses (id),
  name text not null check (btrim(name) <> ''),
  google_calendar_id text unique check (btrim(google_calendar_id) <> ''),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, name),
  unique (id, business_id)
);

create table public.working_hours (
  id bigint generated always as identity primary key,
  staff_id bigint not null references public.staff (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  check (starts_at < ends_at),
  constraint working_hours_no_overlap exclude using gist (
    staff_id with =,
    weekday with =,
    tsrange(date '2000-01-03' + starts_at, date '2000-01-03' + ends_at) with &&
  )
);

create table public.time_off (
  id bigint generated always as identity primary key,
  staff_id bigint not null references public.staff (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  check (starts_at < ends_at)
);

create index time_off_staff_starts_idx on public.time_off (staff_id, starts_at);

create table public.bookings (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses (id),
  conversation_id bigint not null,
  client_id bigint not null,
  staff_id bigint not null,
  slot_start timestamptz not null,
  slot_end timestamptz not null,
  service text,
  external_id text unique,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'failed', 'cancelled')),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  check (slot_start < slot_end),
  check (status <> 'confirmed' or external_id is not null),
  check ((status = 'cancelled') = (cancelled_at is not null)),
  foreign key (conversation_id, business_id, client_id)
    references public.conversations (id, business_id, client_id),
  foreign key (client_id, business_id) references public.clients (id, business_id),
  foreign key (staff_id, business_id) references public.staff (id, business_id),
  constraint bookings_no_staff_overlap exclude using gist (
    staff_id with =,
    tstzrange(slot_start, slot_end) with &&
  ) where (status in ('pending', 'confirmed'))
);

create unique index bookings_one_active_per_conversation_key
  on public.bookings (conversation_id)
  where status in ('pending', 'confirmed');

create index bookings_conversation_idx on public.bookings (conversation_id);
create index bookings_client_idx on public.bookings (client_id);

alter table public.staff enable row level security;
alter table public.working_hours enable row level security;
alter table public.time_off enable row level security;
alter table public.bookings enable row level security;
