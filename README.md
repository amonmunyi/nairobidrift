# NairobiDrift

A private-first EAFC match tracker, Elo rating system and opponent analytics PWA.

## Product principle
**One screenshot. One review. One save.** Add a final match screenshot, review the values, correct anything OCR misread, then confirm once to save and verify. Only owner-verified ranked matches affect Elo.

## Included
- Firebase Authentication with Google and email/password.
- Owner-scoped Firestore match and opponent records.
- Match capture with home/away score, side selection, ranked/casual flag, season and edition.
- Optional final screenshot attachment, retained in this browser's IndexedDB rather than Firebase Storage.
- Experimental on-device Tesseract OCR. OCR output is only a suggestion; review and correct every value.
- Manual capture of goals, shots, possession, passing, defence, set pieces, cards, offsides and xG when available.
- Owner verification and immutable verified matches.
- Elo starting at 1,000, K-factor 32, and separate rating tracks per EAFC edition.
- Opponent head-to-head records and private, owner-scoped opponent strength estimates.
- Dashboard, match history, analytics, rankings, opponents and tactical notebook.
- Offline match drafts stored in IndexedDB and synced when the app is online.
- Installable PWA shell and cached application entry point.

## Stack and deployment
- React + TypeScript + Vite, deployed as a Render static site from the GitHub `main` branch.
- Render handles frontend builds, production deployments and automatic pull-request previews.
- Firebase Authentication and Cloud Firestore remain the backend.
- Firebase Spark only. No billing account, Cloud Functions, paid OCR, Firebase Storage or external backend.
- Browser IndexedDB stores local drafts and screenshot files. Firestore stores extracted stats and screenshot metadata only.
- GitHub Actions validates the app and deploys Firestore security rules. Frontend hosting is handled by Render, not Firebase Hosting.

## Accounts and player identities
- Firebase Authentication accounts and player profiles are separate records.
- A registered account is linked to its own `players/{uid}` profile during sign-in.
- The platform owner account is fixed by its Firebase Authentication UID in both the application identity helper and Firestore security rules. Admin status is never read from a client-editable user document field.
- The owner's initial gamer tag is `NairobiDrift`.
- Guest player profiles can exist without a Firebase login and are controlled by the account that created them.
- Existing private match history remains under `users/{uid}/matches` in this identity-foundation release. Moving match history to profile-based shared records is a separate migration and must preserve existing records.

## External player data

- The external player provider contract is defined in `src/playerData.ts`; FUT.GG is the preferred provider, subject to authorised API/feed access.
- The scheduled sync runner is `scripts/sync-player-data.mjs`. It is fail-closed and does nothing unless `PLAYER_DATA_SYNC_ENABLED=true`.
- The runner expects a provider endpoint that returns `{ edition, sourceUpdatedAt?, players: [{ sourceId, name, position, overall?, club?, nation?, league?, rarity?, cardImageUrl?, portraitUrl?, imageUrl?, clubBadgeUrl?, nationFlagUrl?, leagueBadgeUrl?, sourceUrl? }] }`. This is an integration contract, not a claim that FUT.GG exposes this endpoint.
- Server configuration requires `PLAYER_DATA_PROVIDER_URL`, `PLAYER_DATA_PROVIDER_TOKEN`, `PLAYER_DATA_EDITION`, `PLAYER_DATA_SOURCE=futgg`, `FIREBASE_PROJECT_ID`, and `FIREBASE_SERVICE_ACCOUNT_JSON`. Keep credentials in Render secret environment variables, never in the frontend or Git.
- Each provider record is keyed by provider + edition + source ID, with a content hash, source attribution, sync timestamp, active flag and optional card artwork, portrait, club badge, nation flag and league badge URLs. Image URL aliases from the provider adapter are normalised into these fields; only HTTP(S) asset URLs are accepted. Sync logs added, changed, unchanged and deactivated records; removed records are deactivated rather than deleted.
- `externalPlayers` is the provider database. `communityPlayerPicks` remains a separate, clearly labelled community signal and is never presented as FUT.GG usage data.
- Do not enable a scheduled Render Cron Job until FUT.GG authorises access and the server credentials are configured.

## Setup
1. Keep the Firebase project on Spark.
2. Enable Google and Email/Password in Firebase Authentication.
3. Add the Render production domain to Firebase Authentication's authorized domains.
4. Create Cloud Firestore and deploy `firestore.rules`.
5. Configure the Firebase web app values in `.env` using `.env.example`.
6. Connect the repository to Render with build command `npm ci && npm run build` and publish directory `dist`.
7. Run `npm install`, `npm run dev`, and `npm run build` locally.

## Checks
- `npm run build` runs TypeScript and the production Vite build.
- `npm run test:domain` tests result and Elo calculations.
- `npm run test:rules:emulator` runs Firestore security-rule emulator tests.

## Important behavior
- Missing stats stay missing; they are never treated as zero.
- OCR runs in the browser and can misread values. It does not verify matches.
- Verified matches are read-only under the Firestore rules.
- Elo events are edition-specific and only created for verified ranked matches.
- Opponent ratings are estimates based only on this owner's match history, not global ratings.
- Offline drafts sync using their client-generated match ID to avoid duplicate documents.
- The screenshot binary never leaves the device in this Spark-only build.
