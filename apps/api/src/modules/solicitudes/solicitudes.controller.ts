import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CrearPermiso, Decidir, Solicitud, UnidadPropia } from '@betty/contracts';
import { z } from 'zod';
import { Actual, Peticion, Roles } from '../../plataforma/acceso';
import { openapi, Valida } from '../../plataforma/zod';
import { SolicitudesService } from './solicitudes.service';

@ApiTags('solicitudes')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' })
@ApiForbiddenResponse()
@Controller('solicitudes')
export class SolicitudesController {
  constructor(@Inject(SolicitudesService) private readonly servicio: SolicitudesService) {}

  @Roles('admin', 'consejo', 'propietario', 'arrendatario', 'porteria')
  @Get()
  @ApiOkResponse({ schema: openapi(z.array(Solicitud)) })
  listar(@Actual() a: Peticion) {
    return this.servicio.listar(a);
  }

  @Roles('propietario', 'arrendatario')
  @Get('unidades')
  @ApiOkResponse({ schema: openapi(z.array(UnidadPropia)) })
  unidades(@Actual() a: Peticion) {
    return this.servicio.unidadesPropias(a);
  }

  @Roles('propietario', 'arrendatario')
  @Post()
  @ApiBody({ schema: openapi(CrearPermiso) })
  @ApiCreatedResponse({ schema: openapi(Solicitud) })
  @ApiNotFoundResponse({ description: 'La unidad no es del solicitante' })
  crear(@Actual() a: Peticion, @Body(new Valida(CrearPermiso)) body: CrearPermiso) {
    return this.servicio.crear(a, body);
  }

  @Roles('admin', 'propietario')
  @Post(':id/decision')
  @HttpCode(200)
  @ApiBody({ schema: openapi(Decidir) })
  @ApiOkResponse({ schema: openapi(Solicitud) })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Ya fue decidida' })
  decidir(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(Decidir)) body: Decidir) {
    return this.servicio.decidir(a, id, body);
  }
}
