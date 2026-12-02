# Release readiness and repeatable verification

## iPhone updates

On the first update containing this command, pull main normally. Thereafter run:

```sh
cd ~/Desktop/continuum-language
npm run ios:update
```

The updater requires main and saved source edits, backs up only a changed package-lock.json, fast-forwards main, installs dependencies, builds and synchronizes the native bundle, then checks every copied file against its SHA256 and the current Git revision. Personal Xcode signing settings are retained. It stops at the first failure. Xcode Run on the selected physical iPhone is still required. A successful bundle check proves copied assets, not installation on a device. Build information is at dist-native/build-info.json and in the copied app public directory.

## Release gate

Validate application / release-gate requires regression shards, operations browsers, plain lessons, immersion, complete validation, the unsigned macOS iPhone Release archive, and recovery safety. Failed, cancelled, or skipped dependencies fail the gate. Configure this check as required for main in GitHub repository settings; a workflow alone does not enforce branch protection.

Regression files are deterministically partitioned into four sequential shards with full TAP logs and manifests. This avoids a single long-running test process and makes interruption diagnoses visible. The earlier two local interruptions were not reproduced as persistent application failures; the main-branch regression job passed. No unverified OOM diagnosis is asserted.

## Recovery

The backup job reads a consistent source snapshot, encrypts the dump, uploads/downloads and checks it, and restores to an isolated local PostgreSQL cluster. It compares all table row counts and deterministic row-value SHA256 fingerprints for supported account, assessment, progress, note, and booking tables. Fingerprints never leave the backup manifest as row contents. Restored authentication/reset tokens and pending mail are invalidated. Account-erasure replay can block promotion: a verified archive is not automatic authorization to restore production.

CI also runs ops/backup/rehearse.py inside the backup Docker image against synthetic PostgreSQL data, including a same-row-count content mismatch that must fail. No production connection is used by this rehearsal.

## Performance and operations

```sh
npm run release:measure
npm run release:measure:production
```

The first command uses a disposable in-memory database and cached/fixed requests at concurrency 1, 2, and 4. The second sends nine serial requests to the fixed production origin (health, asset headers, and saved audio), without live AI or production load testing. Reports go to .media-build/reliability. External latency includes network/proxy time; three samples are diagnostic, not statistical capacity evidence. Neither test measures physical-device GPU rendering or World first-frame latency.

GET /api/owner/reliability requires platform-owner authorization and exposes bounded per-process 15-minute response summaries, backup status, and the synthetic provider result. No paths, identities, prompts, recordings, or authorization values are retained in request metrics. Public /api/health/release-readiness exposes only aggregate synthetic probe and backup status. Regular health checks do not invoke providers.

## Live AI and audio sample

READINESS_CANARY_ENABLED=true plus a new READINESS_CANARY_RUN_ID arms a single persisted run. Replicas/restarts cannot repeat a claimed run ID. It uses fixed synthetic cafe phrases in ten languages, actual conversation and TTS adapters, independently decodes generated WAV audio, exercises English/Japanese voice round trips, and checks Japanese translation. Limits: 30 outbound requests, 12 seconds per fetch, 180-second fetch budget, bounded response bytes and output tokens. These are resource limits, not a fixed currency budget. A failed or interrupted run is not automatically retried; investigate before explicitly choosing another ID.

Only allowlisted provider hosts are reachable through the canary transport. No learner recordings or prompts are used or saved. Script/shape/signal checks do not certify language accuracy, natural pronunciation, or semantic correctness, especially among Latin-script languages. Human listening and physical-device interruption/background tests remain necessary.

## Security review scope

```sh
npm run release:security
```

This maps actual regression tests to OWASP ASVS control categories; it is not an ASVS certification or infrastructure penetration test.

| Area | Evidence |
| --- | --- |
| Authentication and session budgets | security-hardening, request-validation, native-api, native-policy |
| Role and learner-language isolation | teacher-language-api, owner-support-api, release-security-api |
| Deletion and recovery privacy | account-erasure, erasure-journal, synthetic restore rehearsal |
| Upload and media boundaries | profiles-api, native-retail-assets-api, regional-audio-api |
| Provider and diagnostic boundaries | release-readiness, ai-operations-api, release-security-api |
| Dependency and credential checks | npm audit --audit-level=low; tracked-text credential scan |

The diagnostic route is tested against unauthenticated users, learners, teachers, spoofed query parameters, external origins, revoked native tokens, and owner credentials. Reports retain aggregate statuses only. Encoded bundled-audio data is excluded from token-pattern matching only after strict pack-schema validation; metadata is still scanned.

Local verification for this change: 25 security tests passed; eight updater/readiness tests passed including real WAV decoding; backup five unit tests and operations four unit tests passed; web build passed. CI, unsigned device archive, new production deployment, provider probe, and fresh fingerprint restore receipts must be assessed separately before claiming release completion.
