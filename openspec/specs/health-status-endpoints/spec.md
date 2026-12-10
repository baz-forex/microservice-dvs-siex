# health-status-endpoints Specification

## Purpose

Define los endpoints públicos de salud y estatus del microservicio para que las
plataformas de operación puedan comprobar disponibilidad y obtener una respuesta
estable, correlacionable y compatible con Portal-Divisas.

## Requirements

### Requirement: Exponer el endpoint de salud

El sistema SHALL exponer un endpoint HTTP público `GET /health` bajo el prefijo
global y la versión URI configurados, y SHALL responder HTTP 200 cuando el
proceso esté disponible.

#### Scenario: Salud disponible con configuración predeterminada

- **WHEN** un cliente solicita `GET /api/v1/health`
- **THEN** el sistema responde HTTP 200 con `resultado: "Ok"`
- **AND** la respuesta usa el envelope corporativo de Portal-Divisas

#### Scenario: Salud sin autenticación corporativa

- **WHEN** un cliente solicita el endpoint de salud sin `token` ni `x-id-acceso`
- **THEN** el sistema responde la comprobación de salud sin exigir esas
  credenciales

### Requirement: Exponer el endpoint de estatus

El sistema SHALL exponer un endpoint HTTP público `GET /status` bajo el prefijo
global y la versión URI configurados, y SHALL responder HTTP 200 con un resultado
JSON vacío cuando el proceso esté disponible.

#### Scenario: Estatus disponible con configuración predeterminada

- **WHEN** un cliente solicita `GET /api/v1/status`
- **THEN** el sistema responde HTTP 200 con `resultado: {}`
- **AND** la respuesta usa el envelope corporativo de Portal-Divisas

#### Scenario: Estatus sin autenticación corporativa

- **WHEN** un cliente solicita el endpoint de estatus sin `token` ni
  `x-id-acceso`
- **THEN** el sistema responde el estatus sin exigir esas credenciales

### Requirement: Mantener el envelope y la trazabilidad corporativa

Las respuestas JSON exitosas de `health` y `status` SHALL incluir `mensaje`,
`folio` y `resultado`, SHALL omitir `codigo`, y SHALL usar el prefijo
`Portal-Divisas-Configuraciones-Siex` para cualquier código corporativo no
exitoso.

#### Scenario: Correlación recibida

- **WHEN** una solicitud incluye `x-id-correlacion`
- **THEN** el `folio`, `x-id-correlacion` y `x-id-solicitud` de la respuesta
  conservan ese identificador

#### Scenario: Solicitud como fallback

- **WHEN** una solicitud no incluye `x-id-correlacion` pero incluye
  `x-id-solicitud`
- **THEN** el sistema usa `x-id-solicitud` como `folio` y como ambos headers de
  correlación de respuesta

#### Scenario: Sin correlación recibida

- **WHEN** una solicitud no incluye `x-id-correlacion` ni `x-id-solicitud`
- **THEN** el sistema genera un `folio` no vacío y lo propaga en ambos headers
  corporativos de correlación

### Requirement: Documentar los endpoints en OpenAPI

El documento OpenAPI SHALL incluir `health` y `status` con sus respuestas 200,
resultados esperados y sin requisitos de seguridad corporativa obligatorios.

#### Scenario: Operaciones documentadas

- **WHEN** se genera el documento OpenAPI del microservicio
- **THEN** contiene las operaciones GET versionadas de `health` y `status`
- **AND** documenta sus envelopes de respuesta
- **AND** no declara `token` ni `x-id-acceso` como requisitos de seguridad para
  esas operaciones
