import { cn } from '../cn';
import { STATUS_MAP, TONE_CLASSES, type StatusKey } from '../status-map';

export function StatusBadge({
  status,
  label,
  title,
  className,
}: {
  status: StatusKey;
  label?: string;
  title?: string;
  className?: string;
}) {
  const spec = STATUS_MAP[status];
  const tone = TONE_CLASSES[spec.tone];
  const Icon = spec.icon;
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full pr-2.5 pl-2 text-caption',
        tone.soft,
        tone.text,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {label ?? spec.label}
    </span>
  );
}
