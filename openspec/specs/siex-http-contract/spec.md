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

### Requirement: Usar headers canónicos de trazabilidad

El sistema SHALL reconocer `x-id-correlacion`, `x-id-solicitud` y `x-id-traza` como headers opcionales de trazabilidad y SHALL dejar de usar los nombres HTTP legacy equivalentes.

#### Scenario: Solicitud con trazabilidad canónica

- **WHEN** una solicitud incluye uno o más headers canónicos de trazabilidad
- **THEN** el sistema SHALL utilizar esos valores para correlación, folio y métricas según corresponda
- **AND** el contrato OpenAPI SHALL documentarlos como opcionales en las seis operaciones

#### Scenario: Headers legacy

- **WHEN** una solicitud incluye únicamente `x-correlation-id`, `x-request-id` o `x-trace-id`
- **THEN** el sistema SHALL NOT tratarlos como headers de trazabilidad del contrato SIEX
- **AND** el sistema SHALL NOT emitir esos nombres legacy en sus respuestas

### Requirement: Propagar correlación y folio con nombres corporativos

El sistema SHALL priorizar `x-id-correlacion`, usar `x-id-solicitud` como fallback y generar un identificador sintético cuando ambos estén ausentes.

#### Scenario: Correlación recibida

- **WHEN** una solicitud contiene `x-id-correlacion`
- **THEN** el folio de la respuesta y la correlación interna SHALL conservar ese valor
- **AND** la respuesta SHALL incluir `x-id-correlacion` y `x-id-solicitud` con el identificador utilizado

#### Scenario: Solicitud como fallback

- **WHEN** una solicitud no contiene `x-id-correlacion` pero contiene `x-id-solicitud`
- **THEN** el sistema SHALL usar el valor de `x-id-solicitud` como correlación y folio
- **AND** la respuesta SHALL incluir ambos headers canónicos con ese valor

#### Scenario: Sin headers de correlación

- **WHEN** una solicitud no contiene `x-id-correlacion` ni `x-id-solicitud`
- **THEN** el sistema SHALL generar un identificador de correlación
- **AND** SHALL usarlo para el folio y los headers de respuesta canónicos

### Requirement: Correlacionar métricas sin exponer credenciales

El sistema SHALL asociar `x-id-solicitud`, `x-id-correlacion` y `x-id-traza` a las métricas cuando estén presentes, sin registrar valores de autenticación ni headers sensibles.

#### Scenario: Métrica con trazabilidad

- **WHEN** una operación de modificación recibe headers canónicos de trazabilidad
- **THEN** la métrica SHALL conservar la correlación disponible para diagnóstico
- **AND** los nombres internos de las propiedades de métricas SHALL permanecer independientes de los nombres HTTP

#### Scenario: Redacción de seguridad

- **WHEN** se registran solicitudes, respuestas o errores
- **THEN** el sistema SHALL omitir valores de `token`, `x-id-acceso` y cualquier credencial
- **AND** SHALL omitir cuerpos completos o PII innecesaria
