import type { Claude, Db, GoogleCalendar, SmsSender } from '@desk/adapters';

export type Deps = {
  db: Db;
  claude: Claude;
  sender: SmsSender;
  calendar: GoogleCalendar;
  publicBaseUrl: string;
};
