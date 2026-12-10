# siex-http-contract Specification

## Purpose

Define the SIEX HTTP contract for corporate authentication, traceability headers, correlation propagation, and consistent API documentation across all restricted-fields operations.

## Requirements

### Requirement: Documentar la seguridad corporativa en todas las operaciones

El contrato OpenAPI SHALL declarar autenticación combinada mediante el token de proxy y `x-id-acceso` en las seis operaciones SIEX, usando los nombres configurados y sus valores únicamente como credenciales de entrada.

#### Scenario: Operaciones protegidas en Swagger

- **WHEN** se genera el documento OpenAPI del controller de campos restringidos
- **THEN** las operaciones GET, PUT y DELETE SHALL incluir simultáneamente los requisitos de seguridad del token de proxy y `x-id-acceso`
- **AND** ninguna operación SHALL documentarse como pública o como alternativa de una sola credencial

#### Scenario: Nombres configurables

- **WHEN** la configuración cambia el nombre del header del token o del acceso corporativo
- **THEN** el documento OpenAPI SHALL reflejar los nombres configurados
- **AND** SHALL NOT incluir valores reales de tokens, accesos o secretos

### Requirement: Correlacionar métricas sin exponer credenciales

El sistema SHALL asociar la correlación interna generada por la solicitud a las
métricas, sin registrar valores de autenticación, headers sensibles ni headers
de trazabilidad retirados.

#### Scenario: Métrica con trazabilidad

- **WHEN** una operación SIEX se procesa con los headers de autenticación requeridos
- **THEN** la métrica SHALL conservar la correlación interna generada por el servicio
- **AND** las propiedades internas SHALL permanecer independientes del contrato HTTP público

#### Scenario: Redacción de seguridad

- **WHEN** se registran solicitudes, respuestas o errores
- **THEN** el sistema SHALL omitir valores de `token`, `x-id-acceso` y cualquier credencial
- **AND** SHALL omitir cuerpos completos, PII innecesaria y headers de trazabilidad retirados
