# Proposal

## Why

SIEX todavía implementa y documenta `x-id-correlacion`, `x-id-solicitud` y
`x-id-traza`, aunque su contrato de entrada sólo requiere `token` y
`x-id-acceso`. Además, la integración actual de `@gs/logger` no replica
completamente el patrón corporativo de referencia y su configuración HTTP
sanitizada no está conectada al middleware efectivo.

Este cambio alinea la observabilidad de SIEX con `@gs/logger@0.1.1`, prepara
`hpropagate` para futuras llamadas externas y elimina la exposición y
dependencia de headers de trazabilidad no requeridos, sin implementar todavía
la integración con Bitácora.

## What Changes

- Integrar explícitamente `loggerConfig` mediante `WinstonModule` y conservar
  `loggerHttpConfig` como base del logging HTTP corporativo.
- Aplicar una allowlist de logging que excluya credenciales, headers sensibles,
  cuerpos completos, PII y headers de trazabilidad no contractuales.
- Agregar y configurar `hpropagate` de forma general, sin habilitar llamadas a
  Bitácora ni propagar automáticamente `x-correlation-id` o `x-request-id`.
- Generar correlación interna para logs, métricas, diagnóstico y folio sin
  exigirla ni exponerla como header HTTP público.
- **BREAKING:** eliminar de SIEX toda lectura, escritura, documentación y prueba
  de `x-id-correlacion`, `x-id-solicitud` y `x-id-traza`.
- Mantener como únicos headers de autenticación de las operaciones SIEX
  `token` y `x-id-acceso`, con nombres configurables donde aplique.
- Mantener el envelope y los códigos públicos con el prefijo exacto
  `Portal-Divisas-Configuraciones-Siex`.
- Actualizar las especificaciones de contrato HTTP y health/status para quitar
  los requisitos de trazabilidad HTTP.
- Mantener el adaptador de auditoría `fail-closed`; la implementación de
  llamadas a `microservice-dvs-logbook` queda fuera de este cambio y se
  realizará en una modificación independiente.
- Conservar los artefactos archivados como evidencia histórica; sólo se
  actualizarán código, documentación y especificaciones vigentes.

## Capabilities

### New Capabilities

- `siex-corporate-observability`: integración segura de `@gs/logger`,
  correlación interna y configuración general de `hpropagate` para futuras
  llamadas externas, sin exponer credenciales ni cuerpos sensibles.

### Modified Capabilities

- `siex-http-contract`: retirar los headers `x-id-*` del contrato público y
  conservar únicamente la autenticación requerida y el envelope SIEX.
- `health-status-endpoints`: eliminar la correlación mediante headers de las
  operaciones públicas de salud y estatus, manteniendo folios internos y el
  envelope `Portal-Divisas-Configuraciones-Siex`.

## Impact

- **Código:** bootstrap, módulo raíz, correlación, interceptores, métricas,
  logger HTTP, filtros de errores y configuración de ambiente.
- **Dependencias:** `nest-winston` y `hpropagate`, compatibles con NestJS y
  `@gs/logger@0.1.1`.
- **API:** cambio breaking; las peticiones SIEX ya no reconocerán ni emitirán
  los tres headers `x-id-*`.
- **Documentación:** README, OpenAPI/YAML, OpenSpec vigente y pruebas de
  contrato.
- **Seguridad:** se evita registrar tokens, `x-id-acceso`, cuerpos, PII,
  headers arbitrarios y valores sensibles.
- **Fuera de alcance:** llamadas HTTP, autenticación específica, payload,
  idempotencia y persistencia de `microservice-dvs-logbook`.
