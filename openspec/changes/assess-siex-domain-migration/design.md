# Design

## Context

Este diseño complementa `proposal.md` y `specs/siex-restricted-fields/spec.md`. El assessment se realizó en modo solo lectura sobre:

- AS-IS: `/Users/phinder2024/Devs/BAZ/backend/divisas/api-portal-divisas`.
- Destino autorizado: `/Users/phinder2024/Devs/BAZ/backend/divisas/microservice-dvs-siex`.
- Referencia estructural: `/Users/phinder2024/Devs/BAZ/backend/TDM_COINPRO/microservice-tdm-superviser`.
- Restricciones: `api-portal-divisas/docs/migration/domain-extraction-sequence.md`, especialmente la fila SIEX y las capacidades transversales de seguridad, observabilidad, proxy, criptografía y persistencia.

El destino es actualmente una plantilla NestJS sin módulo funcional SIEX. Su estructura y defaults de autenticación no son evidencia del contrato legacy; únicamente sirven como referencia de composición DDD/hexagonal y adaptadores corporativos.

## Goals / Non-Goals

**Goals:**

- Dejar un baseline funcional, técnico, de seguridad, datos y operación que pueda convertirse en una implementación aprobada.
- Preservar el contrato `Portal-Divisas`, las seis rutas observadas, la semántica de errores y la descarga XLSX.
- Separar el modelo de dominio futuro de DTOs HTTP, documentos MongoDB y adaptadores corporativos.
- Mantener ownership de `SIEX.catCamposRestringidos`, auditoría mediante ACL y rollback por routing.
- Hacer explícitos los hechos, interpretaciones, hipótesis, preguntas de aprobación y su impacto.

**Non-Goals:**

- No modificar código Java ni ejecutar cambios de seguridad runtime fuera del
  contrato corporativo aprobado.
- No migrar, backfillear, duplicar ni modificar datos.
- No crear colecciones, índices, validadores, transacciones ni cambios de esquema.
- No elegir o cambiar IdP, issuer, audience, JWKS, scopes, roles, algoritmo, revocación o política de cifrado sin evidencia y aprobación.
- No ejecutar shadow, cutover, rollback operativo, dual-write de infraestructura
  ni retiro del endpoint Java en este cambio. La implementación puede dejar
  preparados los contratos y adapters, pero Java seguirá siendo la fuente
  oficial hasta una aprobación posterior.

## Decisions

### 1. Boundary y modelo recomendado

**Hecho observado.** SIEX está contenido en `api/siex/configuraciones` y expone operaciones sobre campos restringidos. Las clases productivas son `ConfiguracionesController`, `ConfiguracionesServiceImpl`, `ConfiguracionesDao`, `CampoRestringido`, `Restriccion`, `ReqCampoRestringido` y `CamposRestringidosXls`.

**Evidencia.** `src/main/java/com/baz/divisas/api/siex/configuraciones/ConfiguracionesController.java:36-168`; `.../ConfiguracionesServiceImpl.java:29-206`; `.../ConfiguracionesDao.java:32-131`.

**Interpretación.** El límite recomendado es un bounded context especializado `SIEX Restricted Fields`, no un bloque genérico de configuraciones ni una extracción de todo Core/Digital. Su aggregate root candidato es `CampoRestringido`, con cuatro estructuras embebidas `Restriccion`; la exportación es una proyección de lectura.

**Hipótesis.** `CampoRestringido` es el límite de consistencia funcional, porque todas las mutaciones se dirigen a un `_id` y a una lista embebida; esto debe confirmarse con el owner funcional.

**Decisión pendiente.** Aprobar formalmente el lenguaje ubicuo.

**Impacto.** No compartir `CampoRestringido`, `Restriccion`, schemas ni DTOs con otros microservicios; consumidores externos usarán ACLs o contratos de lectura.

**Aprobación recibida.** El área de PLD es el owner funcional de
`SIEX.catCamposRestringidos`; SIEX es el único owner de escritura y responsable
de sus lecturas y escrituras. Esta aprobación permite diseñar un adapter de
escritura detrás del bounded context SIEX, pero no autoriza ejecutarlo durante
este assessment.

**Boundary aprobado.** El bounded context es `siex-restricted-fields`, con
`CampoRestringido` como aggregate root candidato aprobado y `Restriccion` como
estructura embebida. SIEX mantiene el ownership de lectura y escritura de
`SIEX.catCamposRestringidos`; Bitácora se consume únicamente mediante un
puerto/ACL; `El Portal Divisas` consume el contrato HTTP y ningún otro bounded
contexto accede directamente a la colección.

### 2. Reglas de negocio y casos de uso

| Hallazgo         | Hecho y evidencia                                                                                                                                                                                               | Interpretación / impacto                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Lista activa     | `ConfiguracionesDao.findCamposRestringidos()` filtra `activo=true` y proyecta `descripcion`; el servicio responde 200 si hay elementos y 404 si no hay (`ConfiguracionesServiceImpl:54-69`).                    | El listado público no es una lectura completa del documento; el mapper futuro debe preservar esa forma.                                      |
| Reglas           | `getReglasCampoRestringidoImpl()` devuelve cuatro opciones fijas: `empiezaCon`, `terminaCon`, `contiene`, `igualA` (`ConfiguracionesServiceImpl:90-96`).                                                        | Es un catálogo estático de la capability, no una colección adicional.                                                                        |
| Consulta puntual | El DAO filtra `_id`, `activo=true` y `<regla>.activo=true`, y proyecta descripción y `<regla>.palabras` como `restricciones` (`ConfiguracionesDao:97-104`).                                                     | La ausencia de campo, regla o activación se traduce a 404.                                                                                   |
| Alta             | El servicio itera `idsCampos`; el DAO usa `addToSet`; `matchedCount=0` significa campo inexistente, `modifiedCount=0` significa duplicado (`ConfiguracionesServiceImpl:129-162`, `ConfiguracionesDao:113-117`). | La operación es por campo, parcialmente aplicable y atómica a nivel de update individual; no hay transacción de lote.                        |
| Baja             | El servicio itera `idsCampos`; el DAO usa `pull`; el resultado distingue campo inexistente de restricción inexistente (`ConfiguracionesServiceImpl:171-205`, `ConfiguracionesDao:128-131`).                     | La semántica de baja debe conservarse y no convertirse silenciosamente en idempotencia exitosa.                                              |
| Auditoría        | Alta/baja sólo llaman `bitacora.registrar` después de una modificación efectiva, con acción `REGISTRAR` o `ELIMINAR` (`ConfiguracionesServiceImpl:139-148`, `184-188`).                                         | Existe dependencia síncrona; la política de fallo de auditoría y criticidad debe aprobarse antes de escribir en NestJS.                      |
| Validación       | El request exige listas/cadenas no vacías (`ReqCampoRestringido:15-27`); sólo `idRegla` en la consulta GET tiene regex de cuatro valores (`ConfiguracionesController:128-130`).                                 | PUT/DELETE aceptan cualquier `idRegla` no vacío; es un gap de compatibilidad/seguridad de datos que debe caracterizarse antes de corregirse. |
| Exportación      | `CamposRestringidosXls` crea un workbook, una hoja por descripción y cuatro columnas de reglas (`CamposRestringidosXls:59-97`).                                                                                 | La descarga es un contrato binario y debe probarse por headers, nombre, tipo MIME y contenido estructural, sin snapshots con datos reales.   |

**Decisión aprobada para la migración.** PUT y DELETE aceptarán únicamente los
cuatro identificadores del catálogo estático: `empiezaCon`, `terminaCon`,
`contiene` e `igualA`. NestJS los expondrá mediante el enum de dominio
`RestrictionRule`; no se generará una colección de catálogo ni se conservará
la aceptación legacy de identificadores arbitrarios.

### 3. Contrato HTTP y reconciliación

| Método | Ruta Java                                                           | Entrada/salida observada                                           | Estados observados/documentados                                           | Evidencia                                                         |
| ------ | ------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| GET    | `/api/siex/configuraciones/campos-restringidos`                     | Sin entrada; `ResponseApi` con lista de campos activos             | 200; 404 sin información; 401/403/500 globales                            | Controller:67-77; Service:54-69; OpenAPI:5846-5879                |
| GET    | `/api/siex/configuraciones/campos-restringidos/descarga`            | Sin entrada; XLSX `CamposRestringidosSIEX.xlsx`                    | 200; errores documentados por OpenAPI                                     | Controller:84-95; OpenAPI:5923-5957                               |
| GET    | `/api/siex/configuraciones/campos-restringidos/reglas`              | Sin entrada; catálogo de cuatro reglas en `resultado`              | 200; errores documentados                                                 | Controller:104-114; Service:90-96; OpenAPI:5958-5992              |
| GET    | `/api/siex/configuraciones/campos-restringidos/{idCampo}/{idRegla}` | `idCampo` y `idRegla`; devuelve descripción y palabras de la regla | 200; 400 por constraint; 404 sin información                              | Controller:123-135; DAO:97-104; OpenAPI:5993-6035                 |
| PUT    | `/api/siex/configuraciones/campos-restringidos`                     | `idsCampos`, `idRegla`, `restriccion`; modificaciones por campo    | 200; 400 por validación o errores parciales; 401/403/404/500 documentados | Controller:144-153; DTO:15-27; Service:129-162; OpenAPI:5880-5922 |
| DELETE | `/api/siex/configuraciones/campos-restringidos`                     | Mismo request del PUT                                              | 200; 400 por validación o errores parciales; 401/403/404/500 documentados | Controller:163-172; DTO:15-27; Service:171-205; OpenAPI:5802-5845 |

El envelope observado contiene `codigo`, `mensaje`, `folio`, `info`, `detalles` y `resultado`; `httpStatus` se ignora en JSON (`ResponseApi.java:16-33`). `EstatusResponse` asigna 200, 400, 401, 403, 404 y 500, entre otros (`EstatusResponse.java:9-20`).

**Discrepancia documentada.** Los requests Bruno 140 y 141 apuntan a
`/api/siex/configuraciones` y no incluyen los segmentos
`campos-restringidos/reglas` o `/{idCampo}/{idRegla}`
(`coleccion-bruno-apd/LEGACY/SIEX/CONFIGURACIONES/140-*.yml`,
`141-*.yml`). El controller y OpenAPI demuestran las rutas completas. El
consumidor identificado es `El Portal Divisas`; no existen reportes
adicionales consumidores y no se requiere alias para Bruno 140/141. El
frontend consumirá el contrato resultado de la migración y se preservan
únicamente las rutas Java/OpenAPI como contrato canónico durante la transición,
con Java como fuente oficial hasta completar las pruebas de paridad.

No se observan paginación, filtros, ordenamiento, `ETag`, `If-Match` ni claves de idempotencia HTTP. La deduplicación de altas depende de `addToSet`, pero el lote puede producir efectos parciales y devolver 400.

### 4. Dependencias, ownership y ACL

**Hecho observado.** La fila SIEX de `domain-extraction-sequence.md:22` identifica `api/siex/configuraciones`, `SIEX.catCamposRestringidos` y consumidores SIEX/reportes no confirmados; exige confirmar owner y prohibir accesos directos de otros servicios. El inventario de Bitácora identifica `ConfiguracionesServiceImpl` como consumidor de auditoría (`microservice-dvs-logbook/docs/contract/logbook-inventory.md:40-59`).

**No observado.** En el paquete SIEX no hay `WebClient`, `RestTemplate`, Feign, listeners, productores/consumidores de eventos, colas, jobs, circuit breakers ni reintentos. No se demuestra una integración externa propia de SIEX.

**Interpretación.** La única dependencia productiva directa demostrada es Bitácora síncrona. Seguridad, observabilidad, proxy, criptografía y persistencia son capacidades transversales impuestas por la secuencia, no dependencias funcionales adicionales demostradas por el paquete.

**Ownership aprobado.** PLD es owner funcional y SIEX es el owner lógico de
escritura de `SIEX.catCamposRestringidos`, además de responsable de sus
lecturas. La especificación permite dual-write durante la transición, pero la
infraestructura garantiza que sólo uno de Java Legacy o NestJS sea el sistema
escritor activo en cada momento; no habrá escrituras concurrentes de ambos
sistemas sobre la base. Java permanece como fuente oficial hasta completar las
pruebas de paridad. El único consumidor identificado y aprobado es `El Portal
Divisas`; no existen reportes adicionales consumidores. Bitácora conserva
ownership de su propia persistencia y se integra mediante un puerto/ACL; SIEX
no debe leer colecciones de `Middleware`, `Core`, `TEF`, `Digital` o
`Autenticacion`.

**Política aprobada para Bitácora.** Las altas y bajas son `audit-required`.
No existe timeout configurado ni política de retry. Si SIEX o Bitácora no están
disponibles, no se guarda la transacción SIEX ni la auditoría correspondiente;
no se permite completar una sola de las dos operaciones. No se permiten
duplicados; una alta repetida conserva el comportamiento legacy y responde
HTTP 400. La reconciliación de escritores concurrentes no aplica, porque la
infraestructura garantiza un único escritor activo.

**Implementación actual del ACL.** `RestrictedFieldsAuditAdapter` es
fail-closed: `assertReady()` rechaza la operación y no se configura ninguna
URL, credencial ni retry de Bitácora. Por tanto, la composición entregada no
puede escribir SIEX hasta conectar un adapter corporativo aprobado. El puerto
requiere que ese adapter garantice la coordinación de disponibilidad antes de
la mutación y registre sólo cambios efectivos; no se habilita un bypass local.

### 5. Persistencia y DocumentDB

| Hallazgo                    | Evidencia                                                                                                                                                                               | Implicación                                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Base/colección              | `PropBDSiex` carga `SIEXBD` y `CATCAMPOSRESTRINGIDOS` desde propiedades externas; el DAO obtiene la colección con codec POJO (`PropBDSiex:19-38`, `ConfiguracionesDao:48-57`).          | La configuración debe ser explícita y secreta; no copiar valores de URI ni credenciales.                           |
| Documento                   | `CampoRestringido` define `_id` String, `descripcion`, `restricciones[]`, `empiezaCon`, `terminaCon`, `contiene`, `igualA`; `Restriccion` define `activo`, `descripcion`, `palabras[]`. | El modelo futuro requiere mapper explícito; no exponer documento Mongo como dominio.                               |
| Tipos localmente observados | Consulta MCP de solo lectura a MongoDB local: 3 documentos; `_id` y `descripcion` String, `activo` Boolean, cuatro subdocumentos y arreglos String.                                     | Es una fotografía local, no producción; no se incluyen valores de negocio ni PII en artefactos.                    |
| Índices                     | MCP observó únicamente `_id_` en `SIEX.catCamposRestringidos`; no se observaron search indexes.                                                                                         | Validar volumen y planes antes de crear índices; la creación queda fuera de este assessment.                       |
| Consultas                   | `find` con `activo`, proyección de descripción; `find` con `_id`, activaciones y proyección computada; `updateOne` con `addToSet`/`pull`.                                               | Son operaciones simples candidatas a compatibilidad, pero requieren pruebas contra la versión DocumentDB objetivo. |
| Consistencia                | No hay transacciones ni sesión compartida; cada elemento del lote se actualiza por separado.                                                                                            | Puede existir consistencia parcial; el contrato debe conservarla o cambiarla sólo con aprobación.                  |
| Concurrencia                | `addToSet` es atómico por documento para evitar duplicado físico; no hay control de versión ni condición de activo en las mutaciones.                                                   | Existe riesgo de actualización concurrente sobre campo inactivo o regla no válida; caracterizar antes de corregir. |
| Idempotencia                | Alta repetida no modifica y se reporta 400; baja repetida no modifica y se reporta 400.                                                                                                 | No cambiar a 200 idempotente sin aprobación de consumidores.                                                       |

**Compatibilidad DocumentDB.** El equipo AWS Cloud del Corporativo confirmó por
correo electrónico corporativo que la compatibilidad con DocumentDB está
asegurada. El correo no se reproduce ni contiene valores de infraestructura en
este assessment; la responsabilidad de la versión destino y de la matriz de
operaciones permitidas queda en ese equipo.

El baseline técnico que debe conservarse en las pruebas de implementación es:

| Área | Operaciones a verificar | Evidencia esperada |
| --- | --- | --- |
| Lecturas | `find`, filtros booleanos y `_id` | Activos, campo/regla activa y ausencia 404 sin filtrar documentos internos. |
| Proyecciones | Descripción y arreglo de restricciones | Round-trip de campos permitidos sin exponer el documento completo. |
| Mutaciones | `updateOne` con `$addToSet` y `$pull` | Alta única, baja puntual, duplicado 400 y parcialidad por campo. |
| Índices | Índice `_id_` observado y planes `explain` | Sin crear índices ni cambiar esquema como parte del assessment. |
| Plataforma | Versión y opciones de driver aprobadas por AWS Cloud | Evidencia del entorno aprobado antes de integración/cutover. |

La confirmación externa permite avanzar el gate de compatibilidad; no autoriza
crear índices, modificar esquema, ejecutar escrituras productivas ni asumir
transacciones fuera de la matriz aprobada.

**Evidencia de integración.** La prueba local aislada en la base sintética
`siex_migration_test` verificó lecturas activas, proyección de una regla,
`$addToSet`, `$pull`, duplicados, campos inexistentes, concurrencia, `_id_` y
`explain`, y eliminó la base al finalizar. No se tocó `SIEX.catCamposRestringidos`.
La prueba contra el DocumentDB corporativo no se ejecutó desde este entorno;
su compatibilidad se considera cubierta por la certificación externa de AWS
Cloud documentada en el expediente privado.

**Concurrencia aprobada.** `addToSet` mantiene unicidad física por documento.
La infraestructura sólo permite un escritor activo entre Java Legacy y NestJS,
por lo que no se implementa resolución de conflictos entre ambos escritores.

### 6. Spring Security y seguridad obligatoria

| Elemento              | Hecho observado                                                                                                                                                       | Evidencia / gap                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Versión               | Parent Spring Boot `2.6.7`; `spring-boot-starter-security`; la versión exacta de Spring Security no está declarada directamente y es administrada por el parent.      | `pom.xml:7-12`, `30-41`; no afirmar una versión exacta sin dependency tree.             |
| Cadena                | `WebSecurityConfigurerAdapter`, sesión `STATELESS`, CSRF deshabilitado, `AuthTokenFilter` antes de `UsernamePasswordAuthenticationFilter`.                            | `WebSecurityConfig.java:33-84`.                                                         |
| Matchers              | Públicos: token, estatus, auth client, Swagger y recursos públicos; `/**/scim/**` exige `ROLE_DSI_SCIM`; `/**/api/**` exige `ROLE_DIVISAS_PORTAL`; resto autenticado. | `WebSecurityConfig.java:39-40`, `72-83`. SIEX cae bajo `ROLE_DIVISAS_PORTAL`.           |
| Token                 | Bearer desde `Authorization`; JWT firmado/validado con RS256 y llave privada configurada; subject, `iat`, `exp`, IP y User-Agent.                                     | `JwtUtils.java:69-102`, `111-177`; `AuthTokenFilter.java:44-83`.                        |
| Claims no demostrados | No hay evidencia en estos componentes de issuer, audience, JWKS, rotación, revocación o scopes.                                                                       | No convertir ausencia de evidencia en decisión de diseño.                               |
| Contexto de identidad | Compara IP remota y User-Agent; copia `x-id-modulo` y `x-id-usuario` al principal sin evidencia de integridad independiente.                                          | `AuthTokenFilter.java:52-70`; riesgo detrás de proxy y de headers no validados.         |
| 401/403               | `AuthEntryPointJwt` devuelve 401; `AuthAccessDeniedHandler` devuelve 403; ambos usan `ResponseApi`.                                                                   | `AuthEntryPointJwt.java:21-46`; `AuthAccessDeniedHandler.java:20-37`.                   |
| CORS/CSRF             | CORS permite origen, headers y métodos wildcard con credenciales; expone `Content-Disposition`; CSRF está deshabilitado.                                              | `WebSecurityConfig.java:74-97`; gap de endurecimiento que no se corrige en este cambio. |
| Método/operación      | No se encontraron anotaciones de autorización por operación/recurso en SIEX; la autorización efectiva es por prefijo/rol.                                             | `WebSecurityConfig.java:78-81`; no hay `@PreAuthorize`/`@Secured` demostrado para SIEX. |
| Logs                  | El filtro excluye la descarga XLSX; las demás rutas pueden registrar body de request/response, usuario e IP.                                                          | `LoggingFilter.java:39-61`, `81-105`; revisar redacción antes de shadow/cutover.        |

**Decisión de seguridad.** El futuro módulo debe usar el adaptador corporativo aprobado en el destino, no copiar literalmente `WebSecurityConfig`. El nombre de header, token, cifrado y claims se configuran sólo con evidencia del contrato vigente. El patrón del repositorio de referencia (`ProxyAuthGuard` y separación de cifrado) es una guía de composición, no prueba de que SIEX tenga cifrado de payload.

**Contrato corporativo confirmado en la referencia.** La autenticación del
proxy usa `ProxyAuthGuard` de `@gs/proxy`; el nombre del header del JWT es
configurable mediante `PROXY_HEADER_NAME` y la verificación usa
`PROXY_SECRET_KEY`. El identificador de acceso usa
`SECURITY_HEADER_NAME`, normalmente `x-id-acceso`, y permite consultar las
llaves asociadas en el servicio de seguridad. El destino debe conservar la
composición documentada en `docs/migration/proxy-auth-guard-spec-impl.md`:
`CorporateProxyGuard` delega el contexto completo al guard corporativo, no
interpreta tokens ni registra headers sensibles.

El cifrado es una preocupación independiente. `CorporateKeysGuard` y
`DataEncryptionInterceptor` (o sus equivalentes corporativos de la referencia,
`UseEncryptionV2`/`KeysGuard`) sólo se aplican si el contrato específico de la
ruta exige cifrado; no se infiere cifrado de payload para SIEX a partir del
repositorio de referencia. La autenticación no se sustituye por cifrado ni
viceversa.

| Caso | Resultado confirmado | Evidencia / límite |
| --- | --- | --- |
| JWT de proxy ausente, inválido o no verificable | HTTP 401 | `ProxyAuthGuard`; no registrar el valor del token. |
| `SECURITY_HEADER_NAME` ausente, expirado o inválido | HTTP 401 | `KeysService`/guard de llaves. |
| ID de acceso presente, pero falla la consulta de llaves | HTTP 401 | La referencia normaliza la falla a 401; conservar causa sólo en logs redactados. |
| Falla posterior de descifrado | Resultado dependiente del adaptador | No etiquetar como 401 sin caracterizar la excepción concreta. |
| Identidad autenticada sin autorización | HTTP 403 no demostrado | La referencia no demuestra roles, claims ni autorización por recurso para este contexto. |
| Issuer, audience, JWKS, scopes, revocación, IP o User-Agent | No demostrados | No agregarlos al diseño ni al guard sin contrato aprobado. |

La matriz es compatible con el envelope `Portal-Divisas`: 401/403 deben pasar
por el filtro corporativo/local aprobado, sin stack traces, secretos, tokens,
llaves ni headers sensibles. La referencia documenta `ProxyAuthGuard` y
`UseEncryptionV2`, pero no demuestra por sí sola el contrato de autorización
de SIEX.

### 7. Calidad operativa y pruebas

**Hechos observados.**

- No hay timeout, retry, circuit breaker, cola ni evento en el paquete SIEX.
- La auditoría es síncrona; las excepciones no controladas caen en `GlobalExceptionHandlerController`, que mapea errores a `ResponseApi` (`GlobalExceptionHandlerController.java:30-126`).
- `LoggingFilter` mide duración con `tiempoInicial`; no se demuestra un `traceId`/`requestId` propio en estos handlers.
- Existen pruebas unitarias de controller, service y DAO en `src/test/java/com/baz/divisas/api/siex/configuraciones`; no se observa una suite E2E, de contrato HTTP, integración con MongoDB real o seguridad negativa específica de SIEX.
- Las pruebas de controller verifican principalmente HTTP 200 y delegación; las de service cubren 404, alta/baja exitosa y errores parciales; las del DAO usan mocks.

**Interpretación.** La cobertura existente es una base de caracterización parcial, no evidencia suficiente para cutover. Deben agregarse fixtures sintéticos, pruebas de contrato Java/Bruno/Nest, seguridad 401/403, payload binario, persistencia y degradación de Bitácora.

**Requisitos operativos pendientes.** Owner de SLO, umbrales de latencia/error,
disponibilidad, métricas de duplicidad/parcialidad, retención de logs y
clasificación de PII. La política aprobada de Bitácora no contempla timeout ni
retry.

**Aprobación de datos y observabilidad.** Las listas de restricciones se
tratan como datos sensibles y se aplica minimización de PII; no se reproducen
valores de negocio en documentación, fixtures, métricas ni logs. La descarga
XLSX queda permitida únicamente para la configuración activa y mediante el
contrato autorizado de `El Portal Divisas`. La auditoría conserva la retención
corporativa vigente, sin fijar un periodo local distinto. Los logs deben estar
redactados y no incluir tokens, credenciales, llaves, headers sensibles,
cuerpos completos ni PII innecesaria. Fixtures y observabilidad usarán datos
sintéticos.

**Aprobación operativa externa.** AWS Cloud Corporativo confirmó mediante
correo y documento corporativo privado los umbrales de latencia, errores,
disponibilidad, duplicidad, parcialidad y la ventana de rollback, así como la
responsabilidad por los roles funcional, seguridad, datos y arquitectura. El
contenido privado no se copia al repositorio; la evidencia debe conservarse en
el expediente corporativo correspondiente y consultarse sólo por los
responsables autorizados.

**Evidencia de paridad de contrato.** La suite de caracterización
`tests/siex-restricted-fields.http.spec.ts` verificó contra fixtures sintéticos
las seis rutas Java/OpenAPI, estados, envelope, correlación, validaciones,
errores parciales, MIME y descarga XLSX. La suite
`tests/siex-restricted-fields.parity.spec.ts` compara además la metadata de
rutas y el envelope normalizado contra el baseline Java/OpenAPI documentado.
La única divergencia intencional es la validación de `idRegla` en PUT/DELETE:
NestJS usa el enum aprobado de cuatro valores; no se ejecutó un dual-runtime ni
se cambió Java, por lo que esta evidencia no constituye cutover.

La configuración de ejemplo fija `MICROSERVICE_PREFIX=/api`; con el
`BASE_PATH` del controller, las rutas resultantes conservan literalmente el
prefijo `/api/siex/configuraciones` del contrato Java/OpenAPI. La versión del
microservicio permanece gobernada por la configuración global existente.

### 8. Diseño TO-BE condicionado

La implementación posterior deberá seguir:

```text
src/modules/siex-restricted-fields/
├── domain/
├── application/
├── infrastructure/
└── presentation/
```

La dependencia será `presentation -> application -> domain <- infrastructure`. Los casos de uso dependerán de puertos; infraestructura implementará repositorio, mapper BSON, ACL de Bitácora y adaptadores corporativos; presentación mapeará DTOs, validación, headers, XLSX y envelope. Esta decisión sigue `migration/ddd-migration-architecture.md:181-235` y el patrón de repositorios/mapper del proyecto de referencia.

No se recomienda un repositorio genérico, compartir modelos legacy, consultar MongoDB desde controllers ni importar módulos de otros contextos. La colección histórica debe configurarse explícitamente como `SIEX.catCamposRestringidos`; cualquier cambio de nombre, forma, índice o validator requiere una decisión de datos independiente.

### 9. Migración Strangler Fig

1. **Baseline y aprobación.** Congelar contrato Java/Bruno/OpenAPI, security matrix, ownership, ACL de Bitácora, clasificación de PII, compatibilidad DocumentDB y criterios cuantitativos.
2. **Vertical slice aislada.** Implementar posteriormente el bounded context en NestJS con dominio puro, puertos, mapper, adapter de persistencia y presentación compatible. No escribir datos durante assessment.
3. **Lecturas primero.** Desplegar rutas de consulta en modo controlado o shadow sólo si no produce efectos ni duplica auditoría; comparar status, envelope, resultado permitido, latencia y correlación contra Java.
4. **Escrituras condicionadas.** Habilitar PUT/DELETE sólo cuando exista
política de auditoría, idempotencia/parcialidad y pruebas negativas aprobadas.
La especificación permite dual-write como capacidad de transición, pero la
infraestructura debe enrutar la escritura a un único sistema activo, sin
actualizaciones concurrentes de Java Legacy y NestJS. Java es la fuente
oficial hasta completar las pruebas de paridad; la reconciliación se limita a
verificar que no existan dos escritores activos y a comparar resultados antes
del cutover.
5. **Cutover gradual.** Cambiar routing por endpoint o consumidor, conservar Java disponible y observar errores, latencia, auditoría, duplicados, PII y disponibilidad.
6. **Rollback.** Revertir routing/configuración hacia Java. No borrar datos, no revertir con drop, no cambiar ownership ni aplicar cambios de esquema como parte del rollback.
7. **Retiro.** Sólo después de estabilidad, reconciliación, aprobación funcional/arquitectónica/seguridad/datos y ventana de rollback; el retiro del Java es una decisión posterior.

## Risks / Trade-offs

- **[Contrato frontend durante la transición]** → tratar `El Portal Divisas`
  como único consumidor aprobado, preservar las rutas Java/OpenAPI y no crear
  aliases para Bruno 140/141.
- **[Bruno contiene rutas incompletas para dos consultas]** → reconciliar tráfico/consumidores contra controller y OpenAPI; no crear aliases por inferencia.
- **[PUT/DELETE no restringen `idRegla` a las cuatro reglas]** → caracterizar comportamiento legacy y aprobar si se conserva o se corrige; no introducir una corrección silenciosa durante migración.
- **[Mutación parcial en lotes]** → preservar la semántica, exponer detalles por campo y definir métricas/reconciliación antes de cambiarla.
- **[Auditoría síncrona sin timeout ni retry]** → tratar altas y bajas como
  `audit-required`; abortar la operación si SIEX o Bitácora no están
  disponibles y definir la coordinación necesaria para evitar persistencia
  parcial.
- **[Dual-write lógico con escritor único en infraestructura]** → conservar
  Java como fuente oficial y garantizar por routing/configuración que sólo un
  sistema escriba en la base en cada momento.
- **[Ausencia de índices más allá de `_id_`]** → medir volumen y `explain` en el entorno objetivo; no crear índices en assessment.
- **[Compatibilidad DocumentDB no probada]** → ejecutar pruebas contra la versión aprobada antes del gate; tratar la compatibilidad como hipótesis, no como hecho.
- **[Autorización amplia por prefijo y headers IP/User-Agent]** → mantener 401/403, construir matriz negativa y confirmar el contrato de proxy; no inventar claims o roles.
- **[CORS wildcard y logging de cuerpos]** → registrar como gap de seguridad, aplicar redacción y endurecimiento sólo con aprobación separada.
- **[Datos de restricciones contienen listas de texto sensibles]** → no copiar valores a fixtures/logs/documentación; aplicar minimización y revisión de PII.
- **[Copia o defaults del repositorio de referencia inducen decisiones incorrectas]** → usarlo sólo para estructura DDD/adaptadores; priorizar Java, Bruno, OpenAPI y configuración vigente del entorno.

## Migration Plan

Los gates de aprobación están completos. En este cambio se autoriza la
implementación de las tareas 3.x–6.x, junto con sus pruebas y adapters, sin
ejecutar shadow, cutover, rollback operativo, dual-write de infraestructura ni
retiro de Java. Las tareas 7.x quedan expresamente fuera hasta una aprobación
posterior.

### Criterios de aceptación del assessment

| Criterio                   | Evidencia requerida                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Alcance funcional completo | Inventario de paquetes, clases, casos de uso, reglas, modelos y pruebas con fuente puntual.                                           |
| API reconciliada           | Tabla de seis endpoints, comparación Java/OpenAPI/Bruno, requests/responses, errores y discrepancias abiertas.                        |
| Persistencia caracterizada | Colección, campos, BSON, consultas, actualizaciones, índice observado, consistencia, concurrencia, idempotencia y límites DocumentDB. |
| Dependencias y ownership   | Mapa que distingue Bitácora síncrona de capacidades no demostradas; owner, consumidores, ACL y bloqueos.                              |
| Seguridad                  | Inventario de versión administrada, filtros, matchers, JWT, claims demostrados/no demostrados, 401/403, CORS, CSRF y logging.         |
| Calidad operativa          | Timeout/retry/circuit breaker/eventos observados, logs, correlación, pruebas existentes y gaps.                                       |
| Migración                  | Strangler, coexistencia, shadow seguro, cutover, rollback, telemetría y gates sin dual-write no aprobado.                             |
| Seguridad documental       | Sin tokens, secretos, llaves privadas, headers reales, PII real ni valores de documentos locales.                                     |

## Open Questions

Estas preguntas son decisiones de aprobación, no supuestos de implementación:

- ¿Qué mecanismo coordinará la operación `audit-required` entre SIEX y Bitácora
  si no existe timeout ni retry?
- ¿Cuál es la versión exacta de Spring Security/Java efectiva en despliegue y cuál es el contrato aprobado del proxy/IdP para NestJS?
- ¿Se conserva la validación IP/User-Agent, o existe un contrato de proxy que la sustituye? No debe decidirse por conveniencia.
- ¿Cuál es la versión objetivo de Amazon DocumentDB y qué pruebas de compatibilidad son obligatorias?
- ¿Qué umbrales de latencia, errores, disponibilidad, duplicidad y ventana de rollback habilitan cutover?
- ¿La descarga puede exponer todas las listas de restricciones o requiere minimización/clasificación adicional?
- ¿Qué reconciliación, métricas y procedimiento de rollback se requieren para
  el dual-write autorizado, manteniendo Java como fuente oficial?
- ¿Cómo se resuelven las actualizaciones concurrentes del mismo registro desde
  Java Legacy y NestJS?

## Artefactos OpenSpec posteriores recomendados

Una vez aprobados este assessment y los owners, crear o actualizar:

- `specs/siex-restricted-fields/spec.md`: contrato funcional reconciliado y escenarios de paridad.
- `docs/contract/siex-restricted-fields-inventory.md`: matriz Java/OpenAPI/Bruno/consumidores.
- `docs/security/siex-security-matrix.md`: 401/403, headers, proxy, claims demostrados, logs y pruebas negativas.
- `docs/architecture/siex-context-map.md`: bounded context, aggregate, ACL de Bitácora y dependencias permitidas.
- `docs/architecture/siex-data-ownership.md`: owner, consumidores, colección, política de acceso y rollback.
- `docs/migration/siex-java-nestjs-parity.md`: baseline, shadow, cutover, métricas y rollback.
- `docs/migration/siex-documentdb-compatibility.md`: operaciones, índices, `explain`, versión destino y resultados.
- ADR de ownership, auditoría, seguridad y compatibilidad de persistencia cuando las decisiones sean aprobadas.
- Matriz de pruebas de dominio, aplicación, persistencia, contrato HTTP, seguridad, descarga XLSX, integración y E2E.
