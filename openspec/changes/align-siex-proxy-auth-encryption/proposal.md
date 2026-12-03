# Proposal

## Why

Las rutas de SIEX exponen actualmente `CorporateProxyGuard`, pero la cobertura HTTP
usa un double y no demuestra que la validación productiva de `ProxyAuthGuard` se
ejecute. Además, el adaptador `UseDataEncryption` está disponible pero no está
compuesto en ningún handler, por lo que los payloads y respuestas todavía viajan
sin el cifrado corporativo solicitado.

La corrección alinea SIEX con el patrón del repositorio de referencia, conserva la
separación entre autenticación y criptografía y fija el envelope observable con el
prefijo `Portal-Divisas-Configuraciones-Siex`.

## What Changes

- Verificar y ajustar la composición del guard para que todas las rutas protegidas
  deleguen en el `ProxyAuthGuard` real de `@gs/proxy`, sin autenticación paralela ni
  bypass en pruebas.
- Aplicar `UseDataEncryption` únicamente a las rutas JSON que requieran la
  capacidad, con clases de request/response específicas de SIEX.
- Proteger una selección determinista de propiedades para probar el flujo:
  `restriccion` en el request mediante `AES_GCM`, y propiedades de datos de negocio
  como `id` y `descripcion` en el resultado mediante `RSA_OAEP`.
- Mantener legibles el envelope, `mensaje`, `folio`, `info`, `detalles`, estados de
  operación, reglas, valores booleanos de control y respuestas de error; omitir la
  propiedad `codigo` en todas las respuestas `2xx`.
- Mantener la descarga XLSX fuera del interceptor de cifrado para no transformar el
  `Buffer`, el MIME ni `Content-Disposition`.
- Emitir códigos, información y headers de error no `2xx` con el patrón:
  `\<status\>.Portal-Divisas-Configuraciones-Siex.\<status\>\<status\>`.
- Agregar pruebas de composición, orden de guards, cifrado/descifrado selectivo,
  errores 401/403 y compatibilidad del contrato HTTP.

## Capabilities

### New Capabilities

- `siex-restricted-fields-security`: Autenticación corporativa, cifrado selectivo y
  envelope de errores de las rutas de campos restringidos de SIEX.

### Modified Capabilities

- Ninguna. El repositorio no tiene una spec durable existente registrada para esta
  capability; se crea una nueva frontera de seguridad específica de SIEX.

## Impact

- Controlador y guard de presentación de
  `src/modules/siex-restricted-fields/presentation/`.
- Nuevas clases de metadata criptográfica y composición de
  `UseDataEncryption`.
- Formateadores globales de respuesta y error para el prefijo específico de SIEX.
- Pruebas HTTP y unitarias de seguridad, criptografía y contrato.
- Dependencias corporativas existentes `@gs/proxy` y `@gs/crypto`; no se agregan
  proveedores de identidad ni algoritmos propios.
