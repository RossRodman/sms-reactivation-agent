import { expect, it } from 'vitest';
import { pickTimeZone } from './zoned-time';

it('picks the first valid time zone', () => {
  expect(pickTimeZone([null, 'bad', 'Europe/London'])).toBe('Europe/London');
  expect(pickTimeZone([])).toBeNull();
});
