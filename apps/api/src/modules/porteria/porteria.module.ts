import { Module } from '@nestjs/common';
import { CopropiedadModule } from '../copropiedad';
import { PorteriaController } from './porteria.controller';
import { PorteriaRepo } from './porteria.repo';
import { PorteriaService } from './porteria.service';

@Module({ imports: [CopropiedadModule], controllers: [PorteriaController], providers: [PorteriaRepo, PorteriaService] })
export class PorteriaModule {}
