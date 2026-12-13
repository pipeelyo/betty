import { Module } from '@nestjs/common';
import { CopropiedadModule, CopropiedadService } from '../copropiedad';
import { Cartera } from './application/cartera';
import { LIBRO, Libro, Quien, UNIDADES, Unidades } from './application/puertos';
import { FinanzasController } from './infrastructure/finanzas.controller';
import { LibroPrisma } from './infrastructure/finanzas.prisma-repo';

const unidades = (c: CopropiedadService): Unidades => ({
  fichas: (q: Quien) => c.fichas(q),
  residencias: (q: Quien) => c.residencias({ ...q, roles: [] }),
});

@Module({
  imports: [CopropiedadModule],
  controllers: [FinanzasController],
  providers: [
    { provide: LIBRO, useClass: LibroPrisma },
    { provide: UNIDADES, useFactory: unidades, inject: [CopropiedadService] },
    { provide: Cartera, useFactory: (l: Libro, u: Unidades) => new Cartera(l, u), inject: [LIBRO, UNIDADES] },
  ],
  exports: [Cartera],
})
export class FinanzasModule {}
