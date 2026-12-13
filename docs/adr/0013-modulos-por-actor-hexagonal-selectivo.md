# ADR-013: Módulos por actor y hexagonal solo donde hay cambio probable

**Estado:** Aceptada

**Atributos:** Modificabilidad

## Contexto

Reemplaza al ADR-003. Ocho módulos con tres capas cada uno es demasiada ceremonia para una persona, y algunos módulos mezclaban actores (portería con mantenimiento). El catálogo de funciones amplió el alcance.

## Decisión

Diez módulos, cada uno con un actor principal: identidad, copropiedad, finanzas, solicitudes, documentos, gobierno, convivencia, operacion, porteria y comunicaciones. Hexagonal completo (domain, application, infrastructure y puertos) solo en finanzas, gobierno, comunicaciones e identidad, donde cambian tecnologías de terceros o hay reglas densas. Los demás usan controlador, servicio y repositorio. Todos mantienen las mismas fronteras: index.ts como única entrada, esquema propio y lint sin ciclos.

## Consecuencias

- + Menos código en los módulos sencillos.
- + Las fronteras siguen permitiendo extraer servicios.
- − Un módulo simple que crezca debe pasar a hexagonal con un ADR nuevo.
