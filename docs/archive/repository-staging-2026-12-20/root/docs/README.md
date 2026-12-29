# Documentation

This index describes the documentation available in the CHATSY STUDIO repository. Documentation
prepared for the GitHub renovation (root README/documents, user guides, visual identity,
distribution and upstream policy) is staged for owner authorization before integration; see
[ROADMAP.md](../ROADMAP.md).

## Repository-level documents

- [README.md](../README.md) (English) and [README.es.md](../README.es.md) (español de México) — project overview, status, distribution, principles and navigation.
- [FEATURES.md](../FEATURES.md) — capability matrix by honest status (verified / partial / experimental / pending).
- [ROADMAP.md](../ROADMAP.md) — frozen v1.0.0 scope, release conditions and post-v1.0.0 backlog.
- [QUICKSTART.md](../QUICKSTART.md) — Windows portable quick start and Linux status.
- [SECURITY.md](../SECURITY.md) — security policy, supported versions, vulnerability reporting and limits.
- [PRIVACY.md](../PRIVACY.md) — privacy policy (Spanish; English summary in README).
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
- [assets/README.md](assets/README.md) — asset manifest and provenance/prohibition rules.
- [assets/screenshots/README.md](assets/screenshots/README.md) — real CHATSY screenshot requirements and naming (captures pending).
- `resources/chatsy-branding/README.md` — internal branding generator and destinations.

## Distribution, release and upstream watch

- [DISTRIBUTION.md](DISTRIBUTION.md) — publication strategy, checksums, signing, secrets protection, Stable/Beta/Dev channels and update-manifest policy.
- [release/update-manifest.schema.json](release/update-manifest.schema.json) and [release/update-manifest.template.json](release/update-manifest.template.json) — draft manifest contract for the future Native Updater (not consumed by the app today).
- [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md) — permanent upstream watch policy, ADOPT/ADAPT/DEFER/REJECT classification and integration controls.
- [UPSTREAM_TRACKER.md](UPSTREAM_TRACKER.md) — upstream reference version/commit and watch log.
- [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) — pre-release intelligence report (read-only source for the renovation).

## CHATSY internal documentation

- [chatsy/IDENTITY.md](chatsy/IDENTITY.md) — product identity, appId, protocol, portable paths and es-MX defaults.
- [chatsy/PORTABLE_ARCHITECTURE.md](chatsy/PORTABLE_ARCHITECTURE.md) — ALWAYS PORTABLE architecture and paths.
- [chatsy/PORTABLE_UPDATE_GUIDE.md](chatsy/PORTABLE_UPDATE_GUIDE.md) — move, update, back up and recover the portable distribution.
- [chatsy/CREDENTIAL_VAULT.md](chatsy/CREDENTIAL_VAULT.md) — encrypted credential vault design and scope.
- [chatsy/SECURITY.md](chatsy/SECURITY.md) — technical controls and residual risks.
- [chatsy/PORTABLE_VALIDATION.md](chatsy/PORTABLE_VALIDATION.md) — portable validation evidence and pending items.
- [chatsy/RELEASE_V022.md](chatsy/RELEASE_V022.md) — v0.2.2 release, validation and update report.
- [chatsy/NORTON_DETECTIONS.md](chatsy/NORTON_DETECTIONS.md) — recorded Norton detections and procedure.
- [chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](chatsy/LINUX_VALIDATION_ROG_ALLY_X.md) — Linux x64 validation procedure (pending execution).
- [chatsy/portable/LEEME.txt](chatsy/portable/LEEME.txt) and [chatsy/portable/README-PORTABLE.txt](chatsy/portable/README-PORTABLE.txt) — user notices included in the portable ZIP.

## Development documentation

- [dev/README.md](dev/README.md) — architecture references, contributor guides and documentation governance inherited from upstream. Keep its governance (frontmatter, EN/ZH pairing, terminology) intact.
- [dev/contrib/linux-packaging.md](dev/contrib/linux-packaging.md) — Linux packaging pipeline notes.

## Website documentation (upstream — not CHATSY)

- [website/README.md](website/README.md) — **inherited Cherry Studio website content**. It is not CHATSY STUDIO documentation and must not be published or linked as CHATSY documentation. It should be archived, clearly marked as upstream-only, or adapted only with owner authorization. Its sync with CherryHQ must not be treated as CHATSY documentation automation.
