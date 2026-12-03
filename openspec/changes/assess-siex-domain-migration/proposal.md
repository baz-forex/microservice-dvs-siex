# Proposal

## Why

El dominio SIEX del monolito `api-portal-divisas` tiene una superficie funcional acotada, pero su contrato HTTP, persistencia, auditoría síncrona y seguridad legacy no están reconciliados en un assessment específico para migrarlo. Antes de implementar en `microservice-dvs-siex` se necesita un baseline basado en Java, OpenAPI, Bruno, pruebas, configuración y metadatos locales de MongoDB, sin convertir hipótesis en decisiones ni modificar el runtime.

## What Changes

- Documentar el alcance funcional AS-IS de `api/siex/configuraciones`, sus clases, reglas, modelos, DTOs, servicios, DAO y pruebas.
- Reconciliar los seis endpoints SIEX con Java, OpenAPI y Bruno: rutas, casing, métodos, payloads, envelope `Portal-Divisas`, validaciones y estados HTTP.
- Inventariar `SIEX.catCamposRestringidos`, consultas, proyecciones, actualizaciones atómicas, tipos BSON, índices observados, consistencia, concurrencia e idempotencia.
- Mapear la dependencia síncrona hacia `BitacoraServiceImpl`, consumidores conocidos, ownership, ACL requerida y ausencia de eventos, colas o integraciones externas propias de SIEX.
- Documentar la seguridad efectiva heredada: Spring Security, JWT RS256, roles por ruta, headers técnicos, IP/User-Agent, 401/403, CORS, CSRF, logs y gaps, sin inferir IdP, issuer, audience, JWKS, scopes o revocación.
- Proponer un bounded context SIEX especializado, una primera iteración de migración Strangler Fig, coexistencia Java/NestJS, cutover, rollback, gates y criterios de aceptación.
- Mantener fuera de alcance código de producto, datos, backfill, cambios de esquema/índices/validadores, cambios de seguridad runtime y cualquier cutover no aprobado.

## Capabilities

### New Capabilities

- `siex-restricted-fields`: administración, consulta y descarga compatible de campos restringidos SIEX, con ownership de `SIEX.catCamposRestringidos`, auditoría mediante ACL y seguridad corporativa preservada.

### Modified Capabilities

- Ninguna.

## Impact

- **Fuente AS-IS:** `/Users/phinder2024/Devs/BAZ/backend/divisas/api-portal-divisas`, principalmente `src/main/java/com/baz/divisas/api/siex`, seguridad transversal, configuración SIEX, OpenAPI, Bruno, pruebas y `docs/migration/domain-extraction-sequence.md`.
- **Destino autorizado:** `/Users/phinder2024/Devs/BAZ/backend/divisas/microservice-dvs-siex`; actualmente es una plantilla NestJS sin módulo SIEX funcional.
- **Referencia estructural:** `/Users/phinder2024/Devs/BAZ/backend/TDM_COINPRO/microservice-tdm-superviser`, especialmente DDD/hexagonal, guards corporativos, puertos, mappers, persistencia explícita y pruebas de contrato.
- **Dependencia funcional:** `BitacoraServiceImpl` para registrar altas/bajas; su contrato, disponibilidad, timeout y política audit-required/no crítica requieren aprobación antes del cutover.
- **Seguridad y operación:** conservar el envelope `ResponseApi`, códigos `Portal-Divisas`, correlación, redacción y autenticación/autorización equivalente; no copiar supuestos no demostrados del IdP.
- **Evidencia de datos:** la consulta local de solo lectura observó 3 documentos en `SIEX.catCamposRestringidos` y el índice `_id_`; los valores de negocio no se reproducen en artefactos para evitar exposición innecesaria.
