import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ComunicacionesModule } from './modules/comunicaciones';
import { CopropiedadModule } from './modules/copropiedad';
import { DocumentosModule } from './modules/documentos';
import { FinanzasModule } from './modules/finanzas';
import { GobiernoModule } from './modules/gobierno';
import { IdentidadModule } from './modules/identidad';
import { OperacionModule } from './modules/operacion';
import { PorteriaModule } from './modules/porteria';
import { SolicitudesModule } from './modules/solicitudes';
import { GuardiaDeAcceso } from './plataforma/acceso';
import { PlataformaModule } from './plataforma/plataforma.module';

@Module({
  imports: [PlataformaModule, IdentidadModule, CopropiedadModule, SolicitudesModule, FinanzasModule, DocumentosModule, ComunicacionesModule, GobiernoModule, OperacionModule, PorteriaModule],
  providers: [{ provide: APP_GUARD, useClass: GuardiaDeAcceso }],
})
export class AppModule {}
