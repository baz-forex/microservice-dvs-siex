# Spec Delta

## REMOVED Requirements

### Requirement: Correlacionar métricas sin exponer credenciales

El sistema SHALL asociar `x-id-solicitud`, `x-id-correlacion` y `x-id-traza` a
las métricas cuando estén presentes, sin registrar valores de autenticación ni
headers sensibles.

#### Scenario: Métrica con trazabilidad

- **WHEN** una operación de modificación recibe headers canónicos de trazabilidad
- **THEN** la métrica SHALL conservar la correlación disponible para diagnóstico
- **AND** los nombres internos de las propiedades de métricas SHALL permanecer independientes de los nombres HTTP

#### Scenario: Redacción de seguridad

- **WHEN** se registran solicitudes, respuestas o errores
- **THEN** el sistema SHALL omitir valores de `token`, `x-id-acceso` y cualquier credencial
- **AND** SHALL omitir cuerpos completos o PII innecesaria

**Reason**: SIEX no tiene un consumidor productivo de las métricas; sólo se
guardan en memoria y no son consultables. Mantener este requisito prolongaría
una capacidad observacional que no entrega datos operativos.

**Migration**: Los consumidores deberán usar los logs corporativos
estructurados y la correlación interna para diagnóstico. No se agrega un
backend de métricas como parte de este cambio.
