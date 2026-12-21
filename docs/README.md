# Documentation

This index describes the documentation available in the CHATSY STUDIO repository. The official
repository is public (`https://github.com/doc-haz/chatsy-studio`) and MISSION 017 renewed its
presentation and synchronized the v0.3.1 source to `main`; GitHub Actions is **disabled** at
repository level and workflows remain inactive. MISSION 013 provided the repository renovation,
release-readiness, signing/key management, first-push checklist, disabled-workflow inventory and
owner-blocker matrix; the 25 inherited upstream workflows are quarantined under
`.github/workflows-disabled/upstream/`.

MISSION 018 (DIESEL) documented the proposed CHATSY TASTE ENGINE as design only (no
implementation and no tests executed). MISSION 019 consolidated the final architecture,
CHATSY HOME decoupling, LOCAL AI/BYOLLM contracts, the Universal Provider Registry integration
contract and the implementation plan; these remain design/planning documents and do not
authorize implementation, activation or publication. See
[chatsy/FINAL_ARCHITECTURE_REVIEW.md](chatsy/FINAL_ARCHITECTURE_REVIEW.md) and
[chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md](chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md).

MISSION 021 (DIESEL) independently audited the LOCAL AI / CHATSY HOME implementation and produced
28 findings plus gates G0–G7; MISSION 019-A reconciled those findings documentally and prepared the
LOCAL AI and TASTE implementation packages. MISSION 020 (Trusted Device Auto-Unlock) remains
**pending independent audit and is not integrated**. No implementation, activation or publication
is authorized. See
[chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md](chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md) and
[chatsy/FIRST_PUBLIC_RELEASE_GATE.md](chatsy/FIRST_PUBLIC_RELEASE_GATE.md).

MISSION 019-B delivered the wave-0 shared contracts as code and tests (LOCAL AI, network policy,
Universal Provider Registry, TASTE, VaultPort and attempt observer). Owner decisions OD-02..OD-06
remain pending and no LOCAL AI/TASTE functionality is implemented or activated.

MISSION 019-C records the owner resolutions (OD-02, OD-04, OD-05 and OD-06 approved as alternative 1;
OD-03 approved with modified timeout values), prepares the documentary G0/G1 readiness matrix and the
definitive MISSION 022/023 execution packages. Functional implementation remains blocked until the
gates are formally confirmed and express authorization is given.

See [chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) (MISSION 017
launch report, publication checklist, remote evidence and owner decision matrix),
[chatsy/RELEASE_V031.md](chatsy/RELEASE_V031.md),
[chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md),
[chatsy/REPOSITORY_RELEASE_READINESS.md](chatsy/REPOSITORY_RELEASE_READINESS.md),
[chatsy/REPOSITORY_REVAMP_NOVA.md](chatsy/REPOSITORY_REVAMP_NOVA.md) and
[ROADMAP.md](../ROADMAP.md).

## Repository-level documents

- [README.md](../README.md) (English) and [README.es.md](../README.es.md) (español de México) — project overview, v0.3.1 status, distribution, principles and navigation.
- [FEATURES.md](../FEATURES.md) — capability matrix by honest status (verified / partial / experimental / pending).
- [PROVIDERS.md](../PROVIDERS.md) — verified provider registry inventory and local/custom provider notes.
- [ROADMAP.md](../ROADMAP.md) — frozen v1.0.0 scope, release conditions and post-v1.0.0 backlog.
- [QUICKSTART.md](../QUICKSTART.md) (English) and [QUICKSTART.es.md](../QUICKSTART.es.md) (español de México) — Windows portable quick start and Linux/Android status.
- [SECURITY.md](../SECURITY.md) (English) and [SECURITY.es.md](../SECURITY.es.md) (español de México) — security policy, supported versions, vulnerability reporting and limits.
- [PRIVACY.md](../PRIVACY.md) (español) and [PRIVACY.en.md](../PRIVACY.en.md) (English) — privacy policy (v0.3.1).
- [CONTRIBUTING.md](../CONTRIBUTING.md) and [CONTRIBUTING.zh.md](../CONTRIBUTING.zh.md) — CHATSY contribution workflow and required checks.
- [LICENSES.md](../LICENSES.md) — license map, corresponding-source statement and third-party attributions.
- [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) — third-party notices summary.
- [CHANGELOG.md](../CHANGELOG.md) — release history.
- [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) — community expectations.

## User guides

- [user/local-ai.es.md](user/local-ai.es.md) (español de México) and [user/local-ai.md](user/local-ai.md) (English) — LOCAL AI universal guide: 10-step wizard, auth, OD-03 timeouts, network consent/pinning/redirects, capabilities, CHATSY HOME in-place migration, flags and pending validations.
- [user/windows-portable.md](user/windows-portable.md) (English) and [user/windows-portable.es.md](user/windows-portable.es.md) (español de México) — Windows x64 portable guide: verification, data, vault, safe update, backup and recovery.
- [user/linux.md](user/linux.md) (English) and [user/linux.es.md](user/linux.es.md) (español de México) — Linux x64 status and planned distribution guide. **Linux validation is pending (C-01); Linux is not supported yet.**

## Visual identity and assets

- [VISUAL_IDENTITY.md](VISUAL_IDENTITY.md) — official visual identity rules, README layout, asset locations, dimensions and badge policy.
- [assets/README.md](assets/README.md) — asset manifest with hashes and provenance/prohibition rules; includes official-derived banner, social preview, logo and real captures.
- [assets/screenshots/README.md](assets/screenshots/README.md) — real CHATSY screenshot provenance (five integrated captures) and pending owner-provided captures.
- `assets/banner.png`, `assets/social-preview.png`, `assets/icon-256.png` — integrated presentation assets derived exclusively from official CHATSY branding (Social preview/avatar manual upload pending owner).
- `resources/chatsy-branding/README.md` — internal branding generator and destinations (frozen master unchanged).

## Distribution, release and upstream watch

- [DISTRIBUTION.md](DISTRIBUTION.md) — publication strategy, checksums, signing, secrets protection, Stable/Beta/Dev channels, public distribution without private credentials and update-manifest policy.
- [release/update-manifest.schema.json](release/update-manifest.schema.json) and [release/update-manifest.template.json](release/update-manifest.template.json) — v1 manifest contract for the Native Updater (not consumed by the app today).
- [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md) — permanent upstream watch policy, ADOPT/ADAPT/DEFER/REJECT/INVESTIGATE/ALREADY FIXED classification and integration controls.
- [UPSTREAM_TRACKER.md](UPSTREAM_TRACKER.md) — upstream reference version/commit, latest observed release and watch log.
- [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md) — independent audit of upstream v2.2.9, requested PRs, QA/security issues and recommendations for EXTRA.
- [chatsy/UPSTREAM_ADOPTION_MATRIX.md](chatsy/UPSTREAM_ADOPTION_MATRIX.md) — selective upstream adoption matrix (v0.2.3/v0.2.4).
- [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) — MISSION 013-A pre-release intelligence report (historical baseline).

## CHATSY internal documentation

- [chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) — MISSION 017 official repository launch report, publication checklist, remote evidence and owner decision matrix.
- [chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md) — planned v0.3.2 production updater activation: keys, custody, signing, channels, Authenticode and owner decisions.
- [chatsy/RELEASE_V031.md](chatsy/RELEASE_V031.md) and [chatsy/RELEASE_V031_PRELIMINARY_NOTES.md](chatsy/RELEASE_V031_PRELIMINARY_NOTES.md) — v0.3.1 release evidence and draft pre-release notes.
- [chatsy/IDENTITY.md](chatsy/IDENTITY.md) — product identity, appId, protocol, portable paths and es-MX defaults.
- [chatsy/PORTABLE_ARCHITECTURE.md](chatsy/PORTABLE_ARCHITECTURE.md) — ALWAYS PORTABLE architecture and paths.
- [chatsy/PORTABLE_UPDATE_GUIDE.md](chatsy/PORTABLE_UPDATE_GUIDE.md) — move, update, back up and recover the portable distribution.
- [chatsy/CREDENTIAL_VAULT.md](chatsy/CREDENTIAL_VAULT.md) — encrypted credential vault design and scope.
- [chatsy/SECURITY.md](chatsy/SECURITY.md) — technical controls and residual risks (v0.3.1).
- [chatsy/PORTABLE_VALIDATION.md](chatsy/PORTABLE_VALIDATION.md) — portable validation evidence and pending items.
- [chatsy/PHYSICAL_PORTABLE_VALIDATION.md](chatsy/PHYSICAL_PORTABLE_VALIDATION.md) — MISSION 016 external physical portable validation report, compatibility matrix, evidence and hashes (Windows x64 USB exFAT; synthetic data).
- [chatsy/RELEASE_V022.md](chatsy/RELEASE_V022.md) — v0.2.2 release, validation and update report (historical evidence).
- [chatsy/NORTON_DETECTIONS.md](chatsy/NORTON_DETECTIONS.md) — recorded Norton detections and procedure.
- [chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](chatsy/LINUX_VALIDATION_ROG_ALLY_X.md) — Linux x64 validation procedure (pending execution).
- [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md) — Native Updater infrastructure, contracts, signing/SemVer resolution, transaction/backup/rollback and acceptance criteria.
- [chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](chatsy/NATIVE_UPDATER_IMPLEMENTATION.md) and [chatsy/NATIVE_UPDATER_VALIDATION.md](chatsy/NATIVE_UPDATER_VALIDATION.md) — v0.3.1 implementation report and validation evidence.
- [chatsy/MISSION_014_EXTRA.md](chatsy/MISSION_014_EXTRA.md) — original implementation brief for EXTRA (historical; implementation delivered in v0.3.0/v0.3.1).
- [chatsy/WORKFLOW_AUDIT_NOVA.md](chatsy/WORKFLOW_AUDIT_NOVA.md) — audit of 25 inherited workflows, secret/infra dependencies and CHATSY workflow controls; MISSION 013-C quarantine status.
- [chatsy/DISABLED_WORKFLOWS_INVENTORY.md](chatsy/DISABLED_WORKFLOWS_INVENTORY.md) — inventory and SHA-256 of the 25 inherited workflows quarantined under `.github/workflows-disabled/upstream/`.
- [chatsy/REPOSITORY_RELEASE_READINESS.md](chatsy/REPOSITORY_RELEASE_READINESS.md) — MISSION 013-C release-readiness report: workflow audit, advisories verification, DIESEL incorporation, legal/AGPL review, validations and blockers.
- [chatsy/SIGNING_AND_KEY_MANAGEMENT.md](chatsy/SIGNING_AND_KEY_MANAGEMENT.md) — Ed25519 key generation/custody/rotation/revocation procedure, Authenticode alternatives/costs research (no services contracted), cryptographic separation.
- [chatsy/FIRST_PUSH_CHECKLIST.md](chatsy/FIRST_PUSH_CHECKLIST.md) — initial public repository synchronization procedure and its MISSION 017 execution record.
- [chatsy/OWNER_BLOCKERS_MATRIX.md](chatsy/OWNER_BLOCKERS_MATRIX.md) — blockers, owner decisions and status of upstream audit findings R-01..R-12 (updated with MISSION 017 status).
- [chatsy/MISSION_013C_CHECKPOINT_NOVA.md](chatsy/MISSION_013C_CHECKPOINT_NOVA.md) — per-block progress checkpoint for MISSION 013-C (historical).
- [chatsy/REPOSITORY_REVAMP_NOVA.md](chatsy/REPOSITORY_REVAMP_NOVA.md) — MISSION 013 integration, validation results, commit hashes, verdicts and blockers.
- [chatsy/portable/LEEME.txt](chatsy/portable/LEEME.txt) and [chatsy/portable/README-PORTABLE.txt](chatsy/portable/README-PORTABLE.txt) — user notices included in the portable ZIP.

## CHATSY TASTE ENGINE — MISSION 018 (design only)

- [chatsy/TASTE_ENGINE_ARCHITECTURE.md](chatsy/TASTE_ENGINE_ARCHITECTURE.md) — proposed CHATSY TASTE ENGINE architecture, scope, resolution, prompt integration, portability and DIESEL verdict (design only; not implemented).
- [chatsy/TASTE_ENGINE_AUDIT.md](chatsy/TASTE_ENGINE_AUDIT.md) — read-only audit of the existing repository for TASTE ENGINE (static findings; no product tests).
- [chatsy/UNIVERSAL_PROVIDER_REGISTRY.md](chatsy/UNIVERSAL_PROVIDER_REGISTRY.md) — five-level execution chain, attribution, execution receipts and model performance memory (design only).
- [chatsy/TASTE_DATABASE_SCHEMA.md](chatsy/TASTE_DATABASE_SCHEMA.md) — logical encrypted portable Taste Store schema, `.chatsy-taste` format and invariants (no DDL executed).
- [chatsy/TASTE_SYNC_PROTOCOL.md](chatsy/TASTE_SYNC_PROTOCOL.md) — optional offline-first synchronization protocol over encrypted immutable objects (disabled by default).
- [chatsy/TASTE_ENGINE_SECURITY.md](chatsy/TASTE_ENGINE_SECURITY.md) — security, privacy, threat model and controls for the proposed TASTE ENGINE (not independently audited).
- [chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md](chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md) — verifiable acceptance test plan; **no Taste test has been executed**.
- [chatsy/TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](chatsy/TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md) — stages E0–E7, gates, open owner decisions and implementation roadmap (not authorized).

## MISSION 019 — Final architecture and LOCAL AI independence (design only)

- [chatsy/FINAL_ARCHITECTURE_REVIEW.md](chatsy/FINAL_ARCHITECTURE_REVIEW.md) — MISSION 019 repository reconciliation, final architecture review, verdict and traceability.
- [chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md](chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md) — DIESEL conditions matrix, document-level resolutions and open conditions.
- [chatsy/CHATSY_HOME_DECOUPLING_PLAN.md](chatsy/CHATSY_HOME_DECOUPLING_PLAN.md) — CHATSY HOME reference audit, classification, seed-removal design and non-destructive migration plan.
- [chatsy/LOCAL_AI_ARCHITECTURE.md](chatsy/LOCAL_AI_ARCHITECTURE.md) — LOCAL AI / BYOLLM architecture reusing the existing provider stack (design only).
- [chatsy/LOCAL_AI_PROVIDER_CONTRACT.md](chatsy/LOCAL_AI_PROVIDER_CONTRACT.md) — provider, protocol, capability-state, diagnostics and model contract for LOCAL AI.
- [chatsy/LOCAL_AI_CONNECTION_WIZARD_SPEC.md](chatsy/LOCAL_AI_CONNECTION_WIZARD_SPEC.md) — GUI connection wizard specification (ten steps, validation, consent and portable save).
- [chatsy/LOCAL_AI_SECURITY_MODEL.md](chatsy/LOCAL_AI_SECURITY_MODEL.md) — LOCAL AI network, SSRF/DNS-rebinding, credentials, offline and privacy security model.
- [chatsy/LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md](chatsy/LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md) — plan for user-facing local AI infrastructure documentation (hardware sizing method, engines, network, troubleshooting).
- [chatsy/LOCAL_AI_ACCEPTANCE_TESTS.md](chatsy/LOCAL_AI_ACCEPTANCE_TESTS.md) — verifiable acceptance test plan for LOCAL AI and CHATSY HOME decoupling; **no test executed**.
- [chatsy/UNIVERSAL_INTEGRATION_CONTRACT.md](chatsy/UNIVERSAL_INTEGRATION_CONTRACT.md) — Universal Provider Registry integration, TASTE learning contract and Credential Vault / Trusted Device contract.
- [chatsy/FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md](chatsy/FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md) — parallel workstreams, file ownership, migrations, feature flags, rollback and regression plan.
- [chatsy/MISSION_019_REPORT.md](chatsy/MISSION_019_REPORT.md) — MISSION 019 final report, verdict, evidence, local commits, pending tests and owner blockers.

## MISSION 021 / 021-A — independent LOCAL AI and CHATSY HOME audit (not implemented)

- [chatsy/DIESEL_HOME_COUPLING_AUDIT.md](chatsy/DIESEL_HOME_COUPLING_AUDIT.md) — independent audit of CHATSY HOME coupling in the existing implementation (28 findings, evidence only).
- [chatsy/DIESEL_LOCAL_AI_PROVIDER_AUDIT.md](chatsy/DIESEL_LOCAL_AI_PROVIDER_AUDIT.md) — provider/auth/timeout/capability audit (LAI findings).
- [chatsy/DIESEL_LOCAL_AI_SECURITY_AUDIT.md](chatsy/DIESEL_LOCAL_AI_SECURITY_AUDIT.md) — endpoint, secret, redirect and trace security audit (SEC findings).
- [chatsy/DIESEL_LOCAL_AI_MIGRATION_AUDIT.md](chatsy/DIESEL_LOCAL_AI_MIGRATION_AUDIT.md) — migration, portability and snapshot risk audit (MIG findings).
- [chatsy/DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](chatsy/DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md) — verifiable acceptance matrix; **no test executed**.
- [chatsy/MISSION_021_REPORT.md](chatsy/MISSION_021_REPORT.md) — MISSION 021 report, severity inventory, blockers and verdict.
- [chatsy/DIESEL_SECURITY_HANDOFF.md](chatsy/DIESEL_SECURITY_HANDOFF.md) — security handoff contracts H-01..H-12.
- [chatsy/DIESEL_IMPLEMENTATION_GATES.md](chatsy/DIESEL_IMPLEMENTATION_GATES.md) — implementation gates G0–G7 and evidence rules.
- [chatsy/DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md](chatsy/DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md) — 019↔021 reconciliation matrix (REC-01..REC-28; answered by MISSION 019-A).
- [chatsy/DIESEL_MISSION_021_SHA256SUMS.txt](chatsy/DIESEL_MISSION_021_SHA256SUMS.txt) — SHA-256 manifest of the MISSION 021 deliverables.

## MISSION 019-A — architecture reconciliation and implementation readiness (documentary)

- [chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md](chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md) — reconciliation of MISSION 019 with the 28 MISSION 021 findings, H-01..H-12, G0–G7 and REC-01..REC-28.
- [chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md](chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md) — MISSION 022 package: decoupling, migration, provider contract, endpoint security and Connection Wizard.
- [chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md](chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md) — MISSION 023 package: Core Local, Learning, Context, Portability, optional Sync and Clinical Governance.
- [chatsy/SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](chatsy/SHARED_CONTRACTS_OWNERSHIP_MATRIX.md) — shared contracts, single-writer file ownership, MISSION 020 compatibility and wave 0.
- [chatsy/FIRST_PUBLIC_RELEASE_GATE.md](chatsy/FIRST_PUBLIC_RELEASE_GATE.md) — mandatory, non-negotiable first-public-release gate (G7) for the productive Native Updater.
- [chatsy/MISSION_019A_REPORT.md](chatsy/MISSION_019A_REPORT.md) — MISSION 019-A report, verdict, commits, executed controls and owner blockers.

## MISSION 019-B — Wave 0 shared contracts (contracts and tests only)

- [chatsy/WAVE_ZERO_CONTRACTS.md](chatsy/WAVE_ZERO_CONTRACTS.md) — wave-0 shared contracts delivered as code/tests: LOCAL AI, network policy/`NetworkGrant`, Universal Provider Registry, TASTE, `VaultPort` and attempt observer.
- [chatsy/OWNER_DECISIONS_REQUIRED.md](chatsy/OWNER_DECISIONS_REQUIRED.md) — literal extraction and analysis of pending owner decisions OD-02..OD-06.
- [chatsy/SHARED_CONTRACTS_VALIDATION.md](chatsy/SHARED_CONTRACTS_VALIDATION.md) — executed validation of the wave-0 contracts.
- [chatsy/PARALLEL_IMPLEMENTATION_HANDOFF.md](chatsy/PARALLEL_IMPLEMENTATION_HANDOFF.md) — independent modification boundaries for EXTRA (022) and NOVA (023).
- [chatsy/MISSION_019B_REPORT.md](chatsy/MISSION_019B_REPORT.md) — MISSION 019-B verdict, deliverables, commits, controls and blockers.

## MISSION 019-C — Owner decisions and implementation gates (documentary)

- [chatsy/OWNER_DECISIONS_APPROVED.md](chatsy/OWNER_DECISIONS_APPROVED.md) — approved owner resolutions OD-02..OD-06 and binding principles (free, non-commercial, portable, $0 MXN).
- [chatsy/G0_G1_READINESS_MATRIX.md](chatsy/G0_G1_READINESS_MATRIX.md) — documentary evidence for G0/G1 and the consolidated SEC-01..SEC-05 policy; no finding declared closed.
- [chatsy/MISSION_022_EXECUTION_PACKAGE.md](chatsy/MISSION_022_EXECUTION_PACKAGE.md) — definitive LOCAL AI universal implementation package for EXTRA (not started).
- [chatsy/MISSION_023_EXECUTION_PACKAGE.md](chatsy/MISSION_023_EXECUTION_PACKAGE.md) — definitive CHATSY TASTE ENGINE implementation package for NOVA (not started; clinical/cloud disabled).
- [chatsy/PARALLEL_DEVELOPMENT_COORDINATION.md](chatsy/PARALLEL_DEVELOPMENT_COORDINATION.md) — coordination, file ownership and what may start versus what remains blocked.
- [chatsy/MISSION_019C_REPORT.md](chatsy/MISSION_019C_REPORT.md) — MISSION 019-C verdict, deliverables, SHA-256 hashes, commits and pending conditions.

## MISSION 022 — LOCAL AI universal (implementation candidate; flags disabled)

- [chatsy/MISSION_022_EXECUTION_PACKAGE.md](chatsy/MISSION_022_EXECUTION_PACKAGE.md) — definitive LOCAL AI universal implementation package for EXTRA (execution status appended in §8).
- [chatsy/MISSION_022_REPORT.md](chatsy/MISSION_022_REPORT.md) — MISSION 022 implementation report: decoupling, in-place migration, auth/timeouts/discovery, security policy, UI/wizard, migration `0063`, tests, honest limits and open gates (`SEC-01..03` HIGH; G2/G3/G7 pending).
- [chatsy/MISSION_022_SHA256SUMS.txt](chatsy/MISSION_022_SHA256SUMS.txt) — SHA-256 manifest of the MISSION 022 documentation deliverables.

## Development documentation

- [dev/README.md](dev/README.md) — architecture references, contributor guides and documentation governance inherited from upstream. Keep its governance (frontmatter, EN/ZH pairing, terminology) intact.
- [dev/contrib/linux-packaging.md](dev/contrib/linux-packaging.md) — Linux packaging pipeline notes.

## Website documentation (upstream — not CHATSY)

- [website/README.md](website/README.md) — **inherited Cherry Studio website content**. It is not CHATSY STUDIO documentation and must not be published or linked as CHATSY documentation. It should be archived, clearly marked as upstream-only, or adapted only with owner authorization. Its sync with CherryHQ must not be treated as CHATSY documentation automation.
