# CHATSY STUDIO v0.4.0 — Informe Funcional (MISIÓN 026)

| Campo | Valor |
|---|---|
| **Agente** | MAGNA |
| **Fecha** | 2026-12-22 |
| **Estrategia** | Ruta C — reconstrucción selectiva sobre Cherry Studio 2.2.10 limpio |
| **Base upstream** | `CherryHQ/cherry-studio` tag `v2.2.10` (`0621bfa4faa18e20ebb053825ed73731bf60d126`) |
| **Fuente funcional CHATSY** | Commit `b5393e94f113d7643b8a83b161b0a46783b868a8` (`chatsy-development`, v0.3.1) |
| **Rama / worktree independiente** | `mission026-chatsy-v040` / `C:\Azuara\Chatsy Studio-v040` |
| **Checkpoint intermedio** | `c5f7dcb3002b8c90ae88884b583ac79c91f0db06` |
| **Informes verificados (SHA-256)** | NOVA `acc434e5869e3e46ff5eaa7933c34e101e28f899b00d8cabaf560f8006c13688` (OK) · EXTRA `1df3a2495d8f56e2b6a3275a1db9afe3c97d645dd8bfbbfb7c9dbade15fc23ff` (OK) |
| **ZIP portable** | `dist/CHATSY-STUDIO-0.4.0-win-x64-portable.zip` (450,377,694 bytes) |
| **SHA-256 ZIP** | `4b8ae9c90c8122e2c0f45d0bfb5e14938178d94626b3e849e6e1802e1522667c` |
| **SHA-512 ZIP** | `b14b7cc675de2f65eb0e6194a8c43dd92611a8dac2cb1046a8e51ff614de88c7214044f347215040fb5082a7d1775dcb99dce7797f9ef77473a20638996506cc` |
| **Checksums** | `dist/SHA256SUMS-0.4.0.txt`, `dist/SHA512SUMS-0.4.0.txt` |

## 1. Resumen de integración

- **Base limpia Cherry 2.2.10:** verificada compilación (`build:agent-runtimes`, `typecheck`, `electron-vite build`, `build:utility-process`, `native/external-app.node`, `pi-acp`) y descarga/arranque de Electron 45.8.2 (`NODE_OPTIONS="--use-system-ca"` requerido para descargas de headers/binarios en este entorno TLS).
- **Estrato CHATSY v0.3.1 trasladado selectivamente:** 240 archivos añadidos limpios, 296 modificaciones no solapadas, 45 auto-merges de 3 vías limpios, 36 catálogos de idioma fusionados semánticamente, y resolución manual de conflictos en `package.json`, `pnpm-workspace.yaml`, `electron-builder.yml`, `constants.ts`, `target-key-definitions.json` (+ `data:generate`), `defaultAssistant.ts`, `builtin-agents`, `release-history.json`, `LoggerService.ts`, `redaction.ts`, `apiGateway/utils/models.ts`, `genUi.ts`, `skill.ts`, `AboutSettings.tsx`, `GeneralSettings.tsx`, `ExtensionsSourcesPage.tsx`, `MarketplacePage.tsx`, `useMarketplace.ts`, `MarketplaceSkillIcon.tsx`, `marketplaceGroupTranslations.ts` y `CherryCloudQuotaNotice.tsx`.
- **Simplificaciones adoptadas:** conservada la implementación canónica de Cherry 2.2.10 en archivos de doble linaje U-01..U-12 (`customParamsFetch.ts`, `AiStreamManager.ts`, `ClientMcpConnection.ts`, `messageCapabilities.ts`, `messageRules.ts`, `outboundMediaBudget.ts`, etc.). `@cherrystudio/agent-behavior` retirado conforme a 2.2.10.
- **Dependencias propietarias retiradas:** `@cherryinternal/accounts-portal` eliminado de `package.json`, `pnpm-workspace.yaml` y `pnpm-lock.yaml`; Cherry Cloud, CherryIN, Official Relay y workflows de publicación Cherry deshabilitados.

## 2. Validación ejecutada

| Prueba / verificación | Resultado |
|---|---|
| `pnpm run data:generate` | OK (398 claves de preferencias, 5 bootConfig) |
| `pnpm run db:migrations:check` | OK (`0..64` válido) |
| `pnpm run chatsy:version:check` | OK (`0.4.0 (stable)`) |
| `pnpm run chatsy:providers:check` | OK (71 proveedores; 44 OpenAI-compatible) |
| `pnpm run chatsy:branding:check` | OK (46 assets, 19 recursos) |
| `pnpm run chatsy:i18n:check` | OK (renderer: 7,967 claves es-MX/es-ES; main: 433 claves) |
| `pnpm run typecheck:node` / `typecheck:web` | OK (0 errores) |
| Pruebas Vitest focalizadas (22 archivos: Vault, Portable, Preboot, Seeders, ProviderService, CherryCloud isolation, Updater, Logger/Redaction, API Gateway, MCP 2.6) | OK (22/22 archivos tras rebuild) |
| Migración sintética v0.3.1 (`0062` + Vault v1 + `chatsy-home` + `api_keys` cifradas con AAD) → v0.4.0 (`0064`) | OK (sin reingreso de API Keys; AAD erróneo falla cerrado) |
| `node scripts/chatsy/check-chatsy-artifacts.mjs` | OK (20,520 entradas `app.asar`, 432 licencias/avisos, 4,579 archivos de texto, 14 marcadores prohibidos ausentes) |
| Arranque real empaquetado (`CHATSY STUDIO.exe` extraído del ZIP a carpeta temporal) | OK (`ALIVE_AFTER_15S=True`, 9 carpetas `chatsy-data/` creadas junto al `.exe`, SQLite con 65 migraciones, `agent_workspace.icon` y `agent_session.completed_at` presentes, `chatsy-home` sembrado, 398 preferencias, `updates/state.json` sano en `0.4.0`) |

## 3. Limitaciones y funcionalidades upstream adaptadas / documentadas

- **Servicios propietarios Cherry no incorporados (adaptación deliberada):** Cherry Cloud (cuentas/suscripciones/cuotas), `@cherryinternal/accounts-portal`, catálogo oficial de plugins CherryHQ, CherryIN skill marketplace, Official Relay / Phone Remote oficial, telemetría y actualizador propietario.
- **Extensions Center:** UI y gestión local conservadas; consultas remotas requieren consentimiento explícito (`app.privacy.remote_catalogs.enabled = false` por defecto) y autorización en el IPC `skill.*`.
- **Instant Boost:** no existe implementación en el repositorio v0.3.1 ni en Cherry 2.2.10 (solo carpeta externa fuera del repo y mención documental). No se inventó código ni se modificó nada externo.
- **Firma y distribución:** el artefacto Windows x64 es un ZIP portable sin firma Authenticode (`NotSigned`). `CHATSY_APP_UPDATES_ENABLED=false` permanece deshabilitado.
- **Pendiente de validación por el propietario:** prueba funcional diaria en copia independiente de sus datos v0.3.1 (desbloqueo con contraseña maestra habitual del Vault, chat con proveedores reales, Agent Workbench/VCS/MCP/Scheduled Tasks/Gen-UI en uso real), pruebas en USB física / otra PC / Linux y revisión de firma Authenticode si se decide activar el updater.

## 4. Preservación del trabajo existente

- Q17 (`6cbc1b04092eb3f19850348011edbe2239e80b07`, `mission024q-diesel-credential-broker`, `C:\Azuara\Chatsy Studio-mission022`): **no modificado**.
- Ramas funcionales (`chatsy-development`, `mission022-local-ai-universal`, `mission023-taste-engine`, `mission024d-magna-zero-cost-updater`): **no modificadas**.
- ZIPs históricos en `C:\Azuara\Chatsy Studio\dist\`: **no modificados**.
- Instalación personal del propietario (`C:\Azuara\CHATSY Studio Portable`): **no modificada ni leída en contenido**.
- Norton: **no modificado**.
- Push / publicación pública: **no realizados**.

**DICTAMEN: CHATSY STUDIO v0.4.0 PORTABLE READY**
