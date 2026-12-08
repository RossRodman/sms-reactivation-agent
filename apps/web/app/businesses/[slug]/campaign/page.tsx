import { previewNextRun } from '@desk/adapters';
import { PageHeader } from '@/components/page-header';
import { requireBusiness } from '@/lib/auth';
import { db } from '@/lib/db';
import { minutesOfDay, senderLabel } from '@/lib/format';
import { CampaignForm } from './campaign-form';
import { NextRunCard } from './next-run-card';

export default async function CampaignPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { business } = await requireBusiness(slug);
  const now = new Date();
  const preview = await previewNextRun(db(), business, now);
  return (
    <>
      <PageHeader
        title="Campaign"
        description="Who to text, what to say and when. The agent runs it once a day on its own."
      />
      <div className="flex flex-wrap items-start gap-6">
        <CampaignForm
          slug={slug}
          footer={business.sms_footer}
          timeZone={business.timezone}
          nowMinutes={minutesOfDay(now, business.timezone)}
          sender={senderLabel(business)}
          initial={{
            autoSend: business.auto_send,
            messageTemplate: business.message_template ?? '',
            inactivityDays: business.inactivity_days,
            cooldownDays: business.cooldown_days,
            sendFrom: business.send_from,
            sendUntil: business.send_until,
            hourlyLimit: business.hourly_limit,
            dailyLimit: business.daily_limit,
            maxDataAgeDays: business.max_data_age_days,
          }}
        />
        <NextRunCard business={business} preview={preview} />
      </div>
    </>
  );
}
