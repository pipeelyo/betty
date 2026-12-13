import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CopropiedadModule } from './modules/copropiedad';
import { DocumentosModule } from './modules/documentos';
import { FinanzasModule } from './modules/finanzas';
import { IdentidadModule } from './modules/identidad';
import { SolicitudesModule } from './modules/solicitudes';
import { GuardiaDeAcceso } from './plataforma/acceso';
import { PlataformaModule } from './plataforma/plataforma.module';

@Module({
  imports: [PlataformaModule, IdentidadModule, CopropiedadModule, SolicitudesModule, FinanzasModule, DocumentosModule],
  providers: [{ provide: APP_GUARD, useClass: GuardiaDeAcceso }],
})
export class AppModule {}
