create table public.campaign_runs (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses (id),
  run_on date not null,
  inactivity_days integer not null check (inactivity_days > 0),
  message_template text not null check (btrim(message_template) <> ''),
  selected integer not null default 0 check (selected >= 0),
  queued integer not null default 0 check (queued >= 0),
  skipped integer not null default 0 check (skipped >= 0),
  started_at timestamptz not null default now(),
  unique (business_id, run_on),
  unique (id, business_id)
);

create table public.conversations (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses (id),
  client_id bigint not null,
  campaign_run_id bigint,
  status text not null default 'waiting'
    check (status in ('waiting', 'booked', 'opted_out', 'closed')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (id, business_id),
  unique (id, business_id, client_id),
  foreign key (client_id, business_id) references public.clients (id, business_id),
  foreign key (campaign_run_id, business_id) references public.campaign_runs (id, business_id)
);

create index conversations_client_idx on public.conversations (client_id);
create index conversations_campaign_run_idx on public.conversations (campaign_run_id);
create index conversations_business_last_message_idx
  on public.conversations (business_id, last_message_at desc);

create unique index conversations_one_active_per_client_key
  on public.conversations (client_id)
  where status = 'waiting';

create table public.messages (
  id bigint generated always as identity primary key,
  business_id bigint not null references public.businesses (id),
  conversation_id bigint not null,
  direction text not null check (direction in ('in', 'out')),
  purpose text check (purpose in ('outreach', 'reply')),
  body text not null,
  segments smallint check (segments > 0),
  status text not null,
  twilio_sid text unique,
  error_code integer,
  send_after timestamptz,
  attempts smallint not null default 0 check (attempts >= 0),
  claimed_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  agent_result jsonb,
  created_at timestamptz not null default now(),
  check (
    (direction = 'out' and status in ('queued', 'sending', 'sent', 'delivered', 'undelivered', 'failed', 'cancelled'))
    or (direction = 'in' and status in ('received', 'processing', 'processed', 'failed'))
  ),
  check ((direction = 'out') = (purpose is not null)),
  check (direction = 'out' or twilio_sid is not null),
  check (direction = 'in' or agent_result is null),
  check (
    direction = 'in'
    or status not in ('sent', 'delivered', 'undelivered')
    or (twilio_sid is not null and sent_at is not null)
  ),
  foreign key (conversation_id, business_id) references public.conversations (id, business_id)
);

create index messages_conversation_created_idx on public.messages (conversation_id, created_at);

create index messages_outbound_queue_idx
  on public.messages (send_after nulls first, id)
  where direction = 'out' and status = 'queued';

create index messages_inbound_queue_idx
  on public.messages (id)
  where direction = 'in' and status = 'received';

create index messages_business_claimed_idx
  on public.messages (business_id, claimed_at)
  where direction = 'out' and claimed_at is not null;

create index messages_stale_claims_idx
  on public.messages (claimed_at)
  where status in ('sending', 'processing');

alter table public.campaign_runs enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
