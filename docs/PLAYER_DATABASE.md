# Player Database and Compare

## Product scope

The Players workspace is a native NairobiDrift page for browsing approved EA FC player records, scouting, shortlisting and comparing up to four players.

## Current capabilities

- FC 25, FC 26 and FC 27 edition selector.
- Search by player name, club, nationality, league and position.
- Filters for primary/alternate position, club, nation, overall, potential, age, PlayStyles and category-level attribute averages.
- Sort by overall, potential, age or name.
- Session shortlist and side-by-side comparison of identity, available bio/economy fields, individual attributes and PlayStyles.
- Missing values remain blank. The interface does not infer or fabricate age, potential, value, wage or ratings.
- Responsive card grid, comparison table and mobile controls.

## Data source and permissions

The page reads externalPlayers and playerDataMeta from Firestore. It only renders player records when the edition's metadata document explicitly has displayApproved: true.

FUT-DB remains the intended external provider, but a working API key is not a redistribution licence. Its player search, full attributes and price data are premium features, and written permission for public display, caching and image use must be confirmed before enabling displayApproved.

The existing FUT-DB API validation remains read-only. This PR does not enable a sync job, change Firestore records, create a scheduled task, or expose authenticated image endpoints.

## Important data coverage note

The current FUT-DB card mapper contains card identity, edition, position, overall, club/nation/league IDs, PlayStyles and attribute groups. It does not currently map Career Mode age, potential, value or wage. Those fields appear as unavailable until a licensed provider supplies them. The interface is structured to display them when present, without pretending the current feed includes them.

## Validation

- Existing project build and test workflows run against the new page.
- A live player catalogue cannot be populated by this PR because provider access and public-display permission remain unresolved.