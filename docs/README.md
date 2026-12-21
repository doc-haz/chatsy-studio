# Documentation

This index describes the documentation available in the CHATSY STUDIO repository. The professional
repository renovation prepared in MISSION 013 is **integrated locally**; remote push/publication and
workflow activation await owner authorization. MISSION 013-C adds the repository release-readiness,
signing/key management, first-push checklist, disabled-workflow inventory and owner-blocker matrix;
the 25 inherited upstream workflows are quarantined locally under `.github/workflows-disabled/upstream/`.
See [chatsy/REPOSITORY_RELEASE_READINESS.md](chatsy/REPOSITORY_RELEASE_READINESS.md),
[chatsy/REPOSITORY_REVAMP_NOVA.md](chatsy/REPOSITORY_REVAMP_NOVA.md) and
[ROADMAP.md](../ROADMAP.md).

## Repository-level documents

- [README.md](../README.md) (English) and [README.es.md](../README.es.md) (español de México) — project overview, status, distribution, principles and navigation.
- [FEATURES.md](../FEATURES.md) — capability matrix by honest status (verified / partial / experimental / pending).
- [PROVIDERS.md](../PROVIDERS.md) — verified provider registry inventory and local/custom provider notes.
- [ROADMAP.md](../ROADMAP.md) — frozen v1.0.0 scope, release conditions and post-v1.0.0 backlog.
- [QUICKSTART.md](../QUICKSTART.md) (English) and [QUICKSTART.es.md](../QUICKSTART.es.md) (español de México) — Windows portable quick start and Linux status.
- [SECURITY.md](../SECURITY.md) (English) and [SECURITY.es.md](../SECURITY.es.md) (español de México) — security policy, supported versions, vulnerability reporting and limits.
- [PRIVACY.md](../PRIVACY.md) (español) and [PRIVACY.en.md](../PRIVACY.en.md) (English) — privacy policy.
- [CONTRIBUTING.md](../CONTRIBUTING.md) — CHATSY contribution workflow and required checks.
- [LICENSES.md](../LICENSES.md) — license map and third-party attributions.
- [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) — third-party notices summary.
- [CHANGELOG.md](../CHANGELOG.md) — release history.
- [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) — community expectations.

## User guides

- [user/windows-portable.md](user/windows-portable.md) (English) and [user/windows-portable.es.md](user/windows-portable.es.md) (español de México) — Windows x64 portable guide: verification, data, vault, safe update, backup and recovery.
- [user/linux.md](user/linux.md) (English) and [user/linux.es.md](user/linux.es.md) (español de México) — Linux x64 status and planned distribution guide. **Linux validation is pending (C-01); Linux is not supported yet.**

## Visual identity and assets

- [VISUAL_IDENTITY.md](VISUAL_IDENTITY.md) — official visual identity rules, README layout, asset locations, dimensions and badge policy.
- [assets/README.md](assets/README.md) — asset manifest with hashes and provenance/prohibition rules; includes official-derived banner, social preview, logo and real captures.
- [assets/screenshots/README.md](assets/screenshots/README.md) — real CHATSY screenshot provenance (five integrated captures) and pending owner-provided captures.
- `assets/banner.png`, `assets/social-preview.png`, `assets/icon-256.png` — integrated presentation assets derived exclusively from official CHATSY branding.
- `resources/chatsy-branding/README.md` — internal branding generator and destinations (frozen master unchanged).

## Distribution, release and upstream watch

- [DISTRIBUTION.md](DISTRIBUTION.md) — publication strategy, checksums, signing, secrets protection, Stable/Beta/Dev channels, public distribution without private credentials and update-manifest policy.
- [release/update-manifest.schema.json](release/update-manifest.schema.json) and [release/update-manifest.template.json](release/update-manifest.template.json) — v1 manifest contract for the future Native Updater (not consumed by the app today).
- [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md) — permanent upstream watch policy, ADOPT/ADAPT/DEFER/REJECT/INVESTIGATE/ALREADY FIXED classification and integration controls.
- [UPSTREAM_TRACKER.md](UPSTREAM_TRACKER.md) — upstream reference version/commit, latest observed release and watch log.
- [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md) — independent audit of upstream v2.2.9, requested PRs, QA/security issues and recommendations for EXTRA.
- [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) — MISSION 013-A pre-release intelligence report (historical baseline).

## CHATSY internal documentation

- [chatsy/IDENTITY.md](chatsy/IDENTITY.md) — product identity, appId, protocol, portable paths and es-MX defaults.
- [chatsy/PORTABLE_ARCHITECTURE.md](chatsy/PORTABLE_ARCHITECTURE.md) — ALWAYS PORTABLE architecture and paths.
- [chatsy/PORTABLE_UPDATE_GUIDE.md](chatsy/PORTABLE_UPDATE_GUIDE.md) — move, update, back up and recover the portable distribution.
- [chatsy/CREDENTIAL_VAULT.md](chatsy/CREDENTIAL_VAULT.md) — encrypted credential vault design and scope.
- [chatsy/TRUSTED_DEVICE_ARCHITECTURE.md](chatsy/TRUSTED_DEVICE_ARCHITECTURE.md) — MISIÓN 020 trusted-device auto-unlock architecture, modalities and storage outside the portable profile.
- [chatsy/TRUSTED_DEVICE_SECURITY.md](chatsy/TRUSTED_DEVICE_SECURITY.md) — trusted-device threat model, OS protection, cryptographic revocation and documented limits.
- [chatsy/TRUSTED_DEVICE_VALIDATION.md](chatsy/TRUSTED_DEVICE_VALIDATION.md) — MISIÓN 020 test matrix, simulated vs real vs pending validation.
- [chatsy/RELEASE_HYGIENE_REPORT.md](chatsy/RELEASE_HYGIENE_REPORT.md) — M-03 residual private-path remediation and automated release hygiene controls.
- [chatsy/MISSION_020_REPORT.md](chatsy/MISSION_020_REPORT.md) — MISIÓN 020 final implementation report and audit handoff.
- [chatsy/SECURITY.md](chatsy/SECURITY.md) — technical controls and residual risks.
- [chatsy/PORTABLE_VALIDATION.md](chatsy/PORTABLE_VALIDATION.md) — portable validation evidence and pending items.
- [chatsy/RELEASE_V022.md](chatsy/RELEASE_V022.md) — v0.2.2 release, validation and update report.
- [chatsy/NORTON_DETECTIONS.md](chatsy/NORTON_DETECTIONS.md) — recorded Norton detections and procedure.
- [chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](chatsy/LINUX_VALIDATION_ROG_ALLY_X.md) — Linux x64 validation procedure (pending execution).
- [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md) — Native Updater infrastructure, contracts, signing/SemVer resolution, transaction/backup/rollback and acceptance criteria.
- [chatsy/MISSION_014_EXTRA.md](chatsy/MISSION_014_EXTRA.md) — implementation brief for EXTRA (Native Updater; waiting owner authorization).
- [chatsy/WORKFLOW_AUDIT_NOVA.md](chatsy/WORKFLOW_AUDIT_NOVA.md) — audit of 25 inherited workflows, secret/infra dependencies and CHATSY workflow controls; MISSION 013-C quarantine status.
- [chatsy/DISABLED_WORKFLOWS_INVENTORY.md](chatsy/DISABLED_WORKFLOWS_INVENTORY.md) — inventory and SHA-256 of the 25 inherited workflows disabled locally under `.github/workflows-disabled/upstream/`.
- [chatsy/REPOSITORY_RELEASE_READINESS.md](chatsy/REPOSITORY_RELEASE_READINESS.md) — MISSION 013-C release-readiness report: workflow audit, advisories verification, DIESEL incorporation, legal/AGPL review, validations and blockers.
- [chatsy/SIGNING_AND_KEY_MANAGEMENT.md](chatsy/SIGNING_AND_KEY_MANAGEMENT.md) — Ed25519 key generation/custody/rotation/revocation procedure, Authenticode alternatives/costs research (no services contracted), cryptographic separation.
- [chatsy/FIRST_PUSH_CHECKLIST.md](chatsy/FIRST_PUSH_CHECKLIST.md) — safe initial public repository synchronization procedure; not executed, requires owner authorization.
- [chatsy/OWNER_BLOCKERS_MATRIX.md](chatsy/OWNER_BLOCKERS_MATRIX.md) — blockers, owner decisions and status of upstream audit findings R-01..R-12.
- [chatsy/MISSION_013C_CHECKPOINT_NOVA.md](chatsy/MISSION_013C_CHECKPOINT_NOVA.md) — per-block progress checkpoint for MISSION 013-C.
- [chatsy/REPOSITORY_REVAMP_NOVA.md](chatsy/REPOSITORY_REVAMP_NOVA.md) — MISSION 013 integration, validation results, commit hashes, verdicts and blockers.
- [chatsy/portable/LEEME.txt](chatsy/portable/LEEME.txt) and [chatsy/portable/README-PORTABLE.txt](chatsy/portable/README-PORTABLE.txt) — user notices included in the portable ZIP.

## Development documentation

- [dev/README.md](dev/README.md) — architecture references, contributor guides and documentation governance inherited from upstream. Keep its governance (frontmatter, EN/ZH pairing, terminology) intact.
- [dev/contrib/linux-packaging.md](dev/contrib/linux-packaging.md) — Linux packaging pipeline notes.

## Website documentation (upstream — not CHATSY)

- [website/README.md](website/README.md) — **inherited Cherry Studio website content**. It is not CHATSY STUDIO documentation and must not be published or linked as CHATSY documentation. It should be archived, clearly marked as upstream-only, or adapted only with owner authorization. Its sync with CherryHQ must not be treated as CHATSY documentation automation.
