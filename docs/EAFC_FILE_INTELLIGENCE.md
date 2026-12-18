# EA FC File Intelligence

## Scope

The File Import workspace supports EA FC 25, EA FC 26 and EA FC 27 squad files and
Career Mode saves through the MIT-licensed `eafc-db-kit` parser.

- Squad imports decode selected player, team and squad-link tables.
- Career imports extract competition structure, standings, fixtures, player season
  statistics, settings and tasks. The embedded main database is also parsed for
  player and team records when the save contains a supported database.
- FC 27 Career Mode parsing remains subject to the parser project's published
  compatibility caveat: a real FC 27 career save is still needed to confirm the
  career-specific layout.
- The selected edition must match the source file. The importer does not reliably
  infer an edition from binary data.

## Architecture

The React PWA remains a static Render site. Binary parsing runs in a separate
Node.js 24 Render web service because the parser's bundled templates and file
operations are Node-oriented.

The browser sends the file and the current Firebase Authentication ID token to
the importer. The service verifies the token signature, issuer, audience and
expiry against Google's Firebase signing keys before processing the upload.

## Privacy and safety boundaries

- Maximum upload size is 24 MiB.
- Five imports per authenticated account per hour per service instance.
- Uploaded bytes are processed in memory only.
- The service does not write uploaded files to disk or persist them to Firebase,
  Firestore or object storage.
- The service returns bounded previews, not the original file.
- No Firestore writes, player sync, community ranking changes or file edits occur.
- No parser write/serialize methods are exposed through the HTTP API.
- The browser can export the parsed JSON result locally at the user's request.

The in-memory rate limiter is per instance and resets on restart. It is an abuse
reduction measure, not a durable quota. The parser is synchronous, so uploads
are size-limited to constrain memory and CPU use.

## Deployment

Deploy `services/file-importer` as a Node web service on Render:

- Runtime: Node 24
- Build: `npm install --no-audit --no-fund`
- Start: `npm start`
- Health check: `/health`
- Required environment: `FIREBASE_PROJECT_ID=nairobidrift-cdae2`
- Optional environment: `ALLOWED_ORIGINS` with comma-separated exact app origins.

Set `VITE_FILE_IMPORT_API_URL` on the static frontend to the deployed importer URL.
