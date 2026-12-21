# CHATSY STUDIO — Compatible Providers

**Snapshot date:** 2026-12-20 · **Baseline:** CHATSY STUDIO v0.3.1 (source commit `b5393e94f1`)

This page lists the provider presets verified in the repository registry. It is not a claim of live
validation with real credentials: see [FEATURES.md](FEATURES.md) and [SECURITY.md](SECURITY.md) for
the distinction between verified code and pending live validation.

## Verified inventory

- Registry: `packages/provider-registry/data/providers.json` — **71 provider presets**.
- `pnpm chatsy:providers:check` result: **71 providers; 44 OpenAI-compatible**; OpenAI,
  Command Code and OpenCode entries present; custom provider creation supports OpenAI-compatible
  endpoints; Command Code and OpenCode ACP presets present. The v0.3.1 release checks kept the same
  registry inventory.
- `packages/provider-registry/data/provider-models.json`: OpenCode Go = **67 models**;
  Command Code = **0 bundled remote models** (fetch the official `/models` list or
  add models manually).
- The earlier isolated v0.2.2 validation observed `GET /providers` returning **73 entries** because
  runtime seeded/custom entries are included; the registry inventory above remains the 71 preset
  baseline.
- The check used **no credentials and no network**. Live provider validation with owner credentials
  remains pending.

## Protocol and endpoint support

- OpenAI Chat Completions and Responses, Anthropic Messages, Google Generate Content and image
  endpoints are implemented in the provider layer.
- Custom providers can be created with an OpenAI-compatible base URL and API key.
- Local/self-hosted-oriented presets include `ollama`, `lmstudio`, `ovms` (OpenVINO Model Server),
  `omlx`, `rapid-mlx`, `gpustack`, `comfyui`, `litellm` and `new-api`. `llama.cpp` can be attached
  through an OpenAI-compatible endpoint (not a separate preset).
- Coding-agent / ACP presets include `commandcode` (Command Code) and `opencode` (OpenCode Go),
  with matching local agent presets in the local-agent runtime.
- Inherited provider behavior (current in v0.3.1): SiliconFlow uses the global endpoint
  `https://api.siliconflow.com` by default (`silicon`); the China regional preset `silicon-cn` uses
  the regional host only when the user configures and uses it. Model capabilities/modalities are
  detected from official provider metadata with manual overrides preserved after catalog sync.

## Registry presets (71)

| # | ID | Provider |
|---|---|---|
| 1 | `cherryin` | CherryIN |
| 2 | `silicon` | SiliconFlow |
| 3 | `aihubmix` | AiHubMix |
| 4 | `ovms` | OpenVINO Model Server |
| 5 | `ocoolai` | ocoolAI |
| 6 | `zhipu` | ZhiPu |
| 7 | `deepseek` | deepseek |
| 8 | `alayanew` | AlayaNew |
| 9 | `dmxapi` | DMXAPI |
| 10 | `aionly` | AIOnly |
| 11 | `burncloud` | BurnCloud |
| 12 | `302ai` | 302.AI |
| 13 | `lanyun` | LANYUN |
| 14 | `ph8` | PH8 |
| 15 | `sophnet` | SophNet |
| 16 | `ppio` | PPIO |
| 17 | `qiniu` | Qiniu |
| 18 | `openrouter` | OpenRouter |
| 19 | `ollama` | Ollama |
| 20 | `radeon-cloud` | AMD GPU Cloud |
| 21 | `amd-tokenlab` | AMD GPU Cloud (Global) |
| 22 | `tokendance` | TokenDance |
| 23 | `new-api` | New API |
| 24 | `lmstudio` | LM Studio |
| 25 | `litellm` | LiteLLM |
| 26 | `anthropic` | Anthropic |
| 27 | `claude-code` | Claude Code |
| 28 | `openai-codex` | OpenAI Codex |
| 29 | `grok-cli` | Grok CLI |
| 30 | `omlx` | oMLX |
| 31 | `rapid-mlx` | Rapid-MLX |
| 32 | `openai` | OpenAI |
| 33 | `opencode` | OpenCode Go |
| 34 | `azure-openai` | Azure OpenAI |
| 35 | `gemini` | Gemini |
| 36 | `vertexai` | VertexAI |
| 37 | `copilot` | Github Copilot |
| 38 | `moonshot` | Moonshot AI |
| 39 | `moonshot-global` | Moonshot |
| 40 | `baichuan` | BAICHUAN AI |
| 41 | `dashscope` | Qianwen AI platform - CN |
| 42 | `qwencloud` | Qwen Cloud |
| 43 | `stepfun` | StepFun |
| 44 | `doubao` | Doubao |
| 45 | `minimax` | MiniMax |
| 46 | `groq` | Groq |
| 47 | `together` | Together |
| 48 | `fireworks` | Fireworks |
| 49 | `nvidia` | nvidia |
| 50 | `grok` | Grok |
| 51 | `mistral` | Mistral |
| 52 | `jina` | Jina |
| 53 | `perplexity` | Perplexity |
| 54 | `modelscope` | ModelScope |
| 55 | `xirang` | Xirang |
| 56 | `tokenhub` | TokenHub |
| 57 | `baidu-cloud` | Baidu Cloud |
| 58 | `gpustack` | GPUStack |
| 59 | `voyageai` | VoyageAI |
| 60 | `aws-bedrock` | AWS Bedrock |
| 61 | `poe` | Poe |
| 62 | `longcat` | LongCat |
| 63 | `huggingface` | Hugging Face |
| 64 | `gateway` | Vercel AI Gateway |
| 65 | `cerebras` | Cerebras AI |
| 66 | `comfyui` | ComfyUI |
| 67 | `mimo` | Xiaomi MiMo |
| 68 | `zai` | zai |
| 69 | `minimax-global` | minimax-global |
| 70 | `commandcode` | Command Code |
| 71 | `silicon-cn` | SiliconFlow CN |

## Credentials, privacy and attribution

- Provider credentials are encrypted at rest by the CHATSY credential vault when stored explicitly;
  the vault does not encrypt chats, attachments, notes, knowledge bases or the full SQLite database.
  See [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- No telemetry is sent by CHATSY STUDIO. Remote model requests go only to the providers the user
  configures and uses, subject to each provider's own policy. Remote extension/marketplace catalogs
  are disabled by default and require consent ([PRIVACY.md](PRIVACY.md) / [PRIVACY.en.md](PRIVACY.en.md)).
- Provider names and trademarks belong to their respective owners and are used for identification
  only. They do not imply endorsement or affiliation.
- Upstream attribution: CHATSY STUDIO is an independent derivative based on Cherry Studio 2.2.8
  under AGPL-3.0-or-later; see [LICENSES.md](LICENSES.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## LOCAL AI universal (MISSION 022 implementation candidate)

- Settings → LOCAL AI adds a guided 10-step connection flow for local or compatible endpoints
  (llama.cpp, Ollama, LM Studio, OpenAI-compatible, vLLM, LocalAI, Jan, OVMS, GPUStack, oMLX,
  Rapid-MLX, LiteLLM, Basalt, Strata and custom endpoints). Templates are editable suggestions:
  selecting one records an `engineHint` and never declares compatibility or capabilities.
- **CHATSY HOME is no longer seeded.** Clean profiles contain no `chatsy-home` provider row, seed
  journal, onboarding CTA or preferred list position. Existing legacy rows remain intact and can be
  migrated in place (preserving the opaque `providerId`, `providerId::modelId` models, encrypted
  credentials/AAD and historical references) only through the explicit, idempotent, offline
  migration action; a restricted local snapshot is written first.
- Authentication supports explicit none (`{ type: 'api-key', required: false }`), canonical Bearer
  and custom header with secrets stored only in the credential vault and injected only in main.
- Network policy runs in main: loopback allowed; LAN requires explicit per-provider+origin consent;
  remote requires HTTPS; metadata/link-local/multicast are blocked; DNS is validated and pinned
  against rebinding; only same-origin redirects are followed; strict TLS is never globally disabled.
- Timeouts default to OD-03 values (10 s connect, 180 s first byte, 180 s effective idle, 1,800 s
  total, 30 s discovery) and are configurable per provider. Capability evidence is stored in additive
  migration `0063` (`local_ai_capability_evidence`) with sanitized endpoint fingerprints.
- **All `feature.local_ai.*` and `feature.chatsy_home.legacy_seed.enabled` flags remain `false` by
  default.** This implementation is an isolated candidate pending independent DIESEL re-audit, G2,
  G3 and G7; `SEC-01`/`SEC-02`/`SEC-03` remain open HIGH and no release or distribution is
  authorized. Validation is automated against loopback mocks only; real LAN, remote HTTPS, proxy,
  drive-letter and full DIESEL acceptance validation remain pending. See
  [docs/chatsy/MISSION_022_REPORT.md](docs/chatsy/MISSION_022_REPORT.md) and
  [docs/user/local-ai.es.md](docs/user/local-ai.es.md) /
  [docs/user/local-ai.md](docs/user/local-ai.md).
