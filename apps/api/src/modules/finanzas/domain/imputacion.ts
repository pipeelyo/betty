export interface Asiento {
  id: string;
  tipo: 'cargo' | 'interes' | 'abono';
  valor: number;
  vence: Date;
}
export interface Aplicado {
  cargoId: string;
  valor: number;
}

export class PagoInvalido extends Error {}

export const saldo = (asientos: Pick<Asiento, 'tipo' | 'valor'>[]) => asientos.reduce((s, a) => s + (a.tipo === 'abono' ? -a.valor : a.valor), 0);

/** Imputación por defecto (ADR-014): primero intereses y luego el cargo más antiguo. */
export function imputar(pago: number, asientos: Asiento[], aplicado: Aplicado[]): Aplicado[] {
  const deuda = saldo(asientos);
  // shortcut: sin saldo a favor; aceptarlo exige aplicar el crédito a los cargos futuros.
  if (pago > deuda) throw new PagoInvalido(deuda > 0 ? 'El pago supera la deuda' : 'No hay saldo pendiente');
  const pagado = new Map<string, number>();
  for (const a of aplicado) pagado.set(a.cargoId, (pagado.get(a.cargoId) ?? 0) + a.valor);
  const pendientes = asientos
    .filter((a) => a.tipo !== 'abono')
    .sort((a, b) => Number(b.tipo === 'interes') - Number(a.tipo === 'interes') || a.vence.getTime() - b.vence.getTime() || a.id.localeCompare(b.id));
  const reparto: Aplicado[] = [];
  let resto = pago;
  for (const c of pendientes) {
    const valor = Math.min(resto, c.valor - (pagado.get(c.id) ?? 0));
    if (valor > 0) {
      reparto.push({ cargoId: c.id, valor });
      resto -= valor;
    }
  }
  return reparto;
}
