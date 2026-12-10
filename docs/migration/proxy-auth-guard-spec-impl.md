# Implementación de `CorporateProxyGuard` y `ProxyAuthGuard`

## Propósito

Este documento describe el patrón de protección usado por un controlador de
migración y su separación respecto al cifrado de datos. La implementación
concreta del guard corporativo pertenece a `@gs/proxy`; este documento no
incluye credenciales, valores de tokens ni valores reales de headers.

## Composición

```text
HTTP request
    |
    v
Controller
    |
    | @UseGuards(CorporateProxyGuard)
    v
CorporateProxyGuard
    |
    | inyección de ProxyAuthGuard
    v
ProxyAuthGuard (@gs/proxy)
    |
    +--> true       -> continúa el ciclo de NestJS
    |
    +--> excepción  -> la petición se detiene
```

El controlador recibe `CorporateProxyGuard` mediante `@UseGuards` a nivel de
clase. Por ello, la protección se aplica a todos sus handlers, salvo que una
composición posterior cambie explícitamente la configuración de guards.

## Implementación del adaptador

El adaptador implementa `CanActivate` y delega el contexto completo al guard
corporativo:

```typescript
@Injectable()
export class CorporateProxyGuard implements CanActivate {
  constructor(
    @Inject(ProxyAuthGuard)
    private readonly proxyAuthGuard: ProxyAuthGuard,
  ) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    return this.proxyAuthGuard.canActivate(context);
  }
}
```

La responsabilidad del adaptador es mantener el punto de composición del
servicio. No duplica la validación de autenticación, no interpreta tokens y no
registra headers sensibles.

## Registro e inyección

El módulo que compone el controlador debe:

1. importar el módulo corporativo que provee `ProxyAuthGuard`;
2. registrar `CorporateProxyGuard` como provider;
3. inyectar `ProxyAuthGuard` mediante su token de clase;
4. aplicar `@UseGuards(CorporateProxyGuard)` al controlador.

En pruebas o entornos sintéticos, el token `ProxyAuthGuard` puede sustituirse
por un double compatible con `CanActivate`. Esa sustitución pertenece al
composition root y no al adaptador.

## Orden respecto al cifrado

NestJS ejecuta los guards globales, después los del controlador y finalmente
los de la ruta. El flujo esperado cuando una ruta usa `UseDataEncryption` es:

```text
CorporateProxyGuard
        |
        v
CorporateKeysGuard
        |
        v
DataEncryptionInterceptor
        |
        v
Route handler
```

`CorporateProxyGuard` verifica el acceso al proxy antes de permitir que la
ruta continúe. `UseDataEncryption` es una preocupación independiente: agrega
la validación de llaves y la metadata necesaria para que el interceptor
corporativo procese las clases de request y response proporcionadas por el
bounded context consumidor.

Una migración futura puede usarlo en un handler sin acoplar el decorador al
nombre del módulo:

```typescript
@UseDataEncryption(RequestEncryption, ResponseEncryption)
@Get()
getData(): Promise<unknown> {
  return this.useCase.execute();
}
```

## Límites de responsabilidad

| Componente | Responsabilidad |
| --- | --- |
| `CorporateProxyGuard` | Adaptar el ciclo de vida de NestJS al guard corporativo. |
| `ProxyAuthGuard` | Ejecutar la autenticación/autorización definida por `@gs/proxy`. |
| `CorporateKeysGuard` | Validar la disponibilidad del material criptográfico. |
| `UseDataEncryption` | Componer metadata, guard de llaves e interceptor de datos. |
| `DataEncryptionInterceptor` | Delegar el cifrado/descifrado al componente corporativo. |
| Bounded context consumidor | Definir sus DTOs y reglas específicas del contrato. |

Las reglas de negocio, DTOs concretos, nombres de campos y envelopes de
respuesta no deben regresar a estos componentes compartidos.

## Consideraciones de seguridad y diagnóstico

- Nunca registrar valores de tokens, secretos, llaves, cookies ni headers de
  autenticación.
- Los headers opcionales `x-id-correlacion`, `x-id-solicitud` y `x-id-traza`
  son de trazabilidad y diagnóstico; no sustituyen a `token` ni
  `x-id-acceso`, que son requisitos combinados de autenticación del proxy.
- Priorizar `x-id-correlacion`, usar `x-id-solicitud` como fallback y propagar
  únicamente `x-id-correlacion` y `x-id-solicitud` en las respuestas.
- Dejar que `@gs/proxy` determine el error de autenticación; el adaptador no
  debe reemplazar su contrato.
- Mantener separado el cifrado de datos de la autenticación del proxy.
