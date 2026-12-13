import { Body, Controller, ForbiddenException, Get, HttpCode, Inject, Post, UnauthorizedException } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { CambiarClave, Ingreso, Perfil, Sesion } from '@betty/contracts';
import { Actual, Peticion, Publico, SinCopropiedad } from '../../../plataforma/acceso';
import { openapi, Valida } from '../../../plataforma/zod';
import { Identidad } from '../application/identidad';

function responder(sesion: Sesion | 'sin-acceso' | null): Sesion {
  if (!sesion) throw new UnauthorizedException('Correo o contraseña incorrectos');
  if (sesion === 'sin-acceso') throw new ForbiddenException('Tu cuenta no tiene acceso a Betty. Pide a la administración que te registre.');
  return sesion;
}

@ApiTags('identidad')
@Controller()
export class IdentidadController {
  constructor(@Inject(Identidad) private readonly identidad: Identidad) {}

  @Publico()
  @Post('sesion')
  @HttpCode(200)
  @ApiBody({ schema: openapi(Ingreso) })
  @ApiOkResponse({ schema: openapi(Sesion) })
  @ApiUnauthorizedResponse({ description: 'Correo o contraseña incorrectos' })
  async ingresar(@Body(new Valida(Ingreso)) body: Ingreso): Promise<Sesion> {
    return responder(await this.identidad.ingresar(body.email, body.clave));
  }

  @Publico()
  @Post('sesion/clave')
  @HttpCode(200)
  @ApiBody({ schema: openapi(CambiarClave) })
  @ApiOkResponse({ schema: openapi(Sesion) })
  @ApiUnauthorizedResponse({ description: 'Correo o contraseña incorrectos' })
  async cambiarClave(@Body(new Valida(CambiarClave)) body: CambiarClave): Promise<Sesion> {
    return responder(await this.identidad.cambiarClave(body.email, body.clave, body.nueva));
  }

  @SinCopropiedad()
  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ schema: openapi(Perfil) })
  me(@Actual() a: Peticion) {
    return this.identidad.perfil(a.usuarioId);
  }
}
