import { SEGMENT_MULTI_LIMIT } from './gsm7-charset';
import {
  MAX_SMS_SEGMENTS,
  countSegments,
  listGsm7Changes,
  normalizeFooter,
  sanitizeForGsm7,
  withFooter,
  type Gsm7Change,
} from './gsm7';

export type OutreachDraft = {
  body: string;
  footer: string;
  text: string;
  chars: number;
  segments: number;
  maxChars: number;
  tooLong: boolean;
  clean: boolean;
  changes: Gsm7Change[];
};

const OUTREACH_MAX_CHARS = SEGMENT_MULTI_LIMIT * MAX_SMS_SEGMENTS;

export function draftOutreach(input: string, footer: string): OutreachDraft {
  const body = sanitizeForGsm7(input).text;
  const text = withFooter(body, footer);
  const segments = countSegments(text);
  return {
    body,
    footer: normalizeFooter(footer),
    text,
    chars: Array.from(text).length,
    segments,
    maxChars: OUTREACH_MAX_CHARS,
    tooLong: segments > MAX_SMS_SEGMENTS,
    clean: body === input.trim(),
    changes: listGsm7Changes(input),
  };
}
