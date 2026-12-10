# Tasks

## 1. Dependencias y composición corporativa

- [x] 1.1 Agregar `nest-winston` y `hpropagate` con versiones compatibles con
  NestJS y `@gs/logger@0.1.1`, actualizar el lockfile mediante el flujo
  obligatorio de dependencias y verificar que `pnpm type-check` no reporte
  incompatibilidades.
- [x] 1.2 Actualizar la composición de `MonitoringModule` y la carga controlada
  de `@gs/logger` para conservar el comportamiento con monitoreo habilitado y
  deshabilitado; verificar que no se creen timers de monitoreo innecesarios
  cuando `AWS_LOG_ENABLED=false`.
- [x] 1.3 Configurar `WinstonModule.createLogger(loggerConfig)` en el bootstrap
  y mantener un único middleware HTTP corporativo; verificar mediante una
  prueba de bootstrap que los logs de Nest y HTTP usan el pipeline corporativo
  sin duplicar eventos.

## 2. Logging HTTP seguro

- [x] 2.1 Derivar una configuración sanitizada de `loggerHttpConfig` con
  allowlist de método, ruta, status, duración y correlación interna; verificar
  que no se incluyan bodies, query sensible ni headers completos en el evento.
- [x] 2.2 Redactar `token`, `x-id-acceso`, cookies, authorization, llaves,
  secretos, PII, datos financieros y headers no permitidos; verificar con
  fixtures sintéticos que ningún valor sensible llegue a consola, metadata o
  buffer temporal.
- [x] 2.3 Documentar la frontera AS-IS/TO-BE de logging, la política de
  redacción, la retención y la prohibición de registrar credenciales; verificar
  que README y documentación operativa no contengan valores reales.

## 3. Correlación interna y eliminación del contrato `x-id-*`

- [x] 3.1 Reemplazar la correlación basada en `x-id-correlacion`,
  `x-id-solicitud` y `x-id-traza` por un contexto interno generado por
  solicitud; verificar que health, status, respuestas exitosas y errores
  mantengan un folio interno sin emitir headers de trazabilidad.
- [x] 3.2 Actualizar interceptores, filtros, métricas y puertos locales para
  usar únicamente la correlación interna; eliminar propiedades locales sin
  fuente actual como `requestId` y `traceId`, y verificar que no queden
  referencias activas a los tres headers retirados.
- [x] 3.3 Mantener el envelope y los códigos con el prefijo exacto
  `Portal-Divisas-Configuraciones-Siex`; verificar códigos 400, 401, 403, 404 y
  500 sin exponer headers, secretos ni detalles internos.
- [x] 3.4 Actualizar las pruebas HTTP, health, Swagger y paridad para exigir
  únicamente la autenticación configurada, rechazar o ignorar los headers
  `x-id-*` y comprobar que no se emitan en respuestas; verificar la suite
  correspondiente con fixtures sintéticos.
- [x] 3.5 Actualizar README, OpenAPI/YAML y especificaciones vigentes para
  declarar que SIEX requiere únicamente `token` y `x-id-acceso`, y que la
  correlación es interna; verificar consistencia con las pruebas de contrato.

## 4. `hpropagate` preparado para futuras integraciones

- [x] 4.1 Inicializar `hpropagate` una sola vez durante el bootstrap con
  `setAndPropagateCorrelationId=false`, `propagateInResponses=false` y una
  allowlist explícita que excluya `x-id-*`, `x-correlation-id`,
  `x-request-id`, credenciales y headers arbitrarios; verificar que la
  configuración no cambie las respuestas públicas.
- [x] 4.2 Agregar pruebas de propagación con destinos locales sintéticos para
  comprobar que sólo headers de tracing aprobados podrían propagarse y que no
  se envían `token`, `x-id-acceso`, `x-id-*`, `x-correlation-id` ni
  `x-request-id`; verificar que no se realicen llamadas a Bitácora.
- [x] 4.3 Documentar que la configuración deja preparada la propagación para
  futuros clientes externos, pero que el adaptador, autenticación, idempotencia
  y contrato de Bitácora pertenecen a otro cambio; verificar que no se agregue
  ningún cliente o endpoint de `microservice-dvs-logbook`.

## 5. Ambiente, regresión y cierre técnico

- [x] 5.1 Actualizar `.env.example` y validación de ambiente para documentar
  `hpropagate`, logging corporativo y monitoreo sin incluir secretos; verificar
  que los errores de configuración sólo mencionen nombres de variables.
- [x] 5.2 Mantener `RestrictedFieldsAuditAdapter` en modo `fail-closed` y sin
  llamadas externas; verificar mediante pruebas que una mutación no haga bypass
  de auditoría ni registre credenciales.
- [x] 5.3 Ejecutar `pnpm lint`, `pnpm architecture`, `pnpm build` y la suite
  HTTP/Swagger/paridad; verificar que el dominio no importe infraestructura y
  que no existan regresiones del envelope.
- [x] 5.4 Ejecutar una revisión final de seguridad y rollback: confirmar
  ausencia de tokens, llaves, PII y bodies en logs y fixtures, registrar
  métricas/logs correlacionables sin valores sensibles y documentar que el
  rollback consiste en restaurar la versión previa del servicio.
