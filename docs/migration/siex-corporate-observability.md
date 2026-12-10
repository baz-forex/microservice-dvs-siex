# Observabilidad corporativa de SIEX

## Frontera AS-IS / TO-BE

### AS-IS

El logger HTTP corporativo recibía la configuración por defecto, que podía
incluir headers, query strings y cuerpos. La correlación pública dependía de
headers `x-id-*` y el logger de NestJS no estaba conectado explícitamente al
pipeline corporativo.

### TO-BE

- NestJS y HTTP usan el pipeline de `@gs/logger@0.1.1`.
- El logger HTTP conserva únicamente método, ruta sin query, estado, duración y
  correlación interna.
- La correlación se genera por solicitud y sólo existe en logs, auditoría,
  diagnóstico y el `folio`; no se publica como header.
- SIEX no expone ni persiste métricas. No se agrega un backend, endpoint,
  dashboard ni exportador de métricas de reemplazo.
- Tokens, `x-id-acceso`, cookies, authorization, llaves, secretos, PII, datos
  financieros, bodies y headers arbitrarios se omiten o redactan antes de
  consola, monitoreo o archivos temporales.
- `AWS_LOG_ENABLED=false` conserva logging local seguro y no compone el módulo
  de monitoreo ni sus timers.

## Retención y redacción

La retención de archivos y monitoreo sigue la configuración corporativa
proporcionada por `AWS_LOG_*` y `TEMP_FILES_PATH`. SIEX no agrega una copia
local ni persiste credenciales. Los fixtures y ejemplos usan valores
sintéticos; no deben contener tokens, llaves, PII o datos financieros reales.

## Propagación futura

`hpropagate` se inicializa con una allowlist explícita de tracing aprobada, sin
crear headers de correlación ni propagarlos en respuestas. No propaga
`token`, `x-id-acceso`, headers `x-id-*`, `x-correlation-id`, `x-request-id` ni
headers arbitrarios.

Esta configuración sólo prepara futuros clientes externos. El adaptador,
autenticación, idempotencia, retries, timeouts y contrato de
`microservice-dvs-logbook` pertenecen a otro cambio; este servicio no agrega
cliente ni endpoint de Bitácora.

## Rollback

Si se detecta una incompatibilidad, el rollback operativo consiste en
restaurar la versión previa del servicio. La decisión debe conservar la
correlación de despliegue y logs sanitizados sin registrar valores sensibles.
