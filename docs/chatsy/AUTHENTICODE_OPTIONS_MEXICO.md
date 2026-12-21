# CHATSY STUDIO — Opciones reales de Authenticode para desarrolladores en México (MISIÓN 024-A)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha de consulta de fuentes:** **2026-12-21**
- **Estado:** Investigación técnica comparativa. **No** se contrató ningún servicio, **no** se realizó ninguna compra y **no** se generó ningún certificado.
- **Contexto:** Bloqueador **A-02** abierto (`CHATSY STUDIO.exe` v0.3.1 es `NotSigned`). El propietario busca una solución **BBB** (buena, segura y económicamente sostenible) compatible con desarrollo en México, GitHub Actions y distribución portable Windows.

---

## 1. Distinción obligatoria: firma criptográfica vs reputación SmartScreen

| Concepto | Qué es | Cómo se obtiene | ¿Qué ocurre con EV en 2024–2026? |
| --- | --- | --- | --- |
| **Firma Authenticode válida** | Prueba criptográfica emitida por una CA pública de que el ejecutable PE (`.exe/.dll/.node`) no fue alterado y pertenece al titular validado, con timestamp RFC 3161. | Certificado IV/OV/EV/OSS válido + `signtool` / firma remota. | Tanto OV como EV producen firma válida `Get-AuthenticodeSignature = Valid`. |
| **Reputación SmartScreen** | Evaluación dinámica de Microsoft Defender SmartScreen sobre si un archivo/publisher es conocido y confiable. | Volumen de descargas limpias, **consistencia del mismo certificado/publisher**, tiempo, y envíos manuales al [portal de Microsoft Defender Security Intelligence](https://www.microsoft.com/en-us/wdsi/filesubmission). | **Microsoft eliminó el bypass instantáneo de SmartScreen para EV en 2024.** Hoy OV y EV se tratan igual ante SmartScreen; un binario recién firmado puede mostrar advertencia hasta acumular reputación. |

**Consecuencia económica clave:** **NO conviene pagar la prima de EV ($400+/año + HSM/token)** únicamente para evitar advertencias de SmartScreen, porque ese beneficio ya no existe.

---

## 2. Cambio normativo crítico 2026: CA/Browser Forum Ballot CSC-31

- **Efectivo desde:** **1 de marzo de 2026** (Code Signing Baseline Requirements v3.10.0).
- **Validez máxima de certificados públicos de firma de código:** **460 días** (reducida desde ~39 meses / 3 años). Varias CA aplican **458–459 días** de margen.
- **Impacto operativo:** incluso comprando un plan de 2 o 3 años, el certificado deberá **reemitirse periódicamente** cada ~15 meses. Los ejecutables ya publicados **conservan validez** gracias al **timestamp RFC 3161**.

---

## 3. Dato crítico de volumen de firmas en CHATSY STUDIO

Según `SIGNING_AND_KEY_MANAGEMENT.md` §1 (inventario `dist/win-unpacked`, 2026-12-20):

- **1,374 archivos totales** en el build Windows portable.
- **238 binarios PE candidatos:** `109 .exe`, `110 .dll`, `19 .node`.
- `scripts/packaging/win-sign.js` omite binarios `.exe/.dll` de `node_modules` que ya tengan firma upstream válida, y soporta caché de firmas (`CHATSY_WIN_SIGN_CACHE_DIR`).
- **Riesgo de cuota (`MAGNA-06`):** aún **no se ha medido** cuántos de esos 238 PE requieren realmente firma CHATSY en un build limpio. Si son ~150–200 PE, **una sola release podría agotar casi todo un plan de 240 firmas/año** (p. ej. SSL.com eSigner Tier 1). Es obligatorio medir este conteo **antes** de elegir plan/cuota.

---

## 4. Comparativa de opciones vigentes para México (consultado 2026-12-21)

| Opción | Disponibilidad en México | Identidad / requisitos | Costo inicial / recurrente (USD/EUR ref.) | Hardware físico | Timestamping | Integración GitHub Actions | Publisher mostrado | Viabilidad BBB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **1. Azure Artifact Signing** (antes Trusted Signing) | **NO elegible** para Public Trust | Organizaciones solo EE. UU., Canadá, UE, UK, Australia, NZ, Japón, Corea del Sur, Singapur, Suiza, Noruega, Israel. Individuos solo EE. UU./Canadá. *(Región `Mexico Central` no cambia la elegibilidad KYC.)* | Basic **$9.99 USD/mes** (5,000 firmas/mes); Premium **$99.99 USD/mes** (100,000 firmas/mes). Requiere suscripción Azure pagada. | No (nube FIPS 140-3 L3) | Incluido (Microsoft) | Excelente (Entra/OIDC) | Razón social / nombre legal | **Descartada** si la entidad/persona está en México |
| **2. SignPath Foundation (OSS)** | **Sí** (global, sujeto a aprobación discrecional) | Proyecto público **ya publicado** en la forma a firmar; licencia OSI (AGPL-3.0 aplica) **sin dual-licensing comercial** y **sin componentes propietarios**; política pública, roles Authors/Reviewers/Approvers, MFA y aprobación manual por release. | **$0 USD** (suscripción OSS gratuita) | No (nube) | Incluido | Muy buena (integración GitHub nativa con aprobación manual) | **SignPath Foundation** *(no CHATSY STUDIO)* | **Excelente para $0**, pero **bloqueada para la 1.ª release** porque exige proyecto ya liberado y auditoría de binarios de terceros |
| **3. Certum Open Source Code Signing in the Cloud (SimplySign)** | **Sí** (global, venta directa EU) | Verificación de identidad individual/OSS + KYC + proyecto open source público. Confirmar si acepta repositorios con AGPL-3.0 y binarios de terceros. | **€49.00 EUR/año** en tienda oficial `certum.eu` *(precio base de referencia; sin hardware; sin cuota de 240 firmas tipo eSigner; verificar renovación y posibles impuestos/comisiones FX)* | No (SimplySign cloud) | Sí (`http://time.certum.pl` RFC 3161) | Posible vía Windows runner + SimplySignDesktop o CLI HTTPS de terceros con TOTP — **evaluar riesgo de terceros/ToS**; o firma manual/semi-automática en estación del propietario | Nombre del desarrollador / OSS verificado | **#1 BBB de bajo costo con identidad propia** (requiere validar Terms & integración CI segura) |
| **4. SSL.com IV / OV Code Signing + eSigner Cloud** | **Sí** (global; aplica impuestos según perfil de facturación) | KYC individual (IV) u organización (OV). Cumple FIPS/CA/B Forum (tope 458–460 días). | Certificado **$129.00 USD/año** + eSigner Cloud: Tier 1 **$180/año** (240 firmas/año, $20/mes) · Tier 2 **$765/año** (1,200 firmas/año, $85/mes) · Tier 3 **$1,575/año**. Trial 30 días gratis. **Total real: ~$309–$894+ USD/año** según conteo de PE. | No (eSigner cloud HSM) | Sí (RFC 3161 DigiCert/Sectigo/SSL.com) | Excelente (API oficial `CodeSignTool`/GitHub Action oficial SSL.com) | Nombre legal individual u organización | **#1 comercial robusta con CI oficial**, pero cara si el conteo de PE exige Tier 2 |
| **5. SSL.com / Sectigo OV + token físico FIPS (YubiKey)** | **Sí** (envío internacional con costo/aduana) | Igual IV/OV + envío físico de token USB FIPS 140-2 L2 (~$70–$100+ envío/aduana). | Certificado ~$129–$300 USD/año + token $70–$120 único (no renovable cada año). **Sin cuota por firma.** | **Sí (USB token)** | Sí (RFC 3161) | **Difícil** en GitHub-hosted runners; requiere runner self-hosted o firma local en Windows del propietario | Nombre legal | Buena si se acepta **firma local** (no CI nube) para eliminar cuotas por firma |
| **6. DigiCert KeyLocker** | **Sí** (global, enterprise) | Validación OV/EV estricta; 1 firmante y **1,000 firmas/año** por certificado (ampliable en bloques de 1,000). | Cotización enterprise (típicamente >$500–$1,000+ USD/año). | No (cloud HSM) | Sí (RFC 3161 DigiCert) | Excelente (CLI oficial `smctl`/GitHub Action) | Organización verificada | Sobredimensionada para v0.x/v1.0 |
| **7. Certificado EV** | Sí | Validación extendida + HSM/cloud. | **$400+ USD/año** + HSM/cloud | Según proveedor | Sí | Igual que OV | Organización | **No recomendada** (sin ventaja SmartScreen desde 2024) |
| **8. Microsoft Store MSIX** | Sí | Publicar en Store | $19–$99 USD único | No | Store | N/A | Store | **Descartada** (rompe filosofía **ALWAYS PORTABLE**) |
| **9. Autofirmado** | N/A | Sin CA | $0 | No | No confiable | Prohibido en prod | Desconocido | **Prohibida** en `stable` y distribución pública |

> **Nota sobre compatibilidad portable:** Ningún certificado Authenticode (Certum, SSL.com, SignPath, DigiCert) requiere instalador, Registro de Windows, privilegios de administrador ni servicios del sistema. Todos funcionan sobre ejecutables portables `.exe/.dll/.node` extraídos de un ZIP.

---

## 5. Estrategia recomendada BBB para México

1. **Inmediato (antes de gastar un peso):** Medir en un build Windows limpio cuántos de los **238 PE candidatos** realmente carecen de firma upstream válida (y cuántos cambian entre versiones para estimar el hit-rate de `CHATSY_WIN_SIGN_CACHE_DIR`).
2. **Opción recomendada #1 (presupuesto mínimo, $0 a largo plazo si califica):**
   - Evaluar **Certum Open Source Code Signing in the Cloud (SimplySign)** (~**€49/año** ≈ **$52–56 USD/año**, sin token físico, sin cuota de 240 firmas) como puente legal y de identidad verificada para cumplir **G7 / A-02** en la primera publicación oficial **con publisher propio**.
   - **Condición:** confirmar directamente con Certum elegibilidad desde México, compatibilidad con AGPL-3.0 + binarios de terceros de Electron, precio de renovación y si se usará firma local controlada o integración CI revisada (evitar acciones de terceros no auditadas con TOTP seed en repos públicos sin revisión de seguridad).
3. **Opción recomendada #2 (si se desea automatización CI 100% oficial sin riesgo de terceros):**
   - **SSL.com IV/OV + eSigner Cloud**, **solo** si el conteo real de PE con caché encaja en Tier 1 (**$309 USD/año** total aprox.). Si excede 240 firmas/año sin caché, considerar **SSL.com/Sectigo + token físico local** (sin cuota por firma) antes de saltar a Tier 2 ($894/año).
4. **Opción futura #3 ($0 perpetuo post-lanzamiento):**
   - Una vez que el proyecto esté públicamente liberado, solicitar **SignPath Foundation OSS** ($0) si el propietario acepta que el publisher visible sea `SignPath Foundation` y los binarios de terceros pasan la auditoría de SignPath.
5. **Reputación SmartScreen:** Planificar desde el día 1 firmar siempre con el mismo publisher/certificado y enviar cada release pública al portal de [Microsoft Defender Security Intelligence](https://www.microsoft.com/en-us/wdsi/filesubmission) para mitigar falsos positivos y acelerar reputación.

---

## 6. Fuentes oficiales consultadas (2026-12-21)

- Microsoft Learn — *Azure Artifact Signing supported countries & regions*: <https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart> / <https://learn.microsoft.com/en-us/azure/artifact-signing/faq> (confirma exclusión de México para Public Trust).
- Microsoft Learn — *Code signing options for Windows app developers* (SmartScreen, OV vs EV desde 2024): <https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options>.
- Microsoft Defender Security Intelligence — *Submit a file*: <https://www.microsoft.com/en-us/wdsi/filesubmission>.
- SignPath Foundation — *Conditions for Open Source projects*: <https://signpath.org/terms.html>.
- SSL.com — *eSigner Pricing for Code Signing* y *OV/IV Code Signing*: <https://www.ssl.com/guide/esigner-pricing-for-code-signing/> y <https://www.ssl.com/certificates/ov-code-signing/>.
- CA/Browser Forum — *Ballot CSC-31 (Maximum Validity Reduction — 460 días, efectivo 2026-03-01)*: <https://cabforum.org/2025/11/17/ballot-csc-31-maximum-validity-reduction/>.
- DigiCert — *KeyLocker Licensing*: <https://docs.digicert.com/en/digicert-keylocker/overview/licensing.html>.
- Certum Official Store — *Open Source Code Signing in the Cloud (SimplySign)*: <https://shop.certum.eu/open-source-code-signing-on-simplysign-cloud.html>.

*Todos los precios están sujetos a impuestos locales, tipo de cambio, verificación KYC y cambios de tarifa de cada proveedor. Ninguna compra o contratación fue realizada en esta misión.*
