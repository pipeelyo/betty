# ADR-007: Supabase Auth para identidad y token verificado en la API

**Estado:** Aceptada

**Atributos:** Seguridad, latencia

## Contexto

Guardar contraseñas propias agrega riesgo sin aportar al producto.

## Decisión

Supabase Auth autentica. La API verifica la firma del token con las llaves públicas y resuelve rol y copropiedad en el módulo identidad.

## Consecuencias

- + No almacenamos contraseñas.
- + No hay llamada a Auth en cada petición.
- − Dependemos de un proveedor, aislado tras un puerto.
- − Un token revocado sigue vigente hasta que expira: deben ser cortos.
