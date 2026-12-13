import { Module } from '@nestjs/common';
import { CopropiedadModule } from '../copropiedad';
import { FinanzasModule } from '../finanzas';
import { SolicitudesModule } from '../solicitudes';
import { DocumentosController } from './documentos.controller';
import { DocumentosRepo } from './documentos.repo';
import { DocumentosService } from './documentos.service';

@Module({
  imports: [CopropiedadModule, FinanzasModule, SolicitudesModule],
  controllers: [DocumentosController],
  providers: [DocumentosRepo, DocumentosService],
})
export class DocumentosModule {}
