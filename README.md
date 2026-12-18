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

- FUT-DB is NairobiDrift's intended sole external player-data provider. No other external player-data provider is part of the product strategy.
- The API uses the `X-AUTH-TOKEN` request header and provides paginated player, club, league, nation and rarity catalogues.
- Live API validation runs online through the **Validate FUT-DB API** GitHub Actions workflow. Add the key as the repository Actions secret `FUTDB_API_KEY`, then open Actions, select the workflow and choose **Run workflow**. No local setup or repository download is required.
- The validation is read-only: it checks the free catalogue endpoints and does not write to Firestore.
- The API adapter maps FUT-DB card IDs separately from EA resource IDs and preserves nullable attributes. Authenticated image endpoints are not exposed as public image URLs.
- Incremental player updates, player search, full player attributes and price endpoints are documented as premium-only.
- Public display, caching, image use and redistribution remain disabled pending explicit written permission from FUT-DB. An API key is not redistribution permission.
- The existing generic sync runner remains disabled and is not yet wired to the FUT-DB API. Do not enable it or create a scheduled job until permission, live response validation, dry-run comparison and a reviewed migration plan are complete.
- `externalPlayers` remains separate from `communityPlayerPicks`; provider records never become community usage rankings.

## Setup
1. Keep the Firebase project on Spark.
2. Enable Google and Email/Password in Firebase Authentication.
3. Add the Render production domain to Firebase Authentication's authorized domains.
4. Create Cloud Firestore and deploy `firestore.rules`.
5. Configure the Firebase web app values in `.env` using `.env.example`.
6. Connect the repository to Render with build command `npm ci && npm run build` and publish directory `dist`.
7. For local development only, run `npm install`, `npm run dev`, and `npm run build`.

## Checks
- `npm run build` runs TypeScript and the production Vite build.
- `npm run test:domain` tests result and Elo calculations.
- `npm run test:futdb` tests the FUT-DB response mapper and read-only validator.
- The live `npm run validate:futdb` check is run online through GitHub Actions using the `FUTDB_API_KEY` repository secret.
- `npm run test:rules:emulator` runs Firestore security-rule emulator tests.

## Important behavior
- Missing stats stay missing; they are never treated as zero.
- OCR runs in the browser and can misread values. It does not verify matches.
- Verified matches are read-only under the Firestore rules.
- Elo events are edition-specific and only created for verified ranked matches.
- Opponent ratings are estimates based only on this owner's match history, not global ratings.
- Offline drafts sync using their client-generated match ID to avoid duplicate documents.
- The screenshot binary never leaves the device in this Spark-only build.
