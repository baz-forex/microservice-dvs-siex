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

