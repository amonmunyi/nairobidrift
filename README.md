# NairobiDrift

NairobiDrift is a private-first EAFC match tracker and performance analytics PWA.

## Product principle
**One screenshot. One review. One save.**

Upload one final post-match statistics screenshot. The app extracts available values, identifies the user's side, highlights uncertain readings, and presents one review step. The owner confirms the record. Verified data powers match history, opponent comparisons, analytics and ranked Elo updates.

## Locked decisions
- Primary player: NairobiDrift.
- Elo starting rating: 1,000.
- Opponent strength estimates: Elo-based and scoped to the owner's recorded matches.
- Match verification: owner review and confirmation.
- Offline support: cached viewing and offline match drafts.
- No PostgreSQL, no Firebase Storage, no Cloud Functions and no paid services.
- Firebase Spark only; do not link a billing account or upgrade to Blaze.
- Cloud Firestore stores match records and extracted statistics.
- Firebase Authentication handles sign-in.
- Firebase Hosting serves the static PWA.
- Original screenshots stay in browser IndexedDB on the device because Firebase Cloud Storage requires Blaze.
- Missing statistics remain missing, never silently zero.
- Only owner-verified ranked matches affect Elo.
- Casual/unranked matches never change Elo.

## Stack
- Frontend: React + TypeScript + Vite.
- Authentication: Firebase Authentication (Google and email/password).
- Database: Cloud Firestore.
- Hosting: Firebase Hosting (Spark free quota).
- Offline drafts and screenshots: browser IndexedDB.
- OCR: client-side adapter planned; no paid OCR service or Cloud Functions.

## Setup
1. Create a Firebase project and keep it on the Spark plan.
2. Register a Web App in Firebase Project Settings.
3. Enable Google and Email/Password under Authentication sign-in methods.
4. Create a Cloud Firestore database.
5. Copy .env.example to .env and fill the Firebase web app values.
6. Deploy the Firestore rules and Hosting site with the Firebase CLI.

Local development: npm install, then npm run dev.
Build: npm run build.
Deploy rules and Hosting: firebase deploy --only firestore:rules,hosting.

## Free-plan limits
Firestore Spark includes 1 GiB stored data, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day and 10 GiB/month outbound transfer. Firebase Hosting includes 10 GB storage and 360 MB/day data transfer. Exceeding Spark quotas can make the affected product unavailable until the quota resets.

Cloud Storage for Firebase requires Blaze, so screenshots are kept locally in IndexedDB in the no-billing version. Do not enable Cloud Functions or any other billing-gated service.

See docs/firebase-architecture.md for the data model and offline-sync rules.
