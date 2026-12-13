# ADR-015: Base de datos de desarrollo sin Docker

**Estado:** Propuesta

**Atributos:** Modificabilidad

## Contexto

No se quiere usar Docker, pero la autenticación del ADR-007 y el RLS del ADR-011 necesitan Postgres y Supabase reales.

## Decisión

Un proyecto gratuito de Supabase solo para desarrollo, separado del de la demo, para la base y la autenticación. Las pruebas de dominio y de repositorios corren con PGlite (Postgres en memoria) y un adaptador falso de autenticación. Alternativa: Postgres instalado con Homebrew.

## Consecuencias

- + Desarrollo con la misma autenticación y RLS que producción.
- + Pruebas rápidas sin red.
- − Desarrollar exige internet.
- − Nunca se cargan datos reales en desarrollo.
