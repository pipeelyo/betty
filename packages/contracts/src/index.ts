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
export const TIPOS_CERTIFICADO = ['paz_y_salvo', 'estado_cuenta', 'residencia'] as const;
export type TipoCertificado = (typeof TIPOS_CERTIFICADO)[number];
export const TIPOS_SOLICITUD = [...TIPOS_PERMISO, 'certificado_paz_y_salvo', 'certificado_estado_cuenta', 'certificado_residencia'] as const;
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
  tipo: z.enum(TIPOS_SOLICITUD),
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

// ---- cartera (pesos enteros) ----
const pesos = z.number().int().positive().max(1_000_000_000);
export const CrearCargo = z.object({
  unidadId: z.uuid().optional(), // sin unidad: a todas
  tipo: z.enum(['cargo', 'interes']).default('cargo'),
  concepto: z.string().trim().min(1).max(120),
  valor: pesos,
  vence: z.iso.date(),
});
export type CrearCargo = z.infer<typeof CrearCargo>;
export const RegistrarPago = z.object({ valor: pesos, referencia: z.string().trim().min(1).max(60).optional() });
export type RegistrarPago = z.infer<typeof RegistrarPago>;
export const PagoRegistrado = z.object({ recibo: z.number().int(), valor: pesos });
export type PagoRegistrado = z.infer<typeof PagoRegistrado>;

export const CuentaUnidad = z.object({
  unidadId: z.uuid(),
  unidad: z.string(),
  saldo: z.number().int(),
  puedePagar: z.boolean(),
  esPropietario: z.boolean(),
  arrendatarioPaga: z.boolean(),
});
export type CuentaUnidad = z.infer<typeof CuentaUnidad>;
export const Movimiento = z.object({
  id: z.uuid(),
  tipo: z.enum(['cargo', 'interes', 'abono']),
  concepto: z.string(),
  valor: z.number().int(),
  fecha: z.iso.date(),
  recibo: z.number().int().optional(),
});
export type Movimiento = z.infer<typeof Movimiento>;
export const PermitirPago = z.object({ permite: z.boolean() });
export type PermitirPago = z.infer<typeof PermitirPago>;

// ---- certificados ----
export const PedirCertificado = z.object({ unidadId: z.uuid(), tipo: z.enum(TIPOS_CERTIFICADO) });
export type PedirCertificado = z.infer<typeof PedirCertificado>;
export const Certificado = Solicitud.extend({
  codigo: z.string().optional(),
  emitido: z.iso.date().optional(),
  nombre: z.string().optional(),
  saldo: z.number().int().optional(),
});
export type Certificado = z.infer<typeof Certificado>;
export const Verificacion = z.object({ tipo: z.enum(TIPOS_CERTIFICADO), copropiedad: z.string(), unidad: z.string(), emitido: z.iso.date() });
export type Verificacion = z.infer<typeof Verificacion>;

/** El día (AAAA-MM-DD) de un instante en Colombia: a las 7 p. m. en Bogotá ya es mañana en UTC. */
export const diaColombia = (instante: Date = new Date()) => instante.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

// ---- comunicados ----
export const SEGMENTOS = ['todos', 'propietarios', 'arrendatarios', 'torre'] as const;
export const CrearComunicado = z
  .object({ titulo: z.string().trim().min(1).max(120), cuerpo: z.string().trim().min(1).max(4000), segmento: z.enum(SEGMENTOS), torre: z.string().trim().min(1).max(20).optional() })
  .refine((c) => c.segmento !== 'torre' || !!c.torre, { message: 'Elige la torre', path: ['torre'] });
export type CrearComunicado = z.infer<typeof CrearComunicado>;
export const Comunicado = z.object({
  id: z.uuid(),
  titulo: z.string(),
  cuerpo: z.string(),
  segmento: z.enum(SEGMENTOS),
  torre: z.string().optional(),
  fecha: z.iso.date(),
  destinatarios: z.number().int().optional(), // solo administración
});
export type Comunicado = z.infer<typeof Comunicado>;

// ---- asambleas (ADR-016) ----
export const TIPOS_ASAMBLEA = ['ordinaria', 'extraordinaria'] as const;
export const ESTADOS_ASAMBLEA = ['borrador', 'convocada', 'abierta', 'cerrada'] as const;
export const MAYORIAS = ['simple', 'calificada'] as const;
export const CrearAsamblea = z.object({
  tipo: z.enum(TIPOS_ASAMBLEA),
  titulo: z.string().trim().min(1).max(120),
  fecha: z.iso.date(),
  lugar: z.string().trim().min(1).max(200), // sitio o enlace de la reunión
  ordenDia: z.string().trim().min(1).max(4000),
});
export type CrearAsamblea = z.infer<typeof CrearAsamblea>;
export const OtorgarPoder = z.object({ unidadId: z.uuid(), email: z.email() });
export type OtorgarPoder = z.infer<typeof OtorgarPoder>;
export const RegistrarAsistencia = z.object({ unidadId: z.uuid() });
export type RegistrarAsistencia = z.infer<typeof RegistrarAsistencia>;
export const CrearVotacion = z.object({
  pregunta: z.string().trim().min(1).max(300),
  opciones: z
    .array(z.string().trim().min(1).max(80))
    .min(2)
    .max(10)
    .refine((o) => new Set(o).size === o.length, 'Hay opciones repetidas'),
  mayoria: z.enum(MAYORIAS),
});
export type CrearVotacion = z.infer<typeof CrearVotacion>;
export const Votar = z.object({ unidadId: z.uuid(), opcion: z.number().int().min(0).max(9) });
export type Votar = z.infer<typeof Votar>;

export const Asamblea = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_ASAMBLEA),
  titulo: z.string(),
  fecha: z.iso.date(),
  lugar: z.string(),
  estado: z.enum(ESTADOS_ASAMBLEA),
});
export type Asamblea = z.infer<typeof Asamblea>;
export const AsambleaDetalle = Asamblea.extend({
  ordenDia: z.string(),
  // porcentaje y minimo van de 0 a 100.
  quorum: z.object({ porcentaje: z.number(), minimo: z.number(), unidades: z.number().int(), hay: z.boolean() }),
  unidades: z.array(
    z.object({
      unidadId: z.uuid(),
      unidad: z.string(),
      asistencia: z.enum(['presente', 'poder']).optional(),
      apoderado: z.string().optional(),
      puedeRegistrar: z.boolean(),
      puedeDarPoder: z.boolean(),
      puedeRevocar: z.boolean(),
    }),
  ),
  votaciones: z.array(
    z.object({
      id: z.uuid(),
      pregunta: z.string(),
      opciones: z.array(z.string()),
      mayoria: z.enum(MAYORIAS),
      estado: z.enum(['abierta', 'cerrada']),
      // Porcentaje por opción: de los coeficientes presentes (simple) o del total (calificada).
      resultado: z.object({ porcentajes: z.array(z.number()), votos: z.number().int(), ganadora: z.string().nullable() }).optional(),
      porVotar: z.array(z.object({ unidadId: z.uuid(), unidad: z.string() })),
    }),
  ),
});
export type AsambleaDetalle = z.infer<typeof AsambleaDetalle>;
