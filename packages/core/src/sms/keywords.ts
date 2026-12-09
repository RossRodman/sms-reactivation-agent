export type KeywordKind = 'stop' | 'start' | 'help';
export type KeywordLists = Readonly<Record<KeywordKind, readonly string[]>>;

export const DEFAULT_KEYWORDS: KeywordLists = {
  stop: ['STOP', 'UNSUBSCRIBE', 'END', 'QUIT', 'STOPALL', 'REVOKE', 'OPTOUT', 'CANCEL'],
  start: ['START', 'UNSTOP', 'YES'],
  help: ['HELP', 'INFO'],
};

const PRIORITY: readonly KeywordKind[] = ['stop', 'start', 'help'];
const EDGES = /^[\s\p{P}\p{S}\p{M}\p{Cf}]+|[\s\p{P}\p{S}\p{M}\p{Cf}]+$/gu;

function normalize(text: string): string {
  return text.replace(EDGES, '').toUpperCase();
}

export function classifyKeyword(
  body: string,
  lists: KeywordLists = DEFAULT_KEYWORDS,
): KeywordKind | null {
  const normalized = normalize(body);
  if (normalized === '') return null;
  return (
    PRIORITY.find((kind) => lists[kind].some((word) => normalize(word) === normalized)) ?? null
  );
}

export function resolveInboundKeyword(
  input: { optOutType?: string | undefined; body: string },
  lists: KeywordLists = DEFAULT_KEYWORDS,
): KeywordKind | null {
  return resolveInbound(input, lists)?.kind ?? null;
}

export type InboundKeyword = { kind: KeywordKind; handledByTwilio: boolean };

export function resolveInbound(
  input: { optOutType?: string | undefined; body: string },
  lists: KeywordLists = DEFAULT_KEYWORDS,
): InboundKeyword | null {
  const optOut = input.optOutType?.trim().toLowerCase();
  const fromTwilio = PRIORITY.find((kind) => kind === optOut);
  if (fromTwilio !== undefined) return { kind: fromTwilio, handledByTwilio: true };
  const kind = classifyKeyword(input.body, lists);
  return kind === null ? null : { kind, handledByTwilio: false };
}
