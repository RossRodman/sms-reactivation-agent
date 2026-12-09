export type CampaignCandidate = {
  clientId: number;
  lastVisitAt: Date | null;
  nextAppointmentAt: Date | null;
  optedOut: boolean;
  smsConsent: boolean;
  lastOutreachAt: Date | null;
  hasActiveConversation: boolean;
};

export type SkipReason =
  | 'no_consent'
  | 'upcoming_appointment'
  | 'opted_out'
  | 'cooldown'
  | 'active_conversation'
  | 'daily_limit';

export type RecipientSelection = {
  lapsed: number;
  recipients: number[];
  skipped: Record<SkipReason, number>;
};

export type SelectionPolicy = {
  now: Date;
  inactivityDays: number;
  cooldownDays: number;
  dailyLimit: number;
};

const MS_PER_DAY = 86_400_000;

function skipReason(
  candidate: CampaignCandidate,
  policy: SelectionPolicy,
): Exclude<SkipReason, 'daily_limit'> | null {
  const now = policy.now.getTime();
  if (candidate.optedOut) return 'opted_out';
  if (!candidate.smsConsent) return 'no_consent';
  if (candidate.hasActiveConversation) return 'active_conversation';
  if (candidate.nextAppointmentAt !== null && candidate.nextAppointmentAt.getTime() > now) {
    return 'upcoming_appointment';
  }
  if (
    candidate.lastOutreachAt !== null &&
    now - candidate.lastOutreachAt.getTime() < policy.cooldownDays * MS_PER_DAY
  ) {
    return 'cooldown';
  }
  return null;
}

export function selectRecipients(
  candidates: readonly CampaignCandidate[],
  policy: SelectionPolicy,
): RecipientSelection {
  const lapsedBefore = policy.now.getTime() - policy.inactivityDays * MS_PER_DAY;
  const lapsed = candidates.filter(
    (candidate) =>
      candidate.lastVisitAt !== null && candidate.lastVisitAt.getTime() <= lapsedBefore,
  );
  const skipped: Record<SkipReason, number> = {
    no_consent: 0,
    upcoming_appointment: 0,
    opted_out: 0,
    cooldown: 0,
    active_conversation: 0,
    daily_limit: 0,
  };
  const eligible: CampaignCandidate[] = [];
  for (const candidate of lapsed) {
    const reason = skipReason(candidate, policy);
    if (reason === null) eligible.push(candidate);
    else skipped[reason] += 1;
  }
  eligible.sort((a, b) => (b.lastVisitAt?.getTime() ?? 0) - (a.lastVisitAt?.getTime() ?? 0));
  const recipients = eligible.slice(0, policy.dailyLimit).map((candidate) => candidate.clientId);
  skipped.daily_limit = eligible.length - recipients.length;
  return { lapsed: lapsed.length, recipients, skipped };
}
