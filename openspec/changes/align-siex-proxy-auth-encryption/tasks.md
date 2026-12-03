# Tasks

## 1. Contrato de respuestas SIEX

- [x] 1.1 Centralizar el prefijo `Portal-Divisas-Configuraciones-Siex` y actualizar
  la construcción de errores corporativos, `info` y headers derivados; verificar
  que todas las respuestas `2xx` omitan la propiedad `codigo` y que los errores
  400, 401, 403, 404 y 500 usen el sufijo `<status><status>`.
- [x] 1.2 Mantener separados los envelopes JSON de la descarga XLSX y actualizar
  las pruebas HTTP para conservar MIME, filename, firma `PK` y contenido binario;
  verificar que ningún interceptor JSON transforme el `Buffer`.
- [x] 1.3 Actualizar fixtures y aserciones de contrato/paridad de SIEX con el nuevo
  prefijo, sin modificar rutas, reglas de negocio ni mensajes públicos no
  relacionados; verificar `pnpm exec vitest run tests/siex-restricted-fields.http.spec.ts tests/siex-restricted-fields.parity.spec.ts`.

## 2. Autenticación del proxy

- [x] 2.1 Revisar la composición de `ProxyModule`, `CommonModule`,
  `CorporateProxyGuard` y `RestrictedFieldsController` para asegurar que todas las
  rutas deleguen el `ExecutionContext` al `ProxyAuthGuard` real; verificar
  metadata de guards y resolución del proveedor en un composition test.
- [x] 2.2 Reemplazar el bypass HTTP basado únicamente en `ProxyDouble` por pruebas
  de frontera que distingan credencial ausente/inválida (401), autorización
  insuficiente (403) y acceso permitido, verificando que no se invoquen casos de
  uso ni persistencia cuando el guard rechaza.
- [x] 2.3 Conservar la redacción de tokens, secretos, llaves y headers en logs y
  respuestas; verificar las pruebas negativas de seguridad sin credenciales ni
  valores corporativos reales.

## 3. Cifrado selectivo de SIEX

- [x] 3.1 Crear las clases de metadata criptográfica de SIEX en presentation,
  marcando `restriccion` para descifrado `AES_GCM` y `id`/`descripcion` para
  cifrado `RSA_OAEP`; verificar metadata con `getEncryptionMethod` y ausencia de
  metadata en envelope, estados, reglas y booleanos de control.
- [x] 3.2 Aplicar `UseDataEncryption` a los handlers JSON de consulta y mutación,
  conservar `CorporateKeysGuard` antes del handler y excluir explícitamente la
  ruta de descarga; verificar el orden de guards/interceptor mediante metadata de
  NestJS.
- [x] 3.3 Probar el interceptor con primitivas criptográficas sintéticas para
  demostrar que `restriccion` llega descifrada al caso de uso y que sólo `id` y
  `descripcion` salen cifrados dentro de `resultado`; verificar que `mensaje`,
  `folio`, `info`, `detalles`, `status`, `activo` e `idRegla` queden legibles y
  que `codigo` sólo aparezca legible en respuestas no `2xx`.
- [x] 3.4 Probar fallas de llaves, material incompleto y ciphertext inválido antes
  del caso de uso; verificar HTTP 401, detalle público seguro y cero llamadas de
  persistencia o mutación.

## 4. Integración y verificación

- [x] 4.1 Actualizar la prueba HTTP completa para cubrir autenticación, cifrado
  selectivo, envelope SIEX, errores públicos y descarga; verificar que el contrato
  no exponga tokens, llaves, PII ni detalles de infraestructura.
- [x] 4.2 Ejecutar `pnpm type-check` y `pnpm lint`; verificar compilación sin
  errores y compatibilidad de decorators, metadata e inyección.
- [x] 4.3 Ejecutar `pnpm architecture`; verificar que la solución mantenga
  presentation -> application -> domain <- infrastructure y no introduzca
  dependencias corporativas en el dominio.
- [x] 4.4 Ejecutar `pnpm build` y la suite específica de SIEX; verificar que el
  artefacto compile, que el rollback por routing siga siendo posible y que no se
  hayan editado archivos generados manualmente.

## Workflow follow-up

- Revisar y aprobar el cambio con seguridad, consumidores y responsables de
  paridad antes de habilitar tráfico cifrado.
- Ejecutar `openspec verify --change "align-siex-proxy-auth-encryption"` antes de
  archivar el cambio.
