import { Field, Input } from '@desk/ui';

export function NumberField({
  name,
  label,
  unit,
  defaultValue,
}: {
  name: string;
  label: string;
  unit?: string;
  defaultValue: number;
}) {
  return (
    <Field name={name} label={label}>
      {(control) => (
        <div className="flex items-center gap-2">
          <Input
            {...control}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
            defaultValue={defaultValue}
            className="w-28 tabular-nums"
          />
          {unit ? <span className="text-text-muted">{unit}</span> : null}
        </div>
      )}
    </Field>
  );
}
