import { describe, expect, it } from 'vitest';
import { prepareClientImport, previewClientImport } from './client-import';

describe('prepareClientImport', () => {
  it('normalizes rows, keeps the freshest client per phone and reports rejected rows', () => {
    const result = prepareClientImport(
      [
        {
          external_id: '1',
          name: 'Mike',
          phone: '+1 312 555 0111',
          last_visit_at: '2026-09-01',
          sms_consent: 'yes',
        },
        {
          external_id: '2',
          name: 'Ann',
          phone: '+13125550111',
          last_visit_at: '2026-10-15',
          sms_consent: 'yes',
        },
        { external_id: '3', name: 'Tom', phone: 'not a phone', sms_consent: 'yes' },
        {
          external_id: '4',
          name: 'Kim',
          phone: '+13125550133',
          last_visit_at: '01/09/2026',
          sms_consent: 'yes',
        },
        { external_id: '5', name: 'Leo', phone: '+13125550144' },
      ],
      { timeZone: 'Europe/Kyiv' },
    );
    expect(result.clients).toEqual([
      expect.objectContaining({
        externalId: '2',
        phoneE164: '+13125550111',
        lastVisitAt: new Date('2026-10-14T21:00:00Z'),
        smsConsent: true,
      }),
    ]);
    expect(result.rejected.map((rejected) => [rejected.row, rejected.externalId])).toEqual([
      [2, '1'],
      [4, '3'],
      [5, '4'],
      [6, '5'],
    ]);
  });
});

describe('previewClientImport', () => {
  it('counts who would be archived without touching the database', () => {
    const prepared = prepareClientImport(
      [
        { external_id: 'a', name: 'Ann', phone: '+13125550111', sms_consent: 'no' },
        { external_id: 'b', name: 'Bob', phone: '+13125550122', sms_consent: 'yes' },
      ],
      { timeZone: 'Europe/Kyiv' },
    );
    expect(previewClientImport(prepared, ['a', 'c', 'd'])).toEqual({
      accepted: 2,
      withoutConsent: 1,
      rejected: [],
      archived: 2,
    });
  });
});
