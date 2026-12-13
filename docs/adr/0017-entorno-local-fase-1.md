# ADR-017: Entorno local con PGlite e ingreso local

**Estado:** Propuesta

**Atributos:** Modificabilidad, seguridad

## Contexto

La fase 1 debe correr con `pnpm install && pnpm dev`, sin Docker y sin crear recursos en la nube. El ADR-015 propone un proyecto de Supabase para desarrollo, que todavía no existe.

## Decisión

En desarrollo, PGlite en memoria se expone como Postgres en un puerto local y Prisma se conecta a él. El ingreso usa un adaptador local con una contraseña compartida tomada de `.env`, que la API rechaza en producción. Supabase Auth entra por el mismo puerto (ADR-007).

## Consecuencias

- + Se desarrolla y prueba sin red, sin Docker y con RLS real.
- − Los datos se pierden al reiniciar.
- − PGlite atiende una conexión a la vez: no sirve para medir carga.
- − Falta comprobar migraciones y autenticación contra Supabase antes de desplegar.
