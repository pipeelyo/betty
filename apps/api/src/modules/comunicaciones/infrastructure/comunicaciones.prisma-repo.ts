import { Inject, Injectable } from '@nestjs/common';
import type { CrearComunicado } from '@betty/contracts';
import { Datos } from '../../../plataforma/datos';
import type { Buzon, Quien, Registro } from '../application/puertos';
import type { Segmento } from '../domain/segmento';

@Injectable()
export class BuzonPrisma implements Buzon {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  async publicar(q: Quien, c: CrearComunicado, usuarios: string[]) {
    await this.datos.en(q, async (tx) => {
      const { id } = await tx.comunicado.create({
        data: { copropiedadId: q.copropiedadId, autorId: q.usuarioId, titulo: c.titulo, cuerpo: c.cuerpo, segmento: c.segmento, torre: c.segmento === 'torre' ? c.torre : null },
      });
      await tx.envio.createMany({ data: usuarios.map((usuarioId) => ({ copropiedadId: q.copropiedadId, comunicadoId: id, usuarioId })) });
      await this.datos.auditar(tx, q, 'comunicado_publicado', id);
      await this.datos.publicar(tx, q, 'comunicaciones', 'ComunicadoPublicado', { comunicadoId: id });
    });
  }

  async listar(q: Quien, para?: { usuarioId: string; generales: boolean }): Promise<Registro[]> {
    const suyos = { envios: { some: { usuarioId: para?.usuarioId } } };
    const filas = await this.datos.en(q, (tx) =>
      tx.comunicado.findMany({
        where: !para ? {} : para.generales ? { OR: [suyos, { segmento: 'todos' }] } : suyos,
        include: { _count: { select: { envios: true } } },
        orderBy: { creado: 'desc' },
        take: 100, // shortcut: los 100 más recientes; paginar cuando haya más historia
      }),
    );
    return filas.map((f) => ({ id: f.id, titulo: f.titulo, cuerpo: f.cuerpo, segmento: f.segmento as Segmento, torre: f.torre, creado: f.creado, destinatarios: f._count.envios }));
  }
}
