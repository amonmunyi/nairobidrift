# FUT-DB provider migration

## Decision

FUT-DB is NairobiDrift's intended sole external player-data provider. No other external player-data provider is part of the product plan. NairobiDrift community submissions and match statistics remain independent first-party data.

## API contract verified from the published OpenAPI document

- API base URL: `https://api.fut-db.com`
- Authentication header: `X-AUTH-TOKEN`
- Read endpoints: `/api/players`, `/api/clubs`, `/api/leagues`, `/api/nations`, `/api/rarities`
- List endpoints use a `page` query parameter and return `items` plus pagination metadata.
- Player cards include a FUT-DB card ID (`id`) and may include an EA `resourceId` and `resourceBaseId`.
- The player image endpoint is authenticated. The API key must never be placed in a browser URL or frontend bundle.
- Incremental player updates, player search, full player attributes and market-price endpoints are documented as premium-only.

## Online read-only validation

The live API validator runs in GitHub Actions. No repository download, local terminal or local environment setup is required.

1. In the GitHub repository, open **Settings → Secrets and variables → Actions**.
2. Create a repository secret named `FUTDB_API_KEY` and paste the API key as its value.
3. Open **Actions → Validate FUT-DB API → Run workflow**.
4. Open the resulting workflow run to inspect the endpoint counts, pagination metadata, sample field names and rate-limit headers.

The workflow calls only page 1 of the five basic catalogue endpoints. It does not save records, fetch images, request prices, call premium endpoints or write to Firestore. The API key is supplied to the runner as a secret and is not committed to the repository or included in the frontend.

## Data model direction

Keep player identity separate from card identity:

- Player identity: EA resource base ID when present, otherwise a reviewed identity mapping.
- Card identity: FUT-DB card ID, edition and rarity/version.
- External source identity: `source=futdb` plus FUT-DB card ID.
- Preserve nullable attributes as null/missing. Never turn unavailable values into zero.
- Store numeric club, league, nation and rarity IDs as identifiers; resolve their names from the corresponding catalogue collections.
- Keep community player picks separate from provider-sourced player records.

## Permission gate

The published FUT-DB terms state that reproduction, distribution or modification of provider content requires explicit permission. A public NairobiDrift integration therefore remains blocked until the provider confirms in writing that the intended use is allowed, including:

1. Displaying player/card data to NairobiDrift users.
2. Caching records and refresh frequency.
3. Displaying or proxying player, club, league and nation images.
4. Whether commercial/public applications are permitted.
5. Attribution requirements and any additional restrictions.

An API key proves endpoint access, not redistribution rights.

## Production safety

- The GitHub Actions validation secret is separate from Render production configuration.
- No Render environment variables are changed.
- No Cron Job is enabled.
- No Firestore documents are created, updated, deactivated or deleted.
- Existing `externalPlayers`, player profiles, community picks, matches and competition data are untouched.
- Do not enable the existing generic sync runner until a real FUT-DB adapter, written permission, schema validation and a dry-run diff have been reviewed.
