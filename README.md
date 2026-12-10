# `microservice-dvs-siex`

Microservicio NestJS para la migración del módulo **SIEX de Portal Divisas**.
Administra la configuración de campos restringidos con DDD y arquitectura
hexagonal.

## Estado actual

- El bounded context `siex-restricted-fields` implementa consulta, modificación
  y descarga XLSX de campos restringidos.
- Las mutaciones requieren auditoría. El adaptador actual de Bitácora es
  `fail-closed`: no realiza llamadas, no reintenta y rechaza la operación hasta
  que se componga el contrato corporativo aprobado.
- La paridad HTTP se verifica con fixtures sintéticos; no se deben usar datos
  reales en pruebas, documentación o logs.

## Requisitos

- Node.js `26.12.1`
- pnpm `12.5.1`
- AWS CLI y acceso al repositorio privado de CodeArtifact

Las versiones están fijadas en `.nvmrc`, `.node-version`, `package.json` y
`pnpm-workspace.yaml`.

### Stack tecnológico

| Categoría | Tecnología | Versión o uso |
| --- | --- | --- |
| Runtime | Node.js | `26.12.1` |
| Lenguaje | TypeScript | `^5.7.2` |
| Framework | NestJS | `^11.0.0` |
| Servidor HTTP | Express mediante `@nestjs/platform-express` | `^11.0.0` |
| Base de datos | MongoDB | Colección `SIEX.catCamposRestringidos` |
| Driver de base de datos | `mongodb` | `^7.9.1` |
| Validación | `class-validator` y `class-transformer` | Validación y transformación de DTOs |
| Documentación API | `@nestjs/swagger` | `^11.0.0` |
| Pruebas | Vitest y Supertest | Pruebas unitarias y HTTP |
| Gestor de paquetes | pnpm | `12.5.1` |

## Configuración local

```bash
nvm use
cp .env.example .env
./downloadeps.sh
```

No uses `pnpm install` directamente. `downloadeps.sh` configura temporalmente
el acceso a CodeArtifact y limpia las credenciales al terminar.

`MICROSERVICE_PORT` es obligatorio. Completa el resto de variables conforme al
ambiente y al gestor corporativo de secretos; nunca agregues tokens, llaves,
credenciales, URIs reales o PII a `.env`, fixtures o el repositorio.

Variables relevantes:

| Variable | Uso |
| --- | --- |
| `MICROSERVICE_PORT` | Puerto TCP del servicio. |
| `MICROSERVICE_URL` | URL base publicada; por defecto usa `localhost` y el puerto configurado. |
| `MICROSERVICE_PREFIX` / `MICROSERVICE_VERSION` | Prefijo y versión URI; por defecto `/api` y `1`. |
| `SIEX_DATABASE_URI` / `SIEX_DATABASE_NAME` | Persistencia de SIEX. |
| `SIEX_COLLECTION_NAME` | Colección de campos restringidos; por defecto `catCamposRestringidos`. |
| `PROXY_HEADER_NAME` / `SECURITY_HEADER_NAME` | Nombres configurables de headers del proxy. |
| `AWS_LOG_ENABLED` y variables `AWS_LOG_*` | Monitoreo y logging corporativo. |

## Ejecución y validación

```bash
pnpm lint
pnpm type-check
pnpm architecture
pnpm build
pnpm start
pnpm start:dev
pnpm exec vitest run
```

`lint` y `type-check` ejecutan la comprobación de TypeScript. `architecture`
valida que las dependencias respeten las capas del dominio.

El script `pnpm smoke` está declarado en `package.json` y usa `PORT` y
`/health`, sin interpretar `MICROSERVICE_PREFIX` ni `MICROSERVICE_VERSION`.
Actualmente requiere que exista `scripts/smoke.js` en el entorno de ejecución.

## Endpoints operativos públicos

Con la configuración predeterminada, el servicio expone:

| Método | Ruta | Respuesta exitosa |
| --- | --- | --- |
| `GET` | `/api/v1/health` | `{ "mensaje": "Operación exitosa.", "folio": "...", "resultado": "Ok" }` |
| `GET` | `/api/v1/status` | `{ "mensaje": "Operación exitosa.", "folio": "...", "resultado": {} }` |

`health` y `status` son endpoints públicos: no requieren `token` ni
`x-id-acceso`. La correlación se genera internamente por solicitud y se usa para
el folio, logs y auditoría; no se exige ni se emite como header HTTP. SIEX no
expone ni persiste métricas y no agrega un backend de métricas de reemplazo. Las
respuestas exitosas no incluyen `codigo`.

Estas dos rutas son operativas y están separadas de las seis operaciones SIEX
protegidas documentadas abajo. El smoke heredado usa `/health` y la variable
`PORT`; para validar la aplicación configurada debe solicitarse la ruta
versionada `/api/v1/health`.

## API SIEX

Con la configuración predeterminada, la ruta base es:

```text
/api/v1/api/siex/configuraciones/campos-restringidos
```

Todas las rutas están protegidas por el proxy corporativo. Las respuestas JSON
usan el envelope `Portal-Divisas`; los errores no deben exponer detalles
internos.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/` | Lista los campos restringidos activos. |
| `GET` | `/reglas` | Lista las reglas disponibles. |
| `GET` | `/:idCampo/:idRegla` | Consulta la restricción de un campo y regla. |
| `PUT` | `/` | Agrega una restricción a uno o más campos. |
| `DELETE` | `/` | Elimina una restricción de uno o más campos. |
| `GET` | `/descarga` | Descarga `CamposRestringidosSIEX.xlsx`. |

El cuerpo de `PUT` y `DELETE` contiene:

```json
{
  "idsCampos": ["synthetic-field"],
  "idRegla": "contiene",
  "restriccion": "synthetic-value"
}
```

Reglas válidas: `empiezaCon`, `terminaCon`, `contiene` e `igualA`. La descarga
responde con `application/vnd.ms-excel`; las rutas JSON aplican el cifrado
corporativo selectivo definido por SIEX.

SIEX requiere únicamente los headers de autenticación configurados (por defecto
`token` y `x-id-acceso`). La correlación es interna: los headers `x-id-*` de
trazabilidad se ignoran y nunca se emiten en respuestas. Los valores de
autenticación nunca deben registrarse.

## Arquitectura

```text
src/
├── common/                         # Componentes corporativos compartidos
├── config/                         # Configuración y validación de entorno
└── modules/
    ├── common/                     # Composición de proxy, salud y criptografía
    └── siex-restricted-fields/
        ├── domain/                 # Entidades, reglas e invariantes
        ├── application/            # Casos de uso y puertos
        ├── infrastructure/         # MongoDB, mappers, auditoría y XLSX
        └── presentation/           # Controller, DTOs, guards y cifrado
```

La dirección de dependencias es:

```text
presentation -> application -> domain <- infrastructure
```

El dominio no importa NestJS, Express, MongoDB, HTTP ni paquetes de
infraestructura. Los controladores delegan en casos de uso y la infraestructura
implementa los puertos definidos por las capas internas.

## Seguridad y observabilidad

- No registrar tokens, secretos, llaves, credenciales, PII ni cuerpos completos.
- El logging HTTP conserva sólo método, ruta sin query, estado, duración y
  correlación interna; la redacción aplica antes de consola, monitoreo y
  archivos temporales.
- `AWS_LOG_ENABLED=false` conserva logging local seguro y no inicia el ciclo de
  monitoreo; con monitoreo habilitado, la configuración exige las variables
  corporativas y un directorio temporal escribible.
- `hpropagate` está preparado para futuras llamadas externas con una allowlist
  de tracing aprobada, sin emitir headers de correlación ni propagar
  credenciales. Bitácora permanece fuera de este cambio.
- `CorporateProxyGuard` delega la autenticación en `ProxyAuthGuard` de
  `@gs/proxy`.
- La autenticación/autorización del proxy es independiente del cifrado de datos.
- Las operaciones de auditoría son `audit-required`; no existe bypass local.
- SIEX no expone ni persiste métricas, ni ofrece dashboards, endpoints o
  exportadores de métricas. La observabilidad operativa disponible permanece en
  los logs corporativos sanitizados y la correlación interna.

Consulta el detalle de composición en
[`docs/migration/proxy-auth-guard-spec-impl.md`](docs/migration/proxy-auth-guard-spec-impl.md).

## Pruebas

Las suites de `tests/` cubren:

- dominio e invariantes;
- contrato HTTP y envelope;
- composición de módulos;
- seguridad, autenticación y cifrado;
- persistencia y MongoDB local;
- paridad contra el contrato Java/OpenAPI.

Usa únicamente datos sintéticos y configura MongoDB local cuando ejecutes la
prueba de integración correspondiente.

## Documentación y OpenSpec

- [Arquitectura DDD y hexagonal](docs/architecture.md)
- [Patrón de autenticación y cifrado](docs/migration/proxy-auth-guard-spec-impl.md)
- [Cambios OpenSpec](openspec/changes/)

Para consultar o validar cambios planificados:

```bash
openspec list --json
openspec status --change "<change-name>"
openspec validate "<change-name>" --type change --strict
```

No archives un cambio hasta contar con la evidencia de pruebas, paridad,
seguridad, datos y operación requerida por sus tareas.
