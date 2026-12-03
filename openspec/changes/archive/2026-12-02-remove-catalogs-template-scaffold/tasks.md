# Tasks

## 1. Preservar y generalizar las piezas reutilizables

- [x] 1.1 Crear `docs/migration/proxy-auth-guard-spec-impl.md` antes de retirar el código de catálogos; documentar `@UseGuards(CorporateProxyGuard)`, la delegación a `ProxyAuthGuard`, el orden frente a `UseDataEncryption` y los límites de `@gs/proxy`, verificando que el archivo exista y no contenga secretos, tokens ni headers reales.
- [x] 1.2 Extraer la utilidad compartida de cifrado a `src/common/` con los nombres `UseDataEncryption` y `DataEncryptionInterceptor`; conservar la inyección de las clases de request/response y eliminar reglas específicas como `activo`, `CatalogRequest`, `Catalog*` y el envelope de catálogos, verificando con `pnpm type-check` que sus imports y metadata sean válidos.

## 2. Retirar el bounded context de catálogos

- [x] 2.1 Eliminar `src/modules/catalogs/` y retirar su registro desde `src/app.module.ts`, verificando que no existan imports de `CatalogsModule`, `CatalogsController` ni rutas `/api/catalogos`.
- [x] 2.2 Limpiar `src/config/config.ts`, `src/validate-env.ts`, `src/config/collection-keys.ts`, `src/common/errors.ts`, `src/common/all-exceptions.filter.ts` y `src/common/corporate-error.ts` de símbolos y mensajes exclusivos de catálogos, verificando con una búsqueda sensible a mayúsculas que no queden referencias.
- [x] 2.3 Actualizar `src/main.ts`, `README.md`, `.env.example`, `package.json` y cualquier configuración de build para eliminar nombres, descripción, variables, scripts y dependencias que ya no tengan consumidores; verificar que cada dependencia conservada tenga al menos un import o uso compartido.
- [x] 2.4 Conservar las eliminaciones de `tests/**` ya presentes en el working tree y retirar cualquier fixture, herramienta o configuración de pruebas residual, verificando que no existan archivos `*.test.*`, `*.spec.*` ni referencias a los módulos eliminados fuera de artefactos históricos o del propio cambio OpenSpec.

## 3. Verificación de la plantilla

- [x] 3.1 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm build`, verificando que TypeScript, las reglas de dependencias y la compilación de `src` terminen correctamente.
- [x] 3.2 Ejecutar una búsqueda final de `catalogs`, `Catalogos`, `CATALOG_`, `UseCatalogEncryption` y `CatalogEncryption`, verificando que únicamente permanezcan menciones justificadas en el cambio OpenSpec o en la documentación histórica del flujo solicitado.
- [x] 3.3 Revisar el diff completo y el estado de Git, verificando que no se hayan revertido eliminaciones del usuario, que no se hayan modificado credenciales y que el rollback pueda realizarse restaurando el conjunto coherente del cambio.
