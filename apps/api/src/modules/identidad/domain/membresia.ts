import type { Rol } from '@betty/contracts';

export interface Membresia {
  copropiedadId: string;
  rol: Rol;
  desde: Date;
  hasta: Date | null;
}

/** Vigente entre `desde` y `hasta`, ambos inclusive. Las fechas son días (medianoche UTC). */
export function vigente(m: Membresia, ahora: Date): boolean {
  const hoy = ahora.toISOString().slice(0, 10);
  return m.desde.toISOString().slice(0, 10) <= hoy && (!m.hasta || m.hasta.toISOString().slice(0, 10) >= hoy);
}
