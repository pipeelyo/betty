# ADR-002: React para la web y NestJS para la API

**Estado:** Aceptada

**Atributos:** Modificabilidad

## Contexto

La aplicación va detrás de un inicio de sesión, no necesita posicionamiento en buscadores y tiene reglas de negocio propias. Alternativa descartada: Next.js para web y API juntas.

## Decisión

Web en React con Vite. API en NestJS. Todo en TypeScript estricto.

## Consecuencias

- + Web y API evolucionan y escalan por separado.
- + NestJS facilita módulos e inyección de dependencias.
- − Dos despliegues y más código inicial.
