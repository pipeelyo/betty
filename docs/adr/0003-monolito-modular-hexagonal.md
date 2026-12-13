# ADR-003: Monolito modular hexagonal, listo para microservicios

**Estado:** Reemplazada por ADR-013

**Atributos:** Modificabilidad, latencia, escalabilidad

## Contexto

Equipo pequeño, producto sin clientes todavía y la intención de escalar después. Alternativa descartada: microservicios desde el inicio, con su costo de red, despliegue y consistencia.

## Decisión

Una sola API desplegable con ocho módulos. Cada uno con domain, application e infrastructure, y un index.ts como única entrada. Lint que impide saltarse las fronteras.

## Consecuencias

- + Operación simple y sin latencia de red entre módulos.
- + Un módulo se extrae cambiando adaptadores y despliegue.
- − Todos los módulos escalan juntos hasta que se extraigan.
- − Exige disciplina en las fronteras.
