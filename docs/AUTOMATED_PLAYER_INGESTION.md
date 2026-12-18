# Automated player-data ingestion

## Product requirement

NairobiDrift's player catalogue must stay current through scheduled ingestion. Routine player updates must not depend on manual spreadsheet or card uploads.

## Current implementation in this stage

- FUT-DB adapter imports Ultimate Team card records for **FC 27 only**. Historical edition coverage is not assumed.
- Provider pagination is followed to completion and checked for consistency before any Firestore write.
- Stable document IDs are based on provider, edition and card ID. Repeated syncs are idempotent.
- Each card is validated for a usable player name, position and overall rating.
- The importer writes to the restricted `playerImportStaging` collection only.
- Missing cards in a later response are not automatically deactivated. A partial or inconsistent provider response must never silently remove records.
- No provider images are stored or displayed. Cards use placeholders.
- Public `externalPlayers` and `playerDataMeta` are never written by this importer.
- Career Mode remains an adapter slot only. No Career Mode provider has passed source and rights review.

## Safety gates

The job exits before making provider requests unless all of the following are set:

- `PLAYER_DATA_SYNC_ENABLED=true`
- `PLAYER_DATA_PERMISSION_APPROVED=true`
- `PLAYER_DATA_PERMISSION_REFERENCE` points to the written permission record
- `PLAYER_DATA_EDITION=FC 27`
- `FUTDB_API_KEY`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON`

Written permission must cover retrieval, storage/caching and staging use. A paid API plan or API key is not a redistribution licence. The permission flag is an explicit operator control, not something the importer can infer.

## Scheduling

After rights and credentials are verified, configure a Render Cron Job against the repository:

- Runtime: Node
- Build command: `npm ci`
- Start command: `npm run sync:players`
- Schedule: `0 */12 * * *` (every 12 hours, UTC)
- Branch: `main`

The cron job is deliberately not provisioned or enabled by this PR. It must not be activated until provider permission and runtime secrets are in place. Render Cron Jobs do not need a browser-facing endpoint.

## Monitoring and recovery

Each successful run writes `playerImportMeta/futdb_FC_27` with the last sync time, source page count, total records and added/changed/unchanged counts. Render retains job logs for failures. The job retries rate-limit and transient server errors with bounded backoff.

The importer never deletes or deactivates records. Provider removals require a separate review and reconciliation process after a complete, validated snapshot. Public promotion remains a separate admin-controlled workflow.

## Future adapters

A Career Mode provider can be added through the same normalized contract only after its edition coverage, API access, update cadence, written rights and data fields have been verified. It must write to its own staging namespace and cannot fill Career Mode fields from Ultimate Team data.
