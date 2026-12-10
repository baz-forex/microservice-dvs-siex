# Proposal

## Why

SIEX genera eventos mediante `MetricsSink`, pero sólo los conserva en un arreglo
en memoria. No existe un endpoint, exportador, dashboard ni backend que permita
consultarlos; por tanto, esta instrumentación agrega complejidad y dependencias
locales sin aportar observabilidad operativa.

La eliminación evita mantener una falsa capacidad de monitoreo y conserva la
correlación interna únicamente donde sí tiene un consumidor: logs, folio,
diagnóstico y auditoría.

## What Changes

- Eliminar `MetricsSink`, `MetricEvent` y `MetricsInterceptor`.
- Quitar la composición global de métricas del módulo raíz y del módulo común.
- Quitar del controller la medición de duración, resultado parcial y duplicados
  que sólo se enviaba al sink.
- Mantener `correlationId` en el comando de mutación cuando lo consume el puerto
  de auditoría; no convertirlo en una métrica ni exponerlo como header.
- Actualizar pruebas HTTP, health/status, Swagger y composición para retirar
  providers, interceptores y assertions de métricas no consultables.
- Actualizar README y especificaciones vigentes para declarar que no existe un
  backend de métricas en este servicio.
- No agregar Prometheus, CloudWatch, OpenTelemetry, endpoint de métricas ni otro
  adaptador de reemplazo.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `siex-http-contract`: retirar el requisito de asociar headers de trazabilidad
  a métricas; el contrato HTTP, autenticación, folio y correlación interna
  permanecen sin cambios.

## Impact

- **Código:** `src/app.module.ts`, `src/modules/common/common.module.ts`,
  `restricted-fields.controller.ts`, archivos de métricas y pruebas asociadas.
- **Contrato HTTP:** sin cambios en rutas, autenticación, envelopes, códigos,
  folio o headers públicos.
- **Dependencias:** no se agregan ni sustituyen dependencias.
- **Observabilidad:** se conservan logs corporativos sanitizados y correlación
  interna; se elimina el buffer de métricas no consultable.
- **Seguridad:** no se introducen nuevos destinos, almacenamiento temporal ni
  transmisión de datos.
- **Rollback:** restaurar la versión previa del servicio si algún consumidor
  interno dependiera accidentalmente de la clase o del interceptor.

## Evidence and approvals

- Evidencia AS-IS: `src/common/metrics.ts` sólo almacena eventos en memoria;
  `snapshot()` se consume únicamente desde pruebas.
- Evidencia de composición: `MetricsInterceptor` está registrado como
  `APP_INTERCEPTOR` y `MetricsSink` se exporta desde `CommonModule`.
- Gap: no existe consumidor productivo de `snapshot()` ni backend de métricas.
- Aprobación pendiente: confirmar que no existen consumidores externos de las
  clases locales antes de aplicar el cambio.
