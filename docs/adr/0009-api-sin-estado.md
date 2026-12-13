# ADR-009: API sin estado con escalado horizontal

**Estado:** Aceptada

**Atributos:** Escalabilidad, desempeño

## Contexto

La carga tiene picos: asambleas y cierre de mes.

## Decisión

Ninguna sesión ni archivo en memoria de la instancia. Conexiones a la base a través de un pool. Caché solo para web estática y configuración.

## Consecuencias

- + Más carga se atiende con más instancias.
- − La base de datos queda como techo: se mide antes de agregar réplicas.
