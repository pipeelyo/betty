import { ArgumentsHost, Body, Catch, ConflictException, Controller, Delete, ExceptionFilter, Get, HttpCode, Inject, NotFoundException, Param, ParseEnumPipe, ParseUUIDPipe, Post, UseFilters } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Asamblea, AsambleaDetalle, CrearAsamblea, CrearVotacion, OtorgarPoder, RegistrarAsistencia, Votar } from '@betty/contracts';
import { z } from 'zod';
import { Actual, Peticion, Roles } from '../../../plataforma/acceso';
import { openapi, Valida } from '../../../plataforma/zod';
import { Asambleas, NoEncontrada } from '../application/asambleas';
import { ReglaIncumplida, type Accion } from '../domain/asamblea';

@Catch(NoEncontrada, ReglaIncumplida)
class ErroresDeGobierno extends BaseExceptionFilter implements ExceptionFilter {
  catch(e: Error, host: ArgumentsHost) {
    super.catch(e instanceof NoEncontrada ? new NotFoundException(e.message) : new ConflictException(e.message), host);
  }
}

// Portería y comité no participan (matriz de permisos).
const LECTORES = ['admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario'] as const;
const ACCIONES = { convocar: 'convocar', abrir: 'abrir', cerrar: 'cerrar' } as const;
const Detalle = () => ApiOkResponse({ schema: openapi(AsambleaDetalle) });

@ApiTags('gobierno')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' })
@ApiNotFoundResponse()
@ApiConflictResponse({ description: 'Regla de la asamblea incumplida' })
@UseFilters(ErroresDeGobierno)
@Controller()
export class GobiernoController {
  constructor(@Inject(Asambleas) private readonly asambleas: Asambleas) {}

  @Roles(...LECTORES)
  @Get('asambleas')
  @ApiOkResponse({ schema: openapi(z.array(Asamblea)) })
  listar(@Actual() a: Peticion) {
    return this.asambleas.listar(a);
  }

  @Roles(...LECTORES)
  @Get('asambleas/:id')
  @Detalle()
  detalle(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string) {
    return this.asambleas.detalle(a, id);
  }

  @Roles('admin')
  @Post('asambleas')
  @ApiBody({ schema: openapi(CrearAsamblea) })
  @ApiCreatedResponse({ description: 'Queda en borrador' })
  crear(@Actual() a: Peticion, @Body(new Valida(CrearAsamblea)) body: CrearAsamblea) {
    return this.asambleas.crear(a, body);
  }

  @Roles('propietario')
  @Post('asambleas/:id/poderes')
  @ApiBody({ schema: openapi(OtorgarPoder) })
  @Detalle()
  otorgar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(OtorgarPoder)) body: OtorgarPoder) {
    return this.asambleas.otorgar(a, id, body);
  }

  @Roles('propietario')
  @Delete('asambleas/:id/poderes/:unidadId')
  @Detalle()
  revocar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Param('unidadId', ParseUUIDPipe) unidadId: string) {
    return this.asambleas.revocar(a, id, unidadId);
  }

  @Roles('admin', 'propietario', 'arrendatario')
  @Post('asambleas/:id/asistencia')
  @ApiBody({ schema: openapi(RegistrarAsistencia) })
  @Detalle()
  asistir(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(RegistrarAsistencia)) body: RegistrarAsistencia) {
    return this.asambleas.asistir(a, id, body.unidadId);
  }

  @Roles('admin')
  @Post('asambleas/:id/votaciones')
  @ApiBody({ schema: openapi(CrearVotacion) })
  @Detalle()
  abrirVotacion(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(CrearVotacion)) body: CrearVotacion) {
    return this.asambleas.abrirVotacion(a, id, body);
  }

  @Roles('admin')
  @Post('asambleas/:id/:accion')
  @HttpCode(200)
  @Detalle()
  avanzar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Param('accion', new ParseEnumPipe(ACCIONES)) accion: Accion) {
    return this.asambleas.avanzar(a, id, accion);
  }

  @Roles('propietario', 'arrendatario')
  @Post('votaciones/:id/votos')
  @ApiBody({ schema: openapi(Votar) })
  @Detalle()
  votar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(Votar)) body: Votar) {
    return this.asambleas.votar(a, id, body);
  }

  @Roles('admin')
  @Post('votaciones/:id/cierre')
  @HttpCode(200)
  @Detalle()
  cerrar(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string) {
    return this.asambleas.cerrarVotacion(a, id);
  }
}
