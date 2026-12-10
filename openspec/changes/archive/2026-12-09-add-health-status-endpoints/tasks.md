# Tasks

## 1. Contrato HTTP y composición pública

- [x] 1.1 Crear `tests/health-status.http.spec.ts` con una aplicación Nest de prueba que componga `HealthModule`, el prefijo global, versionamiento URI, correlación, filtros e interceptores del servicio; verificar que se registren `/api/v1/health` y `/api/v1/status`.
- [x] 1.2 Verificar en la prueba HTTP que `GET /api/v1/health` responda 200 con `mensaje`, `folio`, `resultado: "Ok"` y sin `codigo`; confirmar que no requiera `token` ni `x-id-acceso`.
- [x] 1.3 Verificar en la prueba HTTP que `GET /api/v1/status` responda 200 con `mensaje`, `folio`, `resultado: {}` y sin `codigo`; confirmar que no requiera `token` ni `x-id-acceso`.
- [x] 1.4 Cubrir en la prueba HTTP correlación por `x-id-correlacion`, fallback por `x-id-solicitud` y generación de folio cuando no se envían headers; verificar `x-id-correlacion` y `x-id-solicitud` en la respuesta.
- [x] 1.5 Confirmar que la composición conserve `HealthModule` como proveedor de los endpoints y no agregue controllers locales duplicados; verificar la metadata o composición del módulo en una prueba de integración.

## 2. OpenAPI y documentación

- [x] 2.1 Crear `tests/health-status.swagger.spec.ts` para generar Swagger con la aplicación compuesta; verificar las operaciones GET versionadas, respuestas 200, resultados esperados y ausencia de seguridad obligatoria para `health` y `status`.
- [x] 2.2 Actualizar `docs/portal-divisas-configuraciones-siex-v1_0.yaml` con la documentación de `health` y `status` como endpoints operativos públicos, incluyendo envelopes sintéticos y sin credenciales; verificar que el YAML sea válido y no contenga secretos.
- [x] 2.3 Actualizar `README.md` con las rutas predeterminadas, respuestas, correlación, carácter público y separación respecto de las seis operaciones SIEX protegidas; corregir la referencia del smoke para usar la ruta versionada o dejar explícita la diferencia; verificar que los ejemplos no incluyan credenciales reales.

## 3. Verificación de integración

- [x] 3.1 Ejecutar las pruebas HTTP y Swagger nuevas junto con la suite existente; verificar que no se alteren las seis rutas SIEX, sus envelopes ni sus guards.
- [x] 3.2 Ejecutar `pnpm type-check`, `pnpm lint`, `pnpm architecture` y `pnpm build`; registrar resultados reales y separar fallas de entorno de fallas del cambio.

## Workflow follow-up

- Verificar el cambio con `openspec validate "add-health-status-endpoints" --type change --strict`.
- Ejecutar `openspec verify` antes de archivarlo.
- Archivar únicamente después de revisar las pruebas y documentación con los responsables del contrato Portal-Divisas.
