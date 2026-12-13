import { Body, Controller, Delete, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Campo, Certificado, CrearCampo, CrearPlantilla, Decidir, PedirCertificado, Plantilla, Verificacion } from '@betty/contracts';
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

  @Roles('admin', 'revisor', 'propietario', 'arrendatario')
  @Get('plantillas')
  @ApiBearerAuth()
  @Activa()
  @ApiOkResponse({ schema: openapi(z.array(Plantilla)) })
  plantillas(@Actual() a: Peticion) {
    return this.servicio.plantillas(a);
  }

  @Roles('admin')
  @Post('plantillas')
  @ApiBearerAuth()
  @Activa()
  @ApiBody({ schema: openapi(CrearPlantilla) })
  @ApiCreatedResponse({ schema: openapi(Plantilla) })
  crearPlantilla(@Actual() a: Peticion, @Body(new Valida(CrearPlantilla)) body: CrearPlantilla) {
    return this.servicio.crearPlantilla(a, body);
  }

  @Roles('admin')
  @Put('plantillas/:id')
  @HttpCode(204)
  @ApiBearerAuth()
  @Activa()
  @ApiBody({ schema: openapi(CrearPlantilla) })
  @ApiNotFoundResponse()
  editarPlantilla(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(CrearPlantilla)) body: CrearPlantilla) {
    return this.servicio.cambiarPlantilla(a, id, body);
  }

  @Roles('admin')
  @Delete('plantillas/:id')
  @HttpCode(204)
  @ApiBearerAuth()
  @Activa()
  @ApiNotFoundResponse()
  retirarPlantilla(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string) {
    return this.servicio.cambiarPlantilla(a, id, { activa: false });
  }

  @Roles('admin')
  @Get('campos')
  @ApiBearerAuth()
  @Activa()
  @ApiOkResponse({ schema: openapi(z.array(Campo)) })
  campos(@Actual() a: Peticion) {
    return this.servicio.campos(a);
  }

  @Roles('admin')
  @Post('campos')
  @ApiBearerAuth()
  @Activa()
  @ApiBody({ schema: openapi(CrearCampo) })
  @ApiCreatedResponse({ schema: openapi(Campo) })
  guardarCampo(@Actual() a: Peticion, @Body(new Valida(CrearCampo)) body: CrearCampo) {
    return this.servicio.guardarCampo(a, body);
  }

  @Roles('admin')
  @Delete('campos/:clave')
  @HttpCode(204)
  @ApiBearerAuth()
  @Activa()
  @ApiNotFoundResponse()
  quitarCampo(@Actual() a: Peticion, @Param('clave') clave: string) {
    return this.servicio.quitarCampo(a, clave);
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
