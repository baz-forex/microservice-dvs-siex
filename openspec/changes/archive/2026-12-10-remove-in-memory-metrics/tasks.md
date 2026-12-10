# Tasks

## 1. Confirmación de alcance y consumidores

- [x] 1.1 Confirmar mediante búsqueda en `src/`, `tests/` y documentación que
  `MetricsSink`, `MetricEvent` y `MetricsInterceptor` no tienen consumidores
  externos al servicio; registrar cualquier referencia remanente antes de
  eliminar archivos.
  - Evidencia: las referencias activas se limitan a composición runtime y
    fixtures en `src/` y `tests/`; README y documentación operativa sólo
    describen la capacidad y se actualizarán en la tarea 3.3.

## 2. Eliminación de la composición runtime

- [x] 2.1 Eliminar `src/common/metrics.ts` y
  `src/common/metrics.interceptor.ts`; verificar que `pnpm type-check` no
  encuentre imports o providers huérfanos.
- [x] 2.2 Retirar `MetricsInterceptor` y `APP_INTERCEPTOR` de `AppModule`, y
  retirar `MetricsSink` de providers/exports de `CommonModule`; verificar que
  la aplicación compile sin composición de métricas.
- [x] 2.3 Eliminar del controller la medición y el registro de métricas,
  conservando `correlationId` en `ModifyRestrictionsCommand` para `AuditPort`;
  verificar con una prueba sintética que una mutación efectiva conserva su
  correlación de auditoría.

## 3. Actualización de pruebas y contrato operativo

- [x] 3.1 Actualizar los helpers de health/status y Swagger para retirar
  `MetricsSink` y `MetricsInterceptor`; verificar que las pruebas continúen
  comprobando envelope, folio y ausencia de headers de trazabilidad.
- [x] 3.2 Actualizar la suite HTTP de SIEX para eliminar snapshots/assertions de
  métricas y conservar las verificaciones de éxito, error, parcialidad,
  duplicados, autenticación y envelope; verificar con fixtures sintéticos.
- [x] 3.3 Actualizar README y documentación operativa para declarar que SIEX no
  expone ni persiste métricas y que no se agrega un backend de reemplazo;
  verificar que no se prometan dashboards, endpoints o exportadores.
- [x] 3.4 Validar la delta `siex-http-contract` que retira el requisito de
  métricas sin cambiar autenticación, folio, correlación interna, headers,
  rutas o envelopes; verificar con `openspec validate --strict`.

## 4. Verificación técnica y seguridad

- [x] 4.1 Ejecutar `pnpm lint`, `pnpm architecture`, `pnpm build` y la suite
  HTTP/health/Swagger/paridad; verificar que no existan regresiones funcionales
  ni imports de infraestructura desde el dominio.
- [x] 4.2 Ejecutar una revisión final de seguridad y rollback: confirmar que la
  eliminación no introduce almacenamiento o transmisión de datos, que los logs
  siguen sanitizados y que el rollback consiste en restaurar la versión previa
  del servicio.

## Workflow follow-up

- Revisar y aprobar la eliminación antes de desplegarla.
- Sincronizar/archivar la delta OpenSpec cuando la implementación y sus pruebas
  estén aprobadas.
