# NairobiDrift

NairobiDrift is a private-first EAFC match tracker and performance analytics platform.

## Product principle

**One screenshot. One review. One save.**

A player uploads the final post-match statistics screen. The system extracts the available values, maps the user's team, highlights uncertain readings, and presents one review step. The owner confirms the record. Verified data then powers match history, opponent comparisons, analytics, and ranked Elo updates.

## Locked product decisions

- Primary player: NairobiDrift.
- Elo starting rating: 1,000.
- Opponent strength estimates: Elo-based and scoped to the owner's recorded matches.
- Match verification: owner review and confirmation.
- Offline support: cached viewing and offline match drafts with safe later sync.
- Backend and database hosting: Render.
- Source control: GitHub.
- No Firebase dependency.
- Missing statistics remain missing; they are never silently converted to zero.
- Only owner-verified ranked matches affect Elo.
- Casual/unranked matches never change Elo.

## Current implementation

The first implementation milestone is database-first:

- PostgreSQL schema for users, player profiles, editions, seasons, opponents via guest profiles, matches, sides, screenshots, stat snapshots, verification, revisions, and Elo history.
- Express API health and database-readiness endpoints.
- TypeScript backend scaffold.

## Local development

Requirements: Node.js 22+ and PostgreSQL.

1. Copy `.env.example` to `.env` and set `DATABASE_URL`.
2. Install dependencies with `npm install`.
3. Apply the SQL migration in `database/migrations/001_initial_schema.sql`.
4. Start the API with `npm run dev`.

The API exposes `GET /health` and `GET /ready`.

## Architecture

- Frontend: responsive React + TypeScript PWA (next milestone).
- Backend: Node.js + Express + TypeScript.
- Database: PostgreSQL on Render.
- Offline drafts: browser IndexedDB, with idempotent client-generated match IDs.
- Screenshot storage: private object storage; never rely on an ephemeral service filesystem.
- OCR: replaceable extraction adapter; raw OCR and confidence are retained for review.

## Security

Secrets belong in deployment environment variables, never in Git. All owner-scoped data access must be enforced server-side. Screenshot access must use private storage and short-lived signed URLs.
