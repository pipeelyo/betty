import { Inject, Injectable } from '@nestjs/common';
import type { CrearPlantilla, TipoCertificado } from '@betty/contracts';
import { randomBytes } from 'node:crypto';
import type { Peticion } from '../../plataforma/acceso';
import { Datos } from '../../plataforma/datos';

@Injectable()
export class DocumentosRepo {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  porSolicitudes(a: Peticion, ids: string[]) {
    return this.datos.en(a, (tx) => tx.documento.findMany({ where: { solicitudId: { in: ids } } }));
  }

  /** Incluye las retiradas: lo ya pedido sigue teniendo su plantilla. */
  plantillas(a: Peticion) {
    return this.datos.en(a, (tx) => tx.plantilla.findMany({ orderBy: { nombre: 'asc' } }));
  }

  crearPlantilla(a: Peticion, p: CrearPlantilla) {
    return this.datos.en(a, async (tx) => {
      const fila = await tx.plantilla.create({ data: { ...p, copropiedadId: a.copropiedadId } });
      await this.datos.auditar(tx, a, 'plantilla_creada', fila.id);
      return fila;
    });
  }

  /** false si no existe o ya estaba retirada. */
  cambiarPlantilla(a: Peticion, id: string, data: Partial<CrearPlantilla> & { activa?: boolean }) {
    return this.datos.en(a, async (tx) => {
      const { count } = await tx.plantilla.updateMany({ where: { id, activa: true }, data });
      if (count) await this.datos.auditar(tx, a, data.activa === false ? 'plantilla_retirada' : 'plantilla_cambiada', id);
      return count > 0;
    });
  }

  async anotarPedido(a: Peticion, solicitudId: string, plantillaId: string, datos: Record<string, string>) {
    await this.datos.en(a, (tx) => tx.pedido.createMany({ data: { solicitudId, plantillaId, datos, copropiedadId: a.copropiedadId } }));
  }

  campos(a: Peticion) {
    return this.datos.en(a, (tx) => tx.campo.findMany({ orderBy: { etiqueta: 'asc' } }));
  }

  /** Guardar otro con el mismo nombre lo reemplaza. */
  guardarCampo(a: Peticion, c: { clave: string; etiqueta: string; valor: string | null }) {
    return this.datos.en(a, async (tx) => {
      const { id } = await tx.campo.upsert({
        where: { copropiedadId_clave: { copropiedadId: a.copropiedadId, clave: c.clave } },
        create: { ...c, copropiedadId: a.copropiedadId },
        update: { etiqueta: c.etiqueta, valor: c.valor },
      });
      await this.datos.auditar(tx, a, 'campo_guardado', id);
    });
  }

  quitarCampo(a: Peticion, clave: string) {
    return this.datos.en(a, async (tx) => (await tx.campo.deleteMany({ where: { clave } })).count > 0);
  }

  pedidos(a: Peticion, ids: string[]) {
    return this.datos.en(a, (tx) => tx.pedido.findMany({ where: { solicitudId: { in: ids } } }));
  }

  /** Emitir dos veces la misma solicitud no crea otro documento. */
  emitir(a: Peticion, d: { unidadId: string; solicitudId: string; tipo: TipoCertificado | 'plantilla'; nombre: string; saldo: number | null; titulo?: string; cuerpo?: string }) {
    return this.datos.en(a, async (tx) => {
      const { count } = await tx.documento.createMany({
        data: { ...d, copropiedadId: a.copropiedadId, codigo: randomBytes(5).toString('hex').toUpperCase() },
        skipDuplicates: true,
      });
      if (!count) return;
      await this.datos.auditar(tx, a, 'certificado_emitido', d.solicitudId);
      await this.datos.publicar(tx, a, 'documentos', 'DocumentoEmitido', { solicitudId: d.solicitudId });
    });
  }

  async verificar(codigo: string) {
    const filas = await this.datos.en(
      {},
      (tx) => tx.$queryRaw<{ copropiedad_id: string; unidad_id: string; tipo: TipoCertificado | 'plantilla'; titulo: string | null; emitido: Date }[]>`
        SELECT copropiedad_id::text, unidad_id::text, tipo, titulo, emitido FROM documentos.verificar(${codigo})`,
    );
    return filas[0];
  }
}
