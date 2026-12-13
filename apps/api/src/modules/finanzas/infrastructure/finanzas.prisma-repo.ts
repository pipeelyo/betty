import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { diaColombia, type CrearCargo, type Movimiento } from '@betty/contracts';
import { Datos, Tx } from '../../../plataforma/datos';
import type { Libro, Quien } from '../application/puertos';
import type { Aplicado, Asiento } from '../domain/imputacion';
import { saldo } from '../domain/imputacion';

const dia = (d: Date) => d.toISOString().slice(0, 10);

@Injectable()
export class LibroPrisma implements Libro {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  /** Un solo escritor por copropiedad: protege la deuda y el consecutivo de recibos. */
  private bloquear(tx: Tx, q: Quien) {
    return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${q.copropiedadId}))`;
  }

  async saldos(q: Quien, unidadIds: string[]) {
    const filas = await this.datos.en(q, (tx) => tx.movimiento.findMany({ where: { unidadId: { in: unidadIds } }, select: { unidadId: true, tipo: true, valor: true } }));
    // shortcut: se suma el libro en cada consulta; usar una proyección cuando pese.
    return new Map(unidadIds.map((id) => [id, saldo(filas.filter((f) => f.unidadId === id).map((f) => ({ tipo: f.tipo as Asiento['tipo'], valor: Number(f.valor) })))]));
  }

  movimientos(q: Quien, unidadId: string): Promise<Movimiento[]> {
    return this.datos.en(q, async (tx) => {
      const filas = await tx.movimiento.findMany({ where: { unidadId }, orderBy: { creado: 'desc' }, take: 200 });
      const recibos = await tx.recibo.findMany({ where: { abonoId: { in: filas.map((f) => f.id) } } });
      return filas.map((f) => ({
        id: f.id,
        tipo: f.tipo as Movimiento['tipo'],
        concepto: f.concepto,
        valor: Number(f.valor),
        fecha: f.tipo === 'abono' ? diaColombia(f.creado) : dia(f.vence),
        recibo: recibos.find((r) => r.abonoId === f.id)?.numero,
      }));
    });
  }

  async cargar(q: Quien, unidadIds: string[], c: CrearCargo) {
    await this.datos.en(q, async (tx) => {
      await this.bloquear(tx, q);
      await tx.movimiento.createMany({
        data: unidadIds.map((unidadId) => ({ copropiedadId: q.copropiedadId, unidadId, tipo: c.tipo, concepto: c.concepto, valor: c.valor, vence: new Date(c.vence) })),
      });
      await this.datos.auditar(tx, q, 'cargo_registrado', unidadIds.length === 1 ? unidadIds[0] : `${unidadIds.length} unidades`);
    });
  }

  async abonar(q: Quien, unidadId: string, pago: { valor: number; medio: string; referencia?: string }, imputar: (a: Asiento[], p: Aplicado[]) => Aplicado[]) {
    try {
      return await this.datos.en(q, async (tx) => {
        await this.bloquear(tx, q);
        const filas = await tx.movimiento.findMany({ where: { unidadId } });
        const previas = await tx.aplicacion.findMany({ where: { cargoId: { in: filas.map((f) => f.id) } } });
        const reparto = imputar(
          filas.map((f) => ({ id: f.id, tipo: f.tipo as Asiento['tipo'], valor: Number(f.valor), vence: f.vence })),
          previas.map((a) => ({ cargoId: a.cargoId, valor: Number(a.valor) })),
        );
        const abono = await tx.movimiento.create({ data: { copropiedadId: q.copropiedadId, unidadId, tipo: 'abono', concepto: 'Pago', valor: pago.valor, vence: new Date(diaColombia()) } });
        await tx.aplicacion.createMany({ data: reparto.map((r) => ({ ...r, copropiedadId: q.copropiedadId, abonoId: abono.id })) });
        const numero = ((await tx.recibo.aggregate({ _max: { numero: true } }))._max.numero ?? 0) + 1;
        await tx.recibo.create({ data: { copropiedadId: q.copropiedadId, abonoId: abono.id, numero, medio: pago.medio, referencia: pago.referencia } });
        await this.datos.auditar(tx, q, 'pago_registrado', abono.id);
        await this.datos.publicar(tx, q, 'finanzas', 'PagoRegistrado', { abonoId: abono.id });
        return numero;
      });
    } catch (e) {
      // INT-1: la misma referencia no se cobra dos veces.
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Ese pago ya fue registrado');
      throw e;
    }
  }
}
