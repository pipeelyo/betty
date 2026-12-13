import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CopropiedadModule } from './modules/copropiedad';
import { IdentidadModule } from './modules/identidad';
import { GuardiaDeAcceso } from './plataforma/acceso';
import { PlataformaModule } from './plataforma/plataforma.module';

@Module({
  imports: [PlataformaModule, IdentidadModule, CopropiedadModule],
  providers: [{ provide: APP_GUARD, useClass: GuardiaDeAcceso }],
})
export class AppModule {}
