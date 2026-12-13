import { diaColombia, type Rol } from '@betty/contracts';

export interface Membresia {
  copropiedadId: string;
  rol: Rol;
  desde: Date;
  hasta: Date | null;
}

/** Vigente entre `desde` y `hasta`, ambos inclusive. `desde` y `hasta` son días sin hora; «hoy» es el de Colombia. */
export function vigente(m: Membresia, ahora: Date): boolean {
  const hoy = diaColombia(ahora);
  return m.desde.toISOString().slice(0, 10) <= hoy && (!m.hasta || m.hasta.toISOString().slice(0, 10) >= hoy);
}
