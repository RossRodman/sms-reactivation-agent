import { describe, expect, it } from 'vitest';
import { prepareClientImport } from './client-import';

describe('prepareClientImport', () => {
  it('normalizes rows, keeps the freshest client per phone and reports rejected rows', () => {
    const result = prepareClientImport(
      [
        { external_id: '1', name: 'Mike', phone: '+1 312 555 0111', last_visit_at: '2026-09-01' },
        { external_id: '2', name: 'Ann', phone: '+13125550111', last_visit_at: '2026-10-15' },
        { external_id: '3', name: 'Tom', phone: 'not a phone' },
        { external_id: '4', name: 'Kim', phone: '+13125550133', last_visit_at: '01/09/2026' },
      ],
      { timeZone: 'Europe/Kyiv' },
    );
    expect(result.clients).toEqual([
      expect.objectContaining({
        externalId: '2',
        phoneE164: '+13125550111',
        lastVisitAt: new Date('2026-10-14T21:00:00Z'),
      }),
    ]);
    expect(result.rejected.map((rejected) => [rejected.row, rejected.externalId])).toEqual([
      [2, '1'],
      [4, '3'],
      [5, '4'],
    ]);
  });
});
