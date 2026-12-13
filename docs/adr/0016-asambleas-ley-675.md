# ADR-016: Asambleas con convocatoria, quórum y actas

**Estado:** Aceptada

**Atributos:** Seguridad, desempeño, modificabilidad

## Contexto

Una votación sin quórum o sin la mayoría exigida no tiene validez. La Ley 675 de 2001 fija convocatoria, quórum por coeficientes, mayorías calificadas, segunda convocatoria, reuniones no presenciales y actas firmadas. Los detalles deben verificarse con un abogado.

## Decisión

El módulo gobierno modela asamblea, convocatoria, asistencia (presente o por poder), votación con su mayoría requerida, voto y poder. Solo vota una unidad con asistencia registrada; el coeficiente se copia al votar. Las mayorías y el límite de poderes por apoderado son parámetros de cada copropiedad según su reglamento. Quién vota por una unidad con varios dueños se marca en el módulo copropiedad. Al cerrar, documentos genera el acta para la firma de presidente y secretario.

## Consecuencias

- + Resultados con validez y trazables.
- + Un reglamento distinto se configura, no se programa.
- − Más pasos para el administrador durante la asamblea.
