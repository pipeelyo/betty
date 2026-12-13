import { Inject, Injectable } from '@nestjs/common';
import type { CrearPaquete, CrearVisitante } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { Datos } from '../../plataforma/datos';

@Injectable()
export class PorteriaRepo {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  async purgar() {
    await this.datos.en({}, (tx) => tx.$executeRaw`SELECT porteria.purgar()`);
  }

  /** `unidades`: solo las de esas unidades; sin ellas, todo. */
  listar(a: Peticion, unidades?: string[]) {
    const where = unidades ? { unidadId: { in: unidades } } : {};
    return this.datos.en(a, async (tx) => ({
      visitantes: await tx.visitante.findMany({ where, orderBy: [{ fecha: 'desc' }, { nombre: 'asc' }], take: 100 }),
      paquetes: await tx.paquete.findMany({ where, orderBy: { recibido: 'desc' }, take: 100 }),
    }));
  }

  crearVisitante(a: Peticion, v: CrearVisitante, ingreso: Date | null) {
    return this.datos.en(a, (tx) => tx.visitante.create({ data: { ...v, fecha: new Date(v.fecha), ingreso, autorizadoPor: a.usuarioId, copropiedadId: a.copropiedadId } }));
  }

  /** Marca la entrada o la salida una sola vez y en orden. */
  async paso(a: Peticion, id: string, paso: 'ingreso' | 'salida', hoy: string) {
    // La autorización vale para su día: no se entra antes ni después.
    const antes = paso === 'ingreso' ? { ingreso: null, fecha: new Date(hoy) } : { ingreso: { not: null }, salida: null };
    return (await this.datos.en(a, (tx) => tx.visitante.updateMany({ where: { id, ...antes }, data: { [paso]: new Date() } }))).count;
  }

  /** Solo se retira una autorización que aún no se usó. */
  async borrarVisitante(a: Peticion, id: string, unidades: string[]) {
    return (await this.datos.en(a, (tx) => tx.visitante.deleteMany({ where: { id, unidadId: { in: unidades }, ingreso: null } }))).count;
  }

  crearPaquete(a: Peticion, p: CrearPaquete) {
    return this.datos.en(a, (tx) => tx.paquete.create({ data: { ...p, copropiedadId: a.copropiedadId } }));
  }

  async entregar(a: Peticion, id: string, entregadoA: string) {
    return (await this.datos.en(a, (tx) => tx.paquete.updateMany({ where: { id, entregado: null }, data: { entregado: new Date(), entregadoA } }))).count;
  }
}
