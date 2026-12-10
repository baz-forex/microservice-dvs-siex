# siex-corporate-observability Specification

## Purpose

Define observabilidad corporativa segura para SIEX, con correlación interna,
logging estructurado y propagación preparada para futuras integraciones
externas sin exponer credenciales, PII ni headers fuera del contrato.

## Requirements

### Requirement: Correlación interna no contractual

El sistema SHALL generar o mantener un identificador interno por solicitud para
logs, métricas, diagnóstico y folios, sin exigirlo ni publicarlo como header HTTP.

#### Scenario: Solicitud sin headers de trazabilidad

- **WHEN** un cliente envía una solicitud válida usando únicamente los headers de autenticación requeridos
- **THEN** el sistema genera un identificador interno para el ciclo de la solicitud
- **AND** lo utiliza de forma consistente en logs, métricas, diagnóstico y folio
- **AND** no exige ni emite headers públicos de trazabilidad

#### Scenario: Identificador inválido o no disponible

- **WHEN** el contexto interno no puede obtener un identificador válido
- **THEN** el sistema genera un identificador sintético seguro
- **AND** no expone el detalle interno ni interrumpe la respuesta por esa causa

### Requirement: Logging corporativo seguro

El sistema SHALL producir logs corporativos estructurados con metadata operativa
mínima y SHALL excluir secretos, credenciales, PII y cuerpos completos.

#### Scenario: Registro de solicitud HTTP

- **WHEN** termina una solicitud HTTP
- **THEN** el log conserva método, ruta, estado, duración y correlación interna
- **AND** no registra bodies completos, query sensible ni headers completos

#### Scenario: Header o dato sensible

- **WHEN** una solicitud o respuesta contiene token, `x-id-acceso`, cookie,
  llave, secreto, PII o información financiera
- **THEN** el valor se omite o redacta antes de generar el log
- **AND** el valor original no se persiste en archivos temporales, consola ni monitoreo

### Requirement: Propagación futura controlada

El sistema SHALL dejar preparada una capacidad general de propagación para
futuras llamadas externas, sin ejecutar llamadas a Bitácora en este cambio.

#### Scenario: Inicialización del contexto de propagación

- **WHEN** inicia la aplicación
- **THEN** se configura el contexto de propagación para futuras integraciones
- **AND** la inicialización no realiza solicitudes externas ni modifica datos

#### Scenario: Header fuera de la allowlist

- **WHEN** una futura llamada externa se ejecute con headers de entrada no autorizados
- **THEN** esos headers no se propagan automáticamente
- **AND** las credenciales sólo se agregan mediante el adaptador explícito de la futura integración

#### Scenario: Headers de trazabilidad retirados

- **WHEN** se prepara el contexto de propagación
- **THEN** no se incluyen `x-id-correlacion`, `x-id-solicitud` ni `x-id-traza`
- **AND** tampoco se incluyen automáticamente `x-correlation-id` ni `x-request-id`

### Requirement: Monitoreo configurable sin exposición de secretos

El sistema SHALL habilitar o deshabilitar el monitoreo corporativo mediante
configuración validada sin registrar valores sensibles de ambiente.

#### Scenario: Monitoreo deshabilitado

- **WHEN** el monitoreo corporativo está explícitamente deshabilitado
- **THEN** la aplicación no inicia el ciclo de envío de logs
- **AND** continúa funcionando con logging local seguro

#### Scenario: Configuración inválida de monitoreo

- **WHEN** el monitoreo está habilitado y falta una variable obligatoria o el
  directorio temporal no es escribible
- **THEN** el proceso rechaza la configuración antes de atender solicitudes
- **AND** el error sólo identifica nombres de variables, nunca sus valores
