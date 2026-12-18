# NairobiDrift Player Intelligence Architecture

**Status:** architecture and provider-validation baseline  
**Last reviewed:** 18 December 2026  
**Scope:** Career Mode and Ultimate Team records for FC 24, FC 25, FC 26 and FC 27.

## Product contract

NairobiDrift supports two distinct player-data products:

- **Career Mode:** player identity, overall, potential, age, value, wage and Career Mode attributes.
- **Ultimate Team:** card identity, card overall, rarity/version, positions, PlayStyles and card attributes.

These records are separate discriminated types. A FUT card rating must never be displayed as a Career Mode overall, and card-specific properties must never be used to fill Career Mode fields.

All four editions are represented in the schema. An edition is not considered available merely because the schema supports it; each provider must prove edition coverage and update behaviour before ingestion.

## Provider validation matrix

| Provider | Intended data | Technical status | Rights status | Decision |
|---|---|---|---|---|
| EA FC Community API | Ultimate Team account data | Partner restricted | Permission required | Not available to NairobiDrift at this time |
| FUT-DB | Ultimate Team catalogue/cards | Public API docs; live authenticated access requires key | Explicit permission required for reproduction/distribution/modification | Candidate, blocked from public display |
| Career Mode source | Career Mode catalogue | No provider selected or validated | Unknown | Do not ingest yet |

### EA FC Community API

EA's 27 July 2026 announcement and current Help article identify FUT.GG, FUTBIN and FUTWIZ as the approved community websites. EA states these are the only approved sites at this time and that it is not accepting new requests. The API is therefore not a viable direct integration for NairobiDrift unless EA changes its partner access policy.

References:
- https://www.ea.com/games/ea-sports-fc/news/pitch-notes-fc26-community-api-update
- https://help.ea.com/en/articles/ea-sports-fc/community-api/

### FUT-DB

FUT-DB publishes REST documentation for player cards, clubs, leagues, nations and rarities. Some endpoints and fields are premium-only; its API documents 402 subscription_required for endpoints outside the account's entitlement.

Its published terms state that reproduction, distribution or modification of its content requires explicit permission. An API key, free account or paid subscription is not treated as a redistribution licence.

Before any production integration, obtain written answers covering:
1. Public display of player/card records to NairobiDrift users.
2. Local caching, retention and refresh frequency.
3. Commercial use and attribution requirements.
4. Use of club, league, nation and rarity metadata.
5. Image display/proxying rights (not needed while placeholders are used).
6. FC 24–FC 27 historical coverage and update cadence.

References:
- https://api.fut-db.com/api/doc/index.html
- https://fut-db.com/terms

### Career Mode

No Career Mode provider has passed validation. FUT-DB's documented product is an Ultimate Team database, and EA's currently announced Community API is also an Ultimate Team account-data integration. Neither is accepted as a source for Career Mode potential, age, value or wage.

Do not scrape sites whose terms prohibit automated collection or republishing. Do not infer Career Mode fields from FUT records.

## Canonical data contract

The implementation lives in src/player-intelligence.ts.

- recordType is either career_mode or ultimate_team.
- edition is one of FC 24, FC 25, FC 26 or FC 27.
- Career Mode fields live only under careerMode.
- Ultimate Team card fields live only under ultimateTeam.
- Every record includes provider ID, provider record ID, retrieval timestamp and rights status.
- Provider-sourced values retain their provenance; missing values stay missing.
- The image policy is placeholder-only until written image rights are separately approved.
- The schema validator rejects mixed record types, duplicate IDs, invalid ratings and unsupported editions.

## Staging and publication lifecycle

1. **Provider review:** document access method, schema, rate limits, update cadence and written usage rights.
2. **Read-only validation:** authenticate to documented read endpoints and record endpoint status, pagination, field coverage and rate limits. No database writes.
3. **Staging import:** use deterministic IDs and separate collections/namespaces by record type and edition. Produce a dry-run manifest and added/changed/unchanged/removed counts.
4. **Quality review:** validate required fields, duplicate identity mappings, edition consistency, null handling and provenance.
5. **Rights approval:** require a written permission reference for public display and caching.
6. **Promotion:** only explicitly approved records can become visible to signed-in users. No provider sync may set approval automatically.

The existing externalPlayers catalogue and playerDataMeta.displayApproved gate remain unchanged by this architecture baseline. Do not enable the current generic sync runner or write to production Firestore as part of provider discovery.

## Provider validation limitations

The repository contains a read-only FUT-DB validator and a manually triggered GitHub Actions workflow. It requires the repository secret FUTDB_API_KEY. This architecture change does not create, retrieve or expose that secret. A live authenticated validation run must be completed by the repository owner after the provider credential is configured.

No API key, subscription or written redistribution permission was available to this implementation task. Therefore no live provider catalogue was downloaded and no production player records were created.

## Image policy

Use a neutral initials/silhouette placeholder for every player and card until image usage rights are confirmed in writing. Do not persist provider image URLs or expose authenticated provider image endpoints in the browser. A later licensed image provider can be added as a separate capability without changing player identity or edition records.

## Acceptance checks for the next integration stage

- [ ] A Career Mode provider is selected and approved for the intended use.
- [ ] FUT-DB confirms public display and caching rights in writing, or a different permitted source is selected.
- [ ] FC 24–FC 27 coverage is independently verified for each record type.
- [ ] Read-only validation passes with a repository-managed secret.
- [ ] Staging import produces a reviewable diff without touching production.
- [ ] Player Explorer offers an explicit Career Mode / Ultimate Team data-type switch.
- [ ] FC24 is available in the edition selector.
- [ ] Placeholder art is used consistently.
- [ ] No record is published without explicit rights approval.
