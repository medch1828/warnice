# WarnIce web

Landing page, quote and guide forms, accounts and a small admin dashboard, built from the Figma file
`meat-prblm` (frame `119:595`: light "Desktop - 7" and dark "Desktop - 13").

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 7 + SQLite · Zod · Sonner.
Sessions are signed JWTs (`jose`) in an HTTP-only cookie; passwords are hashed with bcrypt.

## Run

```powershell
npm install
Copy-Item .env.example .env   # skip if .env exists; then fill in the values
npm run db:migrate
npm run db:seed
npm run dev
```

Production: `npm run build` then `npm start`. Checks: `npm run lint`, `npm run typecheck`.

The seed creates the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`. Re-seeding
replaces site content and the demo cold room, and keeps accounts, requests and subscribers.

## Layout

| Path | Contents |
| --- | --- |
| `prisma/` | schema, migrations, seed (FR / EN / AR content) |
| `src/app/[lang]` | home, register, login, dashboard |
| `src/app/api` | route handlers |
| `src/components` | header, footer, page sections, forms |
| `src/lib` | database, auth, validation, monitoring, dictionaries |
| `src/proxy.ts` | locale prefix and signed-out dashboard redirect |
| `public/figma` | icons, logo and photo exported from Figma |

## API

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/content?locale=` | public | page content |
| `GET /api/rooms/:slug/live` | public | live readings, 24 h history, active alert |
| `POST /api/rooms/:slug/alerts` | public | demo alert |
| `PATCH /api/rooms/:slug/alerts/:id` | public | resolve alert |
| `POST /api/rooms/:slug/readings` | `x-sensor-key` header | sensor ingest |
| `POST /api/quotes` | public | quote / audit / visit / installation request |
| `GET /api/quotes`, `PATCH /api/quotes/:id` | admin | manage requests |
| `POST /api/guide` | public | guide subscription |
| `GET /api/subscribers`, `GET /api/alerts` | admin | lists |
| `POST /api/auth/register`, `login`, `logout`; `GET /api/auth/me` | public | accounts |

## Before going public

- No e-mail, SMS or WhatsApp is sent, and there is no guide PDF yet; subscriptions are only stored.
- The hero dashboard is a demo: readings drift by themselves while no device posts, and any visitor
  can raise or resolve the demo alert. Remove those public routes before connecting a real cold room.
- Add rate limiting to sign-in, registration and the public forms.
- SQLite suits one server. For PostgreSQL, change the datasource provider and the driver adapter in
  `src/lib/db.ts` and `prisma/seed.ts`, then create new migrations.
- Check the social links, and have the EN and AR translations reviewed. Form validation messages
  are French in every language.
