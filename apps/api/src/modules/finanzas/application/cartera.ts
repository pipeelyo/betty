import type { CrearCargo, CuentaUnidad, Movimiento, PagoRegistrado, RegistrarPago } from '@betty/contracts';
import { imputar } from '../domain/imputacion';
import type { Libro, Quien, Unidades } from './puertos';

export class NoEncontrada extends Error {}

// Matriz de permisos: administración gestiona; consejo, revisor y contador consultan.
const VEN_TODO = ['admin', 'consejo', 'revisor', 'contador'];

export class Cartera {
  constructor(
    private readonly libro: Libro,
    private readonly unidades: Unidades,
  ) {}

  /** Qué cuentas ve cada quien, y en cuáles puede pagar. */
  async cuentas(q: Quien): Promise<Omit<CuentaUnidad, 'saldo'>[]> {
    const [fichas, res] = await Promise.all([this.unidades.fichas(q), this.unidades.residencias(q)]);
    const todo = q.roles.some((r) => VEN_TODO.includes(r));
    return fichas.flatMap((f) => {
      const esPropietario = res.some((r) => r.unidadId === f.id && r.tipo === 'propietario');
      const paga = esPropietario || (f.arrendatarioPaga && res.some((r) => r.unidadId === f.id));
      if (!todo && !paga) return [];
      return [{ unidadId: f.id, unidad: f.unidad, arrendatarioPaga: f.arrendatarioPaga, esPropietario, puedePagar: paga || q.roles.includes('admin') }];
    });
  }

  async resumen(q: Quien): Promise<CuentaUnidad[]> {
    const cuentas = await this.cuentas(q);
    const saldos = await this.libro.saldos(q, cuentas.map((c) => c.unidadId));
    return cuentas.map((c) => ({ ...c, saldo: saldos.get(c.unidadId) ?? 0 }));
  }

  /** Contrato para documentos: no aplica permisos, el llamador ya los comprobó. */
  async saldoDe(q: Quien, unidadId: string): Promise<number> {
    return (await this.libro.saldos(q, [unidadId])).get(unidadId) ?? 0;
  }

  private async cuenta(q: Quien, unidadId: string) {
    const c = (await this.cuentas(q)).find((c) => c.unidadId === unidadId);
    if (!c) throw new NoEncontrada('Cuenta no encontrada');
    return c;
  }

  async movimientos(q: Quien, unidadId: string): Promise<Movimiento[]> {
    await this.cuenta(q, unidadId);
    return this.libro.movimientos(q, unidadId);
  }

  async cargar(q: Quien, cargo: CrearCargo) {
    const todas = (await this.unidades.fichas(q)).map((f) => f.id);
    const ids = cargo.unidadId ? todas.filter((id) => id === cargo.unidadId) : todas;
    if (!ids.length) throw new NoEncontrada('Unidad no encontrada');
    await this.libro.cargar(q, ids, cargo);
    return { unidades: ids.length };
  }

  /** Administración registra una consignación; el residente paga (simulado, sin pasarela). */
  async pagar(q: Quien, unidadId: string, pago: RegistrarPago): Promise<PagoRegistrado> {
    if (!(await this.cuenta(q, unidadId)).puedePagar) throw new NoEncontrada('Cuenta no encontrada');
    const medio = q.roles.includes('admin') ? 'registrado por administración' : 'pago simulado';
    const recibo = await this.libro.abonar(q, unidadId, { ...pago, medio }, (asientos, aplicado) => imputar(pago.valor, asientos, aplicado));
    return { recibo, valor: pago.valor };
  }
}
