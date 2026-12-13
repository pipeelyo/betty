# ADR-008: API REST versionada y documentada con Swagger

**Estado:** Aceptada

**Atributos:** Interoperabilidad, modificabilidad

## Contexto

La web y futuros sistemas externos necesitan un contrato claro. Se pidió documentarlo con Swagger.

## Decisión

REST con JSON bajo /v1. Esquemas Zod en packages/contracts como fuente única del OpenAPI, publicado en /api/docs.

## Consecuencias

- + Contrato legible y comprobable.
- + Cambios incompatibles salen como versión nueva.
- − Hay que mantener versiones antiguas mientras tengan consumidores.
