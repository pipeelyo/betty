import { Module } from '@nestjs/common';
import { CopropiedadModule } from '../copropiedad';
import { SolicitudesController } from './solicitudes.controller';
import { SolicitudesRepo } from './solicitudes.repo';
import { SolicitudesService } from './solicitudes.service';

@Module({ imports: [CopropiedadModule], controllers: [SolicitudesController], providers: [SolicitudesRepo, SolicitudesService], exports: [SolicitudesService] })
export class SolicitudesModule {}
