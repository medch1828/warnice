# WarnIce client site

The public site for WarnIce clients, built from the Figma page **"site web for clients"**
(file `meat-prblm`, frame `144:1048`). It is one long page: hero, platform overview, room
information, real-time monitoring, stock management, smart notifications, AI stock analysis,
how it works and a demo request form.

The product previews on the page show live data. The hero card, room profile, temperature chart,
stock register, notification centre and risk ranking all come from the API and refresh on their
own. Visitors can filter the stock register, open a batch's traceability, add a shipment, pick a
batch in the risk ranking, switch the chart between 24 hours and 7 days, and request a demo.

Next.js 16 (App Router, route handlers) · TypeScript · Tailwind CSS 4 · Prisma 7 + SQLite · Zod · Sonner.
Frontend and backend run in the same Next.js app on one port.

## Requirements

- Node.js 20 or later (tested with Node 26)
- npm

## Set up and run

From this folder (`client-web`), in PowerShell:

```powershell
npm install
Copy-Item .env.example .env   # skip if .env already exists
npm run db:migrate            # creates dev.db and applies prisma/migrations
npm run db:seed               # demo rooms, readings, batches and alerts
npm run dev                   # http://localhost:3000
```

Production: `npm run build`, then `npm start`.

Checks: `npm run lint` and `npm run typecheck`.

To start over with fresh demo data, run `npm run db:seed` again. It replaces rooms, readings,
stock and alerts, and keeps demo requests. `npm run db:reset` drops everything, including demo
requests.

## Environment variables (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `file:./dev.db` | SQLite file, relative to this folder |
| `DEMO_SIMULATION` | `true` | `true`: the demo rooms keep producing a reading every 3 minutes while the site is used, so the live widgets stay current. `false`: readings stay as seeded. |
| `NEXT_PUBLIC_TIME_ZONE` | `Africa/Algiers` | Optional. Time zone used to print dates and times |

## Demo data

The seed tells the same story every time you run it, with dates relative to the moment it runs:

- **CR-002, North cold room** (negative, −20 to −16 °C): the featured room. It is stable around
  −18 °C and holds **LOT-M241**, frozen beef. 1,600 kg were received; 200 kg were dispatched,
  150 kg sold and 50 kg discarded.
- **CR-001, Fresh produce room** (0–4 °C): reached +8.2 °C for 18 minutes about half an hour ago,
  with a 12-minute door opening that overlaps the rise. It holds **LOT-F118**, strawberries,
  4 days from expiry, so this batch is ranked HIGH.
- **CR-003, Vegetable room** (0–4 °C, 88–95 % RH): humidity dropped to 80 % for 45 minutes this
  morning. It holds **LOT-V086**, carrots, ranked MEDIUM.
- Three open alerts: high temperature, door left open, shelf life approaching.

## API

Every route returns JSON. Errors look like `{ "error": "message", "fields": { "field": ["message"] } }`
and use status 400, 404, 409, 422 or 429.

| Method and path | Purpose |
| --- | --- |
| `GET /api/overview` | Hero card: featured room live values, number of batches to review |
| `GET /api/rooms` | Rooms with allowed product categories, stock and free capacity |
| `GET /api/rooms/:code` | Room profile: dimensions, capacity, cooling, compressor, sensors, live status |
| `GET /api/rooms/:code/live` | Latest reading and equipment status |
| `GET /api/rooms/:code/readings?period=24h\|7d` | Temperature and humidity history (48 or 56 averaged points) |
| `GET /api/batches?category=MEAT\|FRUIT\|VEGETABLE` | Stock register, newest first |
| `POST /api/batches` | Add a shipment (see below) |
| `GET /api/batches/:lot` | Traceability: received, remaining, dispatched, sold, discarded, movements |
| `GET /api/alerts` | Open alerts, most severe first |
| `GET /api/insights/risk` | Batches in stock ranked by risk, with explanation and next steps |
| `GET /api/insights/risk/:lot` | Risk analysis for one batch |
| `POST /api/demo-requests` | Store a demo request |

`POST /api/batches` checks that the room exists and is approved for the product category, and
that it has enough free capacity. It also checks that the lot code is unused (one is generated
when left empty, e.g. `LOT-M242`), that the receiving date is not in the future, and that the
batch has either an expiry date after the receiving date or a shelf life in days.

`POST /api/demo-requests` validates every field and refuses a second request from the same
email within 10 minutes. It also has a hidden honeypot field for bots.

Both write routes are rate limited per IP (in memory, for a single server process).

## How the "AI" risk analysis works

The risk analysis is rule-based and runs on the server. It needs no external service. For each
batch with stock left, it looks at its room's readings over the last 48 hours (only those since
the batch arrived) and scores:

| Finding | Points |
| --- | --- |
| Temperature outside target ≥ 15 min (≥ 5 min) | 50 (25) |
| Door opening overlapping the temperature excursion | +10 |
| Power lost ≥ 10 min | 20 |
| Humidity outside target ≥ 30 min | 20 |
| Expiry reached / ≤ 4 days / ≤ 7 days | 60 / 25 / 10 |

HIGH is 50 points or more, MEDIUM 20 or more, LOW below that. The "What changed" text and the
three recommended steps are built from the same findings, so what the page says is exactly why
the batch was ranked.

## Layout

| Path | Contents |
| --- | --- |
| `prisma/schema.prisma` | Models: ColdRoom, SensorReading, Supplier, Batch, StockMovement, Alert, DemoRequest |
| `prisma/seed.ts` | Demo data (see above) |
| `src/app/page.tsx` | The page: loads every section's data on the server |
| `src/app/api/**` | Route handlers |
| `src/components/sections/*` | One component per Figma section, plus the chart and the Add shipment dialog |
| `src/lib/*` | Database, validation (shared by browser and server), rooms, stock, risk engine, simulation, formatting |
| `public/figma/*` | Logo and Solar icons exported from Figma |

## Before going public

- The stock register's **+ Add shipment** writes to the shared demo database, so any visitor can
  add batches. That suits a product demo, not real customer data. Reseed regularly, or remove
  the `POST` handler in `src/app/api/batches/route.ts`.
- Demo requests are only stored in the `DemoRequest` table: no email is sent and there is no
  admin screen. Read them with `npx prisma studio`.
- The rate limiter is in memory. Behind several server instances, use a shared store.
- SQLite suits one server. For PostgreSQL, change the datasource `provider` in
  `prisma/schema.prisma` and the driver adapter in `src/lib/db.ts` and `prisma/seed.ts`, then
  create new migrations.
- The Figma file has a desktop frame (1440 px) only. The tablet and mobile layouts follow the
  same styles but were designed in code.
- "Privacy policy" and "Terms of use" in the footer are plain text until those pages exist.
