import { Combobox, Field, type ComboboxOption } from '@desk/ui';

const RENAMED: Record<string, string> = {
  'Africa/Asmera': 'Asmara',
  'America/Coral_Harbour': 'Atikokan',
  'America/Godthab': 'Nuuk',
  'Asia/Calcutta': 'Kolkata',
  'Asia/Katmandu': 'Kathmandu',
  'Asia/Rangoon': 'Yangon',
  'Asia/Saigon': 'Ho Chi Minh',
  'Atlantic/Faeroe': 'Faroe',
  'Europe/Kiev': 'Kyiv',
  'Pacific/Enderbury': 'Kanton',
  'Pacific/Ponape': 'Pohnpei',
  'Pacific/Truk': 'Chuuk',
};

function zoneOption(zone: string, now: Date): ComboboxOption {
  const parts = zone.split('/');
  const last = parts.pop() ?? zone;
  const city = RENAMED[zone] ?? last.replaceAll('_', ' ');
  const offset =
    new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' })
      .formatToParts(now)
      .find((part) => part.type === 'timeZoneName')?.value ?? '';
  return { value: zone, label: city, hint: [parts.join('/'), offset].filter(Boolean).join(' · ') };
}

export function TimeZoneField({
  id,
  defaultValue,
  help,
}: {
  id?: string;
  defaultValue: string;
  help?: string;
}) {
  const zones = Intl.supportedValuesOf('timeZone');
  const now = new Date();
  const options = (zones.includes(defaultValue) ? zones : [defaultValue, ...zones]).map((zone) =>
    zoneOption(zone, now),
  );
  return (
    <Field name="timezone" id={id} label="Time zone" help={help}>
      {(control) => (
        <Combobox
          {...control}
          options={options}
          defaultValue={defaultValue}
          searchLabel="Search time zones"
          emptyText="No matching time zone"
        />
      )}
    </Field>
  );
}
