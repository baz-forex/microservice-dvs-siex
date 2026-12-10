# Design

## Context

El controller SIEX está protegido por `CorporateProxyGuard` y la aplicación
registra en `main.ts` los esquemas OpenAPI `proxy-token` y `proxy-access`, cuyos
nombres reales de header provienen de configuración. Sin embargo, el controller
no asocia explícitamente esos esquemas a sus operaciones y el runtime usa los
headers legacy `x-correlation-id`, `x-request-id` y `x-trace-id`.

La aplicación ya centraliza la correlación mediante `correlationMiddleware`,
`ResponseInterceptor`, `AllExceptionsFilter` y `MetricsInterceptor`. El paquete
`express-correlation-id` permite configurar el nombre del header de entrada, por
lo que no se requiere una dependencia nueva.

## Goals / Non-Goals

**Goals:**

- Hacer visible en Swagger que las seis operaciones requieren simultáneamente el
  token de proxy y el acceso corporativo.
- Declarar y procesar los tres headers canónicos opcionales de trazabilidad.
- Conservar la prioridad de correlación, el fallback, el folio y las métricas.
- Mantener la redacción de credenciales, PII y cuerpos sensibles.
- Mantener los nombres internos `correlationId`, `requestId` y `traceId` para no
  cambiar el modelo interno de métricas y auditoría.
- Actualizar el contrato YAML y la documentación para que no existan nombres
  HTTP legacy fuera de referencias históricas explícitas.

**Non-Goals:**

- No cambiar la validación ni el formato de `token` o `x-id-acceso`.
- No agregar `Authorization`, `x-id-consumidor`, `x-id-modulo` o
  `x-id-usuario` al contrato SIEX sin evidencia adicional.
- No aceptar aliases simultáneos de los headers legacy.
- No modificar rutas, payloads, envelopes, códigos Portal-Divisas, persistencia,
  cifrado ni guards corporativos.
- No editar manualmente `dist/` ni archivos de caché generados.

## Decisions

### Requisito combinado de seguridad en Swagger

Se declarará en el controller un único requisito de seguridad que combine
`proxy-token` y `proxy-access`. `main.ts` continuará definiendo ambos esquemas
como `apiKey` en `header`, usando los nombres configurados en runtime. Un objeto
combinado expresa que ambas credenciales son necesarias; dos entradas separadas
podrían interpretarse como alternativas.

Los headers de trazabilidad se declararán mediante metadata de header opcional a
nivel de controller. Además, el documento generado agregará explícitamente como
parámetros de header obligatorios los nombres configurados de `token` y
`x-id-acceso` en las seis operaciones SIEX. Esta representación explícita
complementa, no sustituye, el requisito `security` combinado.

El YAML conservará `security` por operación y agregará parámetros reutilizables
para los dos headers de autenticación y los tres headers canónicos.

**Alternativa descartada:** declarar los headers de autenticación únicamente
mediante `ApiHeader`. Eso duplicaría la definición de los esquemas de seguridad
sin conservar el requisito combinado. La implementación mantiene ambos
esquemas y añade los parámetros explícitos a partir de la configuración runtime,
para evitar desalineación cuando cambien sus nombres.

### Renombración sin compatibilidad legacy

Se centralizarán los nombres HTTP canónicos:

| Propósito | Nombre canónico |
| --- | --- |
| Correlación | `x-id-correlacion` |
| Solicitud | `x-id-solicitud` |
| Traza | `x-id-traza` |

El middleware leerá primero `x-id-correlacion`, después `x-id-solicitud` y
generará un identificador cuando ninguno exista. El middleware de
`express-correlation-id` se configurará con `x-id-correlacion`; cuando el valor
provenga de `x-id-solicitud`, el middleware local normalizará ambos headers antes
de delegar al paquete.

Las respuestas emitirán `x-id-correlacion` y `x-id-solicitud` con el valor
normalizado. `x-id-traza` se utilizará para métricas cuando el consumidor lo
envíe, pero no se generará ni se hará echo automático porque ese comportamiento
no existe actualmente.

**Alternativa descartada:** leer y emitir ambos nombres, legacy y canónico.
Mantendría la ambigüedad del contrato y prolongaría una interfaz que el cambio
solicita retirar.

### Separación entre nombres HTTP y nombres internos

Las propiedades internas de `MetricEvent` y los puertos de aplicación
continuarán usando `correlationId`, `requestId` y `traceId`. Los adaptadores de
presentación traducirán desde los headers canónicos a esas propiedades. Así se
evita propagar nombres HTTP al dominio o cambiar contratos internos sin
beneficio observable.

### Contrato YAML y pruebas

El contrato Swagger 2.0 mantendrá `securityDefinitions` para las credenciales y
la seguridad combinada en cada operación. Se agregarán definiciones reutilizables
de parámetros obligatorios para `token` y `x-id-acceso`, además de parámetros
opcionales para `x-id-correlacion`, `x-id-solicitud` y `x-id-traza`, todas
referenciadas en las seis operaciones.

Las pruebas verificarán:

- las seis operaciones y su requisito combinado de seguridad;
- la presencia de los tres headers canónicos en el documento generado;
- prioridad, fallback y generación de correlación;
- ausencia de reconocimiento o emisión de nombres legacy;
- conservación de métricas internas y redacción de credenciales;
- paridad del contrato YAML y de las respuestas Portal-Divisas.

## Risks / Trade-offs

- **[Cambio breaking para consumidores que envían headers legacy]** -> coordinar
  el cambio con productores y gateway; publicar el contrato actualizado antes
  del despliegue.
- **[Rollback hacia una versión que sólo conoce headers legacy]** -> realizar el
  rollback junto con la configuración de consumidores o un mapeo temporal en el
  gateway; no reintroducir aliases en este servicio.
- **[Nombres configurables de autenticación y nombres fijos de trazabilidad]** ->
  mantener la autenticación derivada de configuración y los tres nombres de
  trazabilidad como contrato corporativo explícito.
- **[Diferencia entre correlación y traza]** -> no usar `x-id-traza` como
  fallback de correlación; conservar su función exclusiva de diagnóstico.
- **[Documentación divergente]** -> validar con búsqueda de repositorio y una
  prueba del documento Swagger antes de cerrar el cambio.

## Migration Plan

1. Actualizar el runtime, metadata Swagger, contrato YAML, pruebas y
   documentación en una misma entrega.
2. Validar type-check, arquitectura, build y suites HTTP/paridad/Swagger.
3. Actualizar consumidores para enviar `x-id-correlacion`,
   `x-id-solicitud` y `x-id-traza` antes de habilitar la nueva versión.
4. Desplegar el servicio y verificar folios, headers de respuesta, métricas y
   ausencia de valores sensibles en logs.
5. Si falla la compatibilidad, revertir la versión y la configuración de los
   consumidores de forma coordinada; no modificar datos ni esquemas.

