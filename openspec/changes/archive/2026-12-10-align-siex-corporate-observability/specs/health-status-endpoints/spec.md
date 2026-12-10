# Spec Delta

## MODIFIED Requirements

### Requirement: Mantener el envelope y la trazabilidad corporativa

Las respuestas JSON exitosas de `health` y `status` SHALL incluir `mensaje`,
`folio` y `resultado`, SHALL omitir `codigo`, y SHALL usar el prefijo
`Portal-Divisas-Configuraciones-Siex` para cualquier código corporativo no
exitoso. La correlación SHALL ser interna y no SHALL exponerse como header HTTP.

#### Scenario: Correlación recibida

- **WHEN** una solicitud válida a `health` o `status` contiene cualquier header de trazabilidad
- **THEN** el sistema no utiliza esos headers y genera un identificador interno para el folio
- **AND** la respuesta mantiene el envelope de Portal-Divisas sin headers de trazabilidad

#### Scenario: Solicitud como fallback

- **WHEN** una solicitud válida no incluye headers de correlación o tracing
- **THEN** el sistema genera un identificador interno para el folio
- **AND** no exige ni emite headers públicos de correlación

#### Scenario: Sin correlación recibida

- **WHEN** una solicitud válida a `health` o `status` se procesa sin contexto externo
- **THEN** el sistema genera un folio interno no vacío
- **AND** no agrega headers públicos de correlación a la respuesta
