import { Body, Controller, Get, Inject, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiHeader, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CrearUnidad, MiCopropiedad, Unidad } from '@betty/contracts';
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
}
