# ADR-001: Monorepo con pnpm y Turborepo

**Estado:** Aceptada

**Atributos:** Modificabilidad, interoperabilidad

## Contexto

Web, API y contratos cambian juntos. Betty debe vivir en su propio repositorio. Alternativa descartada: un repositorio por aplicación, que obliga a publicar paquetes para compartir tipos.

## Decisión

Un repositorio con apps/web, apps/api y packages/contracts.

## Consecuencias

- + Un cambio de contrato y sus consumidores van en el mismo commit.
- + Cada aplicación se publica por separado.
- − Hay que configurar el orden de compilación y la caché.
