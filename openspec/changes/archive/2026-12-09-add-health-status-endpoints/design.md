# Design

## Context

`@gs/health@0.1.1` ya está declarado como dependencia y `HealthModule` ya forma
parte de `CommonModule`, igual que en
`microservice-tdm-superviser`. El paquete registra los controllers de `health`
y `status`; sus handlers devuelven respectivamente `"Ok"` y `{}`.

La aplicación agrega un prefijo global, versionamiento URI, interceptores
globales de respuesta y correlación, además de Swagger. La constante
`CORPORATE_PORTAL_PREFIX` ya contiene
`Portal-Divisas-Configuraciones-Siex`; no se requiere introducir otro prefijo.

## Goals / Non-Goals

**Goals:**

- Verificar y congelar el contrato observable de `health` y `status`.
- Mantener las rutas derivadas de la configuración global:
  `/api/v1/health` y `/api/v1/status` por defecto.
- Conservar el envelope corporativo y la propagación de correlación sin agregar
  lógica específica al paquete externo.
- Documentar las rutas en README, el contrato YAML del servicio y Swagger.
- Mantener ambos endpoints públicos y separados de la autenticación de SIEX.

**Non-Goals:**

- No crear controllers, módulos o respuestas paralelas a los provistos por
  `@gs/health`.
- No cambiar el formato de errores ni el prefijo corporativo existente.
- No convertir `status` en un readiness check con dependencias de MongoDB,
  Bitácora u otros servicios.
- No agregar autenticación, cifrado de payload ni datos sensibles a estas rutas.
- No cambiar el prefijo o la versión global del microservicio.

## Decisions

### Reutilizar `HealthModule`

Se conservará la importación existente de `HealthModule` en `CommonModule`.
Esto mantiene paridad con el repositorio de referencia y evita duplicar rutas o
desacoplarse del paquete corporativo.

**Alternativa descartada:** crear controllers locales de salud y estatus. Eso
duplicaría la responsabilidad del paquete y podría registrar rutas
conflictivas.

### Aplicar el envelope en el borde de la aplicación

Las respuestas primitivas del paquete pasarán por `ResponseInterceptor`, que
las convierte al envelope corporativo con `mensaje`, `folio` y `resultado`.
Las respuestas exitosas no incluirán `codigo`; los errores usarán la constante
`CORPORATE_PORTAL_PREFIX`.

**Alternativa descartada:** modificar clases o respuestas dentro de
`node_modules/@gs/health`. No es mantenible ni pertenece al código fuente del
servicio.

### Mantener endpoints públicos

No se agregará `CorporateProxyGuard` ni seguridad de proxy a estos controllers.
La autenticación seguirá limitada a las operaciones protegidas de
`siex-restricted-fields`.

**Alternativa descartada:** aplicar un guard global. Rompería el propósito
operativo de los endpoints y la composición observada en el repositorio de
referencia.

### Probar la composición completa

Las pruebas crearán una aplicación Nest con `HealthModule`, prefijo,
versionamiento, correlación, filtros e interceptores reales del servicio.
Validarán HTTP, body, headers, Swagger y ausencia de requisitos de seguridad.

**Alternativa descartada:** probar únicamente los handlers internos del paquete.
Eso no verificaría la ruta efectiva ni el envelope producido por la aplicación.

### Documentar la superficie operativa sin modificar el contrato funcional SIEX

README y `docs/portal-divisas-configuraciones-siex-v1_0.yaml` documentarán las
rutas públicas como endpoints operativos, separadas de las seis operaciones
protegidas de campos restringidos. Swagger se validará desde la aplicación
generada.

## Risks / Trade-offs

- **[Riesgo]** Un cambio futuro en el paquete puede alterar los resultados
  `"Ok"` o `{}`. -> **Mitigación:** congelar ambos valores en pruebas HTTP y
  Swagger.
- **[Riesgo]** El prefijo/versionamiento de la aplicación puede divergir del
  valor que el paquete lee desde `MICROSERVICE_VERSION`. -> **Mitigación:**
  probar la ruta efectiva con la configuración predeterminada y con una
  configuración no predeterminada sin cambiar el contrato.
- **[Riesgo]** Un interceptor de cifrado futuro podría afectar respuestas
  operativas. -> **Mitigación:** verificar que `health`, `status`, `folio`,
  `mensaje` y `resultado` permanezcan legibles y sin metadata de cifrado.
- **[Riesgo]** La documentación YAML legacy puede ser interpretada como
  contrato exclusivo de SIEX. -> **Mitigación:** etiquetar claramente
  `health/status` como endpoints operativos públicos, sin mezclarlos con las
  operaciones protegidas.

## Migration Plan

1. Agregar pruebas de composición HTTP y Swagger.
2. Actualizar README y el contrato YAML con las rutas y respuestas sintéticas.
3. Ejecutar type-check, arquitectura, pruebas HTTP/Swagger y build.
4. Publicar sin cambios de routing, porque la composición de `HealthModule` ya
   existe.
5. Revertir únicamente documentación/pruebas si una validación del consumidor
   detecta una discrepancia; no se requiere migración de datos.
