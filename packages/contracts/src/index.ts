import { z } from 'zod';

export const ROLES = ['admin', 'consejo', 'revisor', 'contador', 'comite', 'propietario', 'arrendatario', 'porteria'] as const;
export const Rol = z.enum(ROLES);
export type Rol = z.infer<typeof Rol>;

export const Ingreso = z.object({ email: z.email(), clave: z.string().min(1).max(200) });
export type Ingreso = z.infer<typeof Ingreso>;
// Con contraseña temporal no hay token: primero hay que cambiarla.
export const Sesion = z.object({ token: z.string().optional(), cambiarClave: z.boolean().optional() });
export type Sesion = z.infer<typeof Sesion>;
const claveNueva = z.string().min(8, 'Usa al menos 8 caracteres').max(72);
export const CambiarClave = z
  .object({ email: z.email(), clave: z.string().min(1).max(200), nueva: claveNueva })
  .refine((c) => c.nueva !== c.clave, { message: 'Elige una contraseña distinta de la temporal', path: ['nueva'] });
export type CambiarClave = z.infer<typeof CambiarClave>;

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
export const TIPOS_SOLICITUD = [...TIPOS_PERMISO, 'certificado_paz_y_salvo', 'certificado_estado_cuenta', 'certificado_residencia', 'certificado_plantilla', 'reserva'] as const;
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
// Uno de los de siempre (`tipo`) o uno de las plantillas de la copropiedad.
export const PedirCertificado = z
  .object({ unidadId: z.uuid(), tipo: z.enum(TIPOS_CERTIFICADO).optional(), plantillaId: z.uuid().optional(), datos: z.record(z.string(), z.string().trim().max(200)).optional() })
  .refine((p) => !!p.tipo !== !!p.plantillaId, { message: 'Elige un certificado', path: ['tipo'] });
export type PedirCertificado = z.infer<typeof PedirCertificado>;
export const Certificado = Solicitud.extend({
  codigo: z.string().optional(),
  emitido: z.iso.date().optional(),
  nombre: z.string().optional(),
  saldo: z.number().int().optional(),
  titulo: z.string().optional(),
  cuerpo: z.string().optional(),
  datos: z.array(z.object({ etiqueta: z.string(), valor: z.string() })).optional(),
});
export type Certificado = z.infer<typeof Certificado>;
export const CrearPlantilla = z.object({ nombre: z.string().trim().min(1).max(120), cuerpo: z.string().trim().min(1).max(20000) });
export type CrearPlantilla = z.infer<typeof CrearPlantilla>;
/** Campo propio. Sin `valor`, lo escribe quien pide el certificado. */
export const CrearCampo = z.object({ etiqueta: z.string().trim().min(1).max(40), valor: z.string().trim().max(200).optional() });
export type CrearCampo = z.infer<typeof CrearCampo>;
export const Campo = CrearCampo.extend({ clave: z.string() });
export type Campo = z.infer<typeof Campo>;
/** `pide`: lo que hay que escribir al solicitarla. */
export const Plantilla = CrearPlantilla.extend({ id: z.uuid(), pide: z.array(Campo) });
export type Plantilla = z.infer<typeof Plantilla>;
/** Lo que se puede escribir como {{campo}} en una plantilla. */
export const CAMPOS_PLANTILLA = ['nombre', 'unidad', 'copropiedad', 'fecha'] as const;
export const Verificacion = z.object({ tipo: z.enum([...TIPOS_CERTIFICADO, 'plantilla']), titulo: z.string().optional(), copropiedad: z.string(), unidad: z.string(), emitido: z.iso.date() });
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
  // Texto con formato (HTML); quien lo pinta lo limpia.
  ordenDia: z.string().trim().min(1).max(20000),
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

// ---- personas y marca ----
// La administración crea cualquier rol menos otro administrador.
export const ROLES_CREABLES = ['propietario', 'arrendatario', 'porteria', 'consejo', 'revisor', 'contador', 'comite'] as const;
const texto = (max: number) => z.string().trim().min(1).max(max);
export const CrearUsuario = z
  .object({ email: z.email(), nombre: texto(120), rol: z.enum(ROLES_CREABLES), unidadId: z.uuid().optional(), vota: z.boolean().default(false), clave: z.string().min(8, 'Usa al menos 8 caracteres').max(72).optional() })
  .refine((u) => (u.rol === 'propietario' || u.rol === 'arrendatario') === !!u.unidadId, { message: 'La unidad va solo con propietario o arrendatario', path: ['unidadId'] });
export type CrearUsuario = z.infer<typeof CrearUsuario>;
export const UsuarioCreado = z.object({ usuarioId: z.uuid(), claveTemporal: z.string().optional(), cuentaExistente: z.boolean().optional() });
export type UsuarioCreado = z.infer<typeof UsuarioCreado>;
export const RetirarUsuario = z.object({ usuarioId: z.uuid(), rol: z.enum(ROLES_CREABLES) });
export type RetirarUsuario = z.infer<typeof RetirarUsuario>;
export const Usuario = z.object({
  usuarioId: z.uuid(),
  nombre: z.string(),
  email: z.string(),
  rol: Rol,
  unidades: z.array(z.object({ unidad: z.string(), vota: z.boolean() })),
});
export type Usuario = z.infer<typeof Usuario>;

/** Contraste de un color #rrggbb contra el blanco (WCAG): el menú y los botones llevan texto blanco. */
export function contrasteConBlanco(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
export const Ajustes = z.object({
  nombre: texto(120),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color no válido')
    .refine((c) => contrasteConBlanco(c) >= 4.5, 'Elige un color más oscuro: el texto blanco no se leería'),
  // Reglamento de asambleas, en porcentajes.
  quorumMinimo: z.number().min(1).max(100),
  calificada: z.number().min(50).max(100),
  maxPoderes: z.number().int().min(0).max(100),
  diasConvocatoria: z.number().int().min(0).max(60),
});
export type Ajustes = z.infer<typeof Ajustes>;

// ---- reservas ----
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora no válida');
export const CrearZona = z.object({ nombre: texto(80), descripcion: z.string().trim().max(300).default('') });
export type CrearZona = z.infer<typeof CrearZona>;
export const Zona = CrearZona.extend({ id: z.uuid() });
export type Zona = z.infer<typeof Zona>;
export const CrearReserva = z
  .object({ zonaId: z.uuid(), unidadId: z.uuid(), fecha: z.iso.date(), desde: hora, hasta: hora })
  .refine((r) => r.desde < r.hasta, { message: 'La hora final debe ser posterior', path: ['hasta'] });
export type CrearReserva = z.infer<typeof CrearReserva>;
export const Reserva = Solicitud.extend({ zona: z.string(), desde: z.string(), hasta: z.string(), cancelada: z.boolean(), puedeCancelar: z.boolean() });
export type Reserva = z.infer<typeof Reserva>;

// ---- portería ----
export const CrearVisitante = z.object({ unidadId: z.uuid(), nombre: texto(120), placa: z.string().trim().max(10).optional(), fecha: z.iso.date() });
export type CrearVisitante = z.infer<typeof CrearVisitante>;
export const CrearPaquete = z.object({ unidadId: z.uuid(), descripcion: texto(200) });
export type CrearPaquete = z.infer<typeof CrearPaquete>;
export const EntregarPaquete = z.object({ entregadoA: texto(120) });
export type EntregarPaquete = z.infer<typeof EntregarPaquete>;
export const Porteria = z.object({
  visitantes: z.array(
    z.object({ id: z.uuid(), unidad: z.string(), nombre: z.string(), placa: z.string().optional(), fecha: z.iso.date(), ingreso: z.string().optional(), salida: z.string().optional() }),
  ),
  paquetes: z.array(z.object({ id: z.uuid(), unidad: z.string(), descripcion: z.string(), recibido: z.string(), entregado: z.string().optional(), entregadoA: z.string().optional() })),
});
export type Porteria = z.infer<typeof Porteria>;
