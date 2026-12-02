# Continuum platform audit — 3 December 2026

## Changes

- Increase contrast for navigation labels and small supporting text on white/lavender surfaces. Increase two undersized metadata styles. Preserve clear hero photography/illustrations, localized heading panels and the approved Premium palette.
- Align the illustrated weekly calendar's accessible name with its visible weekday and date, including a real word separator in the markup.
- Reserve immutable caching for versioned/fingerprinted assets. Revalidate HTML/manifests, bound mutable asset freshness to one hour, and implement body-free conditional 304 responses with representation-specific ETags and Last-Modified validators. Preserve media byte ranges, compression negotiation and private API no-store responses.
- Add a minimal application CSP against framing, embedded objects and injected base URLs, without blocking existing media, recording, authentication or embedded learning video.
- Update vulnerable development-tool transitive dependencies: cross-spawn 7.1.0 and Capacitor CLI tar 8.0.2. No production dependency advisory was reported before the update; the complete dependency audit reports zero after it.
- Make browser audio/World QA servers independent of shared Vite optimization state. Use disposable fixtures for repeated localization checks without weakening real share-code rate limits. Add an axe accessibility audit and static-cache integration coverage.

## Verification

- Reviewed display copy: 2,289 source strings, zero missing translations across nine non-English UI locales.
- Lesson audio catalogue: 16,560 expected references, zero missing; all 16,448 stored recordings decoded and checked for integrity, duration, signal and provenance. This is not a claim that all recordings are human or that every pronunciation was manually reviewed.
- WebKit playback: all ten learning languages, four private-course reference examples, explicit device fallback, stalled/thrown playback recovery, retained recordings and stale event cleanup passed. No paid generation or production learner data was used.
- Responsive UI: 120 primary learner screens across English/Japanese/Arabic, both visual layouts and four widths passed overflow/image/control checks.
- World: six first/second-city retail room entries reused one renderer; textured product colours, item counts and shared cross-origin atlas decoding passed. These are local browser checks, not measurements of iPhone GPU performance.
- Authentication, cross-account isolation, rate limits, private media, request validation, membership and native/audio lifecycle regression coverage runs against disposable databases.
- Tracked-text secret scan candidates were inspected: all nine matches were random sequences inside encoded audio payloads, not credential fields.
- Native asset build, Capacitor iOS sync and native project checks passed on Linux. Xcode compilation and physical device playback are outside this environment.
- Production read-only health review: application, PostgreSQL and operations services online; backup cron last run succeeded; no active service warnings or recent failures at the time checked.

- Accessibility: axe WCAG 2/2.1 A/AA scan of 72 learner/teacher screens in English/Japanese/Arabic found zero automated violations after fixes. Incomplete checks are retained for human review, not counted as passes.
- Regression batch: 786 results, 782 passed, two skipped, two file processes did not complete. Both affected files (request validation and UI corrections) subsequently passed all five checks when rerun serially; the cause of the initial process failures was not established. The additional targeted cache/calendar/design run passed all ten checks. The broad batch was not rerun in full.

## Reproduction

Use Node 24 and `npm ci`. Run `FFMPEG_BIN=/usr/bin/ffmpeg npm run test:qa`, `node scripts/audit-display-coverage.mjs`, `node scripts/audit-lesson-audio.mjs`, `npm audit`, `npm run ios:sync` and `npm run ios:check`.

Browser checks require Playwright and an installed browser. Audio and World scripts accept `QA_BROWSER=webkit`. The accessibility script uses WebKit and requires a separately installed `@axe-core/playwright`; set `QA_AXE_MODULE` to its module URL when installed outside the project. Run `node scripts/qa-accessibility.mjs` after a web build. `CONTINUUM_TEST_DIST` selects an isolated test build. `QA_OUTPUT_DIR` retains independent localization batch reports; all fixtures remain disposable.

## Limits and follow-up

Automated WCAG checks cannot certify accessibility: image-backed contrast and other incomplete axe results still require human review. The previous dedicated hero checks cover heading contrast/wrapping; keyboard, VoiceOver, reduced-motion and larger text should also be exercised on a physical device. No live-provider subjective speech review, production stress test, infrastructure penetration test or external security certification was performed. Zero dependency advisories is a point-in-time result, not a guarantee of security.

Local health/cached-translation/bundled-audio medians were approximately 2–3 ms with providers disabled. External production request times include the network/proxy; server-internal latency was unavailable, so these results do not establish real-user latency improvements. Conditional caching reduces repeat transfer; first World load and live AI latency still depend on connection, provider and device.

After updating the iPhone build, verify World BGM after the first interaction, microphone permission and recording, lesson playback, silent-mode behaviour, interruption by a call and background/foreground recovery. Preserve the existing audio/mute preferences.
