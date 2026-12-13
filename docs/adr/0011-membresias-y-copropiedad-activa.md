# ADR-011: Membresías y copropiedad activa

**Estado:** Aceptada

**Atributos:** Seguridad, escalabilidad

## Contexto

Reemplaza al ADR-006. Un usuario con una sola copropiedad y un solo rol no sirve para un administrador profesional que maneja varios conjuntos, ni para quien es propietario en uno y arrendatario en otro (hallazgos 2 y 6 de la revisión). Además, fijar la copropiedad con un SET de sesión no funciona con el pooler en modo transacción.

## Decisión

El usuario es global. La tabla membresia une usuario, copropiedad y rol, con vigencia; un usuario puede tener varias. La web envía la copropiedad activa en el encabezado X-Copropiedad y un guard verifica que haya una membresía vigente. Un único acceso a datos abre la transacción y ejecuta set_config(app.copropiedad_id, id, true); el RLS usa ese valor y la API se conecta con un rol sin BYPASSRLS. Una regla de lint prohíbe usar el cliente de Prisma fuera de ese acceso. Roles: admin, consejo, revisor fiscal, contador, comité de convivencia, propietario, arrendatario y portería. La relación con la unidad (propietario, arrendatario, quién vota) vive en el módulo copropiedad.

## Consecuencias

- + Un administrador cambia de copropiedad sin volver a entrar.
- + Funciona con funciones sin servidor y pooler en modo transacción.
- + Un error en la API lo contiene el RLS, y al revés.
- − Una consulta de membresía por petición.
- − Toda petición corre en una transacción: deben ser cortas.
