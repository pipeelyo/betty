# ADR-005: Eventos con outbox y bus detrás de un puerto

**Estado:** Reemplazada por ADR-012

**Atributos:** Latencia, desempeño, interoperabilidad

## Contexto

Los avisos no deben demorar la respuesta ni perderse si algo falla.

## Decisión

El evento se guarda en la misma transacción que el cambio y se procesa después. Los consumidores son idempotentes. El transporte es un adaptador: primero en proceso, después una cola.

## Consecuencias

- + Respuestas rápidas y reintentos.
- + Pasar a una cola no toca el dominio.
- − Consistencia eventual.
- − Falta decidir quién procesa la outbox si la API corre en funciones sin proceso permanente.
