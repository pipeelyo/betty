import { z } from 'zod';

export const ROLES = ['admin', 'consejo', 'revisor', 'contador', 'comite', 'propietario', 'arrendatario', 'porteria'] as const;
export const Rol = z.enum(ROLES);
export type Rol = z.infer<typeof Rol>;

export const Ingreso = z.object({ email: z.email(), clave: z.string().min(1).max(200) });
export type Ingreso = z.infer<typeof Ingreso>;
export const Sesion = z.object({ token: z.string() });
export type Sesion = z.infer<typeof Sesion>;

export const Perfil = z.object({
  id: z.uuid(),
  email: z.string(),
  nombre: z.string(),
  membresias: z.array(z.object({ copropiedadId: z.uuid(), rol: Rol })),
});
export type Perfil = z.infer<typeof Perfil>;

export const MiCopropiedad = z.object({ id: z.uuid(), nombre: z.string(), color: z.string(), roles: z.array(Rol) });
export type MiCopropiedad = z.infer<typeof MiCopropiedad>;

export const CrearUnidad = z.object({
  torre: z.string().trim().min(1).max(20),
  apto: z.string().trim().min(1).max(20),
  coeficiente: z.number().positive().max(100),
});
export type CrearUnidad = z.infer<typeof CrearUnidad>;
export const Unidad = CrearUnidad.extend({ id: z.uuid() });
export type Unidad = z.infer<typeof Unidad>;
