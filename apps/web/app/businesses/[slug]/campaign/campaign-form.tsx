'use client';

import { useState } from 'react';
import { Button, Card, CardHeader, Form, SmsEditor, SmsPreview, TimeWindow } from '@desk/ui';
import { useFormAction } from '@/hooks/use-form-action';
import { saveCampaignAction } from './actions';
import { NumberField } from './number-field';

export type CampaignInitial = {
  autoSend: boolean;
  messageTemplate: string;
  inactivityDays: number;
  cooldownDays: number;
  sendFrom: string;
  sendUntil: string;
  hourlyLimit: number;
  dailyLimit: number;
  maxDataAgeDays: number;
};

export function CampaignForm({
  slug,
  footer,
  timeZone,
  nowMinutes,
  sender,
  initial,
}: {
  slug: string;
  footer: string;
  timeZone: string;
  nowMinutes: number;
  sender: string | null;
  initial: CampaignInitial;
}) {
  const { pending, form } = useFormAction(saveCampaignAction.bind(null, slug));
  const [text, setText] = useState(initial.messageTemplate);
  const [window, setWindow] = useState({ from: initial.sendFrom, until: initial.sendUntil });
  const legend = 'mb-2 text-overline text-text-muted uppercase';
  return (
    <Card className="min-w-0 flex-[3_1_520px]" aria-labelledby="settings-title">
      <Form {...form} className="grid gap-6">
        <CardHeader id="settings-title" title="Campaign settings" />
        <label className="flex cursor-pointer items-start gap-3 rounded-md bg-surface-2 p-4">
          <input
            type="checkbox"
            name="autoSend"
            defaultChecked={initial.autoSend}
            className="mt-0.5 size-5 accent-[var(--accent)]"
          />
          <span className="grid gap-0.5">
            <span className="text-h3">Send automatically</span>
            <span className="text-small text-text-muted">
              Once a day inside the send window the agent texts clients who just crossed the
              inactivity threshold. Turning this off cancels texts that are queued but not sent.
            </span>
          </span>
        </label>
        <fieldset className="grid gap-4">
          <legend className={legend}>1 · Who</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              name="inactivityDays"
              label="Not visited for at least"
              unit="days"
              defaultValue={initial.inactivityDays}
            />
            <NumberField
              name="cooldownDays"
              label="Do not text the same client again for"
              unit="days"
              defaultValue={initial.cooldownDays}
            />
          </div>
        </fieldset>
        <fieldset className="grid gap-3">
          <legend className={legend}>2 · Message</legend>
          <SmsEditor
            name="messageTemplate"
            label="First message"
            help="The base text. Claude personalises it for each client without adding prices, discounts or dates."
            value={text}
            onChange={setText}
            footer={footer}
          />
          <div className="grid gap-2">
            <span className="text-small font-medium">How the client sees it</span>
            <SmsPreview
              text={text}
              footer={footer}
              sender={sender === null ? 'No sender set yet' : `Sent from ${sender}`}
            />
          </div>
        </fieldset>
        <fieldset className="grid gap-4">
          <legend className={legend}>3 · When</legend>
          <TimeWindow
            fromName="sendFrom"
            untilName="sendUntil"
            from={window.from}
            until={window.until}
            timeZone={timeZone}
            nowMinutes={nowMinutes}
            onChange={(from, until) => {
              setWindow({ from, until });
            }}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberField
              name="hourlyLimit"
              label="Max texts per hour"
              defaultValue={initial.hourlyLimit}
            />
            <NumberField
              name="dailyLimit"
              label="Max texts per day"
              defaultValue={initial.dailyLimit}
            />
            <NumberField
              name="maxDataAgeDays"
              label="Pause if data is older than"
              unit="days"
              defaultValue={initial.maxDataAgeDays}
            />
          </div>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <Button type="submit" intent="primary" loading={pending}>
            {pending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </Form>
    </Card>
  );
}
