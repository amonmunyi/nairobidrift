# Player Database and Compare

## Product scope

NairobiDrift's native Players workspace is the entry point to two separate player-data products:

- **Career Mode:** overall, potential, age, value, wage and Career Mode attributes.
- **Ultimate Team:** individual card records, card overall, rarity/version, positions, PlayStyles and card attributes.

The records use separate schemas. A FUT card rating is never substituted for a Career Mode rating or potential.

## Editions

The data contract supports FC 24, FC 25, FC 26 and FC 27. Provider coverage must be verified separately for every edition and record type before data is imported or shown.

## Current application state

The existing Players page reads the Firestore externalPlayers catalogue and playerDataMeta approval metadata. It currently presents a shared player catalogue and does not yet expose the final Career Mode / Ultimate Team selector. The integration architecture is being introduced in PR #20 before provider ingestion is enabled.

## Data source and permissions

- EA's FC Community API is currently restricted to EA-approved community partners. NairobiDrift is not listed as an approved partner.
- FUT-DB is a candidate source for Ultimate Team records only. Its API documentation is available, but public display, caching and redistribution require explicit permission.
- No Career Mode provider has passed access and rights review.

A working API key or subscription is not a redistribution licence. Do not set playerDataMeta.displayApproved until written permission for the intended use is on file.

## Data quality

- Missing values remain missing. They are not converted to zero or inferred from another game mode.
- Player identity and Ultimate Team card identity remain distinct.
- Every imported record must retain provider ID, provider record ID, edition and retrieval timestamp.
- Player and card images use neutral placeholders until image rights are confirmed separately.

## Validation and production safety

The architecture and provider status are documented in [PLAYER_INTELLIGENCE_ARCHITECTURE.md](./PLAYER_INTELLIGENCE_ARCHITECTURE.md). The FUT-DB validator remains read-only and requires the repository-managed FUTDB_API_KEY secret.

No production Firestore records are created, updated, deactivated or deleted by provider discovery. Production display remains blocked until provider access, coverage and written rights have been reviewed.
