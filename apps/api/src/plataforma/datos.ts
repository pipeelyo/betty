import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

export type Tx = Prisma.TransactionClient;
export interface Contexto {
  usuarioId?: string;
  copropiedadId?: string;
}

/** Único acceso a la base (ADR-011): toda consulta corre en una transacción con rol sin BYPASSRLS y contexto. */
@Injectable()
export class Datos implements OnModuleDestroy {
  private readonly prisma = new PrismaClient();

  en<T>({ usuarioId = '', copropiedadId = '' }: Contexto, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE betty_app`;
      await tx.$executeRaw`SELECT set_config('app.usuario_id', ${usuarioId}, true), set_config('app.copropiedad_id', ${copropiedadId}, true)`;
      return fn(tx);
    });
  }

  auditar(tx: Tx, c: Required<Contexto>, accion: string, entidad: string) {
    // createMany: no pide la fila de vuelta.
    return tx.auditoria.createMany({ data: { copropiedadId: c.copropiedadId, usuarioId: c.usuarioId, accion, entidad } });
  }

  /** Outbox: se llama dentro de la transacción del cambio (ADR-012). */
  publicar(tx: Tx, c: Required<Contexto>, modulo: string, tipo: string, datos: Record<string, string>) {
    return tx.outbox.createMany({ data: { copropiedadId: c.copropiedadId, modulo, tipo, datos } });
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }
}
