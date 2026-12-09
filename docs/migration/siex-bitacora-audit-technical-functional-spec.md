# Especificación técnica funcional

## Integración transaccional de microservicios con Bitácora

**Cambio de referencia:** `integrate-siex-bitacora-audit`  
**Servicio auditor:** `microservice-dvs-logbook`  
**Primer consumidor de referencia:** `microservice-dvs-siex`  
**Alcance:** contrato reutilizable para microservicios consumidores de
Bitácora  
**Estado:** propuesta funcional y técnica para revisión

## 1. Objetivo

Definir un contrato corporativo reutilizable para que los microservicios que
administran datos de negocio puedan registrar auditorías síncronas en Bitácora
sin acceder directamente a su base de datos, evitando:

- auditorías duplicadas;
- cambios de negocio sin auditoría;
- eventos de auditoría para cambios que nunca ocurrieron;
- pérdida silenciosa de trazabilidad;
- exposición de secretos, headers sensibles o PII innecesaria.

Bitácora es una capacidad transversal y dueña de su propia persistencia. No es
dueña de las colecciones de los consumidores.

## 2. Consumidores identificados en Legacy Java

El inventario de `BitacoraServiceImpl` identificó 23 archivos productivos
consumidores, agrupados en los siguientes bounded contexts:

| Contexto consumidor | Ejemplos observados                                                        | Uso principal                                                |
| ------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `Catalogos`         | `CatalogosServiceImpl`                                                     | Alta de divisas y referencias `idBitacoraAlta`.              |
| `Core`              | `ClientesDao`, `ConfiguracionesServiceImpl`, `PerfilDeClientesServiceImpl` | Agrupación, bloqueos y cambios de configuración de clientes. |
| `Digital`           | `ConfiguracionesDigitalServiceImpl`, `CotizacionesDao`                     | Parametría y cambios de estatus de cotizaciones.             |
| `SIEX`              | `ConfiguracionesServiceImpl`                                               | Altas y bajas de configuraciones de campos restringidos.     |
| `TEF`               | Regiones, segmentos, sucursales, límites, spreads y spots                  | Altas, actualizaciones, cambios de estatus y cargas.         |
| `Usuarios`          | `UsuariosServiceImpl`                                                      | Actualizaciones de usuarios.                                 |

Estos contextos son consumidores independientes. La integración de SIEX es el
primer caso de implementación, no el límite del contrato.

Cada consumidor conserva ownership de sus datos:

```text
Catalogos → colecciones de catálogos
Core      → colecciones de clientes y configuración
Digital   → colecciones digitales y cotizaciones
SIEX      → SIEX.catCamposRestringidos
TEF       → colecciones de regiones, segmentos, límites, etc.
Usuarios  → colecciones de usuarios
Bitácora  → MonitoreoClientes.bitacoraPortalDivisas
```

No debe existir acceso directo de un consumidor a la colección de Bitácora.

## 3. Definiciones generales

### 3.1 Servicio consumidor

Es el microservicio que posee el dato de negocio y aplica el cambio. Por
ejemplo, SIEX aplica un cambio en `SIEX.catCamposRestringidos` y TEF aplica un
cambio en una configuración de regiones o límites.

### 3.2 Aplicar el cambio de negocio

Significa ejecutar la operación de escritura en la persistencia propia del
servicio consumidor:

- alta;
- actualización;
- baja;
- cambio de estatus;
- propagación autorizada dentro del mismo bounded context.

El término funcional preferido es **aplicar el cambio**. “Mutar” sólo se
utiliza como término técnico equivalente.

### 3.3 Claves

| Campo               | Propósito                                                 |
| ------------------- | --------------------------------------------------------- |
| `idOperacion`       | Identifica la operación de coordinación en el consumidor. |
| `claveIdempotencia` | Relaciona al consumidor con Bitácora y evita duplicados.  |
| `idCorrelacion`     | Correlación del consumidor y del contrato de Bitácora.    |

`idCorrelacion` no debe utilizarse como clave de idempotencia.

## 4. Política por consumidor y operación

No todas las operaciones Legacy deben recibir automáticamente la misma
política. Cada consumidor debe declarar si la auditoría es:

| Política                | Comportamiento                                                          |
| ----------------------- | ----------------------------------------------------------------------- |
| `AUDITORIA_OBLIGATORIA` | El cambio no se considera exitoso sin auditoría confirmada.             |
| `AUDITORIA_DEGRADABLE`  | La operación puede continuar ante una falla, con alerta y trazabilidad. |
| `SIN_AUDITORIA`         | Sólo aplica cuando exista aprobación explícita y documentada.           |

La política debe definirse por bounded context, acción y caso de uso. Como
regla inicial, las altas, bajas, actualizaciones y cambios de estatus
administrativos deben tratarse como `AUDITORIA_OBLIGATORIA` hasta contar con
una aprobación diferente.

## 5. Estados de coordinación

### 5.1 Estados del servicio consumidor

| Estado                    | Descripción                                                     |
| ------------------------- | --------------------------------------------------------------- |
| `INICIADA`                | Se inició la operación en la colección central de coordinación. |
| `AUDITORIA_PREPARADA`     | Bitácora reservó el evento pendiente.                           |
| `CAMBIO_APLICADO`         | El consumidor confirmó el cambio efectivo en sus datos.         |
| `AUDITORIA_CONFIRMADA`    | Bitácora confirmó el evento final.                              |
| `AUDITORIA_CANCELADA`     | La reserva se canceló porque no hubo cambio efectivo.           |
| `EXPIRADA`                | La reserva venció antes de iniciar el cambio.                   |
| `REQUIERE_RECONCILIACION` | No se pudo determinar el resultado automáticamente.             |
| `INCONSISTENTE`           | Los datos del consumidor y Bitácora presentan contradicción.    |

`ESTADO_DESCONOCIDO` no es un estado persistente. Es una observación temporal
cuando una llamada termina sin respuesta concluyente. El consumidor debe
persistir `REQUIERE_RECONCILIACION`.

### 5.2 Estados de Bitácora

| Estado       | Descripción                                       |
| ------------ | ------------------------------------------------- |
| `PENDIENTE`  | Evento reservado, todavía no confirmado.          |
| `CONFIRMADA` | Evento asociado a un cambio efectivo confirmado.  |
| `CANCELADA`  | Reserva cancelada porque no hubo cambio efectivo. |
| `EXPIRADA`   | Reserva vencida sin inicio del cambio.            |

Los estados nuevos deben estar en español de México. Los nombres históricos
del documento de Bitácora se conservan por compatibilidad.

### 5.3 Estados de la colección central de coordinación

La colección `operacionesAuditoria` conserva la transición completa. Su estado
actual puede ser:

| Estado                    | Descripción                                                         |
| ------------------------- | ------------------------------------------------------------------- |
| `INICIADA`                | Se recibió la solicitud de preparación.                             |
| `PENDIENTE`               | La operación fue preparada y espera confirmación o cancelación.     |
| `CONFIRMADA`              | El consumidor confirmó que aplicó el cambio.                        |
| `CANCELADA`               | El consumidor confirmó que no hubo cambio efectivo.                 |
| `EXPIRADA`                | La reserva venció sin una transición concluyente.                   |
| `REQUIERE_RECONCILIACION` | Existe una respuesta incierta o una caída durante la coordinación.  |
| `INCONSISTENTE`           | El estado de Bitácora y el dato del consumidor son contradictorios. |

El campo `historialTransiciones` conserva todos los cambios de estado,
incluidos los motivos y fechas, aunque el estado actual sea terminal.

## 6. Persistencia de Bitácora

La colección existente es:

```text
MonitoreoClientes.bitacoraPortalDivisas
```

Los documentos históricos conservan campos como:

```text
_id
idModulo
idUsuario
nombre
apellidoPaterno
apellidoMaterno
tipoAccion
descripcionAccion
idConsumidor
claveIdempotencia
idCorrelacion
datosAnteriores
datosActuales
```

Esta colección conserva el evento histórico/final de auditoría. No debe
utilizarse para guardar el estado intermedio del protocolo ni el historial de
transiciones entre un consumidor y Bitácora.

### 6.1 Nueva colección central de coordinación

Bitácora debe crear una colección nueva, común para todos los consumidores, por
ejemplo:

```text
MonitoreoClientes.operacionesAuditoria
```

Esta colección será propiedad de Bitácora y será la fuente central para
guardar el estado actual y el historial completo de la coordinación:

```text
PREPARAR → CONFIRMAR
PREPARAR → CANCELAR
PREPARAR → EXPIRAR
```

Documento sugerido:

```json
{
  "_id": "ObjectId",
  "identificadorOperacion": "ObjectId",
  "idConsumidor": "microservice-dvs-siex",
  "claveIdempotencia": "clave-sintetica",
  "idModulo": "CONTEXTO/OPERACION",
  "idUsuario": "usuario-sintetico",
  "idCorrelacion": "correlacion-sintetica",
  "tipoAccion": "REGISTRAR",
  "descripcionAccion": "Cambio sintético de configuración",
  "estadoAuditoria": "PENDIENTE",
  "fechaCreacion": "2026-12-04T12:00:00.000Z",
  "fechaActualizacion": "2026-12-04T12:00:00.000Z",
  "fechaExpiracion": "2026-12-04T12:02:00.000Z",
  "fechaConfirmacion": null,
  "fechaCancelacion": null,
  "historialTransiciones": [
    {
      "estadoAnterior": null,
      "estadoNuevo": "PENDIENTE",
      "fechaTransicion": "2026-12-04T12:00:00.000Z",
      "codigoMotivo": "AUDITORIA_PREPARADA"
    }
  ]
}
```

La colección debe tener un índice único compuesto por:

```text
idConsumidor + claveIdempotencia
```

El campo `idCorrelacion` debe conservarse en el documento de coordinación
cuando esté disponible. El campo `descripcionAccion` debe utilizarse tanto en
el payload HTTP como en la persistencia.

Los documentos `datosAnteriores` y `datosActuales` deben contener sólo los
datos mínimos del cambio y respetar la clasificación de información del
bounded context consumidor.

## 7. Journal local opcional del consumidor

El consumidor puede mantener un journal local para registrar el estado de su
propia operación de negocio, pero no debe duplicar ni sustituir la colección
central `operacionesAuditoria` de Bitácora.

Por ejemplo, SIEX podría utilizar:

```text
SIEX.journalCambios
```

Este journal local sirve para confirmar si el cambio de negocio se aplicó en
la persistencia del consumidor. La transición entre el consumidor y Bitácora
se mantiene en `MonitoreoClientes.operacionesAuditoria`.

Documento genérico sugerido:

```json
{
  "_id": "ObjectId",
  "identificadorOperacion": "ObjectId",
  "claveIdempotencia": "clave-sintetica",
  "estadoOperacion": "INICIADA",
  "accion": "REGISTRAR",
  "idModulo": "CONTEXTO/OPERACION",
  "idUsuario": "usuario-sintetico",
  "identificadorCorrelacion": "correlacion-sintetica",
  "datosCambio": {
    "entidad": "entidad-sintetica",
    "identificador": "identificador-sintetico"
  },
  "fechaCreacion": "2026-12-04T12:00:00.000Z",
  "fechaActualizacion": "2026-12-04T12:00:00.000Z",
  "fechaExpiracion": "2026-12-04T12:02:00.000Z",
  "numeroIntentosReconciliacion": 0,
  "ultimoCodigoError": null
}
```

La estructura específica de `datosCambio` corresponde al consumidor y no debe
convertirse en un modelo compartido de Bitácora. Si no se requiere un journal
local, el consumidor debe poder comprobar el estado directamente desde su
persistencia de negocio.

## 8. Contrato reutilizable de Bitácora

Bitácora debe conservar el endpoint simple existente y agregar un contrato
reutilizable:

```text
POST /interno/eventos-de-auditoria/preparar
POST /interno/eventos-de-auditoria/confirmar
POST /interno/eventos-de-auditoria/cancelar
POST /interno/eventos-de-auditoria/reconciliacion
GET  /interno/eventos-de-auditoria/{claveIdempotencia}
```

Todas las operaciones deben requerir:

```text
token
x-id-acceso
x-id-consumidor
```

La combinación `idConsumidor + claveIdempotencia` debe ser única.

### 8.1 Preparar

Recibe los datos mínimos de la operación y crea o recupera un registro de
coordinación `PENDIENTE`. Debe ser idempotente y conservar en el historial la
transición inicial `INICIADA → PENDIENTE`.

### 8.2 Confirmar

Sólo puede cambiar una operación `PENDIENTE` a `CONFIRMADA`. Repetir la
confirmación debe devolver el estado actual sin crear otro registro ni evento
histórico duplicado.

### 8.3 Cancelar

Sólo puede cancelar una operación que todavía no esté confirmada. No debe
borrar registros de coordinación ni eventos históricos.

### 8.4 Consultar

Debe permitir a cualquier consumidor autorizado resolver un timeout consultando
la operación central por `claveIdempotencia`, sin consultar directamente
MongoDB.

### 8.5 Reportar reconciliación

Debe permitir al consumidor informar de forma idempotente que una operación
requiere reconciliación o que fue identificada como `INCONSISTENTE`. Bitácora
debe actualizar el estado central y agregar la transición al historial sin
alterar ni borrar el evento histórico.

## 9. Flujo funcional general

```text
1. Validar la solicitud del consumidor.
2. Generar identificadorOperacion y claveIdempotencia.
3. Solicitar `PREPARAR`; Bitácora registra la operación como `INICIADA` y
   transiciona a `PENDIENTE`.
4. Bitácora conserva el historial `INICIADA → PENDIENTE`.
5. Aplicar el cambio en la persistencia del consumidor.
6. Si no hubo cambio:
   - cancelar Bitácora;
   - cerrar como AUDITORIA_CANCELADA.
7. Si hubo cambio:
   - informar que el cambio fue aplicado;
   - solicitar `CONFIRMAR` a Bitácora.
8. Bitácora registra `PENDIENTE → CONFIRMADA` y conserva
   `CAMBIO_APLICADO` como motivo de la transición.
```

Cada consumidor debe adaptar el paso 5 a su propia entidad y persistencia.
Bitácora no debe conocer la implementación interna del cambio.

## 10. Consumidores identificados y ejemplos

### 10.1 Catalogos

- Alta de divisas.
- Referencias `idBitacoraAlta`.
- Acción esperada: `REGISTRAR`.
- El consumidor conserva ownership de sus catálogos.

### 10.2 Core

- Agrupación o bloqueo de clientes.
- Cambios de configuración.
- Actualización de perfiles.
- Las operaciones deben definir si los documentos anterior/actual son
  necesarios o si basta con una descripción mínima.

### 10.3 Digital

- Actualización de parametría.
- Cambios de estatus de cotizaciones.
- Puede requerir `EDITAR` y datos anterior/actual minimizados.

### 10.4 SIEX

- Alta y baja de restricciones.
- `REGISTRAR` para alta.
- `ELIMINAR` para baja.
- Cada elemento de un lote se reconcilia de forma independiente.

### 10.5 TEF

- Regiones, segmentos, sucursales, límites, spreads y spots.
- Altas, actualizaciones, cambios de estatus y cargas.
- El uso de identificadores `idBitacora*` debe revisarse por caso de uso.

### 10.6 Usuarios

- Actualizaciones de usuarios.
- Debe aplicarse minimización estricta de nombres, identificadores y
  documentos anterior/actual.

Estos ejemplos son un inventario funcional inicial. Cada consumidor debe
entregar su matriz de acciones, política de auditoría, datos mínimos,
idempotencia y errores públicos antes de habilitarse.

## 11. Timeout y expiración

Parámetros iniciales:

| Parámetro                        |  Valor |
| -------------------------------- | -----: |
| Conexión                         | 500 ms |
| Cada llamada remota              |    2 s |
| Operación completa               |  5–8 s |
| Reserva pendiente                |  2 min |
| Primera reconciliación           |  1 min |
| Segunda reconciliación           |  5 min |
| Última reconciliación automática | 15 min |
| Escalamiento operativo           | 30 min |

Estos valores son iniciales. Deben revisarse con p95 y p99 medidos en un
ambiente corporativo representativo para cada consumidor crítico.

No se debe hacer retry ciego. Una transición puede repetirse únicamente
después de consultar el estado y confirmar que es idempotente y válida.

## 12. Reconciliación

Cada consumidor debe consultar:

1. el estado de coordinación en Bitácora mediante el contrato interno;
2. el dato real de su propia persistencia;
3. la relación mediante `idConsumidor + claveIdempotencia`;
4. su journal local, sólo si existe y se requiere evidencia adicional.

La reconciliación debe ser responsabilidad del consumidor porque sólo él
conoce si su cambio de negocio se aplicó. El estado central de la transición
pertenece a Bitácora.

### 12.1 Matriz general

| Estado del consumidor | Estado Bitácora | Resultado                                                             |
| --------------------- | --------------- | --------------------------------------------------------------------- |
| No aplicado           | `PENDIENTE`     | Cancelar Bitácora                                                     |
| Aplicado              | `PENDIENTE`     | Confirmar Bitácora                                                    |
| No aplicado           | `CONFIRMADA`    | Marcar `INCONSISTENTE`, conservar auditoría y abrir incidente crítico |
| Aplicado              | `CONFIRMADA`    | Marcar `AUDITORIA_CONFIRMADA`                                         |
| Desconocido           | Cualquiera      | Mantener `REQUIERE_RECONCILIACION`                                    |

El caso “No aplicado + `CONFIRMADA`” es una contradicción. La auditoría no se
borra ni se modifica para ocultar el problema. El consumidor verifica el dato
real y requiere una decisión operativa para corregirlo.

## 13. Seguridad y observabilidad

No deben registrarse:

- tokens;
- credenciales;
- llaves;
- headers sensibles;
- cuerpos completos;
- PII innecesaria;
- datos completos de negocio cuando no sean indispensables.

Métricas genéricas mínimas:

```text
auditoria_consumidor_pendiente_total
auditoria_consumidor_requiere_reconciliacion_total
auditoria_consumidor_inconsistente_total
auditoria_consumidor_expirada_total
auditoria_consumidor_timeout_total
auditoria_consumidor_antiguedad_maxima_segundos
```

Las métricas deben incluir dimensiones controladas como `servicio`,
`idModulo`, `accion` y `estado`, sin usar identificadores de usuario,
restricciones o cuerpos como etiquetas.

Las alertas deben escalar mediante el sistema corporativo de incidentes. El
correo será respaldo, no el único mecanismo.

## 14. Criterios de aceptación generales

- Bitácora conserva sus endpoints y documentos históricos.
- Cada consumidor utiliza un ACL y no accede directamente a la persistencia de
  Bitácora.
- No se confirma auditoría para un cambio que no fue efectivo.
- No se devuelve éxito para una operación con auditoría obligatoria no
  confirmada.
- Las transiciones repetidas no duplican eventos.
- Un timeout termina en `REQUIERE_RECONCILIACION`, no en éxito.
- `ESTADO_DESCONOCIDO` no se persiste como estado final.
- Los estados nuevos están en español de México.
- Bitácora mantiene la colección central de coordinación y su historial de
  transiciones.
- Cada consumidor tiene reconciliador y política de auditoría; su journal local
  es opcional y no sustituye la colección central.
- El caso inconsistente conserva la evidencia y genera un incidente.
- No existen secretos ni PII real en logs, métricas, fixtures o documentos.
- La integración de cada consumidor se prueba contra Java, Bruno y el contrato
  aprobado de Bitácora antes del cutover.

## 15. Diagramas UML de interacción

Los siguientes diagramas describen el contrato general entre cualquier
microservicio consumidor —por ejemplo `microservice-dvs-siex`— y
`microservice-dvs-logbook`. Los nombres de las colecciones representan
ownership: el consumidor conserva sus datos de negocio y Bitácora conserva sus
eventos y su transición de auditoría.

Los diagramas utilizan Mermaid y se visualizan en editores Markdown
compatibles.

### 15.1 Casos de uso generales

```mermaid
flowchart LR
    catalogos[Catalogos]
    core[Core]
    digital[Digital]
    siex[SIEX]
    tef[TEF]
    usuarios[Usuarios]

    subgraph consumidor[Microservicio consumidor]
        cambio((Aplicar cambio de negocio))
        journal[(Journal local opcional)]
        reconciliar((Reconciliar resultado))
    end

    subgraph bitacora[Microservicio de Bitácora]
        preparar((Preparar auditoría))
        confirmar((Confirmar auditoría))
        cancelar((Cancelar auditoría))
        consultar((Consultar estado))
        expirar((Expirar reserva))
        alertar((Escalar incidencia))
        transiciones[(operacionesAuditoria)]
        eventos[(bitacoraPortalDivisas)]
    end

    catalogos --> cambio
    core --> cambio
    digital --> cambio
    siex --> cambio
    tef --> cambio
    usuarios --> cambio

    cambio --> preparar
    cambio --> confirmar
    cambio --> cancelar
    reconciliar --> consultar
    reconciliar --> cambio
    expirar --> transiciones
    transiciones --> alertar
    preparar --> transiciones
    confirmar --> transiciones
    cancelar --> transiciones
    confirmar --> eventos
    cambio -. evidencia local .-> journal
```

### 15.2 Componentes y ownership

```mermaid
flowchart LR
    subgraph consumidores[Microservicios consumidores]
        c1[Catalogos]
        c2[Core]
        c3[Digital]
        c4[SIEX]
        c5[TEF]
        c6[Usuarios]
        datos[(Persistencia propia del consumidor)]
        acl[ACL de Bitácora]
    end

    subgraph logbook[Microservicio de Bitácora]
        api[API interna de auditoría]
        coordinacion[(operacionesAuditoria)]
        historico[(bitacoraPortalDivisas)]
        alertas[Alertas y escalamiento]
    end

    c1 --> acl
    c2 --> acl
    c3 --> acl
    c4 --> acl
    c5 --> acl
    c6 --> acl
    c1 --> datos
    c2 --> datos
    c3 --> datos
    c4 --> datos
    c5 --> datos
    c6 --> datos
    acl --> api
    api --> coordinacion
    api --> historico
    coordinacion --> alertas

    datos -. "Nunca accede directamente" .-x historico
    datos -. "Nunca accede directamente" .-x coordinacion
```

### 15.3 Caso de uso: preparar, aplicar y confirmar

Este es el flujo esperado cuando el consumidor aplica un cambio efectivo.

```mermaid
sequenceDiagram
    autonumber
    participant C as Consumidor
    participant D as Datos de negocio del consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria
    participant H as bitacoraPortalDivisas

    C->>C: Generar identificadorOperacion y claveIdempotencia
    C->>A: PREPARAR(idConsumidor, idCorrelacion, claveIdempotencia, descripcionAccion)
    A->>T: Crear o recuperar operación
    T-->>A: PENDIENTE
    A-->>C: Operación preparada

    C->>D: Aplicar cambio de negocio
    D-->>C: Cambio aplicado

    C->>A: CONFIRMAR(identificadorOperacion, claveIdempotencia)
    A->>T: Registrar PENDIENTE → CONFIRMADA
    A->>H: Crear evento histórico confirmado
    H-->>A: Evento persistido
    A-->>C: Auditoría confirmada
    C-->>C: Responder éxito
```

### 15.4 Caso de uso: operación sin cambio efectivo

Este flujo aplica cuando el consumidor detecta un duplicado, una entidad
inexistente o una condición que no produce una escritura efectiva.

```mermaid
sequenceDiagram
    autonumber
    participant C as Consumidor
    participant D as Datos de negocio del consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria

    C->>A: PREPARAR(claveIdempotencia)
    A->>T: Crear operación PENDIENTE
    T-->>A: PENDIENTE
    A-->>C: Operación preparada

    C->>D: Intentar aplicar cambio
    D-->>C: Sin cambio efectivo

    C->>A: CANCELAR(identificadorOperacion, claveIdempotencia)
    A->>T: Registrar PENDIENTE → CANCELADA
    T-->>A: Operación cancelada
    A-->>C: Auditoría cancelada
    C-->>C: Responder resultado funcional sin auditoría final
```

### 15.5 Caso de uso: timeout y reconciliación

`ESTADO_DESCONOCIDO` es sólo una observación temporal. El consumidor debe
persistir `REQUIERE_RECONCILIACION` en su journal local si cuenta con uno y
consultar el estado central mediante Bitácora.

```mermaid
sequenceDiagram
    autonumber
    participant C as Consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria
    participant D as Datos de negocio del consumidor
    participant R as Reconciliador

    C->>A: CONFIRMAR(identificadorOperacion, claveIdempotencia)
    A->>T: Actualizar operación
    A--xC: Timeout o respuesta desconocida
    C->>A: REPORTAR_RECONCILIACION(claveIdempotencia)
    A->>T: Registrar REQUIERE_RECONCILIACION
    C->>C: Registrar evidencia local si existe
    C-->>C: Responder 503 sin éxito

    R->>A: CONSULTAR(claveIdempotencia)
    A->>T: Leer estado central
    T-->>A: Estado de Bitácora
    A-->>R: PENDIENTE, CONFIRMADA, CANCELADA o EXPIRADA
    R->>D: Consultar si el cambio de negocio existe

    alt Cambio aplicado y Bitácora PENDIENTE
        R->>A: CONFIRMAR de forma idempotente
        A->>T: PENDIENTE → CONFIRMADA
    else Cambio no aplicado y Bitácora PENDIENTE
        R->>A: CANCELAR de forma idempotente
        A->>T: PENDIENTE → CANCELADA
    else Estado contradictorio
        R->>A: REPORTAR_RECONCILIACION(INCONSISTENTE)
        A->>T: Registrar INCONSISTENTE
        R->>R: Abrir incidente crítico
    end
```

### 15.6 Caso de uso: expiración de una reserva

La expiración aplica a una reserva que no inició el cambio de negocio dentro
del tiempo permitido. No equivale a borrar el registro.

```mermaid
sequenceDiagram
    autonumber
    participant P as Proceso operativo de Bitácora
    participant T as operacionesAuditoria
    participant A as API interna de Bitácora
    participant C as Consumidor

    P->>T: Buscar operaciones PENDIENTE vencidas
    T-->>P: Operación con fechaExpiracion cumplida
    P->>T: Registrar PENDIENTE → EXPIRADA
    T-->>P: Transición persistida
    P->>A: Generar métrica de expiración
    A-->>C: Estado EXPIRADA en consulta posterior
    P->>P: Escalar si supera la antigüedad operativa
```

### 15.7 Caso de uso: inconsistencia crítica

Este caso ocurre cuando Bitácora está `CONFIRMADA`, pero el consumidor
demuestra que el cambio de negocio no fue aplicado. La auditoría histórica no
se borra ni se modifica para ocultar la contradicción.

```mermaid
sequenceDiagram
    autonumber
    participant R as Reconciliador del consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria
    participant D as Datos de negocio del consumidor
    participant O as Sistema corporativo de incidentes

    R->>A: CONSULTAR(claveIdempotencia)
    A->>T: Leer estado
    T-->>A: CONFIRMADA
    A-->>R: Auditoría confirmada

    R->>D: Verificar cambio real
    D-->>R: Cambio no aplicado
    R->>R: Marcar INCONSISTENTE en su operación
    R->>O: Abrir incidente crítico con idCorrelacion
    R-->>R: Conservar auditoría histórica sin modificarla
```

La resolución posterior requiere una decisión operativa explícita: aplicar el
cambio faltante, registrar una acción correctiva o mantener el caso en
investigación. Ninguna opción debe ejecutarse silenciosamente.

### 15.8 Máquina de estados de la coordinación central

```mermaid
stateDiagram-v2
    [*] --> INICIADA
    INICIADA --> PENDIENTE: preparar aceptado
    PENDIENTE --> CONFIRMADA: cambio aplicado y confirmar
    PENDIENTE --> CANCELADA: sin cambio efectivo y cancelar
    PENDIENTE --> EXPIRADA: fecha de expiración cumplida
    CONFIRMADA --> CONFIRMADA: confirmar repetido
    CANCELADA --> CANCELADA: cancelar repetido
    EXPIRADA --> REQUIERE_RECONCILIACION: consumidor reporta cambio incierto
    PENDIENTE --> REQUIERE_RECONCILIACION: timeout o caída
    REQUIERE_RECONCILIACION --> CONFIRMADA: reconciliación aplicada
    REQUIERE_RECONCILIACION --> CANCELADA: reconciliación aplicada
    REQUIERE_RECONCILIACION --> INCONSISTENTE: estados contradictorios
    INCONSISTENTE --> [*]: incidente y corrección aprobada
    CONFIRMADA --> [*]
    CANCELADA --> [*]
    EXPIRADA --> [*]
```

### 15.9 Casos de uso y respuestas esperadas

| Caso de uso               | Responsable principal | Resultado esperado                                       |
| ------------------------- | --------------------- | -------------------------------------------------------- |
| Preparar auditoría        | Bitácora              | Operación central `PENDIENTE` e idempotente.             |
| Aplicar cambio de negocio | Consumidor            | Cambio en la persistencia propia o resultado sin cambio. |
| Confirmar auditoría       | Consumidor y Bitácora | `PENDIENTE → CONFIRMADA` y evento histórico final.       |
| Cancelar auditoría        | Consumidor y Bitácora | `PENDIENTE → CANCELADA` sin evento final.                |
| Consultar estado          | Consumidor autorizado | Estado central sin acceso directo a MongoDB.             |
| Expirar reserva           | Bitácora              | `PENDIENTE → EXPIRADA` sin borrar evidencia.             |
| Reconciliar               | Consumidor            | Resolución idempotente o `INCONSISTENTE`.                |
| Escalar inconsistencia    | Consumidor/Operación  | Incidente correlacionable sin secretos ni PII.           |
