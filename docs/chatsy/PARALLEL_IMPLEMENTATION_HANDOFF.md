# CHATSY STUDIO — Handoff de implementación paralela (MISIÓN 019-B)

**Responsable:** NOVA. **Idioma:** español de México.
**Estado:** instrucciones independientes para EXTRA (MISIÓN 022) y NOVA (MISIÓN 023). La OLA 0
entrega contratos y pruebas; la autorización de implementación corresponde al propietario y requiere
`OD-02..OD-06`.

## 1. Reglas comunes

1. Un solo escritor por archivo compartido. La propiedad está en
   [SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md).
2. Los contratos de `src/shared/data/types/{networkPolicy,localAiContract,universalRegistry,taste}.ts`,
   `src/main/ai/provider/attemptObserver.ts` y `src/main/features/taste/vaultPort.ts` quedan
   **congelados**. Un cambio requiere revisión cruzada EXTRA/NOVA y nueva versión aditiva.
3. No editar archivos de MISIÓN 020 (`credentialVault*`, `vaultCore`, `trustedDevice*`,
   `providerSecrets`, su IPC/UI). `VaultPort` es el único punto de contacto y no importa esos módulos.
4. No activar banderas, OAuth, sync, clínica, updater ni workflows.
5. No tocar CHATSY HOME/DRIVE, no usar datos reales y no generar claves.
6. Cada commit debe ser pequeño, reversible y acompañado de pruebas o de la declaración explícita de
   que no hay pruebas ejecutadas.

## 2. Fronteras de EXTRA — MISIÓN 022 (LOCAL AI)

**Puede modificar:** `src/main/features/localAi/**`, `src/main/ai/provider/listModels.ts`,
`src/main/ai/provider/config.ts`, `src/main/ai/utils/provider.ts`, `src/main/ai/utils/customFetch.ts`,
`src/main/data/services/{ProviderService,ModelService,ProviderRegistryService}.ts`,
`src/shared/data/types/provider.ts`, `src/shared/data/api/schemas/providers.ts`,
`src/shared/data/presets/chatsyHome.ts`, seeders/registro de seeders, onboarding,
`ProviderList.tsx`, `src/renderer/pages/settings/LocalAiSettings/**`, la migración aditiva `0063` y
`meta/_journal.json`, y la documentación de usuario LOCAL AI.

**No puede modificar:** contratos de la OLA 0 (solo consumir), `src/main/features/taste/**`,
`src/main/features/taste/vaultPort.ts`, `src/main/ai/provider/attemptObserver.ts` (solo llamar),
archivos de MISIÓN 020, `main.ts`, `settingsMenu.ts`, catálogos i18n y `package.json` sin
coordinación del integrador.

**Condiciones pendientes antes de tocar proveedores:** `OD-02` (presets), `OD-03` (valores de
timeout), `OD-04` (auth), `OD-05` (migración) y `OD-06` (fallback). Puede avanzar en módulos de
seguridad/adaptadores que no dependan de esas decisiones, usando los contratos congelados.

**Debe emitir** `ProviderAttemptFactV1` a través de `ProviderAttemptObserver` cuando capture hechos;
no persiste recibos (eso es de 023) y nunca incluye contenido, secretos ni URLs con credenciales.

## 3. Fronteras de NOVA — MISIÓN 023 (TASTE)

**Puede modificar:** `chatsy-data/taste/**`, `src/main/features/taste/{store,resolution,learning,
clinical,registry,performance,sync}/**`, `src/renderer/pages/settings/TasteSettings/**` (ola
posterior), y sus pruebas.

**No puede modificar:** contratos de la OLA 0 (solo consumir), `src/main/features/localAi/**`,
`src/main/ai/provider/listModels.ts`, `config.ts`, `customFetch.ts`, `ProviderService`,
`ModelService`, `ProviderRegistryService`, seeders, onboarding ni presets; archivos de MISIÓN 020;
`main.ts`, `settingsMenu.ts`, i18n y `package.json` sin el integrador.

**Debe consumir** `VaultPort` (no importar `credentialVault` directamente), esperar la resolución del
auto-unlock temprano y fallar cerrado si el Vault está bloqueado. No asume eventos de bloqueo/
desbloqueo mientras MISIÓN 020 no tenga dictamen; si se aprueba un bus de eventos, lo implementa
EXTRA, no NOVA.

**Condiciones:** Fase 1/2 pueden desarrollarse tras la ola 0; Fase 3 requiere `G2`/`G4`; Fase 5
requiere `CD-05`/OAuth; Fase 6 requiere aprobación clínica. P2/Knowledge permanecen deshabilitados.

## 4. Orden de integración

1. OLA 0 (esta entrega): contratos congelados y validados.
2. 022 en sus archivos propios (A/B/D en paralelo interno) → `G1` → `G2` → `G3`.
3. 023 Fase 1/2 en paralelo con 022 (archivos disjuntos) → integración tras `G2` → `G4` → `G5`.
4. Archivos transversales (`main.ts`, `settingsMenu.ts`, i18n, `package.json`, registro IPC,
   `_journal.json`) los aplica un integrador único en la ola correspondiente.
5. `G6`/`G7` antes de cualquier publicación; `G7` sigue siendo innegociable.

## 5. Estado actual

La OLA 0 está entregada como contratos y pruebas. Ninguna funcionalidad LOCAL AI/TASTE está
implementada ni activada. Las decisiones `OD-02..OD-06` están pendientes; las actividades que
dependen de ellas quedan detenidas según [OWNER_DECISIONS_REQUIRED.md](OWNER_DECISIONS_REQUIRED.md).
