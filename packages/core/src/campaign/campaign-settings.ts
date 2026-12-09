import { z } from 'zod';
import { hhmmSchema } from '../business/fields';
import { MAX_SMS_SEGMENTS } from '../sms/gsm7';
import { draftOutreach } from '../sms/outreach';

const days = (max: number) => z.coerce.number().int('Whole days only').min(1).max(max);
const perPeriod = z.coerce.number().int('Whole numbers only').min(1).max(10_000);

function templateSchema(footer: string) {
  return z
    .string()
    .trim()
    .transform((value) => (value === '' ? null : value))
    .superRefine((value, ctx) => {
      if (value === null) return;
      const draft = draftOutreach(value, footer);
      if (!draft.clean) {
        ctx.addIssue({ code: 'custom', message: 'Apply the character replacements first' });
        return;
      }
      if (draft.tooLong) {
        ctx.addIssue({
          code: 'custom',
          message: `The message with the opt-out line must fit in ${String(MAX_SMS_SEGMENTS)} segments`,
        });
      }
    });
}

export function campaignSettingsSchema(footer: string) {
  return z
    .object({
      autoSend: z.boolean(),
      messageTemplate: templateSchema(footer),
      inactivityDays: days(3650),
      cooldownDays: days(3650),
      sendFrom: hhmmSchema,
      sendUntil: hhmmSchema,
      hourlyLimit: perPeriod,
      dailyLimit: perPeriod,
      maxDataAgeDays: days(365),
    })
    .refine((settings) => settings.sendFrom < settings.sendUntil, {
      error: 'The window must end after it starts',
      path: ['sendUntil'],
    })
    .refine((settings) => settings.hourlyLimit <= settings.dailyLimit, {
      error: 'The hourly limit cannot exceed the daily limit',
      path: ['hourlyLimit'],
    })
    .refine((settings) => !settings.autoSend || settings.messageTemplate !== null, {
      error: 'Write the message before turning on automatic sending',
      path: ['messageTemplate'],
    });
}

export type CampaignSettings = z.infer<ReturnType<typeof campaignSettingsSchema>>;
