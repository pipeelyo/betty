import { Module } from '@nestjs/common';
import { SolicitudesModule } from '../solicitudes';
import { OperacionController } from './operacion.controller';
import { OperacionRepo } from './operacion.repo';
import { OperacionService } from './operacion.service';

@Module({ imports: [SolicitudesModule], controllers: [OperacionController], providers: [OperacionRepo, OperacionService] })
export class OperacionModule {}
