import { CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Inject, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Rol } from '@betty/contracts';
import { Datos } from './datos';

export const ACCESO = Symbol('ACCESO');
export interface ResolutorDeAcceso {
  usuarioDeToken(token: string): Promise<string | null>;
  rolesEn(usuarioId: string, copropiedadId: string): Promise<Rol[]>;
}

export interface Peticion {
  usuarioId: string;
  copropiedadId: string;
  roles: Rol[];
}

export const Publico = () => SetMetadata('publico', true);
export const SinCopropiedad = () => SetMetadata('sinCopropiedad', true);
export const Roles = (...roles: Rol[]) => SetMetadata('roles', roles);
export const Actual = createParamDecorator((_: unknown, ctx: ExecutionContext): Peticion => ctx.switchToHttp().getRequest().actual);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cadena de cada petición: token → membresía → rol. Cerrado por defecto: sin @Roles no pasa nadie. */
@Injectable()
export class GuardiaDeAcceso implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ACCESO) private readonly acceso: ResolutorDeAcceso,
    @Inject(Datos) private readonly datos: Datos,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const meta = <T>(k: string) => this.reflector.getAllAndOverride<T>(k, [ctx.getHandler(), ctx.getClass()]);
    if (meta('publico')) return true;

    const req = ctx.switchToHttp().getRequest();
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const usuarioId = token && (await this.acceso.usuarioDeToken(token));
    if (!usuarioId) throw new UnauthorizedException('Inicia sesión');
    req.actual = { usuarioId, copropiedadId: '', roles: [] } satisfies Peticion;
    if (meta('sinCopropiedad')) return true;

    const copropiedadId = String(req.headers['x-copropiedad'] ?? '').toLowerCase();
    if (!UUID.test(copropiedadId)) throw new ForbiddenException('Falta la copropiedad activa');
    const roles = await this.acceso.rolesEn(usuarioId, copropiedadId);
    if (!meta<Rol[] | undefined>('roles')?.some((r) => roles.includes(r))) {
      // SEG-1: el intento queda registrado.
      const c = { usuarioId, copropiedadId };
      await this.datos.en(c, (tx) => this.datos.auditar(tx, c, 'acceso_negado', `${req.method} ${req.path}`));
      throw new ForbiddenException('No tienes permiso');
    }
    req.actual = { usuarioId, copropiedadId, roles };
    return true;
  }
}
