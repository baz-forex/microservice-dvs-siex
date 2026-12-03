# Proposal

## Why

El repositorio se convertirá en una plantilla para futuras migraciones, pero actualmente conserva el bounded context `catalogs`, sus endpoints, configuración, dependencias y pruebas. Esto mantiene comportamiento específico de una migración anterior y dificulta reutilizar el proyecto como base neutral.

## What Changes

- **BREAKING**: eliminar el módulo completo `src/modules/catalogs/` y sus endpoints de catálogo.
- Eliminar las referencias de catálogos desde el módulo raíz, bootstrap, configuración, validación de entorno, documentación y archivos de ejemplo.
- Eliminar las pruebas, fixtures y herramientas de prueba existentes relacionadas con el servicio actual; se respetan las eliminaciones ya presentes en el working tree.
- Generalizar `UseCatalogEncryption` a `UseDataEncryption`, incluyendo nombres de archivos, clases, imports y referencias, sin asociarlo a un módulo específico.
- Crear `docs/migration/proxy-auth-guard-spec-impl.md` con la implementación observada de `@UseGuards(CorporateProxyGuard)`, su delegación a `ProxyAuthGuard` y su relación con `UseDataEncryption`.
- Revisar dependencias npm y artefactos de configuración para retirar únicamente lo que quede sin consumidores después de la eliminación.
- Conservar los componentes corporativos compartidos que sigan siendo usados por el template, sin exponer ni registrar credenciales, tokens, PII o headers reales.

## Capabilities

### New Capabilities

No se introducen capacidades funcionales nuevas. El decorador generalizado es una refactorización reutilizable de una capacidad existente, no un contrato de negocio independiente.

### Modified Capabilities

No existen especificaciones duraderas registradas en `openspec/specs/`. El cambio se declara con `skip_specs: true` porque su alcance es retirar funcionalidad específica, limpiar la plantilla, documentar el comportamiento actual y generalizar nombres internos.

## Impact

- **Código**: `src/modules/catalogs/` y sus consumidores en `src/app.module.ts`, `src/main.ts`, configuración, validación de entorno y errores.
- **HTTP**: se eliminan las rutas `/api/catalogos/*`; no deben quedar rutas TEF ni endpoints de catálogo.
- **Seguridad**: la documentación preserva el flujo `CorporateProxyGuard -> ProxyAuthGuard`; la autenticación y el cifrado permanecen conceptualmente separados.
- **Dependencias**: pueden cambiar `package.json`, lockfile y configuración de MongoDB/DocumentDB si dejan de tener consumidores.
- **Pruebas**: se validará que no existan tests ni referencias de catálogo residuales y que el template compile con sus componentes compartidos.
- **Rollback**: restaurar el commit de este cambio o recuperar los archivos eliminados y sus referencias antes de aplicar una nueva migración sobre la plantilla.
- **Telemetría**: las validaciones deberán conservar `requestId`/`traceId` cuando aplique y no registrar valores de autenticación, cifrado ni headers sensibles.
