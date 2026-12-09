alter table public.opt_outs drop constraint opt_outs_via_check;
alter table public.opt_outs
  add constraint opt_outs_via_check
  check (via in ('keyword', 'twilio', 'manual', 'conversation'));

create unique index messages_one_outreach_per_conversation
  on public.messages (conversation_id)
  where purpose = 'outreach';
