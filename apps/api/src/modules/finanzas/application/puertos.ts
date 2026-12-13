import type { CrearCargo, Movimiento } from '@betty/contracts';
import type { Aplicado, Asiento } from '../domain/imputacion';

export interface Quien {
  usuarioId: string;
  copropiedadId: string;
  roles: string[];
}

export interface Ficha {
  id: string;
  unidad: string;
  arrendatarioPaga: boolean;
}

export const UNIDADES = Symbol('UNIDADES');
export interface Unidades {
  fichas(q: Quien): Promise<Ficha[]>;
  residencias(q: Quien): Promise<{ unidadId: string; tipo: 'propietario' | 'arrendatario' }[]>;
}

export const LIBRO = Symbol('LIBRO');
export interface Libro {
  saldos(q: Quien, unidadIds: string[]): Promise<Map<string, number>>;
  movimientos(q: Quien, unidadId: string): Promise<Movimiento[]>;
  cargar(q: Quien, unidadIds: string[], cargo: CrearCargo): Promise<void>;
  /** Lee el libro y agrega el abono sin que otro pago se cruce. */
  abonar(
    q: Quien,
    unidadId: string,
    pago: { valor: number; medio: string; referencia?: string },
    imputar: (asientos: Asiento[], aplicado: Aplicado[]) => Aplicado[],
  ): Promise<number>;
}
