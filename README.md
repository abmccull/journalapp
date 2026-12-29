# Journal App

Journal App is an Expo (React Native) client plus a Fastify API for writing daily journal entries, attaching a photo, and polishing an entry with GPT-4o. Authentication and storage use Supabase. The product docs in `.cursor/Docs/` describe a larger guided-journal vision; this repository currently implements a smaller slice of that vision.

This README is for a developer cloning the repo for the first time.

## What is in this repo

| Path | Role |
| --- | --- |
| `app/` | Expo Router screens: splash redirect, auth, home list, new entry, settings |
| `lib/` | Supabase client and journal helpers |
| `context/` | Session provider |
| `api/` | Fastify server: list, edit, delete, and polish entries |
| `scripts/db-schema.sql` | Documented Supabase schema expected by the app. Review before applying anywhere. |
| `docs/AUDIT-2026-12.md` | December 2026 health-pass findings |

The Expo app talks to Supabase Auth directly. Listing, polishing, and deleting entries go through the Fastify API with the user's Supabase access token. Creating an entry currently writes to Supabase from the client.

## Prerequisites

- Node.js 22 or newer (CI uses Node 22; `@supabase/supabase-js` 2.110+ requires Node 22)
- Yarn 1.x for the Expo app (`yarn.lock` is the app lockfile)
- npm for the API (`api/package-lock.json`)
- A Supabase project with Auth, Postgres, and Storage
- An OpenAI API key if you want the polish endpoint to work
- Expo Go, an iOS simulator, or an Android emulator

## Setup

1. Clone the repository and install dependencies:

   ```bash
   git clone <repository-url>
   cd journalapp
   yarn install
   npm ci --prefix api
   ```

2. Copy the environment templates and fill in placeholders. Do not commit `.env` files.

   ```bash
   cp .env.example .env
   cp api/.env.example api/.env
   ```

   App variables (`.env`):

   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   EXPO_PUBLIC_API_URL=http://localhost:3000
   ```

   API variables (`api/.env`):

   ```env
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_SERVICE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
   OPENAI_API_KEY=YOUR_OPENAI_API_KEY
   ALLOWED_ORIGIN=http://localhost:8081,http://localhost:19006
   PORT=3000
   HOST=127.0.0.1
   ```

   The service role key stays on the API server. Never put it in the Expo app.

3. Review `scripts/db-schema.sql` and apply it only to a local or disposable Supabase project after you understand the statements. This repository's automation does not run database migrations.

4. Start the API, then the app:

   ```bash
   npm start --prefix api
   yarn start
   ```

   Then press `i` for iOS, `a` for Android, or scan the QR code with Expo Go. On a physical device, set `EXPO_PUBLIC_API_URL` to a reachable API host instead of `localhost`.

## Scripts

| Command | What it does |
| --- | --- |
| `yarn start` | Start the Expo dev server |
| `yarn lint` | Run ESLint via Expo |
| `yarn typecheck` | Run `tsc --noEmit` |
| `yarn test` | Run Jest once |
| `yarn test:watch` | Run Jest in watch mode |
| `npm test --prefix api` | Run API unit and route tests |
| `yarn ci` | Lint, typecheck, app tests, and API tests |

GitHub Actions runs install, lint, typecheck, and tests on pushes to `main` and on pull requests.

## Current product behavior

- Email/password sign-in and sign-up through Supabase Auth
- Session persistence with AsyncStorage
- Home list of the signed-in user's entries, with cursor pagination
- Create an entry with optional photo upload to the private `entry_photos` bucket
- Polish an entry through the API (GPT-4o)
- Delete an entry through the API
- Sign out from Settings

Not implemented yet, despite the product docs: guided prompt packs, voice capture, calendar, insights, reminders, Google/Apple login, and end-to-end encryption.

## Project layout

```
journalapp/
├── app/                 Expo Router screens
├── api/                 Fastify API
├── components/          Shared UI from the Expo starter
├── context/             Auth session provider
├── lib/                 Supabase client and journal helpers
├── scripts/db-schema.sql
├── docs/                Health-pass reports
└── .cursor/Docs/        Original product and architecture notes
```

## Configuration notes

- `EXPO_PUBLIC_*` values are embedded in the client bundle. Use the Supabase anon key there, never the service role key.
- The API uses the service role key and therefore bypasses Row Level Security. Every query must keep filtering by the authenticated user id.
- `scripts/db-schema.sql` is the intended schema for a fresh environment. Existing databases may still match the older starter schema and need a reviewed migration.
- `fdc_api.json` and `config/firebase.ts` are leftovers from earlier templates and are unused by the current app.

## Learn more

- [Expo documentation](https://docs.expo.dev/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [Supabase documentation](https://supabase.com/docs)
- [Fastify documentation](https://fastify.dev/docs/latest/)
