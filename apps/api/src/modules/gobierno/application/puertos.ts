import type { CrearAsamblea, CrearVotacion } from '@betty/contracts';
import type { Accion, Estado, Mayoria } from '../domain/asamblea';

export interface Quien {
  usuarioId: string;
  copropiedadId: string;
  roles: string[];
}

export const REGISTRO = Symbol('REGISTRO');
export interface Registro {
  unidades(q: Quien): Promise<{ id: string; unidad: string; coeficiente: number }[]>;
  residencias(q: Quien): Promise<{ unidadId: string; tipo: 'propietario' | 'arrendatario'; vota: boolean }[]>;
  reglas(q: Quien): Promise<Record<string, unknown>>;
  miembro(q: Quien, email: string): Promise<{ id: string; nombre: string } | null>;
}

export interface FichaAsamblea {
  id: string;
  tipo: 'ordinaria' | 'extraordinaria';
  titulo: string;
  fecha: string;
  lugar: string;
  ordenDia: string;
  estado: Estado;
  coeficienteTotal?: number;
  quorumMinimo?: number;
  calificada?: number;
}
export interface Poder {
  unidadId: string;
  apoderadoId: string;
  apoderadoNombre: string;
}
export interface Asistencia {
  unidadId: string;
  coeficiente: number;
  forma: 'presente' | 'poder';
}
export interface VotacionGuardada {
  id: string;
  pregunta: string;
  opciones: string[];
  mayoria: Mayoria;
  estado: 'abierta' | 'cerrada';
  basePresente?: number;
  votos: { unidadId: string; opcion: number; coeficiente: number }[];
}
export interface Expediente {
  asamblea: FichaAsamblea;
  poderes: Poder[];
  asistencias: Asistencia[];
  votaciones: VotacionGuardada[];
}

export const ACTAS = Symbol('ACTAS');
export interface Actas {
  listar(q: Quien): Promise<(FichaAsamblea & { apoderados: string[] })[]>;
  expediente(q: Quien, id: string): Promise<Expediente | null>;
  asambleaDeVotacion(q: Quien, votacionId: string): Promise<string | null>;
  crear(q: Quien, asamblea: CrearAsamblea): Promise<string>;
  /** Devuelve false si la asamblea ya no estaba en el estado de partida. */
  avanzar(q: Quien, id: string, accion: Accion, de: Estado, a: Estado, fijar?: { coeficienteTotal: number; quorumMinimo: number; calificada: number }): Promise<boolean>;
  /** false: el apoderado llegó al máximo. Debe contar e insertar sin que otro poder se cruce. */
  otorgar(q: Quien, asambleaId: string, poder: Poder, maximo: number): Promise<boolean>;
  revocar(q: Quien, asambleaId: string, unidadId: string): Promise<void>;
  asistir(q: Quien, asambleaId: string, asistencia: Asistencia): Promise<void>;
  abrirVotacion(q: Quien, asambleaId: string, votacion: CrearVotacion): Promise<void>;
  /** false si la votación ya estaba cerrada: ningún voto entra después del cierre. */
  votar(q: Quien, votacionId: string, voto: { unidadId: string; opcion: number; coeficiente: number }): Promise<boolean>;
  cerrarVotacion(q: Quien, votacionId: string, basePresente: number): Promise<boolean>;
}
