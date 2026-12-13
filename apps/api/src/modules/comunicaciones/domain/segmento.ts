export interface Residente {
  usuarioId: string;
  tipo: 'propietario' | 'arrendatario';
  torre: string;
}
export type Segmento = 'todos' | 'propietarios' | 'arrendatarios' | 'torre';

/** Quién recibe: cada persona una sola vez, aunque tenga varias unidades. */
export function destinatarios(residentes: Residente[], segmento: Segmento, torre?: string): string[] {
  const entra = (r: Residente) =>
    segmento === 'todos' || (segmento === 'torre' ? r.torre === torre : segmento === `${r.tipo}s`);
  return [...new Set(residentes.filter(entra).map((r) => r.usuarioId))];
}
