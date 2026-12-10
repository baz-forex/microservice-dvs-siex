# Design

## Context

SIEX ya depende de `@gs/logger@0.1.1`, `express-winston` y
`express-correlation-id`, pero no conecta explícitamente `loggerConfig` con el
logger de NestJS. También existe una sanitización local que no se entrega al
middleware HTTP efectivo. El runtime actual centraliza correlación mediante
los headers `x-id-*`, que dejarán de formar parte del contrato público.

El repositorio de referencia utiliza `WinstonModule.createLogger(loggerConfig)`,
`loggerHttpConfig`, `MonitoringModule`, `express-correlation-id` y
`hpropagate`. El paquete corporativo registra headers y cuerpos por defecto,
por lo que SIEX necesita una frontera local de allowlist y redacción.

## Goals / Non-Goals

**Goals:**

- Conectar logs de NestJS y logs HTTP con el formato corporativo sin duplicar
  formatos locales.
- Generar correlación interna para folio, logs, métricas y diagnóstico sin
  requerir ni emitir headers públicos de trazabilidad.
- Inicializar `hpropagate` para futuras integraciones con una allowlist
  explícita, sin propagar automáticamente headers retirados o credenciales.
- Garantizar que el logger HTTP no registre bodies, PII, secretos, tokens ni
  headers completos.
- Mantener el envelope y códigos públicos
  `Portal-Divisas-Configuraciones-Siex`.
- Mantener el monitoreo condicional y la validación segura de ambiente.

**Non-Goals:**

- No implementar el cliente ni las llamadas a `microservice-dvs-logbook`.
- No modificar el contrato, runtime ni documentación de Bitácora.
- No agregar `x-id-consumidor`, credenciales de Bitácora o políticas de
  idempotencia en SIEX en este cambio.
- No propagar `x-correlation-id` ni `x-request-id` automáticamente.
- No agregar OpenTelemetry, spans ni un backend de métricas.
- No modificar envelopes de otros bounded contexts.

## Decisions

### Integración explícita del logger corporativo

`main.ts` deberá pasar `WinstonModule.createLogger(loggerConfig)` a
`NestFactory.create`. `loggerHttpConfig` seguirá siendo la configuración base
del middleware `express-winston`. El formato, transports y nombres corporativos
seguirán siendo responsabilidad de `@gs/logger`.

`nest-winston` se agregará con una versión compatible con el NestJS fijado en
SIEX. La carga dinámica existente de `@gs/logger` y la composición condicional
de `MonitoringModule` se conservarán para evitar inicializar temporizadores de
monitoreo cuando el feature flag esté deshabilitado.

**Alternativa descartada:** usar solamente `express-winston`; no cubre logs de
NestJS ni mensajes emitidos por servicios mediante el logger de Nest.

### Frontera de logging sanitizada

Se creará una configuración derivada de `loggerHttpConfig` que:

- limite request metadata a método, ruta y versión HTTP;
- limite response metadata a status y duración;
- elimine request/response bodies y query strings sensibles;
- redacte `token`, `x-id-acceso`, cookies, authorization, llaves, secretos,
  PII y headers no permitidos;
- conserve únicamente la correlación interna como metadata operacional.

La configuración corporativa no se editará ni se duplicará. La sanitización se
aplicará antes de registrar el middleware HTTP.

**Alternativa descartada:** usar directamente `loggerHttpConfig`; su
implementación instalada incluye headers, query, body y body de respuesta.

### Correlación interna

`express-correlation-id` se conservará únicamente como contexto interno del
ciclo de la solicitud. El middleware generará un identificador cuando no haya
contexto válido, y los interceptores de respuesta, errores y métricas
consultarán el contexto interno en vez de leer `x-id-*`.

No se establecerán headers de correlación en las respuestas públicas. El
envelope conservará el `folio` interno y cualquier error seguirá usando
`Portal-Divisas-Configuraciones-Siex`.

Los campos de métricas sin fuente actual (`requestId` y `traceId`) se
eliminarán del modelo local de SIEX. `correlationId` permanecerá como metadata
interna, no como nombre de header público.

**Alternativa descartada:** conservar alias o fallback de `x-id-*`; prolongaría
un contrato que el cambio retira y mantendría ambigüedad de correlación.

### `hpropagate` preparado, sin llamadas externas

`hpropagate` se inicializará una vez durante el bootstrap para dejar preparado
el envoltorio HTTP/HTTPS para futuros adaptadores. La configuración:

- deshabilitará `setAndPropagateCorrelationId`;
- deshabilitará `propagateInResponses`;
- usará una allowlist futura explícita de tracing aprobada;
- no incluirá `x-id-correlacion`, `x-id-solicitud`, `x-id-traza`,
  `x-correlation-id` ni `x-request-id`;
- no propagará `token`, `x-id-acceso`, cookies ni headers arbitrarios.

La allowlist inicial podrá incluir únicamente headers de tracing estándar
aprobados, como `traceparent`, `tracestate` y los headers B3 equivalentes,
sin generar tráfico externo en este cambio. El futuro adaptador deberá agregar
credenciales y headers de negocio de forma explícita.

**Alternativa descartada:** usar los defaults de `hpropagate`; incluyen
`x-correlation-id` y `x-request-id`, y pueden modificar la superficie HTTP
pública o propagar headers que este contrato no necesita.

### Alcance de Bitácora

El puerto `AuditPort` y el adaptador `fail-closed` permanecerán sin llamadas
externas. La futura integración deberá definir por separado endpoint,
autenticación, `x-id-consumidor`, idempotencia, timeouts, retries,
reconciliación y mapeo de errores.

### Documentación vigente frente a historial

Se actualizarán README, YAML, especificaciones vigentes y pruebas activas.
Los artefactos archivados que describen la decisión histórica de usar headers
`x-id-*` no se reescribirán, para conservar trazabilidad del cambio.

## Risks / Trade-offs

- **[Cambio breaking para clientes que envíen headers `x-id-*`]** →
  documentar que sólo `token` y `x-id-acceso` son necesarios, actualizar
  contrato y probar que los headers retirados no se aceptan ni se emiten.
- **[El paquete corporativo puede registrar información sensible por defecto]**
  → aplicar la configuración sanitizada y pruebas negativas antes de habilitar
  monitoreo.
- **[Carga de `@gs/logger` puede crear temporizadores al importar]** →
  conservar la carga controlada y probar el comportamiento con monitoreo
  habilitado y deshabilitado.
- **[Configuración futura de `hpropagate` puede cambiar el contrato HTTP]** →
  mantener propagación en allowlist, sin respuestas automáticas y con pruebas
  de headers antes de cada integración externa.
- **[La correlación interna no cruza todavía hacia Bitácora]** → mantener
  Bitácora fuera de alcance y resolver su contrato en un cambio posterior.
- **[Doble registro HTTP por middleware corporativo y local]** → conservar un
  único middleware `express-winston` y usar la sanitización como configuración,
  no como segundo logger.

## Migration Plan

1. Agregar dependencias y configuración de logging corporativo sin activar
   llamadas externas.
2. Conectar `loggerConfig`, aplicar sanitización y verificar que el formato
   corporativo se conserve.
3. Reemplazar la correlación basada en headers por correlación interna.
4. Eliminar código, documentación y pruebas activas de los tres headers
   `x-id-*`.
5. Inicializar `hpropagate` con propagación restringida y verificar que no
   emita ni propague headers retirados.
6. Validar autenticación, envelope, folio, redacción y endpoints públicos.
7. Desplegar como cambio breaking controlado; rollback mediante la versión
   anterior del servicio si se detecta incompatibilidad.

## Open Questions

No hay preguntas abiertas que cambien el alcance o las decisiones de este
cambio. El contrato de Bitácora queda deliberadamente reservado para otro
cambio específico.
