import { ArgumentsHost, Body, Catch, ConflictException, Controller, ExceptionFilter, Get, Inject, Post, UseFilters } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Comunicado, CrearComunicado } from '@betty/contracts';
import { z } from 'zod';
import { Actual, Peticion, Roles } from '../../../plataforma/acceso';
import { openapi, Valida } from '../../../plataforma/zod';
import { Comunicados, SinDestinatarios } from '../application/comunicados';

@Catch(SinDestinatarios)
class ErroresDeComunicados extends BaseExceptionFilter implements ExceptionFilter {
  catch(e: Error, host: ArgumentsHost) {
    super.catch(new ConflictException(e.message), host);
  }
}

@ApiTags('comunicaciones')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' })
@UseFilters(ErroresDeComunicados)
@Controller('comunicados')
export class ComunicacionesController {
  constructor(@Inject(Comunicados) private readonly comunicados: Comunicados) {}

  @Roles('admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario', 'porteria')
  @Get()
  @ApiOkResponse({ schema: openapi(z.array(Comunicado)) })
  listar(@Actual() a: Peticion) {
    return this.comunicados.listar(a);
  }

  @Roles('admin')
  @Post()
  @ApiBody({ schema: openapi(CrearComunicado) })
  @ApiCreatedResponse({ description: 'Cuántas personas lo recibieron' })
  @ApiConflictResponse({ description: 'El grupo está vacío' })
  publicar(@Actual() a: Peticion, @Body(new Valida(CrearComunicado)) body: CrearComunicado) {
    return this.comunicados.publicar(a, body);
  }
}
