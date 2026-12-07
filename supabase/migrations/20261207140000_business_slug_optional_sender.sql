alter table public.businesses
  add column slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add constraint businesses_slug_key unique (slug),
  drop constraint businesses_check,
  add constraint businesses_single_sender
    check (num_nonnulls(twilio_from_number, twilio_messaging_service_sid) <= 1);
