import { Module } from '@nestjs/common';
import { CopropiedadModule, CopropiedadService } from '../copropiedad';
import { Identidad } from '../identidad';
import { Asambleas } from './application/asambleas';
import { ACTAS, Actas, Quien, REGISTRO, Registro } from './application/puertos';
import { GobiernoController } from './infrastructure/gobierno.controller';
import { ActasPrisma } from './infrastructure/gobierno.prisma-repo';

const registro = (c: CopropiedadService, i: Identidad): Registro => {
  const a = (q: Quien) => ({ ...q, roles: [] });
  return {
    unidades: (q) => c.fichas(q),
    residencias: (q) => c.residencias(a(q)),
    reglas: (q) => c.reglas(a(q)),
    miembro: (q, email) => i.miembro(email, q.copropiedadId),
  };
};

@Module({
  imports: [CopropiedadModule],
  controllers: [GobiernoController],
  providers: [
    { provide: ACTAS, useClass: ActasPrisma },
    { provide: REGISTRO, useFactory: registro, inject: [CopropiedadService, Identidad] },
    { provide: Asambleas, useFactory: (a: Actas, r: Registro) => new Asambleas(a, r), inject: [ACTAS, REGISTRO] },
  ],
})
export class GobiernoModule {}
