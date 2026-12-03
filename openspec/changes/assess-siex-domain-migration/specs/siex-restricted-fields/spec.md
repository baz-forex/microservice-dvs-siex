# Spec Delta

## Purpose

La capability `siex-restricted-fields` administra la configuración de campos restringidos de SIEX y conserva el contrato observable del Portal-Divisas durante una migración gradual. Su límite de datos es `SIEX.catCamposRestringidos`; las bitácoras y la autenticación pertenecen a capacidades externas y se consumen mediante contratos aprobados.

## ADDED Requirements

### Requirement: Listar campos restringidos activos

El sistema SHALL exponer `GET /api/siex/configuraciones/campos-restringidos` y devolver sólo campos activos en el envelope compatible del Portal-Divisas.

#### Scenario: Consulta con información
- **WHEN** una identidad autorizada solicita la lista y existen campos activos
- **THEN** el sistema responde HTTP 200 con `codigo`, `mensaje`, `folio` y `resultado` conforme al contrato legacy

#### Scenario: Consulta sin información
- **WHEN** una identidad autorizada solicita la lista y no existen campos activos
- **THEN** el sistema responde HTTP 404 con el estado de ausencia de información del contrato legacy

### Requirement: Consultar el catálogo de reglas

El sistema SHALL exponer `GET /api/siex/configuraciones/campos-restringidos/reglas` con las cuatro reglas legacy `empiezaCon`, `terminaCon`, `contiene` e `igualA`, incluyendo sus descripciones compatibles.

#### Scenario: Reglas disponibles
- **WHEN** una identidad autorizada solicita las reglas
- **THEN** el sistema responde HTTP 200 con las cuatro opciones y sus identificadores legacy

### Requirement: Consultar restricciones de un campo

El sistema SHALL exponer `GET /api/siex/configuraciones/campos-restringidos/{idCampo}/{idRegla}` y aceptar únicamente los identificadores de regla definidos por el catálogo.

#### Scenario: Campo y regla existentes
- **WHEN** una identidad autorizada solicita un campo activo con una regla activa
- **THEN** el sistema responde HTTP 200 con la descripción del campo y las restricciones de esa regla

#### Scenario: Campo o regla sin información
- **WHEN** la combinación solicitada no existe, está inactiva o no tiene información
- **THEN** el sistema responde HTTP 404 con el envelope de ausencia legacy y no revela detalles de persistencia

### Requirement: Agregar restricciones a varios campos

El sistema SHALL aceptar `PUT /api/siex/configuraciones/campos-restringidos` con una lista no vacía de campos, una regla y una restricción no vacías, aplicando la operación a cada campo solicitado.

#### Scenario: Alta válida
- **WHEN** una identidad autorizada envía un request válido para campos existentes
- **THEN** cada restricción nueva se agrega una sola vez y el sistema responde HTTP 200 si no hay errores

#### Scenario: Restricción o campo no aplicable
- **WHEN** un campo no existe o la restricción ya estaba presente
- **THEN** el sistema reporta el detalle por campo en el envelope y responde HTTP 400 sin deshacer silenciosamente los resultados de los demás campos

### Requirement: Eliminar restricciones de varios campos

El sistema SHALL aceptar `DELETE /api/siex/configuraciones/campos-restringidos` con el mismo request de modificación y retirar únicamente la restricción indicada.

#### Scenario: Baja válida
- **WHEN** una identidad autorizada solicita retirar una restricción existente
- **THEN** la restricción se elimina y el sistema responde HTTP 200

#### Scenario: Restricción o campo inexistente
- **WHEN** el campo o la restricción indicada no existe
- **THEN** el sistema reporta el detalle por campo y responde HTTP 400 conforme al comportamiento legacy

### Requirement: Descargar la configuración

El sistema SHALL exponer `GET /api/siex/configuraciones/campos-restringidos/descarga` y generar un archivo XLSX con la configuración activa.

#### Scenario: Descarga autorizada
- **WHEN** una identidad autorizada solicita la descarga
- **THEN** el sistema responde HTTP 200, usa `application/vnd.ms-excel`, expone `Content-Disposition` y conserva el nombre `CamposRestringidosSIEX.xlsx`

### Requirement: Conservar seguridad y errores públicos

El sistema SHALL proteger todas las rutas SIEX con autenticación y autorización corporativa aprobadas, distinguir HTTP 401 de HTTP 403 y conservar el envelope público sin exponer tokens, llaves, credenciales, PII innecesaria ni detalles internos.

#### Scenario: Credencial ausente o inválida
- **WHEN** se solicita una ruta SIEX sin una credencial válida
- **THEN** el sistema responde HTTP 401 y no consulta ni modifica datos

#### Scenario: Identidad sin autorización
- **WHEN** una identidad autenticada no tiene autorización para la operación
- **THEN** el sistema responde HTTP 403 y no consulta ni modifica datos

#### Scenario: Request inválido o error técnico
- **WHEN** el request incumple validaciones o la persistencia falla
- **THEN** el sistema responde HTTP 400, 404 o 500 según la causa pública y no devuelve stack traces, secretos ni documentos completos de infraestructura

### Requirement: Mantener ownership y auditoría mediante contrato

El sistema SHALL tratar `SIEX.catCamposRestringidos` como dato propio de SIEX y SHALL registrar altas y bajas mediante un puerto o ACL de Bitácora aprobado, sin acceder directamente a colecciones de otros contextos.

#### Scenario: Cambio auditable
- **WHEN** una alta o baja válida modifica una restricción
- **THEN** se emite la auditoría requerida con correlación y sin registrar credenciales ni valores de headers sensibles

#### Scenario: Bitácora no disponible
- **WHEN** falla la auditoría de una operación cuyo nivel de criticidad exige registro
- **THEN** la operación no se completa y el error se reporta conforme a la política aprobada, sin bypass ni doble escritura no autorizada

### Requirement: Permitir coexistencia y rollback

El sistema SHALL coexistir temporalmente con Java, permitir comparación controlada de respuestas y conservar un rollback por routing o configuración hasta que se aprueben seguridad, datos, paridad y operación.

#### Scenario: Shadow sin dual-write
- **WHEN** una solicitud elegible se procesa en modo de comparación
- **THEN** se comparan status, envelope, resultado permitido, latencia y correlación sin duplicar escrituras ni cambiar ownership

#### Scenario: Rollback
- **WHEN** un gate aprobado de error, latencia, disponibilidad, seguridad o datos no se cumple
- **THEN** el tráfico vuelve a Java sin borrar datos ni modificar esquema, índices o validadores como parte del rollback
