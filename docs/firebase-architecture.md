# NairobiDrift Firebase architecture (Spark-only)

## Services
- Firebase Authentication: Google and email/password sign-in.
- Cloud Firestore: owner-scoped match records, opponent profiles, settings, verification metadata and rating events.
- Firebase Hosting: static React/Vite PWA.
- Browser IndexedDB: offline drafts and original screenshot files.
- Browser-side OCR: experimental Tesseract.js recognition; no paid server OCR or Cloud Functions.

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
All private user data is scoped under:
- `users/{uid}`
- `users/{uid}/matches/{matchId}`
- `users/{uid}/opponents/{opponentId}`
- `users/{uid}/ratingEvents/{eventId}`
- `users/{uid}/settings/{settingId}`

Every match document must include `ownerUid`, a client-generated UUID document ID, `status`, `playedAt`, `edition`, `season`, `ranked`, sides, scores, optional stat snapshots, OCR confidence, and a revision number. Missing metrics must be omitted, never stored as zero.

### Match lifecycle and security
- A match may be created only with status `draft` or `pending_review`.
- The owner can edit or delete an unverified match.
- Verification is an explicit update to status `verified`, with `verifiedBy` equal to the authenticated UID and `verifiedAt` equal to the server request time.
- Once verified, a match cannot be updated or deleted through client Firestore access.
- Only owner-verified ranked matches affect Elo. Elo starts at 1000.
- Rating changes are stored as immutable, auditable events and applied idempotently by the application.

Opponent and rating-event documents must include `ownerUid` matching the parent user's UID. Each rating event must reference a match belonging to that owner that is already verified and marked `ranked: true`. Rating events are immutable. All access is owner-scoped.

## Offline behavior
Use IndexedDB for offline drafts and screenshots. Every draft gets a client-generated UUID. On reconnect, sync using that UUID as the Firestore document ID so retries do not create duplicate matches. A conflict must never silently overwrite a verified record.


## Implemented client workflow
The signed-in app provides Dashboard, Matches, Analytics, Opponents, Rankings, Tactics and Settings views. Match capture stores both team scorelines and optional side-by-side stats. Tesseract.js performs experimental OCR locally in the browser; the extracted values are editable before the owner submits the match. The owner action creates an unverified record and then performs the explicit verification update. Ranked verification writes a deterministic rating event keyed by match ID, and rating tracks are separated by EAFC edition.

Screenshot files for online captures are saved to a separate IndexedDB object store on the same device. Offline drafts include their screenshot Blob and sync to Firestore when connectivity returns. Do not move screenshot binaries to Firestore or Firebase Storage under the Spark-only constraint.
