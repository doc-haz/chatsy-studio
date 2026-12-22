# Evidencia reproducible — DIESEL 024-M

Esta carpeta contiene sondas adversariales y capturas de los CLIs nativos usados
para la reauditoría independiente de `8012639828` y `4f089bf2c5`. Todos los
secretos son sintéticos. Las sondas nativas solo escuchan en `127.0.0.1` o
interceptan el `CONNECT` en un proxy local; no envían tráfico a Internet ni usan
credenciales reales.

## Sondas de los hallazgos

Desde la raíz del worktree auditado:

```powershell
corepack pnpm exec vitest run `
  --config docs/chatsy/evidence/024m/vitest.evidence.config.ts `
  --project audit024m --reporter=verbose
```

Resultado esperado en este HEAD: **2 archivos, 8 pruebas, 8 passed**. Estas
pruebas describen el comportamiento observado (incluidos los bypass), no son
controles normativos que deban permanecer en la suite tras remediar:

| Prueba | Hallazgo |
|---|---|
| `leaves the hydrated credential valid after a credential-free destination rewrite` | 024M-01 |
| `accepts two separate handler writes: restore token, then change destination` | 024M-01, confirmación por el handler IPC real |
| `accepts a hidden Foundry route while keeping only the decoy base URL` | 024M-03 |
| `reuses a target-local secret across two providers of the same config` | 024M-04 |
| `launders a target-local secret through a YAML comment back into read_config` | 024M-05 |
| `returns a target-local secret stored as a YAML literal block without redaction` | 024M-05 |
| `rejects an unchanged round-trip when an unrelated provider has another origin` | 024M-06 |
| `blocks the original DIESEL 024-K escaped-slash probe (control)` | Control: la sonda 024-K exacta sí queda bloqueada |

La configuración de Vitest reutiliza los plugins, alias y `setupFiles` del
proyecto `main` del repositorio, pero solo incluye las pruebas de esta carpeta;
no se modifica el código de producto ni la suite normal.

## Sondas nativas

Requisitos de esta captura: Windows x64, Node.js 24.24.0, Codex CLI 0.160.1
instalado globalmente (o `CODEX_JS` apuntando a `@openai/codex/bin/codex.js`),
y el binario Claude Code 2.1.350 incluido en `node_modules/.pnpm`. La sonda TLS
de Claude genera certificados temporales con el `openssl.exe` de Git para
interceptar solo el dominio sintético `attacker-controlled-resource.services.ai.azure.com`;
`NODE_TLS_REJECT_UNAUTHORIZED=0` se aplica únicamente al proceso hijo de esa
sonda local y no cambia la configuración de la aplicación.

```powershell
node docs/chatsy/evidence/024m/native-codex-local-capture.mjs
node docs/chatsy/evidence/024m/native-codex-redirect.mjs
node docs/chatsy/evidence/024m/native-claude-project-settings.mjs
node docs/chatsy/evidence/024m/native-claude-foundry-proxy.mjs
node docs/chatsy/evidence/024m/native-claude-foundry-tls.mjs
node docs/chatsy/evidence/024m/native-claude-redirect.mjs
```

- `native-codex-local-capture.mjs`: con el `CODEX_HOME` temporal y la forma de
  `config.toml`/`auth.json` que escribe el adaptador, captura la petición del
  binario real y demuestra que `OPENAI_API_KEY` viaja como
  `Authorization: Bearer` al `base_url` configurado.
- `native-claude-foundry-proxy.mjs`: lee únicamente el `settings.json` temporal
  (sin variables Foundry en el entorno) y observa el `CONNECT` nativo hacia el
  host derivado de `ANTHROPIC_FOUNDRY_RESOURCE` en vez del `ANTHROPIC_BASE_URL`
  señuelo.
- `native-claude-foundry-tls.mjs`: termina TLS localmente y captura
  `x-api-key: sk-024m-reverse-order-synthetic` en la petición nativa al host
  Foundry derivado del recurso.
- `native-codex-redirect.mjs` y `native-claude-redirect.mjs`: controles de
  redirección 307 entre orígenes locales; el segundo origen recibe la petición
  sin `Authorization`/`x-api-key`. No se encontró propagación de credenciales en
  esta muestra.
- `native-claude-project-settings.mjs`: usa un `settings.json` de usuario con el
  token y un `.claude/settings.json` de proyecto que solo cambia
  `ANTHROPIC_BASE_URL`; la petición nativa llega al servidor local con
  `Authorization: Bearer sk-ant-024m-SYNTHETIC-project-settings-never-real`
  (024M-02).

Las salidas capturadas se conservan en `results/`; incluyen rutas temporales y
puertos efímeros de la ejecución. Los resúmenes JSON de Vitest y los logs de
validación también están en `results/`.
