# Spec Delta

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Usar headers canónicos de trazabilidad

El sistema SHALL reconocer `x-id-correlacion`, `x-id-solicitud` y `x-id-traza`
como headers opcionales de trazabilidad y SHALL dejar de usar los nombres HTTP
legacy equivalentes.

#### Scenario: Solicitud con trazabilidad canónica

- **WHEN** una solicitud incluye uno o más headers canónicos de trazabilidad
- **THEN** el sistema SHALL utilizar esos valores para correlación, folio y métricas según corresponda
- **AND** el contrato OpenAPI SHALL documentarlos como opcionales en las seis operaciones

#### Scenario: Headers legacy

- **WHEN** una solicitud incluye únicamente `x-correlation-id`, `x-request-id` o `x-trace-id`
- **THEN** el sistema SHALL NOT tratarlos como headers de trazabilidad del contrato SIEX
- **AND** el sistema SHALL NOT emitir esos nombres legacy en sus respuestas

**Reason**: El contrato SIEX requiere únicamente `token` y `x-id-acceso`; los
headers de trazabilidad no son necesarios para consumir el servicio.

**Migration**: Los consumidores deben continuar enviando sólo los headers de
autenticación requeridos. La correlación, el folio y el diagnóstico se generan
internamente en SIEX.

### Requirement: Propagar correlación y folio con nombres corporativos

El sistema SHALL priorizar `x-id-correlacion`, usar `x-id-solicitud` como
fallback y generar un identificador sintético cuando ambos estén ausentes.

#### Scenario: Correlación recibida

- **WHEN** una solicitud contiene `x-id-correlacion`
- **THEN** el folio de la respuesta y la correlación interna SHALL conservar ese valor
- **AND** la respuesta SHALL incluir `x-id-correlacion` y `x-id-solicitud` con el identificador utilizado

#### Scenario: Solicitud como fallback

- **WHEN** una solicitud no contiene `x-id-correlacion` pero contiene `x-id-solicitud`
- **THEN** el sistema SHALL usar `x-id-solicitud` como correlación y folio
- **AND** la respuesta SHALL incluir ambos headers canónicos con ese valor

#### Scenario: Sin headers de correlación

- **WHEN** una solicitud no contiene `x-id-correlacion` ni `x-id-solicitud`
- **THEN** el sistema SHALL generar un identificador de correlación
- **AND** SHALL usarlo para el folio y los headers de respuesta canónicos

**Reason**: La correlación será interna y no dependerá de headers enviados por
consumidores ni de nombres de transporte retirados.

**Migration**: El servicio generará un identificador por solicitud y lo usará
para logs, métricas, diagnóstico y folio sin emitir headers de trazabilidad.
