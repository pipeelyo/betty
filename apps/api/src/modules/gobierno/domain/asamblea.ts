/** Reglas de la Ley 675 (ADR-016). Los parámetros deben confirmarse con un abogado. */
export class ReglaIncumplida extends Error {}

export type Estado = 'borrador' | 'convocada' | 'abierta' | 'cerrada';
export type Accion = 'convocar' | 'abrir' | 'cerrar';
export type Mayoria = 'simple' | 'calificada';

export interface Reglas {
  quorumMinimo: number; // fracción de los coeficientes que debe superarse
  calificada: number; // fracción del total que exige la mayoría calificada
  maxPoderes: number; // por apoderado y asamblea
  diasConvocatoria: number; // anticipación de la asamblea ordinaria
}
const POR_DEFECTO: Reglas = { quorumMinimo: 0.5, calificada: 0.7, maxPoderes: 2, diasConvocatoria: 15 };

export function reglas(propias: Record<string, unknown>): Reglas {
  const r = { ...POR_DEFECTO };
  for (const k of Object.keys(r) as (keyof Reglas)[]) if (typeof propias[k] === 'number') r[k] = propias[k];
  return r;
}

const PASOS: Record<Accion, [Estado, Estado]> = {
  convocar: ['borrador', 'convocada'],
  abrir: ['convocada', 'abierta'],
  cerrar: ['abierta', 'cerrada'],
};
export function siguiente(estado: Estado, accion: Accion): Estado {
  const [desde, hasta] = PASOS[accion];
  if (estado !== desde) throw new ReglaIncumplida(`No se puede ${accion} una asamblea ${estado}`);
  return hasta;
}

/** `hoy` y `fecha` en AAAA-MM-DD. */
export function exigirAnticipacion(tipo: string, fecha: string, hoy: string, dias: number) {
  if (tipo === 'ordinaria' && (Date.parse(fecha) - Date.parse(hoy)) / 86_400_000 < dias)
    throw new ReglaIncumplida(`La asamblea ordinaria se convoca con al menos ${dias} días de anticipación`);
}

// Los coeficientes tienen 4 decimales: se suman como enteros para que el quórum sea exacto.
const entero = (n: number) => Math.round(n * 10_000);
export const sumar = (coeficientes: number[]) => coeficientes.reduce((s, c) => s + entero(c), 0) / 10_000;
const porcentaje = (parte: number, todo: number) => (todo ? Math.round((entero(parte) / entero(todo)) * 10_000) / 100 : 0);

export function quorum(presentes: number[], total: number, minimo: number) {
  const presente = sumar(presentes);
  return {
    porcentaje: porcentaje(presente, total),
    unidades: presentes.length,
    // "Número plural de propietarios" que sumen más del mínimo.
    hay: presentes.length >= 2 && entero(presente) > entero(total) * minimo,
  };
}

/** Simple: más de la mitad de lo presente. Calificada: la fracción exigida del total. */
export function resultado(
  opciones: string[],
  votos: { opcion: number; coeficiente: number }[],
  { mayoria, presente, total, calificada }: { mayoria: Mayoria; presente: number; total: number; calificada: number },
) {
  const sumas = opciones.map((_, i) => sumar(votos.filter((v) => v.opcion === i).map((v) => v.coeficiente)));
  const base = mayoria === 'simple' ? presente : total;
  const gana = sumas.findIndex((s) => (mayoria === 'simple' ? entero(s) * 2 > entero(base) : entero(s) >= entero(base) * calificada));
  return { porcentajes: sumas.map((s) => porcentaje(s, base)), votos: votos.length, ganadora: gana < 0 ? null : opciones[gana] };
}

export interface Voz {
  unidadId: string;
  propietario: boolean; // es quien vota por la unidad según el registro
  apoderado?: string;
}
/** Con poder vota solo el apoderado; sin poder, el propietario marcado para votar. */
export const puedeVotar = (usuarioId: string, v: Voz) => (v.apoderado ? v.apoderado === usuarioId : v.propietario);
