const BASE_CHARS =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';

const EXTENSION_CHARS = '^{}\\[]~|€\f';

export const GSM7_BASE: ReadonlySet<string> = new Set(BASE_CHARS);
export const GSM7_EXTENSION: ReadonlySet<string> = new Set(EXTENSION_CHARS);

export const SEGMENT_SINGLE_LIMIT = 160;
export const SEGMENT_MULTI_LIMIT = 152;

export const CHARACTER_REPLACEMENTS: readonly (readonly [RegExp, string])[] = [
  [/[‘’‚′]/g, "'"],
  [/[“”„″]/g, '"'],
  [/[–—−]/g, '-'],
  [/…/g, '...'],
  [/[^\S\n\r\f ]/g, ' '],
];

export function septetWidth(char: string): number | null {
  if (GSM7_BASE.has(char)) return 1;
  if (GSM7_EXTENSION.has(char)) return 2;
  return null;
}
