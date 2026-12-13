import { Body, Controller, Delete, Get, HttpCode, Inject, Param, ParseEnumPipe, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CrearPaquete, CrearVisitante, EntregarPaquete, Porteria } from '@betty/contracts';
import { Actual, Peticion, Roles } from '../../plataforma/acceso';
import { openapi, Valida } from '../../plataforma/zod';
import { PorteriaService } from './porteria.service';

const PASOS = { ingreso: 'ingreso', salida: 'salida' } as const;

@ApiTags('porteria')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' })
@Controller()
export class PorteriaController {
  constructor(@Inject(PorteriaService) private readonly servicio: PorteriaService) {}

  @Roles('admin', 'porteria', 'propietario', 'arrendatario')
  @Get('porteria')
  @ApiOkResponse({ schema: openapi(Porteria) })
  listar(@Actual() a: Peticion) {
    return this.servicio.listar(a);
  }

  @Roles('porteria', 'propietario', 'arrendatario')
  @Post('visitantes')
  @ApiBody({ schema: openapi(CrearVisitante) })
  @ApiCreatedResponse()
  visitante(@Actual() a: Peticion, @Body(new Valida(CrearVisitante)) body: CrearVisitante) {
    return this.servicio.visitante(a, body);
  }

  @Roles('porteria')
  @Post('visitantes/:id/:paso')
  @HttpCode(200)
  @ApiConflictResponse()
  paso(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Param('paso', new ParseEnumPipe(PASOS)) paso: 'ingreso' | 'salida') {
    return this.servicio.paso(a, id, paso);
  }

  @Roles('propietario', 'arrendatario')
  @Delete('visitantes/:id')
  @HttpCode(204)
  retirar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string) {
    return this.servicio.retirar(a, id);
  }

  @Roles('porteria')
  @Post('paquetes')
  @ApiBody({ schema: openapi(CrearPaquete) })
  @ApiCreatedResponse()
  paquete(@Actual() a: Peticion, @Body(new Valida(CrearPaquete)) body: CrearPaquete) {
    return this.servicio.paquete(a, body);
  }

  @Roles('porteria')
  @Post('paquetes/:id/entrega')
  @HttpCode(200)
  @ApiBody({ schema: openapi(EntregarPaquete) })
  @ApiConflictResponse()
  entregar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(EntregarPaquete)) body: EntregarPaquete) {
    return this.servicio.entregar(a, id, body.entregadoA);
  }
}
