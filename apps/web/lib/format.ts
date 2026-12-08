export function formatDateTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function formatTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function minutesOfDay(date: Date, timeZone: string): number {
  const [hours = 0, minutes = 0] = formatTime(date, timeZone).split(':').map(Number);
  return hours * 60 + minutes;
}

export function formatPhone(e164: string): string {
  const us = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return us ? `+1 ${us[1] ?? ''}-${us[2] ?? ''}-${us[3] ?? ''}` : e164;
}

export function senderLabel(business: {
  twilio_from_number: string | null;
  twilio_messaging_service_sid: string | null;
}): string | null {
  if (business.twilio_from_number !== null) return formatPhone(business.twilio_from_number);
  if (business.twilio_messaging_service_sid !== null) {
    return `Messaging Service …${business.twilio_messaging_service_sid.slice(-6)}`;
  }
  return null;
}
