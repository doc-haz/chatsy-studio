# MISIÓN 014 — NATIVE UPDATER (PARA EXTRA)

**Responsable de ejecución:** EXTRA
**Define infraestructura y contratos:** NOVA
**Estado:** preparada; **no iniciar implementación ni activar actualizaciones hasta autorización del propietario**
**Documento base obligatorio:** [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md)

## 1. Objetivo

Implementar el actualizador nativo de CHATSY STUDIO para distribuciones portables Windows x64 y Linux x64 (TAR.GZ portable) conforme a `NATIVE_UPDATER_SPEC.md`, detrás de la compuerta existente `CHATSY_APP_UPDATES_ENABLED = false` (sin activarla), preservando `chatsy-data/`, ALWAYS PORTABLE, privacidad y funcionamiento en SSD/USB con independencia de la letra de unidad.

## 2. Alcance autorizado de la misión (cuando el propietario la dé por iniciada)

1. **SemVer y artefactos:** actualizar `scripts/chatsy/build-portable-zip.mjs` y verificaciones de versión para aceptar `-(beta|rc|dev).N`; mantener formato de ZIP/portable; coordinar el preflight de `chatsy-release.yml` sin activar workflows. Añadir idealmente un check permanente de consistencia de versión (`chatsy:version:check`).
2. **Contratos y verificación criptográfica:** implementar parser estricto del manifiesto (`docs/release/update-manifest.schema.json` v1), descriptor de canal, verificación Ed25519 con `node:crypto`, verificación SHA-256/SHA-512, descarga HTTPS y extracción segura. Implementar/adaptar el hook de firma Windows con variables exclusivamente CHATSY (`CHATSY_WIN_CERT_*`) según el modo aprobado (PFX/HSM); no usar secretos ni variables `CHERRY_CERT_*`.
3. **Gestor/transacción:** servicio main detrás de feature flag; estados/journal atómicos; staging, rollback y helper fuera del árbol reemplazado; health check; recuperación idempotente al arranque; limpieza controlada de archivos obsoletos; prohibición de auto-instalación al salir (`autoInstallOnAppQuit=false`).
4. **Datos y respaldo:** backup automático antes de migraciones (`requiresDataBackup` o migración detectada), verificación del backup, rollback con restauración de datos y preservación de copia de recuperación; conservar `chatsy-data/` intacto cuando no hay migración.
5. **Plataformas:** Windows x64 portable completo (SSD/USB, letra de unidad cambiada, rutas Unicode/espacios/Ñ, bloqueos de archivo/antivirus); Linux x64 basado en TAR.GZ portable, preservando permisos/ejecutable y sin afirmar soporte estable hasta cerrar C-01.
6. **Canales y UI:** Stable/Beta/Dev según contrato; opt-in explícito para comprobaciones; sin comprobaciones automáticas por defecto en portable; UI de versión/canal/notas/firma; cambio de canal con confirmación; rechazo de downgrades.
7. **Pruebas y evidencia:** unitarias, integración con filesystem temporal/failpoints, E2E/verificación manual en matriz de aceptación (ver §11 de la especificación). Registrar comandos y resultados reales; no declarar ejecutado lo que no se corrió.
8. **Documentación:** añadir informe de implementación `docs/chatsy/IMPLEMENTATION_NATIVE_UPDATER_EXTRA.md` (archivos, decisiones, evidencia, pruebas, riesgos, pendientes) y actualizar las guías indicadas en la especificación sin alterar informes históricos.

**No autorizado en esta misión:** activar `CHATSY_APP_UPDATES_ENABLED` en un release, publicar releases, hacer push, generar/usar certificados o llaves reales sin el propietario, guardar secretos en el repo, cambiar la visibilidad del repositorio, implementar Profile Manager/otras funciones, o portar las recomendaciones de seguridad de `UPSTREAM_AUDIT_001.md` sin una autorización explícita separada.

## 3. Entradas y prerrequisitos del propietario (bloqueadores)

| Prerrequisito | Estado actual | Efecto |
|---|---|---|
| `NATIVE_UPDATER_SPEC.md` y schema v1 | Preparados por NOVA | Contrato obligatorio para EXTRA |
| Firma manifiesto Ed25519 | **Pendiente:** el propietario debe crear/custodiar el par, publicar `docs/release/chatsy-release-public-key.pem` y provisionar `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` en environment protegido | Necesaria para todos los canales; sin llave real, EXTRA usa solo fixtures/llaves efímeras de prueba y no publica |
| Windows Authenticode (A-02) | **Abierto:** sin certificado; `win-sign.js` usa variables HSM heredadas de Cherry | Stable bloqueado; EXTRA implementa soporte CHATSY PFX/HSM y verificación `Valid` sin activar |
| Canal público de releases | **Pendiente de decisión:** repo público o canal/repositorio público de distribución con publicación aprobada manualmente | Urls HTTPS públicas sin tokens; la app no accede al repo privado |
| Linux x64 C-01 | **Abierto:** sin validación real | Linux updater no se declara estable hasta cierre y evidencia |
| Validación física SSD/USB, segunda PC/VM y Norton | Pendiente | Parte de la aceptación; no sustituible por pruebas unitarias |

Mientras falten llaves/certificados/URL real, EXTRA puede desarrollar y probar con fixtures locales y certificados/llaves de prueba **efímeros en entornos aislados**, sin commitear material sensible ni activar el feature flag.

## 4. Orden de trabajo recomendado

1. Contrato de versiones/SemVer + tests de build/nombres.
2. Verificación de manifiesto/descriptor/firma/hashes/HTTPS + tests de vectores inválidos.
3. Modelo de estados/journal + filesystem transaccional en laboratorio con failpoints.
4. Helper de swap/health/rollback y reconciliación de arranque.
5. Backup/migración/restauración y pruebas de interrupción.
6. Windows (Authenticode/bloqueos/USB/letra) y Linux TAR.GZ.
7. Canales/UI/preferencias/consentimiento y auditoría de seguridad.
8. Validación física y documentación; entrega a NOVA para auditoría independiente.

## 5. Criterios de entrega / aceptación

- Cumplir la matriz de aceptación de §11 de `NATIVE_UPDATER_SPEC.md` con evidencia reproducible.
- `CHATSY_APP_UPDATES_ENABLED` permanece `false` en el código entregado; ningún workflow de publicación se activa ni se ejecuta.
- Sin tokens/credenciales en app, artefactos, logs, repo o fixtures versionados.
- `chatsy-data/` preservado; rollback/recuperación probados en cada fase; backup automático antes de migraciones.
- Sin cambios funcionales fuera del actualizador; sin editar artefactos históricos ni informes de validación previos; atribuciones AGPL/upstream preservadas.
- Informe `IMPLEMENTATION_NATIVE_UPDATER_EXTRA.md` con lista de archivos, pruebas ejecutadas y fallos/limitaciones conocidos; NOVA hará auditoría independiente antes de cualquier habilitación.

## 6. Condición de parada

Detenerse y reportar al propietario si se requiere un certificado/llave real, publicación, cambio de visibilidad, acceso a secretos no provisionados o una decisión de producto (por ejemplo, política de firma Linux o handling de agentes sin SHA-256). No improvisar credenciales ni activar actualizaciones automáticas.
