# ADR-006: Aislamiento por copropiedad en la API y en la base

**Estado:** Reemplazada por ADR-011

**Atributos:** Seguridad

## Contexto

Varios clientes comparten la instalación y hay datos personales y de pagos. Alternativa descartada: una base por cliente, más cara de operar.

## Decisión

copropiedad_id en cada tabla de negocio, tomado del usuario autenticado. Guards cerrados por defecto. RLS como segunda capa: la API se conecta con un rol sin BYPASSRLS y fija la copropiedad dentro de cada transacción.

## Consecuencias

- + Un error en una capa lo contiene la otra.
- − Cada acceso a datos necesita transacción y pruebas de aislamiento.
