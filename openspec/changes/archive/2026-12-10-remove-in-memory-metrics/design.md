# Design

## Context

El estado actual registra eventos en `MetricsSink`, un provider global que sólo
mantiene un arreglo en memoria. `MetricsInterceptor` registra cada request y
`RestrictedFieldsController` registra detalles de `PUT` y `DELETE`; las pruebas
son el único consumidor observado de `snapshot()`.

La correlación del comando de mutación tiene un uso independiente: el caso de
uso la entrega a `AuditPort`. Esa información no debe eliminarse junto con las
métricas.

## Goals / Non-Goals

**Goals:**

- Retirar por completo el camino de ejecución de métricas en memoria.
- Mantener intactos autenticación, respuestas, folios, correlación interna,
  logs sanitizados y auditoría `fail-closed`.
- Evitar dependencias Nest de providers o interceptores que ya no tengan
  consumidor.
- Dejar pruebas que demuestren que las operaciones y el envelope no cambian.

**Non-Goals:**

- No agregar un backend, endpoint, exporter, dashboard o adaptador de métricas.
- No eliminar `correlationId` del comando de mutación ni de `AuditEntry`.
- No cambiar el contrato HTTP ni introducir nuevos headers.
- No modificar el alcance de Bitácora ni implementar observabilidad externa.

## Decisions

### Eliminar el componente, no ocultar el buffer

Se eliminarán los archivos y providers de `MetricEvent`, `MetricsSink` y
`MetricsInterceptor`. Mantenerlos sin exponer `snapshot()` conservaría memoria,
complejidad y una capacidad no consultable.

**Alternativa descartada:** conservar el sink sólo para pruebas. Las pruebas
deben validar respuestas y efectos observables; no justificar un componente
runtime que no tiene consumidor productivo.

### Mantener la correlación sólo donde existe consumidor

El controller seguirá obteniendo la correlación interna para construir
`ModifyRestrictionsCommand`, porque el caso de uso la incluye en cada
`AuditEntry` efectivo. Se eliminarán únicamente el cronómetro, el objeto de
métrica y el `metrics.record()`.

**Alternativa descartada:** eliminar toda la correlación del comando. Eso
rompería la trazabilidad de auditoría aunque no exista un backend de métricas.

### Retirar la composición transversal y ajustar fixtures

`AppModule` dejará de registrar el interceptor global y `CommonModule` dejará
de proveer/exportar el sink. Los helpers de pruebas dejarán de construir
`MetricsSink` y `MetricsInterceptor`; los asserts de métricas se eliminarán,
manteniendo los asserts HTTP de status, envelope, parcialidad y duplicados que
formen parte del comportamiento de la operación.

### Documentar la ausencia deliberada de métricas

README y la especificación delta declararán que no hay backend de métricas en
SIEX. Esto evita que consumidores esperen un endpoint o una señal que el
servicio no ofrece.

## Risks / Trade-offs

- **[Un consumidor interno importe las clases locales]** → buscar referencias
  en `src`, `tests` y documentación antes de aplicar; el rollback restaura la
  versión previa.
- **[Se pierda accidentalmente correlación de auditoría]** → conservar
  `correlationId` en el command y agregar una prueba específica del `AuditPort`.
- **[Se interprete la eliminación como cambio del contrato HTTP]** → probar
  rutas, autenticación, envelopes, códigos y headers públicos sin cambios.
- **[Se pierda información operativa disponible sólo en métricas]** → aceptar
  explícitamente el trade-off; los logs corporativos sanitizados permanecen
  como mecanismo operativo actual y no se incorpora un sustituto.

## Migration Plan

1. Confirmar que no existan consumidores externos de `MetricsSink` ni del
   interceptor.
2. Eliminar composición, implementación y assertions del sink.
3. Ejecutar type-check, arquitectura, build y suites HTTP/Swagger/paridad.
4. Revisar logs y respuestas para confirmar que la eliminación no agrega
   headers, secretos ni detalles internos.
5. Desplegar normalmente; rollback restaurando la versión previa del servicio.

## Open Questions

No hay preguntas abiertas que cambien el alcance: el cambio elimina las
métricas en memoria y no incorpora un reemplazo.
