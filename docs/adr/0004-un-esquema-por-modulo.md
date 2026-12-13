# ADR-004: Un esquema de datos por módulo

**Estado:** Aceptada

**Atributos:** Modificabilidad, escalabilidad

## Contexto

La base compartida es el acoplamiento que más impide separar servicios.

## Decisión

Un Postgres, un esquema por módulo, sin llaves foráneas ni joins entre esquemas. Entre módulos se guarda el identificador.

## Consecuencias

- + Un módulo puede llevarse sus datos.
- − La integridad entre módulos la cuida la aplicación.
- − Algunos listados necesitan más de una consulta.
