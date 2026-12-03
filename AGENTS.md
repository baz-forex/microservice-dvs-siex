# Instrucciones para agentes

> **Reglas críticas**
>
> - No expongas ni registres tokens, credenciales, llaves privadas, PII o headers reales.
> - Antes de editar código, declara el plan, archivos afectados, dependencias y pruebas requeridas.
> - Conserva el contrato `Portal-Divisas`; compara cambios contra Java/Bruno, no contra los defaults de Nest.
> - Usa nombres de código en **inglés** y conversa con el usuario en **español de México**.

## 1. Mapa rápido

| Tema | Fuente / regla |
|---|---|
| Entrada de la aplicación | `src/main.ts` |
| Módulo principal | `src/app.module.ts` |
| Componentes compartidos | `src/common/` y `src/modules/common/` |
| Documentación de migración | `docs/migration/` |
| Configuración local | `.env.example` → `.env` |
| OpenSpec | `openspec/config.yaml` |
| Skills del proyecto | `.agents/skills/` |
| Node | `v26.12.1`, fijado en `package.json`, `.nvmrc`, `.node-version` y `pnpm-workspace.yaml` |
| pnpm | `12.5.1`, declarado en `package.json` |
| NestJS | `v11.x` para el núcleo y CLI (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/swagger`, `@nestjs/cli`) |

Este repositorio contiene un único paquete NestJS v11.x; no es un monorepo. Usa
**DDD estricto** y arquitectura hexagonal; cada bounded context debe separar:

```text
presentation -> application -> domain <- infrastructure
```

La dirección de dependencias siempre apunta hacia el dominio:

| Capa | Responsabilidad | Puede depender de |
|---|---|---|
| `presentation` | HTTP, DTOs, headers, serialización y mapeo de entrada/salida | `application`, contratos de presentación |
| `application` | Casos de uso, coordinación y transacciones del caso de uso | `domain` y puertos |
| `domain` | Entidades, reglas, invariantes, modelos y puertos | Solo TypeScript/base del lenguaje |
| `infrastructure` | MongoDB/DocumentDB, proxy, adaptadores externos y mappers | `application`/`domain` para implementar puertos |

Reglas de DDD estricto:

- El dominio no importa NestJS, Express, MongoDB, Mongoose, HTTP, seguridad ni paquetes de infraestructura.
- Los controladores no contienen reglas de negocio ni acceden directamente a repositorios; delegan en casos de uso.
- Los casos de uso dependen de puertos/interfaces, nunca de implementaciones concretas.
- La infraestructura implementa puertos y no debe filtrarse hacia el dominio.
- Los DTOs y documentos de base de datos no deben convertirse en modelos de dominio compartidos; usa mappers explícitos.
- Los cambios nuevos deben mantener la separación de bounded contexts y evitar reutilizar modelos de otros contextos.

`pnpm architecture` valida la restricción de dependencias del dominio.

## 2. Configuración y ejecución

Pasos locales:

```bash
nvm use
cp .env.example .env
./downloadeps.sh
```

**No uses `pnpm install` directamente para instalar las dependencias de este proyecto.** El script `./downloadeps.sh` es el flujo obligatorio porque configura temporalmente el acceso al repositorio privado de CodeArtifact.

Ese script requiere Node.js `v26.12.1`, AWS CLI, un perfil con acceso a
CodeArtifact y pnpm `12.5.1`; valida las versiones antes de instalar, administra
temporalmente `.npmrc` y limpia las credenciales al terminar. `pnpm-workspace.yaml`
usa `nodeVersion: 26.12.1` y `engineStrict: true` para rechazar instalaciones
con otra versión de Node.js.

`MICROSERVICE_PREFIX` y `MICROSERVICE_VERSION` forman el prefijo global de las URLs. Health y Swagger también lo utilizan.

## 3. Comandos

| Comando | Uso | Nota importante |
|---|---|---|
| `pnpm lint` | Validación TypeScript | Ejecuta `tsc --noEmit`; no es un linter de estilo |
| `pnpm type-check` | Validación TypeScript | Ejecuta la misma comprobación del compilador |
| `pnpm architecture` | Regla de arquitectura | Revisa que el dominio no dependa de infraestructura |
| `pnpm build` | Compilación de `src` | Elimina y vuelve a crear `dist` |
| `pnpm start` | Ejecutar compilación | Requiere haber ejecutado `pnpm build` |
| `pnpm start:dev` | Nest en modo watch | Usa la configuración local |
| `pnpm smoke` | Smoke de health | Usa `PORT` (default `3000`) y `/health` sin prefijo |

Verificación local recomendada:

```bash
pnpm lint && pnpm architecture && pnpm build
```

> `pnpm smoke` no lee `MICROSERVICE_PORT`, `MICROSERVICE_PREFIX` ni `MICROSERVICE_VERSION`. Úsalo solo con un servidor compatible con `PORT` y `/health`.

## 4. Contrato HTTP y seguridad

### Headers y responsabilidades

| Header / componente | Responsabilidad |
|---|---|
| `token` — configurable | Token del proxy |
| `x-id-acceso` — configurable | Identificador de acceso |
| `CorporateProxyGuard` | Protege los handlers del bounded context consumidor |
| Cifrado corporativo | Es independiente de autenticación/autorización |
| Correlation/request ID | Diagnóstico y trazabilidad |

No registres valores de tokens ni headers. Redacta credenciales y PII en logs, métricas y fixtures.

## 5. Spec Driven Development

### Instalación e integración

| Elemento | Regla |
|---|---|
| OpenSpec | `2.1.1`, instalado globalmente con `npm install -g @fission-ai/openspec@latest` |
| Dependencia local | OpenSpec no es dependencia Maven ni npm del proyecto |
| Configuración | `openspec/config.yaml` |
| Skills | `.agents/skills/` |
| MCP `context7` | Consulta documentación técnica actualizada de frameworks, bibliotecas y tecnologías |
| MCP `mongodb-local` | Conéctate a MongoDB local para revisar, analizar, leer o escribir información relacionada con este proyecto |

Usa los MCPs explícitamente según la necesidad:

- **`context7`**: consulta documentación técnica actualizada cuando necesites verificar el uso de un framework, biblioteca, SDK o tecnología.
- **`mongodb-local`**: conéctate a la base de datos MongoDB local para revisar, analizar, leer o escribir información relacionada con el servicio. Antes de escribir, confirma que el cambio esté dentro del alcance solicitado y evita modificar datos fuera de la operación analizada.

OpenSpec usa skills. Los workflows se invocan por su skill ID:

```text
@openspec-explore
@openspec-propose
@openspec-new-change
@openspec-apply-change
@openspec-verify-change
```

Workflows disponibles:

```text
propose · explore · new · continue · apply · update · ff
sync · archive · bulk-archive · verify · onboard
```

### Reglas por fase

| Fase | Permitido | Restricción |
|---|---|---|
| Explore / Plan | Inspección, inventarios y hallazgos | No modificar archivos ni producción; incluir security AS-IS |
| Propose / Plan | Proposal, specs, design, tasks, ADR candidatos y criterios verificables | Incluir security TO-BE y paridad |
| Apply / Build | Ejecutar cambios autorizados en `tasks` | En la primera iteración de assessment: solo documentación, sin código ni cambios de seguridad runtime |
| Archive / Build | Cerrar especificaciones aprobadas y reconciliadas | No archivar hipótesis como decisiones firmes |

Antes de usar un comando o skill:

1. Detecta que esté instalado.
2. Carga la skill correspondiente.
3. No afirmes haber aplicado una skill si no la cargaste.

Para cada cambio registra:

- fuentes de evidencia;
- riesgos y gaps;
- aprobaciones pendientes;
- criterios de rollback;
- telemetría correlacionable (`traceId`/`requestId`), métricas y logs estructurados.

Comandos útiles:

```bash
openspec list --json
openspec status --change "<change-name>"
openspec validate "<change-name>" --type change --strict
```

## 6. Reglas de código y artefactos

- Sigue la filosofía y buenas prácticas de **Clean Code**.
- Usa nombres de clases, métodos, funciones y variables en inglés.
- Si un componente existente no cumple esta regla, actualízalo conforme al alcance del cambio.
- No edites manualmente `dist/`; es una salida generada.
- Antes de cambiar validación o errores, conserva el envelope de `Portal-Divisas`.
