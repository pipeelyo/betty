import { Module } from '@nestjs/common';
import { CopropiedadModule, CopropiedadService } from '../copropiedad';
import { Comunicados } from './application/comunicados';
import { BUZON, Buzon, Quien, RESIDENTES, Residentes } from './application/puertos';
import { ComunicacionesController } from './infrastructure/comunicaciones.controller';
import { BuzonPrisma } from './infrastructure/comunicaciones.prisma-repo';

const residentes = (c: CopropiedadService): Residentes => ({ actuales: (q: Quien) => c.residentes({ ...q, roles: [] }) });

@Module({
  imports: [CopropiedadModule],
  controllers: [ComunicacionesController],
  providers: [
    { provide: BUZON, useClass: BuzonPrisma },
    { provide: RESIDENTES, useFactory: residentes, inject: [CopropiedadService] },
    { provide: Comunicados, useFactory: (b: Buzon, r: Residentes) => new Comunicados(b, r), inject: [BUZON, RESIDENTES] },
  ],
})
export class ComunicacionesModule {}
