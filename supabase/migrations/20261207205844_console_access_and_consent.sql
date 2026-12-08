create table public.operators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.business_members (
  business_id bigint not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

create index business_members_user_idx on public.business_members (user_id);

alter table public.operators enable row level security;
alter table public.business_members enable row level security;

alter table public.clients
  add column sms_consent boolean not null default false;

alter table public.sync_runs
  add column archived integer not null default 0 check (archived >= 0);
