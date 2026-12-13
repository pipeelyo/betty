import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CrearReserva, CrearZona, Decidir, Reserva, Zona } from '@betty/contracts';
import { z } from 'zod';
import { Actual, Peticion, Roles } from '../../plataforma/acceso';
import { openapi, Valida } from '../../plataforma/zod';
import { OperacionService } from './operacion.service';

@ApiTags('operacion')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' })
@Controller()
export class OperacionController {
  constructor(@Inject(OperacionService) private readonly servicio: OperacionService) {}

  @Roles('admin', 'propietario', 'arrendatario', 'porteria')
  @Get('zonas')
  @ApiOkResponse({ schema: openapi(z.array(Zona)) })
  zonas(@Actual() a: Peticion) {
    return this.servicio.zonas(a);
  }

  @Roles('admin')
  @Post('zonas')
  @ApiBody({ schema: openapi(CrearZona) })
  @ApiCreatedResponse({ schema: openapi(Zona) })
  crearZona(@Actual() a: Peticion, @Body(new Valida(CrearZona)) body: CrearZona) {
    return this.servicio.crearZona(a, body);
  }

  @Roles('admin', 'propietario', 'arrendatario', 'porteria')
  @Get('reservas')
  @ApiOkResponse({ schema: openapi(z.array(Reserva)) })
  listar(@Actual() a: Peticion) {
    return this.servicio.listar(a);
  }

  @Roles('propietario', 'arrendatario')
  @Post('reservas')
  @ApiBody({ schema: openapi(CrearReserva) })
  @ApiCreatedResponse({ schema: openapi(Reserva) })
  @ApiConflictResponse({ description: 'La franja ya está apartada' })
  pedir(@Actual() a: Peticion, @Body(new Valida(CrearReserva)) body: CrearReserva) {
    return this.servicio.pedir(a, body);
  }

  @Roles('admin')
  @Post('reservas/:id/decision')
  @HttpCode(200)
  @ApiBody({ schema: openapi(Decidir) })
  decidir(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(Decidir)) body: Decidir) {
    return this.servicio.decidir(a, id, body);
  }

  @Roles('admin', 'propietario', 'arrendatario')
  @Post('reservas/:id/cancelacion')
  @HttpCode(200)
  cancelar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string) {
    return this.servicio.cancelar(a, id);
  }
}
