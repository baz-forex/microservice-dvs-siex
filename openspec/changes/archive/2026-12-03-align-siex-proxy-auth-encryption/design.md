# Design

## Context

El controlador de SIEX aplica `CorporateProxyGuard`, cuyo único propósito es
adaptar el ciclo de vida de NestJS al `ProxyAuthGuard` de `@gs/proxy`. El módulo
común ya importa y exporta `ProxyModule` y `CryptoModule`, pero la prueba HTTP
actual sustituye el guard por un double y ninguna ruta usa `UseDataEncryption`.

La referencia `microservice-dvs-catalogs` conserva esta separación: guard de proxy
a nivel de controlador, guard de llaves e interceptor de cifrado a nivel de ruta.
El interceptor corporativo aplica metadata por nombre de propiedad y recorre
objetos anidados, por lo que los campos del envelope deben quedar sin metadata de
cifrado.

## Goals / Non-Goals

**Goals:**

- Garantizar que el guard de SIEX delegue al proveedor real de `ProxyAuthGuard` y
  que 401/403 ocurran antes de casos de uso y persistencia.
- Componer cifrado corporativo sólo en handlers JSON seleccionados.
- Descifrar `restriccion` en mutaciones y cifrar `id`/`descripcion` en resultados
  JSON, usando los algoritmos corporativos definidos por la referencia.
- Mantener legibles envelope, correlación, estados de operación y errores.
- Emitir el prefijo específico `Portal-Divisas-Configuraciones-Siex` en códigos no
  `2xx`, URLs de información y headers derivados.
- Mantener la descarga XLSX como respuesta binaria no cifrada.

**Non-Goals:**

- Implementar JWT, llaves, algoritmos o consultas de seguridad propias.
- Cifrar tokens, headers, `codigo`, `mensaje`, `folio`, `info`, `detalles`,
  `status`, `activo` o `idRegla`.
- Cambiar reglas de dominio, persistencia, ownership o auditoría de SIEX.
- Cambiar el MIME, filename o contenido de la descarga.
- Generalizar el prefijo SIEX como contrato de otros bounded contexts.

## Decisions

### Mantener el adaptador `CorporateProxyGuard`

Se conservará el adaptador local porque es el punto de composición documentado
por el proyecto y la referencia. Su método delegará el `ExecutionContext` completo
al `ProxyAuthGuard` inyectado y no validará headers ni tokens por separado.

La composición productiva dependerá de `ProxyModule` exportado por `CommonModule`.
Las pruebas tendrán dos niveles: una prueba del adaptador que verifica la
delegación y una prueba de frontera que cubre el rechazo de credencial sin permitir
que un double convierta la prueba HTTP principal en un bypass silencioso.

Alternativa descartada: aplicar directamente `@UseGuards(ProxyAuthGuard)` y
eliminar el adaptador. Aunque es válido en la guía genérica, ocultaría el punto
de composición que el servicio y la referencia ya establecieron.

### Usar `UseDataEncryption` con clases de metadata propias de SIEX

Se crearán clases de request y response en presentation. La clase de request
marcará `restriccion` con `AES_GCM`; la clase de response marcará `id` y
`descripcion` con `RSA_OAEP`. Las propiedades no marcadas permanecerán sin
transformación, incluso cuando estén dentro de `resultado`.

El decorador se aplicará a las rutas JSON que consultan o mutan datos. La descarga
no lo usará. `CorporateKeysGuard` continuará siendo el responsable de obtener y
validar el material criptográfico antes del handler; `DataEncryptionInterceptor`
seguirá delegando al interceptor corporativo.

Alternativa descartada: cifrar todos los strings recursivamente. Rompería reglas,
estados, correlación y el envelope público, además de ampliar el contrato sin
aprobación.

### Centralizar el prefijo del contrato SIEX

El prefijo se definirá como una constante de presentación del servicio y se usará
para respuestas no `2xx` y sus errores corporativos:

`<status>.Portal-Divisas-Configuraciones-Siex.<status><status>`

El mismo código alimentará `info`, `x-codigo`, `x-mensaje`, `x-folio` y
`x-detalle` cuando corresponda en respuestas no `2xx`. Las respuestas `2xx`
omitirán la propiedad JSON `codigo`. La generación de 204 se mantendrá separada
de la semántica HTTP: ninguna ruta existente se cambiará de 200 a 204 sólo por
cambiar el código, y cualquier respuesta sin contenido deberá conservar la regla
HTTP aprobada por el contrato legacy.

Alternativa descartada: reemplazar globalmente el texto `Portal-Divisas` sin una
constante o contexto SIEX. Eso produciría acoplamiento accidental en health u
otros bounded contexts.

### Probar con dobles criptográficos, no con secretos reales

Las pruebas de cifrado usarán metadata real y dobles controlados de las primitivas
corporativas para comprobar que `restriccion` se descifra y que `id`/`descripcion`
se cifran. No se versionarán tokens, llaves privadas, PII ni headers reales.

## Risks / Trade-offs

- **[Riesgo]** La consulta de llaves añade una dependencia previa a cada ruta
  cifrada. -> **Mitigación:** validar material incompleto como 401 y probar que el
  caso de uso no sea invocado.
- **[Riesgo]** Cifrar `id` y `descripcion` cambia el contrato para consumidores
  que esperan texto plano. -> **Mitigación:** documentar la selección explícita,
  probar request/response y ejecutar la comparación de paridad antes del cutover.
- **[Riesgo]** El interceptor puede afectar objetos anidados con la misma clave.
  -> **Mitigación:** mantener clases de metadata mínimas y verificar el envelope
  completo en pruebas HTTP.
- **[Riesgo]** El prefijo específico puede afectar pruebas o consumidores que aún
  esperan `Portal-Divisas`. -> **Mitigación:** actualizar fixtures SIEX, validar
  todos los statuses públicos y conservar rollback por routing.
- **[Riesgo]** Un `Buffer` tratado como objeto puede corromper XLSX. ->
  **Mitigación:** no aplicar el decorador a `download` y probar firma `PK`, MIME y
  `Content-Disposition`.

## Migration Plan

1. Implementar composición y metadata detrás de pruebas unitarias.
2. Actualizar pruebas HTTP y fixtures del envelope SIEX.
3. Ejecutar type-check, arquitectura, pruebas de seguridad, paridad y build.
4. Desplegar detrás del routing existente, comparando 401/403, códigos, campos
   cifrados, latencia y descargas.
5. Revertir por routing a Java si falla autenticación, desencriptado, paridad,
   disponibilidad o integridad del XLSX; no modificar datos para hacer rollback.
