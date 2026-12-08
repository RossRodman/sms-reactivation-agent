import {
  CHARACTER_REPLACEMENTS,
  SEGMENT_MULTI_LIMIT,
  SEGMENT_SINGLE_LIMIT,
  septetWidth,
} from './gsm7-charset';

export type SanitizedSms = { text: string; removed: string[] };

export type PreparedSms =
  | { ok: true; text: string; segments: number; removed: string[] }
  | { ok: false; reason: 'empty' | 'too_long'; segments: number; removed: string[] };

export type PrepareSmsOptions = { maxSegments: number; footer?: string | undefined };

export type Gsm7Change = { from: string; to: string };

export const MAX_SMS_SEGMENTS = 2;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function isGsm7(text: string): boolean {
  return Array.from(text).every((char) => septetWidth(char) !== null);
}

function applyReplacements(input: string): string {
  return CHARACTER_REPLACEMENTS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    input.normalize('NFC'),
  );
}

function collapseSpaces(text: string): string {
  return text.replace(/ +/g, ' ').trim();
}

function stripMarks(grapheme: string): string {
  return grapheme.normalize('NFD').replace(/\p{M}/gu, '');
}

export function sanitizeForGsm7(input: string): SanitizedSms {
  const removed: string[] = [];
  let kept = '';
  for (const { segment } of segmenter.segment(applyReplacements(input))) {
    const base = isGsm7(segment) ? segment : stripMarks(segment);
    if (base !== '' && isGsm7(base)) {
      kept += base;
    } else if (!removed.includes(segment)) {
      removed.push(segment);
    }
  }
  return { text: collapseSpaces(kept), removed };
}

export function listGsm7Changes(input: string): Gsm7Change[] {
  const changes: Gsm7Change[] = [];
  const add = (from: string, to: string) => {
    if (!changes.some((change) => change.from === from)) changes.push({ from, to });
  };
  for (const [pattern, replacement] of CHARACTER_REPLACEMENTS) {
    for (const match of input.normalize('NFC').matchAll(new RegExp(pattern.source, 'g'))) {
      add(match[0], replacement);
    }
  }
  for (const { segment } of segmenter.segment(applyReplacements(input))) {
    if (isGsm7(segment)) continue;
    const base = stripMarks(segment);
    add(segment, base !== '' && isGsm7(base) ? base : '');
  }
  return changes;
}

export function countSegments(gsmText: string): number {
  const widths = Array.from(gsmText).map((char) => {
    const width = septetWidth(char);
    if (width === null) {
      throw new RangeError(`Character ${JSON.stringify(char)} is outside the GSM-7 charset`);
    }
    return width;
  });
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (total === 0) return 0;
  if (total <= SEGMENT_SINGLE_LIMIT) return 1;
  let segments = 1;
  let used = 0;
  for (const width of widths) {
    if (used + width > SEGMENT_MULTI_LIMIT) {
      segments += 1;
      used = 0;
    }
    used += width;
  }
  return segments;
}

export function normalizeFooter(footer: string | undefined): string {
  const tail = footer === undefined ? '' : collapseSpaces(applyReplacements(footer));
  if (!isGsm7(tail)) {
    throw new RangeError('footer must contain only GSM-7 characters');
  }
  return tail;
}

export function withFooter(body: string, footer: string | undefined): string {
  const tail = normalizeFooter(footer);
  if (body === '') return '';
  return tail === '' ? body : `${body}\n${tail}`;
}

export function prepareSmsText(input: string, options: PrepareSmsOptions): PreparedSms {
  const { maxSegments, footer } = options;
  if (!Number.isInteger(maxSegments) || maxSegments < 1) {
    throw new RangeError('maxSegments must be an integer of at least 1');
  }
  const { text: body, removed } = sanitizeForGsm7(input);
  const text = withFooter(body, footer);
  if (body === '') return { ok: false, reason: 'empty', segments: 0, removed };
  const segments = countSegments(text);
  if (segments > maxSegments) return { ok: false, reason: 'too_long', segments, removed };
  return { ok: true, text, segments, removed };
}
