# Tasks

## 1. Contrato Swagger y OpenAPI

- [x] 1.1 Asociar en `RestrictedFieldsController` un requisito Swagger combinado para `proxy-token` y `proxy-access`, y declarar como opcionales `x-id-correlacion`, `x-id-solicitud` y `x-id-traza`; verificar mediante el documento generado que las seis operaciones incluyan la misma seguridad y los tres headers de trazabilidad.
- [x] 1.2 Actualizar `docs/portal-divisas-configuraciones-siex-v1_0.yaml` con parámetros reutilizables para `token`, `x-id-acceso` y los tres headers canónicos, con referencias en las seis operaciones, conservando `token` y `x-id-acceso` como seguridad combinada; verificar que el YAML sea válido y no contenga valores reales.
- [x] 1.3 Agregar una prueba de contrato Swagger que compruebe nombres configurables para los headers de autenticación, headers de trazabilidad opcionales y ausencia de requisitos de seguridad alternativos; verificarla con la suite específica de SIEX.

## 2. Propagación de headers y observabilidad

- [x] 2.1 Cambiar `src/common/correlation.ts` y `src/types/express-correlation-id.d.ts` para priorizar `x-id-correlacion`, usar `x-id-solicitud` como fallback, configurar el middleware de correlación con el nombre canónico y emitir únicamente los dos headers canónicos; verificar prioridad, fallback y generación de identificador.
- [x] 2.2 Actualizar `src/common/response.interceptor.ts` y `src/common/all-exceptions.filter.ts` para obtener el folio desde los headers canónicos y no reconocer los nombres legacy; verificar respuestas exitosas y de error con folio consistente.
- [x] 2.3 Actualizar `src/common/metrics.interceptor.ts` y `restricted-fields.controller.ts` para leer `x-id-solicitud`, `x-id-correlacion` y `x-id-traza`, conservando las propiedades internas `requestId`, `correlationId` y `traceId`; verificar métricas sintéticas sin credenciales.
- [x] 2.4 Revisar la configuración de redacción de logs y los fixtures de observabilidad para conservar la omisión de `token`, `x-id-acceso`, credenciales y PII; verificar que ningún valor sensible aparezca en logs o pruebas.

## 3. Pruebas de contrato y paridad

- [x] 3.1 Actualizar `tests/siex-restricted-fields.http.spec.ts` para enviar los headers canónicos, comprobar headers de respuesta y folios, cubrir fallback por `x-id-solicitud` y validar que los nombres legacy no controlen la correlación; verificar las seis rutas y la descarga XLSX.
- [x] 3.2 Actualizar `tests/siex-restricted-fields.parity.spec.ts` para que el baseline use `x-id-correlacion` y validar la metadata de seguridad y trazabilidad; verificar que no se introduzca una divergencia de rutas o envelope.
- [x] 3.3 Agregar pruebas negativas para solicitudes que sólo contienen headers legacy y confirmar que el servicio genera una correlación nueva sin emitir nombres legacy; verificar que no se ejecuten cambios de persistencia por causa de headers no reconocidos.

## 4. Documentación y verificación integral

- [x] 4.1 Actualizar `README.md` y `docs/migration/proxy-auth-guard-spec-impl.md` con los nombres canónicos, su carácter opcional y la separación respecto de headers de autenticación; verificar mediante búsqueda que no queden referencias legacy fuera de la descripción histórica del cambio.
- [x] 4.2 Revisar la documentación OpenSpec y contractual relacionada con SIEX para que describa `x-id-correlacion`, `x-id-solicitud` y `x-id-traza`, sin modificar artefactos históricos archivados ni incluir secretos; verificar consistencia entre proposal, spec, design, YAML y README.
- [x] 4.3 Ejecutar `pnpm type-check`, `pnpm lint`, `pnpm architecture`, `pnpm build` y las suites HTTP, paridad y Swagger; verificar que `dist/` sea generado por el build y que no se edite manualmente.

## Workflow follow-up

- Ejecutar `openspec validate "align-siex-http-headers" --type change --strict`.
- Revisar el cambio con consumidores, seguridad y responsables del contrato Portal-Divisas antes de habilitar la nueva versión.
- Ejecutar `openspec verify --change "align-siex-http-headers"` antes de archivar.
