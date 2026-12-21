# CHATSY STUDIO — Gate de primera publicación pública (G7, MISIÓN 019-A)

**Estado:** gate obligatorio e innegociable. **No** activa el updater, **no** genera claves, **no**
publica, **no** modifica workflows y **no** declara PASS. Idioma: español de México.

> **CHATSY STUDIO NO PUBLICARÁ SU PRIMERA BUILD OFICIAL HASTA QUE EL NATIVE UPDATER PRODUCTIVO ESTÉ
> IMPLEMENTADO, ACTIVADO DE MANERA SEGURA, AUDITADO Y VALIDADO EXTREMO A EXTREMO.** La primera
> release pública deberá poder detectar, descargar, verificar e instalar actualizaciones oficiales
> conservando los datos portables.

Este documento incorpora y endurece el gate **G7** de
[DIESEL_IMPLEMENTATION_GATES.md](DIESEL_IMPLEMENTATION_GATES.md) y se apoya en
[NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md),
[NATIVE_UPDATER_IMPLEMENTATION.md](NATIVE_UPDATER_IMPLEMENTATION.md),
[NATIVE_UPDATER_VALIDATION.md](NATIVE_UPDATER_VALIDATION.md),
[PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md) y
[SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md).

## 1. Estado actual (sin cambios en MISIÓN 019-A)

- Updater implementado en v0.3.0/v0.3.1 y **deshabilitado**: `CHATSY_APP_UPDATES_ENABLED=false` y
  `PINNED_RELEASE_PUBLIC_KEYS` vacío.
- Sin claves de producción, sin feed público, sin certificado Authenticode y sin release público;
  v0.3.1 existe solo como borrador de pre-release.
- Validación previa: Windows x64, backup v2, rollback, anti-replay y helper reautenticado
  (190/190 pruebas dirigidas y 51/51 aserciones dinámicas aisladas según v0.3.1); Linux y validación
  física/segunda PC siguen pendientes.
- MISIÓN 020 no cambió el updater; su higiene de release (M-03) y cualquier activación quedan
  pendientes de auditoría independiente.
- **G7: NO SATISFECHO. NO HAY AUTORIZACIÓN DE PUBLICACIÓN.**

## 2. Condiciones del gate G7

| ID | Requisito | Evidencia exigida | Estado |
|---|---|---|---|
| G7-U01 | Activación segura del updater productivo (sin variables de entorno ni atajos de prueba; kill switch y opt-in) | Build firmada, configuración productiva, prueba de no activación por defecto | NO SATISFECHO |
| G7-U02 | Claves Ed25519 de producción con gestión y recuperación (generación fuera del repo, custodia offline, IDs, rotación y revocación; claves públicas fijadas) | Acta de custodia, IDs, procedimiento de rotación/revocación, prueba de firma/verificación | NO SATISFECHO |
| G7-U03 | Validación extremo a extremo con **dos builds candidatas consecutivas** | Actualización base autorizada→candidata 1 y candidata 1→candidata 2 desde el feed real, con reinicio, verificación de versión y `chatsy-data/` intacto | NO SATISFECHO |
| G7-U04 | Seguridad y recuperación: manifiestos/descriptor firmados, protección contra replay/downgrade, pérdida de red/energía, disco lleno, archivos bloqueados, rutas largas/Unicode, symlinks/reparse, rollback y cuarentena | Pruebas reproducibles por fase, logs saneados, integridad de datos | NO SATISFECHO |
| G7-U05 | Auditoría independiente del updater sobre la candidata congelada; CRITICAL/HIGH cerrados | Informe DIESEL firmado, hallazgos y correcciones verificadas | NO SATISFECHO |
| G7-U06 | Distribución y firma: Authenticode Windows (A-02), decisión de firma Linux (C-01), canales oficiales, SHA-256/512, notas/licenses, sin secretos ni datos de usuario | Artefactos congelados, firmas/checksums, verificación `Get-AuthenticodeSignature` | NO SATISFECHO |
| G7-U07 | Aprobación final del propietario tras G6 sobre el mismo commit; decisión de canal Stable/Beta/Dev y plan de reversión | Autorización explícita, commit congelado, plan de comunicación y rollback | NO SATISFECHO |

## 3. Requisitos técnicos obligatorios de la primera release

1. **Ed25519** para descriptor y manifiesto; claves públicas fijadas en el binario; verificación
   estricta antes de aplicar.
2. **Gestión y recuperación de claves:** custodia offline, separación de funciones, IDs, rotación con
   solapamiento controlado, revocación y procedimiento ante pérdida/compromiso. Sin claves en el
   repositorio, CI, logs ni documentación pública.
3. **Authenticode (Windows):** certificado/HSM, firma del ejecutable y artefactos; verificación
   `Valid`; alternativa documentada solo si el propietario la aprueba y no debilita el gate.
4. **Canales oficiales:** Dev/Beta/RC/Stable; feed HTTPS público sin tokens privados; manifiesto
   firmado por canal; sin publicación automática al hacer push.
5. **Manifiestos firmados:** versión, canal, artefactos, hashes, requisitos y mínimo aceptable;
   validación de compatibilidad y de no-downgrade.
6. **Protección contra replay:** estado monotónico durable, anti-replay y rechazo de reintentos
   repetidos; sin confiar solo en la red.
7. **Rollback y recuperación ante interrupciones:** transacción/journal, backup completo v2,
   cuarentena `recovery/`, health check prearranque y restauración verificada en cada fase.
8. **Dos builds candidatas consecutivas:** validar la ruta de actualización completa con dos
   candidatas antes de publicar la primera build oficial.
9. **Actualización sin administrador:** modo portable, sin Registro, sin privilegios elevados y sin
   instalación silenciosa.
10. **Conservación de `chatsy-data/`:** datos, credenciales, Vault y preferencias sobreviven a la
    actualización, al rollback y al cambio de letra de unidad.
11. **Compatibilidad Vault/TDA:** si MISIÓN 020 se integra, su auditoría independiente y G6 deben
    estar cerrados; la actualización no debe corromper el Vault, las credenciales ni las
    autorizaciones de dispositivo, y el auto-unlock no sustituye las verificaciones del updater.
12. **Higiene de release (M-03):** sin secretos, rutas privadas, perfiles de desarrollo ni datos
    reales en artefactos, checksums, notas o ZIP portable; los históricos v0.3.1 no se reescriben.

## 4. Secuencia de habilitación (futura, no ejecutada aquí)

1. Cerrar G0–G6 sobre una candidata congelada (incluye 022/023 solo si el alcance de la release los
   incluye; si no, quedan fuera con sus banderas apagadas).
2. Provisionar claves Ed25519 y Authenticode con custodia aprobada; fijar claves públicas.
3. Publicar un feed controlado y firmar manifiestos de canal.
4. Ejecutar la validación extremo a extremo con dos builds candidatas consecutivas, en Windows x64 y
   Linux x64 si aplica, con validación física/segunda PC/VM limpia.
5. Auditoría independiente del updater y del candidato; cerrar CRITICAL/HIGH.
6. Firmar artefactos, generar checksums y notas; verificar sin secretos.
7. Aprobación explícita del propietario; recién entonces publicar la primera build oficial.

## 5. Bloqueadores actuales

- Updater deshabilitado y sin claves de producción.
- Sin feed público ni manifiestos firmados de producción.
- Authenticode (A-02) y decisión de firma Linux (C-01) pendientes.
- Validación física/segunda PC/VM limpia pendiente.
- Auditoría independiente del updater y de MISIÓN 020 pendiente.
- GitHub Actions deshabilitado y publicación sin autorización.
- G0–G6 no cerrados; decisiones OD-01..OD-08 pendientes.

## 6. Prohibiciones durante MISIÓN 019-A

No se generan claves productivas, no se activa `CHATSY_APP_UPDATES_ENABLED`, no se fijan claves
públicas, no se crea feed, no se firma nada, no se activan workflows, no se publica release y no se
declara PASS de ninguna prueba no ejecutada. G7 permanece **obligatorio e innegociable**.
