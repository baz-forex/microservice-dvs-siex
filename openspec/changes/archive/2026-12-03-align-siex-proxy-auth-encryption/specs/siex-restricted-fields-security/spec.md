# Spec Delta

## Purpose

Define la frontera de seguridad observable de las rutas de campos restringidos de
SIEX, incluyendo autenticación corporativa, cifrado selectivo y respuestas
compatibles con el contrato `Portal-Divisas-Configuraciones-Siex`.

## ADDED Requirements

### Requirement: Validar autenticación corporativa en todas las rutas SIEX

El sistema SHALL validar cada petición de campos restringidos con la credencial
del proxy corporativo antes de ejecutar casos de uso o consultar persistencia.

#### Scenario: Credencial válida
- **WHEN** una petición contiene una credencial válida emitida por el proxy
- **THEN** la ruta continúa hacia validación, caso de uso y respuesta normal

#### Scenario: Credencial ausente o inválida
- **WHEN** una petición no contiene una credencial válida
- **THEN** el sistema responde HTTP 401 y no ejecuta casos de uso ni persistencia

#### Scenario: Identidad sin autorización
- **WHEN** el proxy rechaza la autorización de una identidad autenticada
- **THEN** el sistema responde HTTP 403 y no ejecuta casos de uso ni persistencia

### Requirement: Cifrar selectivamente payloads y resultados JSON

El sistema SHALL descifrar las propiedades protegidas del request antes de validar
o ejecutar la operación y SHALL cifrar sólo las propiedades protegidas del
resultado JSON, manteniendo legibles los campos de control del contrato.

#### Scenario: Request con propiedad protegida
- **WHEN** una mutación recibe `restriccion` cifrada con el mecanismo corporativo
- **THEN** el caso de uso recibe el valor descifrado y conserva sin cifrar los
  identificadores y la regla

#### Scenario: Response con propiedades protegidas
- **WHEN** una ruta JSON devuelve elementos con `id` o `descripcion`
- **THEN** esas propiedades se entregan cifradas y `mensaje`, `folio`, `info`,
  `detalles` y estados de operación permanecen legibles; `codigo` permanece
  legible cuando corresponda a una respuesta no `2xx`

#### Scenario: Cifrado inválido
- **WHEN** una propiedad protegida no puede descifrarse o las llaves no están
  disponibles
- **THEN** el sistema rechaza la petición antes del caso de uso y no persiste
  cambios

### Requirement: Preservar la descarga XLSX sin transformación criptográfica

El sistema SHALL devolver la descarga de configuración como archivo binario
íntegro, sin aplicar cifrado JSON al `Buffer` ni modificar sus headers.

#### Scenario: Descarga autorizada
- **WHEN** una identidad autorizada solicita la ruta de descarga
- **THEN** el sistema responde HTTP 200 con `application/vnd.ms-excel`, el nombre
  `CamposRestringidosSIEX.xlsx` y el contenido XLSX válido

### Requirement: Emitir códigos específicos del contrato SIEX

El sistema SHALL omitir la propiedad `codigo` en respuestas `2xx` y SHALL generar,
para respuestas no `2xx`, códigos y URLs de información con el patrón
`<status>.Portal-Divisas-Configuraciones-Siex.<status><status>`.

#### Scenario: Respuesta exitosa 2xx
- **WHEN** una operación autorizada termina con HTTP 200, 201, 202 o 204
- **THEN** la respuesta JSON, cuando exista, omite la propiedad `codigo`

#### Scenario: Petición inválida
- **WHEN** el request incumple las validaciones públicas
- **THEN** la respuesta usa
  `400.Portal-Divisas-Configuraciones-Siex.400400`

#### Scenario: Error no exitoso
- **WHEN** la ruta no encuentra información, rechaza el acceso o falla por una
  causa técnica
- **THEN** usa respectivamente los patrones 401, 403, 404 o 500 con el prefijo
  `Portal-Divisas-Configuraciones-Siex`
