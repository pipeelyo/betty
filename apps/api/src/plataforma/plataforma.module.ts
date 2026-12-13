import { Global, Module } from '@nestjs/common';
import { Datos } from './datos';

@Global()
@Module({ providers: [Datos], exports: [Datos] })
export class PlataformaModule {}
