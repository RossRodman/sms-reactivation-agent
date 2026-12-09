import { errorMessage } from '@desk/core';
import { JWT } from 'google-auth-library';
import { z } from 'zod';
import type { Interval } from '@desk/core';

const API = 'https://www.googleapis.com/calendar/v3';
const MAX_CALENDARS_PER_QUERY = 50;
const MISSING: CalendarBusy = { ok: false, reason: 'missing' };
const SCOPE = 'https://www.googleapis.com/auth/calendar';

export type CalendarBusy = { ok: true; busy: Interval[] } | { ok: false; reason: string };

export type CalendarEventInput = {
  calendarId: string;
  eventId: string;
  summary: string;
  description?: string | undefined;
  timeZone: string;
  start: Date;
  end: Date;
};

export type GoogleCalendar = {
  freeBusy(calendarIds: readonly string[], range: Interval): Promise<Map<string, CalendarBusy>>;
  insertEvent(input: CalendarEventInput): Promise<void>;
};

export type GoogleCredentials = { email: string; privateKey: string };

const freeBusyResponse = z.object({
  calendars: z.record(
    z.string(),
    z.object({
      busy: z.array(z.object({ start: z.coerce.date(), end: z.coerce.date() })).default([]),
      errors: z.array(z.object({ reason: z.string() })).optional(),
    }),
  ),
});

function isConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && error.status === 409;
}

export function createGoogleCalendar(credentials: GoogleCredentials): GoogleCalendar {
  const auth = new JWT({
    email: credentials.email,
    key: credentials.privateKey.replace(/\\n/g, '\n'),
    scopes: [SCOPE],
  });

  async function queryChunk(
    chunk: readonly string[],
    range: Interval,
  ): Promise<Map<string, CalendarBusy>> {
    const response = await auth.request({
      url: `${API}/freeBusy`,
      method: 'POST',
      data: {
        timeMin: range.start.toISOString(),
        timeMax: range.end.toISOString(),
        items: chunk.map((id) => ({ id })),
      },
    });
    const { calendars } = freeBusyResponse.parse(response.data);
    const result = new Map<string, CalendarBusy>();
    for (const [id, entry] of Object.entries(calendars)) {
      const reason = entry.errors?.[0]?.reason;
      result.set(id, reason === undefined ? { ok: true, busy: entry.busy } : { ok: false, reason });
    }
    return result;
  }

  return {
    async freeBusy(calendarIds, range) {
      const result = new Map<string, CalendarBusy>();
      for (let i = 0; i < calendarIds.length; i += MAX_CALENDARS_PER_QUERY) {
        const chunk = calendarIds.slice(i, i + MAX_CALENDARS_PER_QUERY);
        const outcome = await queryChunk(chunk, range).catch((error: unknown): CalendarBusy => {
          console.error('[calendar] freeBusy failed:', errorMessage(error));
          return { ok: false, reason: 'request_failed' };
        });
        for (const id of chunk) {
          result.set(id, 'ok' in outcome ? outcome : (outcome.get(id) ?? MISSING));
        }
      }
      return result;
    },

    async insertEvent(input) {
      try {
        await auth.request({
          url: `${API}/calendars/${encodeURIComponent(input.calendarId)}/events`,
          method: 'POST',
          data: {
            id: input.eventId,
            summary: input.summary,
            description: input.description,
            start: { dateTime: input.start.toISOString(), timeZone: input.timeZone },
            end: { dateTime: input.end.toISOString(), timeZone: input.timeZone },
          },
        });
      } catch (error) {
        if (!isConflict(error)) throw error;
      }
    },
  };
}
