# CHATSY STUDIO — LOCAL AI universal guide

**Status:** MISSION 022 implementation candidate on an isolated branch/worktree. All
`feature.local_ai.*` and `feature.chatsy_home.legacy_seed.enabled` flags remain **`false`** by
default. The capability is **not** activated for distribution, was not published, is not merged into
`main` or MISSION 020, and independent DIESEL re-audit, `G2`, `G3` and `G7` remain pending.
Spanish (Mexico) guide: [local-ai.es.md](local-ai.es.md).

## 1. What LOCAL AI does

LOCAL AI connects local engines or compatible endpoints **without editing code or JSON files**. The
guided wizard validates the address, network policy, authentication, timeouts, models, capabilities
and portable save.

- **No scanning, downloads or silent installation.** No network scanning, no unconfigured hosts, no
  model downloads and no engine installation.
- **No assumptions.** Model names, ports or OpenAI-like APIs do not prove compatibility, publisher
  or capabilities; missing data is shown as unknown.
- **No automatic cloud fallback.** Scope is `LOCAL ONLY`: a failing provider is never retried
  automatically against the cloud or another provider.
- **No extra privileges.** A local AI does not widen tool, MCP, agent, attachment or Knowledge Base
  permissions.
- **Portable, no mandatory paid service.** Configuration lives in the portable profile
  (`chatsy-data`/SQLite) and the credential vault.

## 2. Opening the section

Open **Settings → LOCAL AI**. The page shows feature flags, LOCAL AI providers and the CHATSY HOME
migration card when a legacy row exists. With `feature.local_ai.enabled=true` and
`feature.local_ai.wizard.enabled=true`, use **Connect local AI**. Defaults are `false`, so no new
connections or wizard actions run until the capability is enabled. Additional flags:
`feature.local_ai.diagnostics.enabled`, `feature.local_ai.capability_probes.enabled`,
`feature.local_ai.chatsy_home_migration.enabled` and `feature.chatsy_home.legacy_seed.enabled`.

## 3. Connection Wizard (10 steps)

1. **Engine or endpoint:** editable template (llama.cpp, Ollama, LM Studio, OpenAI-compatible, vLLM,
   LocalAI, Jan, OVMS, GPUStack, oMLX, Rapid-MLX, LiteLLM, Basalt, Strata or custom). It only stores
   an engine hint and suggests an address; it never declares compatibility.
2. **Provider name:** visible name only; never used to infer engine, protocol or capabilities.
3. **Address and port:** `http://` or `https://` base URL without userinfo, query or fragment.
   **Classify endpoint** shows the sanitized origin and transport class (`same_device`, `lan`,
   `remote`, `unknown`); the class describes the endpoint, not where computation runs.
4. **Optional authentication:** none, Bearer API key or custom header. The secret is sent once to
   main and stored encrypted in the credential vault; it is never returned to the renderer or logged.
5. **Connectivity and timeouts:** **Test connection** validates policy, discovers models and shows
   origin, transport class, latency and model count. Timeouts are editable in milliseconds.
6. **Protocol:** confirm OpenAI Chat Completions, native Ollama Chat, OpenAI Responses or Anthropic
   Messages manually; never inferred from port or name.
7. **Models:** select discovered models or add exact `wireModelId` values manually. IDs are sent
   unchanged and exact duplicates are collapsed.
8. **Generation test:** fixed synthetic prompt with optional streaming. Optional; inconclusive
   results do not change capabilities and the response is never stored.
9. **Capabilities:** only a positive probe recorded by main yields `VERIFIED`; manual declarations
   stay `DECLARED`; missing data is `UNKNOWN`/`NOT_TESTED`.
10. **Review and save:** secret-free summary. The provider is saved disabled unless **Enable provider
    on save** is checked after a successful generation test. Save is atomic with compensation.

Current scope note: the wizard creates new providers. Edit existing providers from **Settings →
Providers**; prefilled wizard editing remains pending.

## 4. Authentication and secrets

| Mode | Stored `authConfig` | Wire header | Key |
|---|---|---|---|
| None | `{ type: 'api-key', required: false }` | None | No key requested or fictitious key stored |
| Bearer | `{ type: 'api-key', required: true, headerName: 'Authorization', prefix: 'Bearer ' }` | `Authorization: Bearer <key>` | Vault only with per-provider AAD |
| Custom header | `{ type: 'api-key', required: true, headerName: '<valid>', prefix: '<prefix>' }` | `<header>: <prefix><key>` | Vault only |

Credential injection happens only in the main process. Unsafe header names (`Host`,
`Proxy-Authorization`, `Cookie`, etc.) and sensitive `extraHeaders` are rejected. When the vault is
locked, key-dependent operations fail closed. Errors and diagnostics never include secrets, query
strings, raw bodies or credential URLs.

## 5. Timeouts (OD-03)

| Field | Default | Measures |
|---|---:|---|
| `connectMs` | 10,000 | TCP/TLS connect |
| `firstByteMs` | 180,000 | Response headers |
| `idleMs` | 180,000 | Effective stream inactivity; empty keep-alives do not renew it |
| `totalMs` | 1,800,000 | Total operation |
| `discoveryMs` | 30,000 | Model discovery |

Manual cancellation is immediate. Out-of-bounds values are rejected, never silently clamped.
Existing remote provider timeouts are not modified automatically.

## 6. Network, consent and TLS

- `same_device` loopback is allowed; `lan` requires explicit per-provider+origin consent stored as a
  local grant; `remote` requires HTTPS and shows a privacy/cost warning; `unknown` is blocked.
- Only `http:`/`https:`; embedded credentials, query, fragment, metadata/link-local (including
  `169.254.169.254`, `fd00:ec2::254`, `100.100.100.200`), multicast, unspecified and reserved ranges
  are blocked.
- DNS is resolved once, every address is validated and the approved address is pinned for the
  socket; mixed public/private answers are blocked (DNS rebinding).
- Only same-origin redirects (up to 5 hops) are followed; cross-origin redirects and HTTPS→HTTP
  downgrades are blocked before sending body or auth headers.
- Strict TLS verification with no global disable switch; system CAs are added when the runtime
  exposes them. Response size limits apply (4 MiB discovery; bounded chat streams).
- No network scanning, mDNS, SSDP or connections to unconfigured hosts.

## 7. Capabilities and evidence

States: `VERIFIED`, `DECLARED`, `UNSUPPORTED`, `UNKNOWN`, `NOT_TESTED`. `VERIFIED` requires an
explicit main-process probe with `probeId`/date; the wizard generation test may verify `chat` and
`streaming`. Evidence is append-only in additive migration `0063`
(`local_ai_capability_evidence`) with sanitized `sha256:…` endpoint fingerprints, source, probe and
date; no prompts, responses, tokens or raw URLs. Capability evidence is informative and grants no
permissions.

## 8. CHATSY HOME migration (OD-05)

Clean profiles never seed `chatsy-home`, its journal, CTA or preferred list position. Existing
legacy rows show an informational card; **Migrate in place** requires
`feature.local_ai.chatsy_home_migration.enabled=true`. Migration keeps the opaque `chatsy-home`
providerId, `providerId::modelId` models, encrypted credentials and AAD, conversations, assistants,
agents, defaults and usage; it is offline, never decrypts secrets, does not touch Taste and is
idempotent. `PRISTINE_SEED` rows are disabled and marked; `CUSTOM_OR_REFERENCED` rows keep all
fields and only receive the provenance marker; `AUSENTE` is a no-op; `AMBIGUA`/corrupt JSON changes
nothing. A restricted local snapshot is written before any row change; snapshot failure prevents
the update.

## 9. Privacy and portability

Configuration stays in the portable profile and credential vault; no telemetry, remote catalogs,
updater manifests or OAuth are added. Logs/diagnostics avoid secrets and sensitive URLs (best-effort
redaction, not DLP). No persistent Taste receipts exist in this mission; LOCAL AI only builds
sanitized attempt facts (`contentCaptured: false`) for the wave-0 `ProviderAttemptObserver`. Native
Updater remains disabled (`CHATSY_APP_UPDATES_ENABLED=false`).

## 10. Common errors

`POLICY_BLOCKED`, `DNS_FAILURE`, `DNS_BLOCKED`, `CONNECTION_REFUSED`, `TLS_ERROR`,
`TIMEOUT_CONNECT`, `TIMEOUT_FIRST_BYTE`, `TIMEOUT_IDLE`, `TIMEOUT_TOTAL`, `TIMEOUT_DISCOVERY`,
`AUTH_REQUIRED`, `AUTH_FAILED`, `HTTP_STATUS`, `INVALID_RESPONSE`, `PROTOCOL_MISMATCH`,
`REDIRECT_BLOCKED`, `SIZE_LIMIT`, `CANCELLED`, `UNKNOWN`. Each is shown with a sanitized action
hint; certificate validation is never disabled.

## 11. Limits and pending validation

- All flags default to `false`; activation requires owner/gate decisions.
- `SEC-01`, `SEC-02` and `SEC-03` remain **open HIGH** pending independent DIESEL re-audit; `G2`,
  `G3` and `G7` remain open. No release or distribution.
- Automated tests use loopback mocks and synthetic SQLite profiles. Real LAN, remote HTTPS, system
  proxy, drive-letter change and the full DIESEL matrix remain pending.
- Not implemented here: prefilled wizard editing of existing providers, active
  tools/vision/reasoning probes beyond the synthetic generation test, persistent catalog/Taste, and
  any automatic cloud fallback.
- LOCAL AI uses pinned direct connections with strict TLS rather than Chromium's proxy stack for
  pinned endpoints; validate proxied remote environments before use.
