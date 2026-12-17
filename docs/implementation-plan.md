# NairobiDrift implementation plan

## Milestone 1: Database foundation

- [x] Establish PostgreSQL schema and core integrity constraints.
- [x] Define match snapshots and metric registry.
- [x] Record owner verification and auditable revisions.
- [x] Define owner-scoped Elo configuration and immutable rating events.
- [ ] Run migration against a real PostgreSQL instance.
- [ ] Add migration runner and automated schema tests.

## Milestone 2: Match recording

- [ ] Owner authentication and primary player profile.
- [ ] Opponent/guest profile management.
- [ ] Draft match creation and idempotent offline sync.
- [ ] Private screenshot storage and upload validation.
- [ ] Match review and owner verification workflow.

## Milestone 3: OCR validation

- [ ] Implement replaceable OCR adapter.
- [ ] Preserve raw extraction, confidence, and screenshot provenance.
- [ ] Validate using real EAFC halftime/fulltime screenshots.
- [ ] Never treat OCR output as verified data.
- [ ] Support a single final screenshot as the default workflow.

## Milestone 4: Analytics

- [ ] Match history and reports.
- [ ] Head-to-head and opponent Elo estimates.
- [ ] NairobiDrift skill rating.
- [ ] Trends with sample sizes and confidence labels.
- [ ] CSV/XLSX export.

## Engineering rules

1. A match has exactly one home side and one away side.
2. A match has exactly one side controlled by the owner.
3. Missing metrics are absent, not zero.
4. Verified records are never overwritten silently.
5. Only verified ranked matches update Elo.
6. Elo changes are transactional and auditable.
7. Offline sync uses a client-generated UUID and is idempotent.
8. A sync conflict never silently overwrites a verified match.
9. Guest opponent profiles are unique within an owner's namespace.
10. Historical matches remain attached to their original game edition and season.
