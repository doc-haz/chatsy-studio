# CHATSY STUDIO — Coordinación de desarrollo paralelo (MISIÓN 019-C)

**Responsable:** NOVA. **Idioma:** español de México.
**Estado:** coordinación documental. Preserva la OLA 0 y no inicia implementación funcional. MISIÓN
020 permanece BLOCKED y no se integra.

## 1. Preservación y base

- OLA 0 congelada en `4c2f16712bcf5c64d0e6f0e352da73c0c60d9df6` (contratos, pruebas y documentos de
  MISIÓN 019-B).
- Informe de 019-B en `f39a6fda70`.
- Este trabajo parte de `f39a6fda70372992967233acbd089b5f22d5026d` (rama
  `mission019b-wave-zero`).
- No se modifican ramas/worktrees de DIESEL o EXTRA; no hay push ni release.

## 2. Responsabilidades

| Agente | Rol |
|---|---|
| EXTRA | MISIÓN 022 — LOCAL AI universal (desacoplamiento, wizard, auth, red, timeouts, migración, capacidades, endpoints) y continuación de MISIÓN 020-B |
| NOVA | MISIÓN 023 — CHATSY TASTE ENGINE (aprendizaje, Registry, procedencia, portabilidad, clínica protegida) y coordinación de contratos |
| DIESEL | Auditoría independiente de las propuestas de seguridad (SEC-01..SEC-05) y de los candidatos |
| MAGNA | Arquitectura de infraestructura de distribución de costo cero ($0 MXN) compatible con G7 |

## 3. Reglas de convivencia

1. Un solo escritor por archivo compartido (matriz de propiedad de MISIÓN 019-A).
2. Contratos de la OLA 0 congelados; cambios solo por revisión cruzada y versión aditiva.
3. Archivos de MISIÓN 020 congelados; **no** se integra mientras esté BLOCKED.
4. Archivos transversales (`main.ts`, `settingsMenu.ts`, i18n, `package.json`, registro IPC,
   `_journal.json`) los aplica un integrador único por ola.
5. Sin banderas activadas, sin claves productivas, sin servicios de pago, sin workflows y sin
   publicación.
6. Cada commit pequeño, reversible y con pruebas o declaración explícita de ausencia de pruebas.

## 4. Qué puede comenzar y qué permanece bloqueado

| Actividad | Estado |
|---|---|
| Consolidación documental de decisiones y paquetes 022/023 | **PUEDE COMENZAR / EN CURSO** |
| Auditoría independiente DIESEL de las propuestas de seguridad | **PUEDE COMENZAR** |
| Arquitectura de infraestructura a costo cero (MAGNA) | **PUEDE COMENZAR** |
| MISIÓN 020-B (EXTRA) | **PUEDE CONTINUAR**, sin integrar 020 a 019/022/023 |
| Implementación funcional LOCAL AI (022) | **BLOQUEADA** hasta confirmar G0/G1 y autorización expresa |
| Implementación funcional TASTE (023) | **BLOQUEADA** hasta G0/G1 y, para fases 3/5/6, G2/G4/cripto/clínica |
| Integración de MISIÓN 020 | **BLOQUEADA** mientras esté BLOCKED |
| Clínica P2 y sync cloud | **DESHABILITADAS** por bandera y gates |
| Native Updater, push, release | **PROHIBIDOS**; G7 obligatorio |

## 5. Orden de integración previsto

1. Confirmación formal de `G0`/`G1` y autorización.
2. 022 en sus archivos propios (A/B/D en paralelo interno) → `G1` → `G2` → `G3`.
3. 023 Fase 1/2 tras G0/G1; integración tras `G2` → `G4` → `G5`.
4. `G6`/`G7` antes de cualquier publicación. La primera publicación sigue sin autorización.

## 6. Distribución a costo cero y G7

- Principios: gratuito, no comercial, sin suscripciones, sin infraestructura obligatoria de pago y
  sin certificados Authenticode comerciales; presupuesto **$0 MXN**.
- `G7` se preserva. MAGNA debe proponer una ruta a costo cero para `G7-U06` (manifiestos Ed25519,
  checksums, artefactos reproducibles y aviso explícito de SmartScreen) que el propietario apruebe;
  la condición queda abierta y no debilita G7.
- No se generan claves productivas ni se activa el updater en esta misión.

## 7. Registro

Los commits locales y hashes SHA-256 de los entregables se registran en
[MISSION_019C_REPORT.md](MISSION_019C_REPORT.md). Cualquier cambio de contrato compartido requiere
revisión explícita EXTRA/NOVA/DIESEL antes de implementarse.
