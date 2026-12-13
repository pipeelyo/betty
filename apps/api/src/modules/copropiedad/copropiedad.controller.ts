import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiHeader, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Ajustes, CrearUnidad, CrearUsuario, MiCopropiedad, PermitirPago, RetirarUsuario, Unidad, Usuario } from '@betty/contracts';
import { z } from 'zod';
import { Actual, Peticion, Roles, SinCopropiedad } from '../../plataforma/acceso';
import { openapi, Valida } from '../../plataforma/zod';
import { CopropiedadService } from './copropiedad.service';

const Activa = () => ApiHeader({ name: 'X-Copropiedad', required: true, description: 'Copropiedad activa' });

@ApiTags('copropiedad')
@ApiBearerAuth()
@Controller()
export class CopropiedadController {
  constructor(@Inject(CopropiedadService) private readonly servicio: CopropiedadService) {}

  @SinCopropiedad()
  @Get('copropiedades')
  @ApiOkResponse({ schema: openapi(z.array(MiCopropiedad)) })
  mias(@Actual() a: Peticion) {
    return this.servicio.mias(a.usuarioId);
  }

  @Roles('admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario', 'porteria')
  @Get('unidades')
  @Activa()
  @ApiOperation({ description: 'Propietarios y arrendatarios ven solo las suyas; portería no ve el coeficiente.' })
  @ApiOkResponse({ schema: openapi(z.array(Unidad.partial({ coeficiente: true }))) })
  @ApiForbiddenResponse()
  unidades(@Actual() a: Peticion) {
    return this.servicio.unidades(a);
  }

  @Roles('admin')
  @Post('unidades')
  @Activa()
  @ApiBody({ schema: openapi(CrearUnidad) })
  @ApiCreatedResponse({ schema: openapi(Unidad) })
  @ApiConflictResponse({ description: 'La unidad ya existe' })
  @ApiForbiddenResponse({ description: 'Solo administración' })
  crear(@Actual() a: Peticion, @Body(new Valida(CrearUnidad)) body: CrearUnidad) {
    return this.servicio.crear(a, body);
  }

  @Roles('admin')
  @Get('usuarios')
  @Activa()
  @ApiOkResponse({ schema: openapi(z.array(Usuario)) })
  usuarios(@Actual() a: Peticion) {
    return this.servicio.usuarios(a);
  }

  @Roles('admin')
  @Post('usuarios')
  @Activa()
  @ApiBody({ schema: openapi(CrearUsuario) })
  @ApiCreatedResponse()
  @ApiConflictResponse({ description: 'Ya está registrada en la unidad' })
  crearUsuario(@Actual() a: Peticion, @Body(new Valida(CrearUsuario)) body: CrearUsuario) {
    return this.servicio.crearUsuario(a, body);
  }

  @Roles('admin')
  @Post('usuarios/retiro')
  @HttpCode(204)
  @Activa()
  @ApiBody({ schema: openapi(RetirarUsuario) })
  retirar(@Actual() a: Peticion, @Body(new Valida(RetirarUsuario)) body: RetirarUsuario) {
    return this.servicio.retirarUsuario(a, body);
  }

  @Roles('admin')
  @Get('copropiedad')
  @Activa()
  @ApiOkResponse({ schema: openapi(Ajustes) })
  ajustes(@Actual() a: Peticion) {
    return this.servicio.ajustes(a);
  }

  @Roles('admin')
  @Put('copropiedad')
  @Activa()
  @ApiBody({ schema: openapi(Ajustes) })
  @ApiOkResponse({ schema: openapi(Ajustes) })
  guardarAjustes(@Actual() a: Peticion, @Body(new Valida(Ajustes)) body: Ajustes) {
    return this.servicio.guardarAjustes(a, body);
  }

  @Roles('propietario')
  @Put('unidades/:id/pago-arrendatario')
  @Activa()
  @ApiBody({ schema: openapi(PermitirPago) })
  @ApiOkResponse({ schema: openapi(PermitirPago) })
  permitirPago(@Actual() a: Peticion, @Param('id', ParseUUIDPipe) id: string, @Body(new Valida(PermitirPago)) body: PermitirPago) {
    return this.servicio.permitirPagoArrendatario(a, id, body.permite);
  }
}
