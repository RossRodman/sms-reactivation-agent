# Reactivation Desk

Reactivation Desk is an agent that brings back lapsed customers of appointment-based service businesses (barbershops, salons, clinics). It finds clients who have not visited for a configurable number of days (60 by default), texts each of them a personal SMS written by Claude, carries the conversation through to a free slot, writes the appointment into Google Calendar and honours STOP. It is a module that sits on top of an external system, not a CRM: there is no client, schedule or till management here.

## Delivery model

Managed service. One operator runs a single deployment and owns every account and key (Twilio, Anthropic, Google, Supabase). Businesses never bring their own keys.

- The operator creates a business in the console, invites its owner and assigns the business a Twilio sender (a phone number or a Messaging Service SID, at most one).
- The owner uses the console only for their own business: business data, staff and working hours, CSV client import, reactivation settings, conversations, dashboard.
- There is no self-signup, no calendar OAuth and no automatic number purchase.
- The only terminal step is `yarn create:operator <email>`, which creates the first operator.
- The schema carries `business_id` everywhere, so several businesses can share one deployment, but the console is built around one business at a time.

## Architecture

```mermaid
flowchart LR
  subgraph apps
    web["apps/web<br/>Next.js console + Twilio webhooks"]
    worker["apps/worker<br/>separate process"]
  end
  subgraph packages
    ui["packages/ui<br/>console components"]
    adapters["packages/adapters<br/>Postgres, Twilio, Claude, Google, CSV"]
    core["packages/core<br/>pure rules, no I/O"]
  end
  db[("Postgres<br/>Supabase")]
  auth["Supabase Auth"]
  gcal["Google Calendar"]
  twilio["Twilio"]
  claude["Claude API"]

  web --> ui
  web --> adapters
  worker --> adapters
  web --> core
  worker --> core
  adapters --> core
  adapters --> db
  web --> auth
  adapters --> gcal
  adapters --> twilio
  adapters --> claude
  twilio -- "inbound SMS, delivery status" --> web
```

| Package               | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/core`       | Pure policies and domain logic: phone normalisation to E.164, GSM-7 and segment counting, `draftOutreach` (message plus opt-out footer), STOP/START/HELP keyword classification, send window, recipient selection, `campaignDue`, `planCampaign` and `outreachGate`, the reply schema and guards for Claude output, canned replies, free-slot computation, CSV import preparation, access rules, env schemas. No I/O, no `node:*`, no SDKs; time is always passed in as `now`. |
| `packages/adapters`   | All I/O: Postgres through Kysely and `pg` (reactivation runs, outbox, inbox, dialog, opt-outs, dashboard), Supabase Auth Admin API, CSV parsing, Twilio sender and signature check, Claude calls (outreach draft, reply decision, slot wish), Google Calendar (`freeBusy`, event insert) and booking. Does not depend on `apps/*`.                                                                                                                                             |
| `packages/ui`         | Console components (Tailwind v4, Radix), theme tokens, the single status map.                                                                                                                                                                                                                                                                                                                                                                                                  |
| `apps/web`            | Next.js (App Router): login, operator pages, per-business pages (dashboard, clients, reactivation, conversations, settings) and the two Twilio webhook routes (`/api/twilio/sms`, `/api/twilio/status`).                                                                                                                                                                                                                                                                       |
| `apps/worker`         | Separate process running four loops: `campaign` (every 60 s), `outbox` (5 s), `inbox` (3 s), `recovery` (60 s).                                                                                                                                                                                                                                                                                                                                                                |
| `supabase/migrations` | Schema as plain SQL migrations. Merged migrations are never edited; every change is a new migration.                                                                                                                                                                                                                                                                                                                                                                           |

Design points that shape the code:

- The web process and the worker never call each other. They share state through Postgres, which acts as the queue (`messages` rows with `queued` / `received` status).
- A webhook only validates the Twilio signature, stores the inbound message and answers Twilio immediately. Claude is called only from the worker, so a slow model never blocks SMS intake.
- The worker is safe to run in several instances: rows are claimed with `FOR UPDATE SKIP LOCKED`, the daily reactivation job takes a per-business advisory lock, and limits are counted in the database.
- There are no mocks or simulators in application code. A missing environment variable makes the process exit at start.

## Reactivation flow

The system has two runtime halves that only talk through Postgres. The **web app** answers Twilio and serves the console. The **worker** does everything slow: drafting with Claude, sending, reading replies and booking.

### Overview

```mermaid
flowchart TD
  csv(["CSV import"]) --> run["Daily run (worker)<br/>lapsed, consented, not opted out,<br/>no open conversation, outside cooldown"]
  run --> draft["Claude drafts the text<br/>code adds the STOP footer"]
  draft --> queue[("Message queue<br/>in Postgres")]
  queue --> send["Outbox (worker)<br/>window, limits, opt-out recheck, Twilio"]
  send --> phone(["Client phone"])
  phone -- reply --> hook["Webhook (web)<br/>verify signature, store"]
  hook --> stop{"STOP?"}
  stop -- yes --> optout(["Opted out<br/>queued texts cancelled"])
  stop -- no --> queue
  queue --> agent["Inbox (worker)<br/>Claude decides, code offers free slots"]
  agent --> intent{"Intent"}
  intent -- book --> slot{"Slot still free and<br/>calendar event created?"}
  slot -- yes --> booked["Booking confirmed<br/>event in Google Calendar"]
  slot -- "taken" --> again["Say so, offer fresh slots"]
  slot -- "calendar error" --> askCall["Ask to call the business<br/>conversation closed"]
  intent -- "offer, question" --> text["Safe text reply"]
  intent -- "decline, cannot help" --> closeConv["Short reply or ask to call<br/>conversation closed"]
  intent -- opt_out --> optout
  booked --> queue
  again --> queue
  askCall --> queue
  text --> queue
  closeConv --> queue
```

The queue is shared: the same Postgres table holds outbound texts waiting to be sent and inbound replies waiting to be read, which is how the web app and the worker stay apart.

How each stage behaves:

- **Reactivation run.** The worker loop runs every 60 s per business with `auto_send` on, under an advisory lock. It needs a sender, a template, the send window, no run yet for the local date and a sync newer than `max_data_age_days`. Newest lapsed clients first, cut at `daily_limit`. Claude gets up to two attempts per text; a Claude error postpones the whole run by 5 minutes, and an unacceptable draft skips only that client.
- **Sending.** The outbox loop (5 s) always sends replies, and sends outreach only within the hourly and daily budget. Before each send it re-checks opt-out and `auto_send`. Transient Twilio errors retry up to three times; error 21610 records an opt-out. A message stuck in `sending` for ten minutes is marked `failed`, never resent.
- **Webhook.** Invalid signature gives 403. STOP, START and HELP are resolved in code and never reach Claude. Repeats of the same `MessageSid` are ignored.
- **Reading a reply.** The inbox loop (3 s) claims a conversation, then Claude extracts the time wish, code computes free slots (working hours minus time off, bookings and Google Calendar busy time) and offers up to 3. Claude answers with a structured decision limited to that list (`book`, `offer`, `question`, `decline`, `opt_out`, `cannot_help`). Free text passes a guard against prices, its own opt-out line and non-GSM-7 letters. After three failed attempts the client gets a "please call" reply and the conversation closes. There is no hand-off to a person.

### Booking

```mermaid
flowchart LR
  pick["Client picks<br/>an offered slot"] --> free{"Slot still free?<br/>calendar and DB"}
  free -- no --> taken["Reply: slot taken,<br/>offer fresh slots"]
  free -- yes --> hold["Booking pending<br/>DB blocks overlaps"]
  hold --> event{"Calendar event<br/>created?"}
  event -- yes --> ok["Booking confirmed<br/>reply with confirmation"]
  event -- no --> fail["Booking failed, slot freed<br/>reply: please call us"]
```

The agent books directly. There is no admin confirmation step.

### Statuses

- **Outbound message:** `queued`, then `sending`, then `sent`, then `delivered`, `undelivered` or `failed`. It can also end as `cancelled` (opt-out, or `auto_send` turned off). A transient send error returns it to `queued`.
- **Inbound message:** `received`, then `processing`, then `processed`. A failed attempt returns it to `received`; after three attempts it becomes `failed`. Keywords and messages from opted-out numbers are stored as `processed` right away.
- **Conversation:** starts as `waiting` and ends as `booked`, `closed` (decline, cannot help, calendar error) or `opted_out`. A client who writes again reopens a `closed` conversation.
- **Booking:** `pending` (slot reserved), then `confirmed` once the calendar event exists, or `failed` on a calendar error. A confirmed booking can become `cancelled`.

A client can have at most one `waiting` conversation, and each conversation at most one outreach message and one active booking. Only `pending` and `confirmed` bookings occupy a staff member's time. The `recovery` loop (every 60 s) fails outbound messages stuck in `sending` and resets inbound messages stuck in `processing`.

## Demo walkthrough

A run of the system on a small demo business (Fade Studio, one barber, time zone Europe/Kyiv). Sample data: [`docs/clients-demo.csv`](docs/clients-demo.csv), four clients with columns `external_id, name, phone, last_visit_at, last_service, last_staff, next_appointment_at, sms_consent`. Two of them have `sms_consent = no`, so they can never enter a reactivation run; one of those also has an upcoming appointment.

### 1. Importing clients

<img src="docs/screenshots/01-clients-import.webp" alt="Clients import page" width="800">

The owner uploads the full client list as CSV (the file replaces the previous one; the format is listed on the page, with `external_id`, `name`, `phone` and `sms_consent` required). **Check file** only builds a preview and writes nothing: accepted rows, clients without consent, rejected rows with reasons and how many existing clients would be archived because they are missing from the file. Here all 4 rows are accepted, 2 have `sms_consent = no` (imported but never texted) and nothing is rejected or archived. Only **Import 4 clients** applies the change, and each import is logged in the history below with its accepted, rejected and archived counts.

### 2. Reactivation settings and the next-run preview

<img src="docs/screenshots/02-campaign.png" alt="Reactivation settings page" width="800">

After the CSV import the owner configures the reactivation: inactivity threshold (60 days), cooldown between texts to the same client (90 days), the base first message, the send window (10:00 to 19:00), hourly and daily limits and the data-age pause. The editor shows how the client will see the text: the base message personalised by Claude, plus the opt-out line that the code adds. The **Next run** card shows the same calculation the worker uses: how many clients were not visited for 60+ days (3 here), why others are skipped (no SMS consent, texted recently, conversation in progress), how many will get a text and when. "Send automatically" is the only switch; there is no manual run button.

### 3. What the client sees

<table>
  <tr>
    <th>Booking by SMS</th>
    <th>STOP</th>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/03-phone-booking.png" alt="Client phone: booking by SMS" width="280"></td>
    <td valign="top"><img src="docs/screenshots/04-phone-stop.png" alt="Client phone: STOP" width="280"></td>
  </tr>
</table>

**Left.** The first message is the personalised base text with the opt-out line on its own line, added by the code. The client answers in free text ("Is anything free tomorrow afternoon?"). The agent reads the wish, offers three real free slots from the calendar and, once the client picks one ("3:45 works, thanks!"), reserves it and confirms. The slot offer and the confirmation are canned texts built by the code, not free text from Claude.

**Right.** Another client replies STOP. The keyword is handled in code before Claude is involved, the number is recorded as opted out and nothing more is sent to it. The unsubscribe confirmation in this screenshot comes from Twilio's own opt-out handling (it also mentions START to resubscribe), so the webhook does not send a second reply.

### 4. Conversations

<img src="docs/screenshots/05-conversations.png" alt="Conversations page" width="600">

Owners see every thread with its status. Here one client replied, picked a time and was booked (agent confirmation: booked with Sam, Thu, Dec 10 at 3:45 PM), and another answered STOP and is marked **Opted out**. Phone numbers are masked in the list. Operators do not see this page.

### 5. The appointment in Google Calendar

<img src="docs/screenshots/06-calendar.png" alt="Google Calendar event" width="500">

A confirmed booking is written into the staff member's Google Calendar by the service account as `Visit: <client>`, with a description that references the booking id. It was offered from the free slots (working hours minus time off, existing bookings and calendar busy time), so it cannot overlap another appointment.

### 6. Dashboard

<img src="docs/screenshots/07-dashboard.png" alt="Dashboard" width="700">

The dashboard summarises the period (last 7, 30 or 90 days): texts sent, conversations with a reply, confirmed bookings and opted-out clients, plus a funnel in which each step is a share of the previous one: sent, delivered, replied, booked. In this demo two texts were sent, both clients replied, one booked and one opted out.

The dashboard reports three outcomes for a chosen period: texts sent, conversations with a reply, bookings confirmed.

## Safety rules

These are invariants of the product.

- **Keywords first.** STOP, START and HELP are handled deterministically before any Claude call. After STOP, nothing is sent to that number. An opt-out is tied to the phone number.
- **Slots come from code.** Claude may choose only from the list of free slots the code provides. The booking is created by code, and a database exclusion constraint makes double booking impossible.
- **Untrusted input.** Client replies are untrusted. Claude output is validated with zod, and free text is checked by a guard before it is sent.
- **Webhook integrity.** Twilio signature verification and idempotency by `MessageSid`.
- **Consent.** `sms_consent` (`yes`/`no`) is mandatory in the CSV; clients without consent never enter a reactivation run.
- **Send guards.** `daily_limit`, `hourly_limit`, the send window in the business time zone, one run per business per local day, a pause when the last successful sync is older than `max_data_age_days`, and a re-check of `auto_send` right before each outreach message is sent.
- **Fail fast.** Missing environment variables stop the process at start.

## Data model

Own tables (opt-outs, conversations, messages, reactivation runs, bookings) are never overwritten by client sync. Clients are a minimal local copy of the source, upserted by `(source, external_id)`, with summary fields instead of a visits table.

```mermaid
erDiagram
  businesses ||--o{ clients : has
  businesses ||--o{ sync_runs : logs
  businesses ||--o{ opt_outs : blocks
  businesses ||--o{ campaign_runs : "one per local day"
  businesses ||--o{ staff : employs
  businesses ||--o{ business_members : "owned by"
  staff ||--o{ working_hours : works
  staff ||--o{ time_off : "away"
  clients ||--o{ conversations : "talks in"
  campaign_runs ||--o{ conversations : starts
  conversations ||--o{ messages : contains
  conversations ||--o{ bookings : "leads to"
  staff ||--o{ bookings : serves
  clients ||--o{ bookings : books

  businesses {
    bigint id PK
    text slug UK
    text timezone
    text twilio_from_number
    text twilio_messaging_service_sid
    boolean auto_send
    int inactivity_days
    int cooldown_days
    int daily_limit
    int hourly_limit
    int max_data_age_days
  }
  clients {
    bigint id PK
    text source
    text external_id
    text phone_e164
    timestamptz last_visit_at
    timestamptz next_appointment_at
    boolean sms_consent
    timestamptz archived_at
  }
  messages {
    bigint id PK
    text direction
    text purpose
    text status
    text twilio_sid UK
  }
  bookings {
    bigint id PK
    bigint staff_id FK
    timestamptz slot_start
    timestamptz slot_end
    text status
    text external_id UK
  }
```

Guarantees enforced by the database:

- Bookings of one staff member in `pending` or `confirmed` cannot overlap (exclusion constraint).
- One reactivation run per `(business_id, run_on)`.
- `messages.twilio_sid` is unique, so a repeated Twilio request cannot create a second inbound message.
- One active client per phone number inside a business, and one `waiting` conversation per client.
- One outreach message per conversation.
- One active booking per conversation.

Auth tables `operators` and `business_members` link Supabase Auth users to roles.

## Commands and setup

Requirements: Node 24, Yarn 4 (via Corepack), a Supabase cloud project, a Twilio upgraded account, an Anthropic API key and a Google service account with the staff calendars shared to it.

```bash
yarn install
```

Copy `.env.example` to `.env` and fill it in. Secrets live only in `.env`. `DATABASE_URL` is the Supabase session pooler connection string.

| Variable                                                           | Used for                                                                                                                      |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                     | Postgres access (web, worker)                                                                                                 |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase Auth session                                                                                                         |
| `SUPABASE_SECRET_KEY`                                              | Server only (Admin API). Never prefix with `NEXT_PUBLIC_`                                                                     |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`                          | Twilio account. The sender number is stored per business, not in env. The web app uses the token to verify webhook signatures |
| `PUBLIC_BASE_URL`                                                  | Public https URL of the web app. Twilio webhooks are signed against it, and status callbacks are built from it                |
| `ANTHROPIC_API_KEY`                                                | Claude (worker)                                                                                                               |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`               | Google Calendar service account; staff calendars must be shared with it (worker)                                              |

```bash
yarn dev                      # web + worker
yarn lint                     # same checks as CI
yarn typecheck
yarn test
yarn format:check
yarn test:integration         # SMS flow against the real database, reads .env
yarn db:new <name>            # new migration
yarn db:push                  # apply migrations to the cloud database
yarn db:types                 # regenerate Kysely types after a migration
yarn create:operator <email>  # first operator: new account with a temporary password, or role for an existing one
```

`yarn db:push` writes to the real cloud database, so destructive migrations need care. `yarn test:integration` also uses the real database.

CI runs format check, lint, typecheck and tests on pushes to `main` and `dev` and on pull requests.
