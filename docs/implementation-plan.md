# NairobiDrift implementation plan

## Milestone 1: Firebase foundation
- [x] Replace PostgreSQL backend direction with Firebase Spark architecture.
- [x] Add Firebase Authentication client setup.
- [x] Add owner-scoped Firestore security rules with a protected verification transition.
- [x] Add Firebase Hosting configuration.
- [x] Define Spark-only architecture and screenshot storage limitation.
- [x] Document match lifecycle and immutable verified records.
- [ ] Validate rules in the Firebase Emulator or Rules Playground.
- [ ] Deploy the Firestore rules and Hosting site.
- [ ] Test Google and email/password authentication against the live project.

## Milestone 2: Match recording
- [ ] Owner profile and opponent/guest profile management.
- [ ] Offline match drafts and IndexedDB screenshot storage.
- [ ] Single final screenshot upload and browser-side OCR.
- [ ] Review/correction and owner verification.
- [ ] Idempotent Firestore sync by client-generated UUID.

## Milestone 3: OCR validation
- [ ] Preserve raw extraction, confidence, and screenshot provenance.
- [ ] Validate using real EAFC halftime/fulltime screenshots.
- [ ] OCR never verifies a match.
- [ ] One final screenshot remains the default workflow.

## Milestone 4: Analytics
- [ ] Match history and reports.
- [ ] Head-to-head and opponent Elo estimates.
- [ ] NairobiDrift skill rating.
- [ ] Trends with sample sizes and confidence labels.
- [ ] CSV export.

## Engineering rules
1. Missing metrics are absent, not zero.
2. Verified records are never overwritten silently.
3. Only verified ranked matches update Elo.
4. Rating events are auditable and idempotent.
5. Offline sync uses client-generated UUIDs.
6. Conflicts never silently overwrite verified records.
7. Guest opponent profiles are unique within an owner's namespace.
8. Historical matches remain attached to their original game edition and season.
9. Never upgrade Firebase to Blaze or link billing without explicit user approval.

## Milestone 5: External player intelligence
- [x] Define provider-neutral player data contract and edition-aware identity.
- [x] Add source IDs, attribution, content hashes and sync timestamps.
- [x] Add fail-closed scheduled sync runner with change detection and stale-record deactivation.
- [x] Separate provider player records from NairobiDrift community picks in the Tactics Hub.
- [ ] Validate read access to the FUT-DB free catalogue endpoints.
- [ ] Obtain written permission for public display, caching and image use.
- [ ] Implement a FUT-DB adapter and dry-run record comparison after permission is confirmed.
- [ ] Configure production secrets and scheduled sync only after validation and explicit approval.
