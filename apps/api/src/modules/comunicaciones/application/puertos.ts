import type { CrearComunicado } from '@betty/contracts';
import type { Residente, Segmento } from '../domain/segmento';

export interface Quien {
  usuarioId: string;
  copropiedadId: string;
  roles: string[];
}

export const RESIDENTES = Symbol('RESIDENTES');
export interface Residentes {
  actuales(q: Quien): Promise<Residente[]>;
}

export interface Registro {
  id: string;
  titulo: string;
  cuerpo: string;
  segmento: Segmento;
  torre: string | null;
  creado: Date;
  destinatarios: number;
}

export const BUZON = Symbol('BUZON');
export interface Buzon {
  publicar(q: Quien, comunicado: CrearComunicado, usuarios: string[]): Promise<void>;
  /** `para`: solo los enviados a ese usuario; `generales`: además los dirigidos a todos. */
  listar(q: Quien, para?: { usuarioId: string; generales: boolean }): Promise<Registro[]>;
}
