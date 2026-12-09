create table public.businesses (
  id bigint generated always as identity primary key,
  name text not null check (btrim(name) <> ''),
  timezone text not null check (btrim(timezone) <> ''),
  twilio_from_number text unique check (twilio_from_number ~ '^\+[1-9][0-9]{6,14}$'),
  twilio_messaging_service_sid text unique
    check (twilio_messaging_service_sid ~ '^MG[0-9a-fA-F]{32}$'),
  contact_phone text check (contact_phone ~ '^\+[1-9][0-9]{6,14}$'),
  auto_send boolean not null default false,
  message_template text check (btrim(message_template) <> ''),
  inactivity_days integer not null default 60 check (inactivity_days > 0),
  cooldown_days integer not null default 90 check (cooldown_days > 0),
  send_from time not null default '10:00',
  send_until time not null default '19:00',
  hourly_limit integer not null default 30 check (hourly_limit > 0),
  daily_limit integer not null default 50 check (daily_limit > 0),
  max_data_age_days integer not null default 7 check (max_data_age_days > 0),
  sms_footer text not null default 'Reply STOP to opt out' check (btrim(sms_footer) <> ''),
  slot_minutes integer not null default 45 check (slot_minutes between 5 and 480),
  created_at timestamptz not null default now(),
  check ((twilio_from_number is null) <> (twilio_messaging_service_sid is null)),
  check (send_from < send_until),
  check (send_until < '24:00'),
  check (date_trunc('minute', send_from) = send_from and date_trunc('minute', send_until) = send_until),
  check (hourly_limit <= daily_limit),
  check (not auto_send or message_template is not null)
);

create table public.clients (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses (id),
  source text not null check (btrim(source) <> ''),
  external_id text not null check (btrim(external_id) <> ''),
  name text not null,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  last_visit_at timestamptz,
  last_service text,
  last_staff text,
  next_appointment_at timestamptz,
  synced_at timestamptz not null default now(),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, source, external_id),
  unique (id, business_id)
);

create unique index clients_active_phone_key
  on public.clients (business_id, phone_e164)
  where archived_at is null;

create index clients_business_last_visit_idx
  on public.clients (business_id, last_visit_at)
  where archived_at is null;

create table public.sync_runs (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses (id),
  source text not null,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  cursor text,
  accepted integer not null default 0 check (accepted >= 0),
  rejected integer not null default 0 check (rejected >= 0),
  errors jsonb not null default '[]'::jsonb check (jsonb_typeof(errors) = 'array'),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  check (finished_at is null or finished_at >= started_at)
);

create index sync_runs_business_started_idx on public.sync_runs (business_id, started_at desc);

create table public.opt_outs (
  business_id bigint not null references public.businesses (id),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  via text not null check (via in ('keyword', 'twilio', 'manual')),
  opted_out_at timestamptz not null default now(),
  primary key (business_id, phone_e164)
);

alter table public.businesses enable row level security;
alter table public.clients enable row level security;
alter table public.sync_runs enable row level security;
alter table public.opt_outs enable row level security;
