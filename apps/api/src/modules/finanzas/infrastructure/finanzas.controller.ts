import { ArgumentsHost, Body, Catch, ConflictException, Controller, ExceptionFilter, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseFilters } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CrearCargo, CuentaUnidad, Movimiento, PagoRegistrado, RegistrarPago } from '@betty/contracts';
import { z } from 'zod';
import { Actual, Peticion, Roles } from '../../../plataforma/acceso';
import { openapi, Valida } from '../../../plataforma/zod';
import { Cartera, NoEncontrada } from '../application/cartera';
import { PagoInvalido } from '../domain/imputacion';

/** Traduce los errores del dominio a HTTP. */
@Catch(NoEncontrada, PagoInvalido)
class ErroresDeCartera extends BaseExceptionFilter implements ExceptionFilter {
  catch(e: Error, host: ArgumentsHost) {
    super.catch(e instanceof NoEncontrada ? new NotFoundException(e.message) : new ConflictException(e.message), host);
  }
}

@ApiTags('finanzas')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' })
@UseFilters(ErroresDeCartera)
@Controller('cartera')
export class FinanzasController {
  constructor(@Inject(Cartera) private readonly cartera: Cartera) {}

  @Roles('admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario')
  @Get()
  @ApiOkResponse({ schema: openapi(z.array(CuentaUnidad)) })
  resumen(@Actual() a: Peticion) {
    return this.cartera.resumen(a);
  }

  @Roles('admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario')
  @Get(':unidadId')
  @ApiOkResponse({ schema: openapi(z.array(Movimiento)) })
  @ApiNotFoundResponse()
  movimientos(@Actual() a: Peticion, @Param('unidadId', ParseUUIDPipe) id: string) {
    return this.cartera.movimientos(a, id);
  }

  @Roles('admin')
  @Post('cargos')
  @ApiBody({ schema: openapi(CrearCargo) })
  @ApiCreatedResponse({ description: 'Cuántas unidades recibieron el cargo' })
  cargar(@Actual() a: Peticion, @Body(new Valida(CrearCargo)) body: CrearCargo) {
    return this.cartera.cargar(a, body);
  }

  @Roles('admin', 'propietario', 'arrendatario')
  @Post(':unidadId/pagos')
  @HttpCode(201)
  @ApiBody({ schema: openapi(RegistrarPago) })
  @ApiCreatedResponse({ schema: openapi(PagoRegistrado) })
  @ApiConflictResponse({ description: 'Supera la deuda o la referencia ya existe' })
  pagar(@Actual() a: Peticion, @Param('unidadId', ParseUUIDPipe) id: string, @Body(new Valida(RegistrarPago)) body: RegistrarPago) {
    return this.cartera.pagar(a, id, body);
  }
}
