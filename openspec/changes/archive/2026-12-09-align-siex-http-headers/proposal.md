# Proposal

## Why

Las operaciones SIEX no documentan de forma uniforme en Swagger los headers corporativos requeridos y el servicio aún utiliza nombres legacy para los headers de trazabilidad. Esto genera una discrepancia entre el contrato Portal-Divisas, el runtime, las pruebas y la documentación de integración.

## What Changes

- Declarar en Swagger, para las seis operaciones SIEX, los headers de autenticación `token` y `x-id-acceso` como requisitos combinados.
- Declarar los headers opcionales de trazabilidad `x-id-correlacion`, `x-id-solicitud` y `x-id-traza` en el contrato de las operaciones.
- Sustituir en el runtime los nombres HTTP `x-correlation-id`, `x-request-id` y `x-trace-id` por sus nombres corporativos canónicos.
- Actualizar el contrato Swagger/OpenAPI YAML, incluyendo headers, seguridad por operación y propagación de correlación.
- Actualizar pruebas HTTP, pruebas de paridad y validaciones del documento Swagger con valores sintéticos.
- Actualizar README, documentación de migración y documentación OpenSpec relacionada.
- Mantener los nombres internos de las propiedades de métricas (`correlationId`, `requestId` y `traceId`), porque no forman parte del contrato HTTP.
- **BREAKING**: dejar de aceptar y emitir los nombres legacy de los headers de trazabilidad.

## Capabilities

### New Capabilities

- `siex-http-contract`: contrato HTTP, seguridad Swagger y trazabilidad de las operaciones SIEX.

### Modified Capabilities

- Ninguna.

## Impact

- **Código:** middleware de correlación, interceptores de respuesta y métricas, filtro de excepciones y controller de campos restringidos.
- **API:** seis endpoints SIEX; headers de autenticación documentados como requeridos y headers de trazabilidad renombrados y opcionales.
- **Documentación:** `README.md`, especificación de composición del proxy, contrato `docs/portal-divisas-configuraciones-siex-v1_0.yaml` y artefactos OpenSpec relacionados.
- **Pruebas:** cobertura HTTP, paridad de contrato, metadata/documento Swagger y propagación de headers.
- **Dependencias:** se conserva `express-correlation-id`; se configurará con el nuevo header de correlación sin agregar dependencias.
- **Seguridad:** no se modifican tokens, credenciales, guards corporativos ni valores sensibles; no se registran headers sensibles.
