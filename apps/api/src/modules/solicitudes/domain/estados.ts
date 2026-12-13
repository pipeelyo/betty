import type { EstadoSolicitud } from '@betty/contracts';

export type Paso = 'propietario' | 'admin';

/** Patrón State como tabla: cada estado dice quién decide y a dónde va. Los finales no admiten decisión. */
const ESTADOS: Record<EstadoSolicitud, { decide: Paso; siAprueba: EstadoSolicitud } | null> = {
  espera_propietario: { decide: 'propietario', siAprueba: 'espera_admin' },
  espera_admin: { decide: 'admin', siAprueba: 'aprobado' },
  aprobado: null,
  rechazado: null,
};

export const inicial = (requierePropietario: boolean): EstadoSolicitud => (requierePropietario ? 'espera_propietario' : 'espera_admin');
export const quienDecide = (estado: EstadoSolicitud): Paso | null => ESTADOS[estado]?.decide ?? null;

export function siguiente(estado: EstadoSolicitud, aprueba: boolean): EstadoSolicitud {
  const paso = ESTADOS[estado];
  if (!paso) throw new Error(`La solicitud ya está ${estado}`);
  return aprueba ? paso.siAprueba : 'rechazado';
}
