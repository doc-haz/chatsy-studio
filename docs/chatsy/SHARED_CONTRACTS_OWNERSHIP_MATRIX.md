# CHATSY STUDIO — Matriz de contratos compartidos y propiedad de archivos (MISIÓN 019-A)

**Estado:** contrato de coordinación documental. No modifica código; no integra MISIÓN 020; no
autoriza trabajo concurrente sin la ola 0 descrita aquí. Idioma: español de México.

Esta matriz es la referencia única para evitar conflictos entre MISIONES 022 (EXTRA) y 023 (NOVA) y
para proteger los archivos de MISIÓN 020 (EXTRA) mientras espera dictamen independiente.

## 1. Reglas de gobernanza

1. **Un solo escritor por archivo compartido.** Si un workstream necesita un cambio en un archivo
   ajeno, lo solicita al propietario; no lo edita.
2. **Ola 0 obligatoria antes de paralelizar.** Ningún workstream concurrente inicia sin el commit de
   contratos compartidos (§3) que congela DTOs, estados, errores, banderas, namespaces IPC, puertos
   de observación y la reserva del índice de migración.
3. **Prohibido reescribir historial.** Integración por merge/`--no-ff` o commits nuevos; nunca
   `rebase`/`amend` de ramas ajenas.
4. **Archivos de MISIÓN 020 congelados.** `credentialVault.ts`, `vaultCore.ts`,
   `credentialVaultService.ts`, `trustedDevice*.ts`, `providerSecrets.ts` y su UI/IPC no se editan
   hasta el dictamen independiente (`H-10`).
5. **Escritor único para archivos transversales:** `main.ts`, `settingsMenu.ts`, catálogos i18n,
   `package.json`, registro IPC y `_journal.json` de migraciones. Los workstreams preparan cambios
   en archivos propios y un integrador los aplica en una ola.
6. **Migraciones:** solo 022 crea la migración aditiva; 023 tiene prohibido añadir tablas Taste a la
   DB principal. `_journal.json` tiene un solo escritor.
7. **Sin PASS falso:** ninguna prueba no ejecutada se marca en verde; los gates G0–G7 gobiernan.

## 2. Contratos compartidos (congelados en ola 0)

| Contrato | Ubicación propuesta | Propietario | Consumidor | Contenido congelado |
|---|---|---|---|---|
| Contrato LOCAL AI | `src/shared/data/types/localAiContract.ts` (nuevo) | 022-B, revisión 023 | 022, 023 | Auth (`none`/Bearer/cabecera), `TransportTimeouts`, estados de capacidad, errores, clasificación de transporte |
| Tipos de proveedor | `src/shared/data/types/provider.ts`, `src/shared/data/api/schemas/providers.ts` | 022-B (tras ola 0) | 022, 023 (solo lectura) | `AuthConfigApiKey.required/headerName/prefix`, reglas de `extraHeaders`, timeouts |
| Política de red | `src/shared/data/types/networkPolicy.ts` (nuevo) | 022-D, revisión 023 | 022 | `NetworkGrant`, clasificación, errores `DNS_BLOCKED`/`POLICY_BLOCKED` |
| Registro universal | `src/shared/data/types/universalRegistry.ts` (nuevo) | 023-E2, revisión 022 | 022, 023 | `Claim<T>`, `ProviderAttemptFactV1`, cinco niveles, alias HMAC, sin secretos/cuerpos |
| Taste | `src/shared/data/types/taste.ts` (nuevo) | 023-E1 | 023 | Preferencias, ámbitos, facetas, historial, procedencia, conflictos, revocación |
| Puerto de Vault | `src/main/features/taste/vaultPort.ts` (nuevo, tipo + adaptador) | 023-E1 | 023 | Estado bloqueado/desbloqueado, espera de auto-unlock, sin eventos asumidos, sin DEK en renderer |
| Emisor de hechos | `src/main/ai/provider/attemptObserver.ts` (nuevo) | 023-E2, revisión 022 | 022 (llamadas), 023 (implementación) | Interfaz no-op hasta que 023 registre el observador |
| Banderas | mecanismo de ajustes + nombres acordados | ola 0 / integrador | 022, 023 | Nombres y valores por defecto `false` |
| Namespaces IPC | `local_ai.*`, `taste.*` | ola 0 | 022, 023 | Rutas y payloads; sin secretos al renderer |
| Reserva de migración | `_journal.json` (solo reserva documental en ola 0) | 022-B | — | Siguiente índice `0063` (63 entradas `0000–0062` verificadas) |

Regla de cambio: cualquier ajuste posterior a la ola 0 es **aditivo**, versionado y con revisión
cruzada de ambos propietarios; no se rompe el contrato congelado.

## 3. Contenido mínimo del commit de ola 0

1. DTOs/tipos de §2 (nuevos) sin lógica de producto.
2. Mapeo canónico de autenticación (`none`, Bearer, cabecera personalizada) y reglas de
   `extraHeaders`.
3. `TransportTimeouts` con nombres exactos y validaciones.
4. `NetworkGrant` y clasificación de transporte.
5. `Claim<T>`/`ProviderAttemptFactV1` y la interfaz de observador no-op.
6. `VaultPort` (solo lectura) y nota de interfaz pendiente de eventos de Vault.
7. Nombres de banderas y de rutas IPC.
8. Reserva del índice de migración y confirmación de que 023 no tocará la DB principal.
9. Firma/revisión de NOVA y EXTRA; sin activación de banderas.

## 4. Propiedad por archivo (matriz principal)

### 4.1 MISIÓN 022 (EXTRA)

| Archivo / área | WS | Notas |
|---|---|---|
| `src/shared/data/presets/chatsyHome.ts` | 022-A | Solo ID histórico y detección; sin nombre/URL por defecto |
| `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts` | 022-A | Legado inerte; fuera del registro activo |
| `src/main/data/db/seeding/seederRegistry.ts` | 022-A | Único escritor |
| `src/renderer/windows/main/onboarding/OnboardingPage.tsx` | 022-A | CTA genérica; única edición de onboarding |
| `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderList.tsx` | 022-A | Sin `PREFERRED_PROVIDER_IDS`; orden por usuario |
| `src/main/features/localAi/migration/**` (nuevo) | 022-A | Migración en sitio, clasificación, marcador idempotente |
| `src/shared/data/types/localAiContract.ts` | 022-B | Contrato ola 0 |
| `src/main/features/localAi/**` (adapters, protocol, capabilities, diagnostics) | 022-B | Nuevo |
| `src/main/ai/provider/listModels.ts` | 022-B | Único escritor durante la ola |
| `src/main/ai/provider/config.ts`, `src/main/ai/utils/provider.ts` | 022-B | Auth/timeouts |
| `src/main/ai/utils/customFetch.ts` | 022-D | Pinning/redirects; no usar `net.fetch` sin política |
| `src/main/data/services/ProviderService.ts`, `ModelService.ts`, `ProviderRegistryService.ts` | 022-B | Auth/tiempos/endpoints |
| `src/shared/data/types/provider.ts`, `src/shared/data/api/schemas/providers.ts` | 022-B | Tras ola 0 |
| `src/main/data/db/schemas/localAi*.ts`, migración `0063_*.sql`, `meta/_journal.json` | 022-B | Migración aditiva única |
| `src/renderer/pages/settings/LocalAiSettings/**` | 022-C | Wizard y editor LOCAL AI |
| `src/renderer/components/settingsMenu.ts` | 022-C (integrador) | Único escritor de la entrada LOCAL AI |
| `src/main/features/localAi/security/**` | 022-D | Política de red, fetch seguro |
| `docs/user/local-ai*.md`, `PROVIDERS.md`, `FEATURES.md` | 022-E | Documentación de usuario |
| Catálogos i18n (`src/renderer/i18n/locales/*.json`, `src/main/i18n/locales/*.json`) | 022-C/022-E (escritor único) | 023 no escribe en paralelo |

### 4.2 MISIÓN 023 (NOVA)

| Archivo / área | WS | Notas |
|---|---|---|
| `chatsy-data/taste/**` (store, snapshots, export staging) | 023-E1 | Fuera de la DB principal |
| `src/main/features/taste/store/**`, `resolution/**`, `learning/**`, `clinical/**` | 023-E1 | Core, aprendizaje, clínica |
| `src/main/features/taste/registry/**`, `performance/**` | 023-E2 | Registro universal y rendimiento |
| `src/main/features/taste/sync/**` | 023-E3 | Cloud opcional (apagado) |
| `src/main/features/taste/vaultPort.ts` | 023-E1 | Solo lectura del Vault |
| `src/shared/data/types/taste.ts`, `universalRegistry.ts` | 023-E1/E2 | Ola 0 |
| `src/main/ai/utils/assembleSystemPrompt.ts`, `buildAgentPrompt.ts`, `userProfileContext.ts` | 023-E1 | Solo al implementar Fase 3 |
| `src/main/ai/runtime/**`, servicios de uso | 023-E2 | Hooks de captura; no editar archivos de 022 |
| `src/renderer/pages/settings/TasteSettings/**` | 023-E1 | Ola posterior; no toca `settingsMenu.ts` en paralelo |
| Pruebas propias de Taste/Registry | 023 | Sin tocar fixtures de 022 |

### 4.3 Archivos transversales (escritor único/integrador)

| Archivo | Regla |
|---|---|
| `src/main/main.ts` | Un integrador aplica el arranque de Taste **después** de la integración de 022 y de la auditoría de 020; sin edición concurrente |
| `src/renderer/components/settingsMenu.ts` | 022 registra LOCAL AI; 023 registra Taste en ola posterior |
| Catálogos i18n | Un solo escritor por ola; 023 entrega claves, no edita JSON en paralelo con 022 |
| `package.json`, `pnpm-lock.yaml` | Un integrador; sin dependencias obligatorias nuevas sin autorización |
| Registro IPC (`handlers/index`) | Un integrador; archivos de handler separados por workstream |
| `_journal.json` | 022-B únicamente |
| `docs/README.md`, `ROADMAP.md`, READMEs | Integrador de documentación |

## 5. Compatibilidad con MISIÓN 020 (revisión read-only, sin integración)

| Archivo de 020 | Uso por 022/023 | Regla |
|---|---|---|
| `src/main/services/credentials/credentialVault.ts`, `vaultCore.ts` | 023 vía `VaultPort`; 022 no lo usa | No editar; sin rekey ni cambios de AAD |
| `credentialVaultService.ts` (auto-unlock, lock, revoke, password, backup) | 023 consume estado; no integra eventos aún | Interfaz de eventos pendiente; no editar |
| `trustedDevice.ts`, `trustedDeviceStorage.ts` | Ninguno | No usar ni extender registros; `H-03` |
| `providerSecrets.ts` | 022 reutiliza `apiKeys`/`authConfig` existentes | No editar; si se requiere un cambio, revisión de EXTRA + auditoría |
| `src/shared/ipc/schemas/credentialVault.ts`, handler, `CredentialVaultPanel.tsx` | Ninguno | No editar en paralelo |
| `src/main/core/paths/pathRegistry.ts` | 023 podría necesitar raíz `chatsy-data/taste` | Edición por integrador **después** de la auditoría de 020 |
| Catálogos i18n | 020 ya añadió claves | Reconciliación por el escritor único cuando 020 se integre |
| `src/main/main.ts` | Arranque de auto-unlock | Orden: auto-unlock temprano → servicios; Taste revalida estado |

**Interfaz pendiente detectada:** la candidata de 020 no expone un bus de eventos de bloqueo/
desbloqueo. 023 no asumirá eventos; usará `VaultPort` con consulta de estado encapsulada. Si el
propietario aprueba un bus tras el dictamen, se añadirá como cambio revisado de EXTRA, no de 023.

## 6. Grafo de dependencias y orden de integración

```text
Ola 0: contratos compartidos (una vez, revisado por NOVA + EXTRA)
   │
   ├── 022 (EXTRA): A (desacoplamiento/migración) ── B (core) ── D (seguridad) ── C (wizard)
   │        G1 → G2 → G3
   │
   └── 023 (NOVA): E1 (core/aprendizaje)  … desarrollo paralelo contra contrato
                    E2 (registro/rendimiento) depende de G2/G4
                    E3 (sync) bloqueado por CD-05/G5
Integración: 022 primero → G2/G3 → 023 E1 → G4 → 023 E2 → G5 → G6 → G7
```

- **Desarrollo:** 022 y 023 en paralelo tras ola 0, con archivos disjuntos.
- **Integración:** nunca concurrente sobre archivos transversales; 022 antes que 023.
- **Activación:** todas las banderas apagadas; G6/G7 antes de cualquier publicación.

## 7. Flujo de ramas y resolución de conflictos

- Ramas sugeridas: `mission022-local-ai` (EXTRA) y `mission023-taste-engine` (NOVA), cada una en su
  worktree aislado, partiendo de la base con la ola 0.
- Commits pequeños y reversibles por capacidad; cada commit incluye pruebas propias o marca la
  ausencia de pruebas.
- Conflicto en archivo compartido: lo resuelve el propietario del archivo; el otro workstream
  espera o usa el contrato congelado.
- Integración por merge `--no-ff` o `cherry-pick` de commits ajenos; nunca reescritura.
- Cualquier cambio de contrato posterior a ola 0 se documenta y se revisa cruzadamente.

## 8. Bloqueadores y estado

Bloqueadores: `OD-01..OD-08`, autorización de 022/023, dictamen independiente de 020, revisión
criptográfica, aprobación clínica, OAuth para sync y G7 para publicación. Estado actual: **matriz
documental lista; sin código modificado; sin pruebas ejecutadas; sin integración de 020.**
