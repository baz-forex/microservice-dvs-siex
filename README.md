# Divisas Migration Template

Plantilla base para futuras migraciones de microservicios Divisas con NestJS,
DDD y arquitectura hexagonal.

## Requisitos

- Node.js `26.12.1`
- pnpm `12.5.1`
- AWS CLI y acceso al repositorio privado de CodeArtifact

Las versiones están fijadas en `.nvmrc`, `.node-version`, `package.json` y
`pnpm-workspace.yaml`.

## Configuración local

```bash
nvm use
cp .env.example .env
./downloadeps.sh
```

No uses `pnpm install` directamente: `downloadeps.sh` administra el acceso
temporal al repositorio privado y limpia las credenciales al terminar.

## Estructura

```text
src/
├── common/       # Adaptadores y componentes corporativos compartidos
├── config/       # Configuración y validación de entorno
├── modules/
│   └── common/   # Composición de módulos compartidos
└── main.ts       # Entrada de la aplicación
```

Una futura migración debe mantener la dirección:

```text
presentation -> application -> domain <- infrastructure
```

El dominio no debe importar NestJS, Express, bases de datos ni paquetes de
infraestructura.

## Comandos

```bash
pnpm lint
pnpm type-check
pnpm architecture
pnpm build
pnpm start
pnpm start:dev
pnpm smoke
```

`pnpm smoke` usa `PORT` y `/health`. No interpreta el prefijo ni la versión
configurados para el servicio.

## Seguridad

- No registrar tokens, secretos, llaves, PII ni valores de headers sensibles.
- Conservar `x-correlation-id`, `x-request-id` y `x-trace-id` para diagnóstico
  cuando estén disponibles.
- `CorporateProxyGuard` debe delegar la autenticación en `ProxyAuthGuard` de
  `@gs/proxy`.
- `UseDataEncryption` es independiente de la autenticación y recibe las clases
  de request/response que defina cada bounded context.

La descripción del patrón de autenticación está en
[`docs/migration/proxy-auth-guard-spec-impl.md`](docs/migration/proxy-auth-guard-spec-impl.md).

## OpenSpec

Los cambios planificados viven en `openspec/changes/`. Para validar un cambio:

```bash
openspec validate "<change-name>" --type change --strict
```
