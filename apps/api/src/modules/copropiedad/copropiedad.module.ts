import { Module } from '@nestjs/common';
import { CopropiedadController } from './copropiedad.controller';
import { CopropiedadRepo } from './copropiedad.repo';
import { CopropiedadService } from './copropiedad.service';

@Module({ controllers: [CopropiedadController], providers: [CopropiedadRepo, CopropiedadService], exports: [CopropiedadService] })
export class CopropiedadModule {}
