import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { CrearReserva, CrearZona } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { Datos } from '../../plataforma/datos';

@Injectable()
export class OperacionRepo {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  zonas(a: Peticion) {
    return this.datos.en(a, (tx) => tx.zonaComun.findMany({ orderBy: { nombre: 'asc' } }));
  }

  crearZona(a: Peticion, z: CrearZona) {
    return this.datos
      .en(a, async (tx) => {
        const zona = await tx.zonaComun.create({ data: { ...z, copropiedadId: a.copropiedadId } });
        await this.datos.auditar(tx, a, 'zona_creada', zona.id);
        return zona;
      })
      .catch((e: { code?: string }) => {
        if (e.code === 'P2002') throw new ConflictException('Ya existe una zona con ese nombre');
        throw e;
      });
  }

  /** Aparta la franja. El candado por zona impide que dos reservas cruzadas entren a la vez. */
  apartar(a: Peticion, r: CrearReserva) {
    const fecha = new Date(r.fecha);
    return this.datos.en(a, async (tx) => {
      const zona = await tx.zonaComun.findUnique({ where: { id: r.zonaId } });
      if (!zona) throw new NotFoundException('Zona no encontrada');
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${r.zonaId}))`;
      const choca = await tx.reserva.findFirst({ where: { zonaId: r.zonaId, fecha, activa: true, desde: { lt: r.hasta }, hasta: { gt: r.desde } } });
      if (choca) throw new ConflictException(`${zona.nombre} ya está apartada de ${choca.desde} a ${choca.hasta}`);
      const { id } = await tx.reserva.create({ data: { ...r, fecha, copropiedadId: a.copropiedadId } });
      return { id, zona: zona.nombre };
    });
  }

  async cambiar(a: Peticion, id: string, data: { solicitudId?: string; activa?: boolean; cancelada?: boolean }) {
    await this.datos.en(a, async (tx) => {
      await tx.reserva.updateMany({ where: { id }, data });
      if (data.cancelada) await this.datos.auditar(tx, a, 'reserva_cancelada', id);
    });
  }

  porSolicitudes(a: Peticion, ids: string[]) {
    return this.datos.en(a, (tx) => tx.reserva.findMany({ where: { solicitudId: { in: ids } } }));
  }
}
