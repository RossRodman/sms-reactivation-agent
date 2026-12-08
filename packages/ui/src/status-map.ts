import {
  Ban,
  CircleCheck,
  CircleX,
  Loader,
  Plug,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export type StatusSpec = { tone: Tone; icon: LucideIcon; label: string };

export const STATUS_MAP = {
  'twilio.live': { tone: 'success', icon: CircleCheck, label: 'Sender set' },
  'twilio.not_configured': { tone: 'neutral', icon: Plug, label: 'Not configured' },
  'sync.running': { tone: 'info', icon: Loader, label: 'Running' },
  'sync.succeeded': { tone: 'success', icon: CircleCheck, label: 'Imported' },
  'sync.failed': { tone: 'danger', icon: CircleX, label: 'Failed' },
  'campaign.on': { tone: 'success', icon: CircleCheck, label: 'Automatic sending on' },
  'campaign.off': { tone: 'neutral', icon: Ban, label: 'Automatic sending off' },
  'campaign.blocked': { tone: 'warning', icon: TriangleAlert, label: 'Will not send' },
  'staff.active': { tone: 'success', icon: CircleCheck, label: 'Active' },
  'staff.inactive': { tone: 'neutral', icon: Ban, label: 'Inactive' },
} as const satisfies Record<string, StatusSpec>;

export type StatusKey = keyof typeof STATUS_MAP;

export const TONE_CLASSES: Record<Tone, { text: string; soft: string }> = {
  success: { text: 'text-success', soft: 'bg-success-soft' },
  warning: { text: 'text-warning', soft: 'bg-warning-soft' },
  danger: { text: 'text-danger', soft: 'bg-danger-soft' },
  info: { text: 'text-info', soft: 'bg-info-soft' },
  neutral: { text: 'text-neutral', soft: 'bg-neutral-soft' },
};
