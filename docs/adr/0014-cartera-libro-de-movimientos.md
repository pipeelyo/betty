# ADR-014: Cartera como libro de movimientos

**Estado:** Aceptada

**Atributos:** Seguridad, interoperabilidad, modificabilidad

## Contexto

Un saldo guardado no permite pagos parciales, intereses de mora, cuotas extraordinarias, saldo a favor, acuerdos de pago ni el certificado de deuda que sirve para el cobro jurídico.

## Decisión

Cada unidad tiene un libro de movimientos que solo agrega: cargo, interés, abono, ajuste y reverso. Cada abono se aplica a cargos concretos con una regla de imputación configurable (por defecto, primero intereses y luego el cargo más antiguo). El saldo es una proyección que se recalcula. Nada se edita ni se borra: los errores se corrigen con un reverso. Los recibos llevan número consecutivo por copropiedad.

## Consecuencias

- + Estado de cuenta, edades de cartera y certificado de deuda salen del mismo libro.
- + Encaja con la auditoría del ADR-010.
- − Más filas y consultas que un saldo simple.
- − La regla de imputación debe validarla un contador.
