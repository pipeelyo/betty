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

export const TIPOS_PERMISO = ['mudanza', 'obra', 'mascota', 'salon'] as const;
export const ESTADOS_SOLICITUD = ['espera_propietario', 'espera_admin', 'aprobado', 'rechazado'] as const;
export const EstadoSolicitud = z.enum(ESTADOS_SOLICITUD);
export type EstadoSolicitud = z.infer<typeof EstadoSolicitud>;

export const CrearPermiso = z.object({
  unidadId: z.uuid(),
  tipo: z.enum(TIPOS_PERMISO),
  fecha: z.iso.date(),
  descripcion: z.string().trim().min(1).max(500),
});
export type CrearPermiso = z.infer<typeof CrearPermiso>;

export const Decidir = z
  .object({ aprueba: z.boolean(), motivo: z.string().trim().max(500).optional() })
  .refine((d) => d.aprueba || !!d.motivo, { message: 'Escribe el motivo del rechazo', path: ['motivo'] });
export type Decidir = z.infer<typeof Decidir>;

export const Solicitud = z.object({
  id: z.uuid(),
  radicado: z.string(),
  tipo: z.enum(TIPOS_PERMISO),
  estado: EstadoSolicitud,
  fecha: z.iso.date(),
  descripcion: z.string().optional(),
  unidad: z.string(),
  mia: z.boolean(),
  puedeDecidir: z.boolean(),
  rechazo: z.object({ paso: z.enum(['propietario', 'admin']), motivo: z.string() }).optional(),
});
export type Solicitud = z.infer<typeof Solicitud>;

export const UnidadPropia = z.object({ unidadId: z.uuid(), unidad: z.string(), tipo: z.enum(['propietario', 'arrendatario']) });
export type UnidadPropia = z.infer<typeof UnidadPropia>;
