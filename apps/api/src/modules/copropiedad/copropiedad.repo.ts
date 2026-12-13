import { Inject, Injectable } from '@nestjs/common';
import { diaColombia, type CrearUnidad } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { Datos } from '../../plataforma/datos';

@Injectable()
export class CopropiedadRepo {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  copropiedad(usuarioId: string, id: string) {
    return this.datos.en({ usuarioId, copropiedadId: id }, (tx) => tx.copropiedad.findUnique({ where: { id }, select: { id: true, nombre: true, color: true } }));
  }

  /** `soloDe`: únicamente las unidades donde ese usuario reside hoy. */
  unidades(a: Peticion, soloDe?: string) {
    const hoy = new Date(diaColombia());
    return this.datos.en(a, (tx) =>
      tx.unidad.findMany({
        where: soloDe ? { residentes: { some: { usuarioId: soloDe, OR: [{ hasta: null }, { hasta: { gte: hoy } }] } } } : {},
        orderBy: [{ torre: 'asc' }, { apto: 'asc' }],
        take: 1000, // shortcut: sin paginación; agregarla antes de conjuntos de más de 1000 unidades
      }),
    );
  }

  residencias(a: Peticion) {
    const hoy = new Date(diaColombia());
    return this.datos.en(a, (tx) =>
      tx.residente.findMany({ where: { usuarioId: a.usuarioId, OR: [{ hasta: null }, { hasta: { gte: hoy } }] }, include: { unidad: true } }),
    );
  }

  porIds(a: Pick<Peticion, 'usuarioId' | 'copropiedadId'>, ids?: string[]) {
    return this.datos.en(a, (tx) => tx.unidad.findMany({ where: ids ? { id: { in: ids } } : {}, orderBy: [{ torre: 'asc' }, { apto: 'asc' }] }));
  }

  /** Quiénes residen hoy, con la torre de su unidad. */
  residentes(a: Peticion) {
    const hoy = new Date(diaColombia());
    return this.datos.en(a, (tx) => tx.residente.findMany({ where: { OR: [{ hasta: null }, { hasta: { gte: hoy } }] }, include: { unidad: true } }));
  }

  reglas(a: Peticion) {
    return this.datos.en(a, (tx) => tx.copropiedad.findUnique({ where: { id: a.copropiedadId }, select: { reglas: true } }));
  }

  permitirPagoArrendatario(a: Peticion, unidadId: string, permite: boolean) {
    return this.datos.en(a, async (tx) => {
      await tx.unidad.update({ where: { id: unidadId }, data: { arrendatarioPaga: permite } });
      await this.datos.auditar(tx, a, permite ? 'pago_arrendatario_permitido' : 'pago_arrendatario_retirado', unidadId);
    });
  }

  crear(a: Peticion, datos: CrearUnidad) {
    return this.datos.en(a, async (tx) => {
      const unidad = await tx.unidad.create({ data: { ...datos, copropiedadId: a.copropiedadId } });
      await this.datos.auditar(tx, a, 'unidad_creada', unidad.id);
      return unidad;
    });
  }
}
