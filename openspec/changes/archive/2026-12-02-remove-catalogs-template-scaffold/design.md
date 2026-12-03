# Design

## Context

El estado actual y la motivación están descritos en `proposal.md`. La implementación existente combina dos responsabilidades:

1. `CorporateProxyGuard`, aplicado al controlador mediante `@UseGuards`, delega la autenticación al `ProxyAuthGuard` provisto por `@gs/proxy`.
2. `UseCatalogEncryption` registra metadata, `CorporateKeysGuard` e interceptación de cifrado, pero el interceptor y los DTOs contienen reglas específicas de catálogos (`activo`, tipos `Catalog*` y el envelope de `Portal-Divisas`).

El template debe conservar la infraestructura corporativa compartida que tenga consumidores, pero no debe conservar nombres ni reglas de un bounded context eliminado.

## Goals / Non-Goals

**Goals:**

- Retirar completamente el bounded context `catalogs` y su superficie HTTP.
- Mantener una utilidad de cifrado reutilizable llamada `UseDataEncryption`, separada de cualquier módulo de negocio.
- Mantener documentado el flujo `CorporateProxyGuard -> ProxyAuthGuard` en `docs/migration/proxy-auth-guard-spec-impl.md`.
- Dejar configuración, dependencias y documentación coherentes con una plantilla sin catálogos.
- Permitir que una futura migración proporcione sus propios DTOs de request/response al decorador genérico.

**Non-Goals:**

- No crear un nuevo endpoint, controlador o capability de negocio.
- No conservar DTOs, campos, colecciones, repositorios o reglas de cifrado específicas de catálogos.
- No cambiar el contrato interno de `@gs/proxy` ni implementar una autenticación propia.
- No agregar nuevas pruebas automatizadas; las pruebas existentes se eliminan como parte de la limpieza solicitada.

## Decisions

### 1. Extraer el cifrado a una utilidad compartida y genérica

Se moverá el decorador y su interceptor a una ubicación compartida bajo `src/common/`, con nombres `UseDataEncryption` y `DataEncryptionInterceptor`. El decorador seguirá recibiendo las clases de deserialización y serialización como argumentos, de modo que cada futura migración pueda definir sus campos protegidos sin introducir nombres de negocio en el template.

Se eliminará del interceptor compartido la lógica de `activo`, `CatalogRequest`, `RAW_RESULT_KEY`, `CatalogEncryptionInterceptor` y las comprobaciones específicas del envelope de catálogos. La adaptación de contratos especiales, si alguna migración futura la necesita, pertenecerá a esa migración y no al componente común.

**Alternativas consideradas:**

- Eliminar todo el cifrado junto con `catalogs`: descartado porque el template debe conservar un punto de extensión corporativo reutilizable.
- Mantener `CatalogEncryptionInterceptor` y solo renombrar el decorador: descartado porque conservaría acoplamiento semántico y nombres específicos del módulo eliminado.

### 2. Mantener la separación entre proxy y cifrado

La documentación mostrará que `@UseGuards(CorporateProxyGuard)` protege a nivel de controlador y delega en `ProxyAuthGuard`. `UseDataEncryption` seguirá siendo una preocupación independiente: agrega el guard de llaves y el interceptor de cifrado a nivel de ruta mediante `applyDecorators`.

No se reemplazará `ProxyAuthGuard`, no se duplicará su validación y no se registrarán tokens, secretos o headers reales.

### 3. Eliminar configuración específica, conservar la compartida

Se eliminarán `CATALOGS_DB`, `COLLECTION_KEYS`, nombres de colecciones, rutas de catálogo, errores y textos de documentación específicos. Las variables de proxy, seguridad, monitoreo y los módulos corporativos se conservarán únicamente si tienen referencias fuera de `catalogs`.

La decisión se verificará mediante búsqueda de referencias y compilación, no mediante eliminación indiscriminada de paquetes compartidos.

### 4. Tratar las eliminaciones de pruebas existentes como trabajo del usuario

El working tree ya marca las pruebas como eliminadas. El apply no las restaurará ni las reemplazará. La validación se enfocará en detectar tests residuales, imports rotos, referencias de catálogo y compilación del template.

## Risks / Trade-offs

- [Riesgo] Al quitar el adaptador específico puede cambiar el comportamiento del cifrado en futuros usos. -> Mitigación: dejar `UseDataEncryption` parametrizable y documentar que las reglas de contrato deben vivir en el bounded context consumidor.
- [Riesgo] Algunas dependencias corporativas pueden parecer exclusivas de `catalogs` aunque sean usadas por `CommonModule`. -> Mitigación: revisar consumidores antes de modificar `package.json` o `CommonModule`.
- [Riesgo] Eliminar variables de entorno puede romper despliegues que aún usen la configuración anterior. -> Mitigación: documentar el cambio breaking y validar `.env.example`, `validate-env.ts` y `config.ts` de forma conjunta.
- [Riesgo] La documentación podría describir detalles internos no disponibles de `@gs/proxy`. -> Mitigación: documentar solo el contrato observable: inyección, delegación, resultado booleano o excepción, y señalar la librería como fuente de la validación concreta.

## Migration Plan

1. Extraer y generalizar la utilidad de cifrado.
2. Crear la documentación del flujo de autenticación antes de eliminar el código que sirve como evidencia.
3. Eliminar el módulo `catalogs` y sus referencias de composición, configuración, documentación y dependencias sin consumidores.
4. Ejecutar búsquedas de residuos y las validaciones `pnpm type-check`, `pnpm architecture` y `pnpm build`.
5. Si la compilación o la validación de configuración falla, restaurar el conjunto coherente de archivos del cambio, no archivos aislados, y repetir el inventario de consumidores.

## Open Questions

No quedan preguntas abiertas que cambien el alcance o la estrategia. Los DTOs concretos de una futura migración serán definidos por esa migración al invocar `UseDataEncryption`.
