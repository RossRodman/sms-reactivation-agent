'use server';

import { revalidatePath } from 'next/cache';
import { campaignSettingsSchema } from '@desk/core';
import { saveCampaignSettings } from '@desk/adapters';
import { authorizeBusinessEdit } from '@/lib/auth';
import { fromDbError } from '@/lib/db-errors';
import { db } from '@/lib/db';
import { NOT_ALLOWED, formText, invalid, ok, type ActionState } from '@/lib/action-state';

export async function saveCampaignAction(
  slug: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const access = await authorizeBusinessEdit(slug);
  if (access === null) return NOT_ALLOWED;
  const parsed = campaignSettingsSchema(access.business.sms_footer).safeParse({
    autoSend: formData.get('autoSend') === 'on',
    messageTemplate: formText(formData, 'messageTemplate'),
    inactivityDays: formText(formData, 'inactivityDays'),
    cooldownDays: formText(formData, 'cooldownDays'),
    sendFrom: formText(formData, 'sendFrom'),
    sendUntil: formText(formData, 'sendUntil'),
    hourlyLimit: formText(formData, 'hourlyLimit'),
    dailyLimit: formText(formData, 'dailyLimit'),
    maxDataAgeDays: formText(formData, 'maxDataAgeDays'),
  });
  if (!parsed.success) return invalid(parsed.error);
  let cancelled: number;
  try {
    ({ cancelled } = await saveCampaignSettings(db(), access.business.id, parsed.data));
  } catch (error) {
    return fromDbError(error, { check: 'These settings break a campaign rule. Check the values.' });
  }
  revalidatePath(`/businesses/${slug}`, 'layout');
  return ok(
    cancelled > 0
      ? `Settings saved. ${String(cancelled)} queued texts were cancelled.`
      : 'Settings saved',
  );
}
