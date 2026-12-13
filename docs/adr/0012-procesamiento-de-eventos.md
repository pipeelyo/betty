# ADR-012: Procesamiento de eventos según el despliegue

**Estado:** Propuesta

**Atributos:** Latencia, disponibilidad, interoperabilidad

## Contexto

Reemplaza al ADR-005. Ese ADR quedó aceptado sin decir quién procesa la outbox, y el documento hablaba a la vez de una outbox por módulo y de una sola. Si la API corre en funciones sin servidor, no hay un proceso permanente que la lea.

## Decisión

Una sola tabla outbox en el esquema plataforma, escrita en la misma transacción que el cambio. Un despachador detrás de un puerto la procesa: justo después del commit (al terminar la petición) y, para lo que falle, una tarea programada que reintenta. Si el despliegue es un servidor con proceso permanente, el despachador sondea. Los consumidores son idempotentes y registran cada evento en evento_procesado. Pasa a «Aceptada» cuando se decida el despliegue.

## Consecuencias

- + No exige infraestructura nueva mientras no haya carga.
- + Cambiar a una cola administrada solo cambia el adaptador.
- − Los avisos pueden tardar hasta la siguiente ejecución de la tarea programada.
- − En planes gratuitos la frecuencia de tareas programadas es limitada.
