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

  ajustes(a: Peticion) {
    return this.datos.en(a, (tx) => tx.copropiedad.findUniqueOrThrow({ where: { id: a.copropiedadId } }));
  }

  guardarAjustes(a: Peticion, data: { nombre: string; color: string; reglas: object }) {
    return this.datos.en(a, async (tx) => {
      await tx.copropiedad.updateMany({ where: { id: a.copropiedadId }, data });
      await this.datos.auditar(tx, a, 'ajustes_cambiados', a.copropiedadId);
    });
  }

  /** false si esa persona ya reside así en la unidad. Si vota, deja de votar quien lo hacía. */
  agregarResidente(a: Peticion, r: { usuarioId: string; unidadId: string; tipo: string; vota: boolean }) {
    const hoy = new Date(diaColombia());
    return this.datos.en(a, async (tx) => {
      const actual = { OR: [{ hasta: null }, { hasta: { gte: hoy } }] };
      if (await tx.residente.findFirst({ where: { unidadId: r.unidadId, usuarioId: r.usuarioId, tipo: r.tipo, ...actual } })) return false;
      if (r.vota) await tx.residente.updateMany({ where: { unidadId: r.unidadId }, data: { vota: false } });
      await tx.residente.createMany({ data: { ...r, copropiedadId: a.copropiedadId, desde: hoy } });
      await this.datos.auditar(tx, a, 'residente_agregado', `${r.unidadId}/${r.usuarioId}`);
      return true;
    });
  }

  async retirarResidente(a: Peticion, usuarioId: string, tipo: string) {
    const ayer = new Date(Date.parse(diaColombia()) - 86_400_000);
    await this.datos.en(a, (tx) => tx.residente.updateMany({ where: { usuarioId, tipo, OR: [{ hasta: null }, { hasta: { gt: ayer } }] }, data: { hasta: ayer, vota: false } }));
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
