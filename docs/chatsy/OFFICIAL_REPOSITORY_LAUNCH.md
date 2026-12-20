# CHATSY STUDIO — Informe de lanzamiento del repositorio oficial (MISIÓN 017)

**Responsable:** NOVA · **Coordinación:** CHATSY · **Ingeniería:** EXTRA · **Auditor:** DIESEL
**Fecha:** 2026-12-20
**Repositorio oficial:** <https://github.com/doc-haz/chatsy-studio>
**Commit de referencia v0.3.1:** `b5393e94f113d7643b8a83b161b0a46783b868a8`

> **Estado del documento:** versión inicial creada antes de la ejecución remota. La sección de
> evidencia remota se completa tras el push y la creación del borrador de release (ver actualización
> posterior en el mismo documento).

## TL;DR

- Se prepara la renovación integral del repositorio oficial de CHATSY STUDIO reutilizando el trabajo
  de las misiones 013-A/013-B/013/013-C/015-B y el commit v0.3.1 `b5393e94f1`.
- El remoto actual `main` (`21dd300f`) es ancestro de `b5393e94f1`: el procedimiento es
  **fast-forward**, sin force-push ni reescritura de historial.
- Se usa un **worktree aislado** (`mission017-worktree`) para no tocar la rama de trabajo de EXTRA
  (MISIÓN 016).
- Antes del push: Actions se deshabilita en el repositorio, se verifica la cuarentena de 25
  workflows, se sanean rutas locales privadas en documentación y se confirma ausencia de secretos.
- La release v0.3.1 se prepara como **borrador pre-release** (no publicada, sin tag), sujeta a
  gates legales/físicos.

## 1. Preflight verificado

| Verificación | Resultado |
|---|---|
| Worktree aislado | Creado desde `b5393e94f1` en rama dedicada; sin tocar `chatsy-development` ni MISIÓN 016 |
| Ancestro remoto | `21dd300ffb8b0ca9f59508b92a41bebb2a41225d` (`origin/main`) es ancestro de `b5393e94f1`; fast-forward posible |
| Commit v0.3.1 | `b5393e94f113d7643b8a83b161b0a46783b868a8` verificado (63 archivos) |
| Cuarentena de workflows | 25/25 hashes SHA-256 coinciden con `DISABLED_WORKFLOWS_INVENTORY.md`; solo 4 workflows CHATSY en `.github/workflows/` |
| Escaneo de secretos | Sin credenciales, tokens ni claves privadas reales en archivos versionados (solo fixtures/placeholders de pruebas) |
| Rutas privadas | Saneadas rutas locales de usuario en 23 documentos versionados (`C:\Users\doc_haz`, `C:\Azuara`, `CHATSY_AUDITS`) antes del push |
| Artefacto v0.3.1 | Tamaño/hashes coinciden con `RELEASE_V031.md`; verificado antes de adjuntar al borrador |
| Respaldo pre-push | `git bundle` local creado antes de operaciones remotas |
| Atribución y licencias | `LICENSE`, `LICENSES.md`, `THIRD_PARTY_NOTICES.md` y atribución Cherry Studio 2.2.8 preservados; AGPL-3.0-or-later |

## 2. Renovación de presentación del repositorio

- README principal y README es-MX actualizados a v0.3.1 pre-release candidate, con evidencia real,
  límites explícitos (unsigned, updater deshabilitado, Linux pendiente C-01, Android proyecto
  separado pendiente de desarrollo) y enlaces oficiales.
- Banner, logotipo, social preview y cinco capturas reales existentes en `docs/assets/`; se
  publican con el repositorio. La carga manual en GitHub del Social preview y avatar queda pendiente
  del propietario (no expuesta por la API usada).
- FEATURES, PROVIDERS, ROADMAP, QUICKSTART (EN/es-MX), SECURITY (EN/es-MX), PRIVACY (es/en),
  CONTRIBUTING (EN/zh), LICENSES, CHANGELOG, guías Windows/Linux (EN/es-MX), plantillas de issues/PR
  y política upstream actualizadas o verificadas.
- Se retiró la plantilla heredada `.github/ISSUE_TEMPLATE/3_others.yml` con enlaces CherryHQ/cherryai.com.
- Descripción, homepage y topics del repositorio se actualizan a CHATSY STUDIO; homepage deja de
  apuntar a cherryai.com. La relación de fork con `CherryHQ/cherry-studio` se conserva como
  atribución histórica/legal (GitHub no permite desvincularla por API sin recrear el repositorio).

## 3. Estado remoto y publicación del código

> **Evidencia remota pendiente de completar tras ejecución** (hash de `main` remoto, estado de
> Actions, verificación de README/imágenes/tags/releases).

## 4. Release preliminar v0.3.1 (borrador)

> **Evidencia del borrador pendiente de completar tras creación** (ID/URL, assets adjuntos,
> verificación de que permanece `draft: true` y sin tag remoto).

## 5. Checklist de publicación

> **Pendiente de marcar con evidencia real al cierre de la misión.**

## 6. Matriz de decisiones pendientes del propietario

> **Pendiente de completar con el estado de MISSION 017 y las decisiones de v0.3.2.**
> Ver el detalle operativo del updater productivo en
> [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md).

## 7. Documentos relacionados

- [RELEASE_V031.md](RELEASE_V031.md) · [RELEASE_V031_PRELIMINARY_NOTES.md](RELEASE_V031_PRELIMINARY_NOTES.md)
- [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md)
- [FIRST_PUSH_CHECKLIST.md](FIRST_PUSH_CHECKLIST.md) · [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md)
- [DISABLED_WORKFLOWS_INVENTORY.md](DISABLED_WORKFLOWS_INVENTORY.md)
- [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md) · [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md)
- [REPOSITORY_RELEASE_READINESS.md](REPOSITORY_RELEASE_READINESS.md)
