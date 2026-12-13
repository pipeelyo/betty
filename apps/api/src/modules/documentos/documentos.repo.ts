import { Inject, Injectable } from '@nestjs/common';
import type { TipoCertificado } from '@betty/contracts';
import { randomBytes } from 'node:crypto';
import type { Peticion } from '../../plataforma/acceso';
import { Datos } from '../../plataforma/datos';

@Injectable()
export class DocumentosRepo {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  porSolicitudes(a: Peticion, ids: string[]) {
    return this.datos.en(a, (tx) => tx.documento.findMany({ where: { solicitudId: { in: ids } } }));
  }

  /** Emitir dos veces la misma solicitud no crea otro documento. */
  emitir(a: Peticion, d: { unidadId: string; solicitudId: string; tipo: TipoCertificado; nombre: string; saldo: number | null }) {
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
      (tx) => tx.$queryRaw<{ copropiedad_id: string; unidad_id: string; tipo: TipoCertificado; emitido: Date }[]>`
        SELECT copropiedad_id::text, unidad_id::text, tipo, emitido FROM documentos.verificar(${codigo})`,
    );
    return filas[0];
  }
}
