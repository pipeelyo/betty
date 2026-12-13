# ADR-010: Auditoría que solo agrega

**Estado:** Aceptada

**Atributos:** Seguridad

## Contexto

Aprobaciones, votos y pagos pueden discutirse después.

## Decisión

Cada decisión, voto y pago escribe un registro con quién, cuándo y qué. El rol de la aplicación no puede editarlo ni borrarlo.

## Consecuencias

- + Hay evidencia para resolver disputas.
- − La tabla crece y hay que definir cuánto tiempo se guarda, respetando la ley de datos personales.
