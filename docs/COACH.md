# NairobiDrift Coach

## What is live in this stage

The Coach workspace currently performs deterministic analysis of the signed-in user's own verified match records. It does not call an external AI service and does not claim to understand an entire match from a screenshot.

It calculates only from fields the user has saved:
- Win rate and goals for/against per match.
- Pass accuracy and possession averages where present.
- Shot accuracy only from matches that include both shots and shots-on-target.
- Expected goals averages where present.
- Recent form from verified match results.

Recommendations require at least three verified matches. The app labels the sample size and avoids converting missing fields to zero.

## Why this approach

It gives NairobiDrift a useful coaching foundation without depending on a paid AI API, cloud video processing or Firebase Storage. The existing app already stores verified match statistics under each authenticated user's private Firestore path.

## Current limitations

- No video upload or automatic full-match analysis.
- No external AI model is connected.
- The rule-based suggestions are coaching prompts, not guarantees of improved results.
- Match data quality depends on the statistics entered and verified by the player.
- Screenshots continue to stay on the user's device; this feature does not upload them.

## Future AI coach stage

A later stage can add screenshot/video analysis after the provider, age/guardian requirements, privacy policy, storage plan, retention controls and operating costs have been reviewed. The AI must cite the match evidence it used, identify uncertainty and never fabricate missing events or statistics.
