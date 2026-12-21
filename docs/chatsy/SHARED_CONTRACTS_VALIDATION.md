# CHATSY STUDIO — Validación de contratos compartidos (MISIÓN 019-B)

**Responsable:** NOVA. **Idioma:** español de México.
**Estado:** validación de la OLA 0 entregada. **No** valida funcionalidades LOCAL AI/TASTE no
implementadas y **no** declara PASS de pruebas no ejecutadas.

## 1. Alcance de la validación

Se valida únicamente: contratos, esquemas, tipos, importaciones, dependencias circulares,
compatibilidad con interfaces existentes, propiedad de archivos y controles documentales. No se
validan proveedores reales, migración, Vault/TDA, sync cloud, clínica ni updater.

## 2. Resultados

| Control | Resultado |
|---|---|
| `pnpm exec vitest run --project shared src/shared/data/types/__tests__` | **PASS (exit 0)**: 19 archivos, 266 pruebas. Incluye 66 pruebas nuevas: `localAiContract` 19, `networkPolicy` 15, `universalRegistry` 11, `taste` 17, `contractsImport` 4. |
| `pnpm exec vitest run --project main src/main/features/taste/__tests__/vaultPort.test.ts src/main/ai/provider/__tests__/attemptObserver.test.ts` | **PASS (exit 0)**: 2 archivos, 7 pruebas. |
| `pnpm typecheck:node` | **PASS (exit 0)**. |
| `pnpm typecheck:web` | **PASS (exit 0)**. |
| `pnpm exec oxlint --deny-warnings` (13 archivos de contratos/pruebas) | **PASS**: 0 errores y 0 advertencias. |
| `pnpm exec oxfmt --check` (13 archivos) | **PASS**: formato correcto. |
| `pnpm docs:check` | **PASS (exit 0)**: estructura, frontmatter, Agent Notes, pairing (489 pares), terminología e índice OK. `docs:check-links` informa 1,462 archivos y todos los enlaces válidos. |
| `git diff --check` | **PASS**: sin espacios sobrantes. |
| Detección de dependencias circulares | **PASS**: prueba `contractsImport` sobre el grafo de los seis contratos; sin ciclos. |
| Pruebas de importación | **PASS**: los seis módulos de contrato cargan y exponen su versión. |
| Compatibilidad con interfaces existentes | **PASS** vía `expectTypeOf` contra `AuthConfig` y `NetworkTransportClass`, más typecheck node/web. |
| Verificación de propiedad de archivos | **PASS**: solo archivos de la OLA 0; 0 archivos de MISIÓN 020 (`credentialVault*`, `vaultCore`, `trustedDevice*`, `providerSecrets`, IPC/UI). |
| Rutas privadas / secretos / espacios en los cinco documentos nuevos | 0 hallazgos. |

## 3. Cobertura de requisitos de la misión

| Requisito de MISIÓN 019-B | Cómo se cubre |
|---|---|
| Versionado | Constantes de versión por contrato y etiqueta `local-ai-contract/v1` |
| Validación de esquemas | Esquemas Zod estrictos + pruebas de aceptación/rechazo |
| Compatibilidad | `expectTypeOf` contra `AuthConfig` y reutilización de `NetworkTransportClass`; typecheck node/web |
| Estados desconocidos | `Claim<T>` con motivo obligatorio; `UNKNOWN`/`NOT_TESTED`/`DECLARED`/`UNSUPPORTED`/`VERIFIED` |
| Errores tipados | `LocalAiErrorCode`/`LocalAiErrorPhase`/`LocalAiErrorSchema` |
| Cancelación y timeouts | `CANCELLED` y `TransportTimeouts` tipados |
| Seguridad | Orígenes saneados, grants explícitos, fingerprint sin URL, hechos sin contenido |
| Procedencia | Cinco niveles y `ProviderAttemptFactV1` inmutable |
| Independencia de proveedores | Preferencias TASTE sin claves de proveedor/modelo/runtime/endpoint |
| Compatibilidad portable | Sin rutas absolutas ni hardware; exportación con allowlist y `spaceId` opaco |
| Propiedad de archivos | Solo archivos de la OLA 0; archivos de MISIÓN 020 intactos |
| Dependencias circulares | Prueba de grafo de importaciones de los seis contratos |

## 4. Limitaciones

- Los valores de timeout, la integración de auth, la semántica de presets, la migración y el
  fallback permanecen detenidos por `OD-02..OD-06`.
- No se ejecutaron pruebas de producto, integración real, física, Vault/TDA, TASTE Store ni updater.
- `VaultPort` es un contrato; no se conectó a `credentialVault` ni se integró MISIÓN 020.
- No se declara PASS de ninguna capacidad funcional pendiente de implementación.
