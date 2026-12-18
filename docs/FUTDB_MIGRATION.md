# FUT-DB provider validation

## Decision

FUT-DB is a candidate provider for NairobiDrift's Ultimate Team catalogue only. It is not a Career Mode source, and it is not approved for public display until written permission is obtained. NairobiDrift community submissions and match statistics remain independent first-party data.

## API contract documented by the provider

- API base URL: https://api.fut-db.com
- Authentication header: X-AUTH-TOKEN
- Read endpoints: /api/players, /api/clubs, /api/leagues, /api/nations, /api/rarities
- List endpoints use a page query parameter and return items plus pagination metadata.
- Player cards include a FUT-DB card ID (id) and may include EA resourceId and resourceBaseId values.
- The player image endpoint is authenticated. The API key must never be placed in a browser URL or frontend bundle.
- Some player fields, search, incremental updates and market-price endpoints are premium-only. The API documents 402 subscription_required when the account lacks access.

## Online read-only validation

The live API validator runs in GitHub Actions. It requires a repository secret named FUTDB_API_KEY.

1. In the GitHub repository, open Settings → Secrets and variables → Actions.
2. Add FUTDB_API_KEY as a repository secret.
3. Open Actions → Validate FUT-DB API → Run workflow.
4. Inspect endpoint counts, pagination metadata, sample field names and rate-limit headers in the workflow output.

The workflow calls only page 1 of the five basic catalogue endpoints. It does not save records, fetch images, request prices, call premium endpoints or write to Firestore.

A live authenticated validation has not been completed as part of this architecture change because no provider credential was supplied to the implementation environment. Do not claim the provider is technically connected until the workflow passes with a valid credential.

## Rights gate

The published FUT-DB terms state that reproduction, distribution or modification of provider content requires explicit permission. Before public use, obtain written confirmation covering:

1. Public display of player/card records to NairobiDrift users.
2. Local caching, retention and refresh frequency.
3. Commercial use and attribution requirements.
4. Use of club, league, nation and rarity metadata.
5. Image display/proxying rights (placeholders are used for now).
6. FC 24–FC 27 historical coverage and update cadence.

An API key, free account or paid subscription proves endpoint access only. It does not prove redistribution rights.

## Data model

- Keep player identity separate from card identity.
- Store FUT-DB card ID, edition and rarity/version as card-level identity.
- Retain source ID, provider record ID, source URL where available and retrieval timestamp.
- Preserve null/missing attributes. Never turn unavailable values into zero.
- Keep Career Mode records in a separate schema and collection.
- Do not use FUT-DB records to populate Career Mode age, potential, value or wage.

## Production safety

- Live validation is read-only.
- No Render environment variables are changed by this migration.
- No cron job or production sync is enabled.
- No Firestore documents are created, updated, deactivated or deleted during provider discovery.
- Do not enable the generic sync runner until written permission, edition coverage, a dedicated adapter, schema validation and a staging dry-run have been reviewed.
