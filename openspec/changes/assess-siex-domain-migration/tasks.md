# Tasks

> Las tareas 1.x corresponden al assessment AS-IS. Las tareas 2.x son gates de
> aprobación y no deben resolverse por inferencia. La autorización recibida
> permite implementar las tareas 3.x–6.x, con pruebas y adapters, sin ejecutar
> shadow, cutover, rollback operativo, dual-write de infraestructura ni retiro
> de Java. Las tareas 7.x permanecen fuera del alcance.

## 1. Baseline AS-IS y evidencia

- [x] 1.1 Inventariar `api/siex/configuraciones`, clases, modelos, DTO, servicio, DAO, exportador y pruebas; verificar la trazabilidad en `design.md` con archivo y rango de líneas.
- [x] 1.2 Reconciliar los seis endpoints contra controller Java, OpenAPI y Bruno; verificar rutas, casing, requests, envelope, MIME de descarga, estados HTTP y la discrepancia de los requests Bruno 140/141.
- [x] 1.3 Documentar reglas de listado, catálogo de reglas, consulta puntual, altas, bajas, errores parciales, `addToSet`, `pull` y auditoría; verificar que cada regla distinga hecho, interpretación, hipótesis, pendiente e impacto.
- [x] 1.4 Caracterizar `SIEX.catCamposRestringidos` con consultas de solo lectura; verificar que el assessment registre campos BSON, 3 documentos locales e índice `_id_` sin copiar valores de negocio, secretos o PII.
- [x] 1.5 Mapear Bitácora como dependencia síncrona y confirmar la ausencia de llamadas externas, eventos, colas, reintentos y circuit breakers propios del paquete SIEX; verificar ownership y ACL propuestos en `design.md`.
- [x] 1.6 Documentar Spring Security, JWT, matchers, roles demostrados, claims, IP/User-Agent, headers técnicos, 401/403, CORS, CSRF, logs y gaps; verificar que no se afirmen IdP, issuer, audience, JWKS, scopes o revocación no demostrados.
- [x] 1.7 Registrar pruebas existentes, cobertura funcional y gaps de contrato, integración, E2E y seguridad; verificar que no se presenten pruebas no ejecutadas como aprobadas.

## 2. Gates de aprobación antes de implementar

- [x] 2.1 Obtener owner funcional y owner de escritura de `SIEX.catCamposRestringidos`; verificar aprobación documentada y un único owner antes de crear un adapter de escritura.
- [x] 2.2 Confirmar consumidores reales, reportes y contrato vigente de las rutas Bruno 140/141; verificar una decisión explícita sobre alias o preservación únicamente de las rutas Java/OpenAPI.
- [x] 2.3 Aprobar el bounded context `siex-restricted-fields`, aggregate candidato `CampoRestringido`, lenguaje ubicuo y límites de ACL; verificar la decisión en un ADR o artefacto OpenSpec.
- [x] 2.4 Definir si altas y bajas son `audit-required`, además de timeout, retry, degradación, duplicidad y reconciliación de Bitácora; verificar escenarios de fallo antes de implementar escrituras.
- [x] 2.5 Confirmar contrato corporativo vigente para headers, proxy, identidad, claims, IP/User-Agent y cifrado; verificar una matriz 401/403 sin inventar proveedor, issuer, audience, JWKS, scopes o roles.
- [x] 2.6 Confirmar versión destino de DocumentDB y operaciones permitidas; verificar una matriz de pruebas para filtros, proyecciones, `updateOne`, `$addToSet`, `$pull`, índices y `explain`.
- [x] 2.7 Aprobar clasificación de PII, retención de auditoría, descarga XLSX y redacción de logs; verificar que fixtures y observabilidad usen datos sintéticos.
- [x] 2.8 Definir umbrales de latencia, errores, disponibilidad, duplicidad, parcialidad y ventana de rollback; verificar que el acta de aprobación identifique responsables funcionales, seguridad, datos y arquitectura.

## 3. Dominio y aplicación NestJS posteriores al baseline

- [x] 3.1 Crear `src/modules/siex-restricted-fields/{domain,application,infrastructure,presentation}` sin importar NestJS, MongoDB, HTTP o infraestructura desde `domain`; verificar `pnpm architecture`.
- [x] 3.2 Modelar `CampoRestringido`, `Restriccion`, reglas válidas e invariantes aprobadas; verificar unit tests puros para activación, reglas, duplicados, inexistencia y modificaciones parciales.
- [x] 3.3 Definir puertos de repositorio, auditoría/ACL y casos de uso para listar, consultar, agregar, eliminar y descargar; verificar que Application no dependa de implementaciones concretas ni DTOs HTTP.
- [x] 3.4 Resolver explícitamente la semántica legacy de `idRegla` en PUT/DELETE y de lotes parciales; verificar pruebas de caracterización antes de cualquier corrección de comportamiento.

## 4. Persistencia y adaptadores

- [x] 4.1 Registrar configuración explícita de base y colección sin credenciales ni URIs reales; verificar validación de entorno y ausencia de secretos en logs/fixtures.
- [x] 4.2 Crear schema/document type local, mapper BSON y repositorio detrás de puertos; verificar round-trip de `_id` String, Boolean, subdocumentos, arreglos, campos opcionales y proyecciones sin exponer documentos al dominio.
- [x] 4.3 Implementar consultas y mutaciones compatibles con el baseline: activos, regla activa, proyección de restricciones, `addToSet` y `pull`; verificar comportamiento 200/404/400, errores de persistencia y parcialidad por campo.
- [x] 4.4 Ejecutar integración contra MongoDB local y pruebas contra la versión DocumentDB aprobada; verificar operaciones, planes, índices y ausencia de cambios de esquema no autorizados.
- [x] 4.5 Verificar concurrencia, duplicados e idempotencia conforme a la decisión aprobada; documentar cualquier contradicción con el AS-IS antes de modificar contrato.

## 5. Presentación, seguridad y operación

- [x] 5.1 Implementar controllers y DTOs para las seis rutas, incluido XLSX y `Content-Disposition`; verificar paridad de ruta, casing, MIME, filename, envelope y validaciones con pruebas HTTP.
- [x] 5.2 Integrar únicamente el guard corporativo aprobado y separar autenticación de cifrado; verificar token ausente/inválido, autorización insuficiente, 401/403 y ausencia de bypass.
- [x] 5.3 Mapear excepciones a `codigo`, `mensaje`, `folio`, `info`, `detalles` y `resultado`; verificar 400/404/500 y que no se expongan stack traces, secretos, headers ni documentos internos.
- [x] 5.4 Integrar `traceId`/`requestId`, métricas de latencia/error/parcialidad/duplicidad y logs estructurados redactados; verificar que no se registren tokens, credenciales, llaves, PII innecesaria o cuerpos completos.
- [x] 5.5 Implementar el puerto de Bitácora sin timeout ni retry, con política `audit-required`; verificar que una falla aborte SIEX y no produzca bypass, pérdida silenciosa ni doble escritura.

## 6. Contrato y paridad

- [x] 6.1 Crear fixtures sintéticos y pruebas de contrato para las seis rutas, envelope, validaciones, errores, estados y descarga; verificar que no contengan PII real, secretos ni headers reales.
- [x] 6.2 Ejecutar pruebas de paridad Java/NestJS para status, envelope, resultado permitido, reglas, mutaciones repetidas, errores parciales, MIME y correlación; verificar divergencias clasificadas y aprobadas.
- [x] 6.3 Ejecutar pruebas negativas de seguridad y autorización por ruta; verificar ausencia de acceso sin credencial, con token inválido, con rol insuficiente o con headers manipulados.
- [x] 6.4 Ejecutar `pnpm type-check`, `pnpm lint`, `pnpm architecture` y `pnpm build`; verificar resultados reales y separar fallas de entorno, producto y deuda legacy.

## 7. Coexistencia, cutover y rollback condicionados

- [ ] 7.1 Definir routing por endpoint/consumidor y elegibilidad de shadow de lecturas; verificar que shadow no duplique escrituras ni cambie ownership.
- [ ] 7.2 Preparar dashboard y evidencia de latencia, errores, disponibilidad, parcialidad, duplicidad, auditoría, PII y correlación; verificar comparación contra umbrales aprobados.
- [ ] 7.3 Ejecutar cutover gradual sólo después de aprobación funcional, arquitectura, seguridad y datos; verificar que Java permanezca disponible como ruta de reversión.
- [ ] 7.4 Ejecutar rollback por routing/configuración cuando un gate falle; verificar que no requiera borrar datos, cambiar esquema, eliminar índices ni modificar permisos como operación de reversión.
- [ ] 7.5 Cerrar el retiro del Java sólo con acta de aprobación, reconciliación de datos, estabilidad observada y ventana de rollback concluida; verificar que no exista dual-write no aprobado.

## Workflow follow-up

- Archivar el cambio únicamente después de que el assessment, la spec, la implementación y los gates de aprobación sean revisados por los responsables correspondientes.
- Ejecutar `openspec verify` antes de archivar la implementación.
- Ejecutar `openspec verify` antes de archivar cualquier implementación posterior.
