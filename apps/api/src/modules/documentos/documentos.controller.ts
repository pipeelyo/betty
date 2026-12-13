import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Certificado, Decidir, PedirCertificado, Verificacion } from '@betty/contracts';
import { z } from 'zod';
import { Actual, Peticion, Publico, Roles } from '../../plataforma/acceso';
import { openapi, Valida } from '../../plataforma/zod';
import { DocumentosService } from './documentos.service';

const Activa = () => ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' });

@ApiTags('documentos')
@Controller()
export class DocumentosController {
  constructor(@Inject(DocumentosService) private readonly servicio: DocumentosService) {}

  @Roles('admin', 'revisor', 'propietario', 'arrendatario')
  @Get('certificados')
  @ApiBearerAuth()
  @Activa()
  @ApiOkResponse({ schema: openapi(z.array(Certificado)) })
  listar(@Actual() a: Peticion) {
    return this.servicio.listar(a);
  }

  @Roles('propietario', 'arrendatario')
  @Post('certificados')
  @ApiBearerAuth()
  @Activa()
  @ApiBody({ schema: openapi(PedirCertificado) })
  @ApiCreatedResponse()
  @ApiConflictResponse({ description: 'Paz y salvo con saldo pendiente' })
  pedir(@Actual() a: Peticion, @Body(new Valida(PedirCertificado)) body: PedirCertificado) {
    return this.servicio.pedir(a, body);
  }

  @Roles('admin')
  @Post('certificados/:id/decision')
  @HttpCode(200)
  @ApiBearerAuth()
  @Activa()
  @ApiBody({ schema: openapi(Decidir) })
  @ApiOkResponse({ schema: openapi(Certificado) })
  @ApiConflictResponse()
  decidir(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(Decidir)) body: Decidir) {
    return this.servicio.decidir(a, id, body);
  }

  // Pública: sin nombre ni saldo (INT-3). shortcut: el límite de consultas va en el borde al desplegar.
  @Publico()
  @Get('verificar/:codigo')
  @ApiOkResponse({ schema: openapi(Verificacion) })
  @ApiNotFoundResponse()
  verificar(@Param('codigo') codigo: string) {
    return this.servicio.verificar(codigo.slice(0, 20));
  }
}
