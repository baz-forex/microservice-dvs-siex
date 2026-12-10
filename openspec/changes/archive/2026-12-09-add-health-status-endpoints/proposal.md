# Proposal

## Why

El servicio ya incluye `@gs/health` en su composición, pero no cuenta con una
especificación, pruebas HTTP ni documentación propias para `health` y `status`.
Esto deja sin verificar sus rutas versionadas, su disponibilidad pública y la
compatibilidad del envelope `Portal-Divisas-Configuraciones-Siex`.

## What Changes

- Formalizar los endpoints públicos `GET /health` y `GET /status` provistos por
  `@gs/health`.
- Conservar el prefijo global y versionamiento configurados, con rutas efectivas
  `/api/v1/health` y `/api/v1/status` bajo la configuración predeterminada.
- Validar que las respuestas exitosas utilicen el envelope corporativo, con
  `resultado: "Ok"` para `health` y `resultado: {}` para `status`.
- Confirmar que las respuestas exitosas omitan `codigo`, y que cualquier código
  de error use el prefijo `Portal-Divisas-Configuraciones-Siex`.
- Agregar pruebas HTTP y de Swagger para rutas, status HTTP, envelope,
  correlación y ausencia de autenticación corporativa obligatoria.
- Actualizar la documentación operativa y de API para distinguir estos
  endpoints públicos de las operaciones SIEX protegidas.

## Capabilities

### New Capabilities

- `health-status-endpoints`: disponibilidad pública, contrato de respuesta y
  documentación de los endpoints de salud y estatus del microservicio.

### Modified Capabilities

Ninguna.

## Impact

- `@gs/health` y la composición existente de `CommonModule`.
- Configuración de prefijo y versionamiento en `src/main.ts` y `src/config`.
- Interceptores globales de respuesta, correlación y métricas.
- Pruebas HTTP/Swagger y documentación del servicio.
- No se agregan controllers propios ni dependencias nuevas.
