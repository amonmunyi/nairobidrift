# NairobiDrift EA FC File Importer

A small Node.js 24 service that parses EA FC squad and Career Mode files using
[eafc-db-kit](https://github.com/ViniMacacari/eafc-db-kit).

## Runtime

- Node.js 24+
- `FIREBASE_PROJECT_ID=nairobidrift-cdae2`
- `ALLOWED_ORIGINS`: comma-separated NairobiDrift web origins
- `PORT`: supplied by Render

## API

- `GET /health`: service health check.
- `POST /api/import`: authenticated multipart upload with `file`, `version`
  (`FC 25`, `FC 26`, or `FC 27`), and `mode` (`auto`, `squad`, or `career`).

The caller must send a Firebase Authentication ID token in the Authorization
Bearer header. The service verifies the token signature, issuer, audience and
expiry against Google's published Firebase signing keys.

## Privacy and limits

- Maximum upload size: 24 MiB.
- Maximum five imports per authenticated account per hour per service instance.
- The service processes file bytes in memory and does not write uploaded files to
  disk, Firebase, Firestore, or object storage.
- Original files are never edited or returned.
- Only a bounded preview of extracted tables and career records is returned.
- The service does not expose any write/serialize APIs from eafc-db-kit.

The in-memory rate limiter is per running instance and resets on restart. It is
an abuse-reduction measure, not a durable quota system.
