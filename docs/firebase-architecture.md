# NairobiDrift Firebase architecture (Spark-only)

## Services
- Firebase Authentication: Google and email/password sign-in.
- Cloud Firestore: owner-scoped match records, opponent profiles, settings, verification metadata and rating events.
- Firebase Hosting: static React/Vite PWA.
- Browser IndexedDB: offline drafts and original screenshot files.
- Browser-side OCR: planned adapter; no paid server OCR or Cloud Functions.

## Hard free-plan boundary
The project must remain on Firebase Spark. Do not link a Cloud Billing account, upgrade to Blaze, create Cloud Functions, or provision paid Google Cloud services.

Cloud Storage for Firebase is not available on Spark. Starting February 3, 2026, Cloud Storage access requires Blaze. Therefore, screenshots stay in the user's browser/device using IndexedDB in this version. Firestore stores extracted match data and screenshot metadata only, never image binaries.

## Firestore free quota
Current published free quota for one Firestore database:
- 1 GiB stored data
- 50,000 document reads/day
- 20,000 document writes/day
- 20,000 document deletes/day
- 10 GiB outbound data transfer/month

If Spark quota is exceeded, the affected product is unavailable for the rest of the month; the app must handle quota errors gracefully and avoid automatic paid upgrades.

## Data model
All private user data is scoped under users/{uid}, users/{uid}/matches/{matchId}, users/{uid}/opponents/{opponentId}, and users/{uid}/settings/{settingId}.

Match documents should include owner UID, client-generated UUID, playedAt, edition, season, ranked flag, home/away sides, scores, status, verification metadata, stat snapshots, OCR confidence and revision number. Missing metrics must be omitted, never stored as zero.

Only the owner can access their private data. Only owner-verified ranked matches affect Elo. Elo starts at 1000. Rating changes must be stored as auditable events and applied idempotently.

## Offline behavior
Use IndexedDB for offline drafts and screenshots. Every draft gets a client-generated UUID. On reconnect, sync using that UUID as the Firestore document ID so retries do not create duplicate matches. A conflict must never silently overwrite a verified record.
