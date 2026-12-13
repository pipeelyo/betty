import { NotImplementedException } from '@nestjs/common';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import type { ProveedorIdentidad, RepositorioIdentidad } from '../application/puertos';

const igual = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

/** Solo desarrollo: todos los usuarios comparten DEV_PASSWORD. En producción autentica Supabase (ADR-007). */
export class ProveedorLocal implements ProveedorIdentidad {
  private readonly llave: Uint8Array;

  constructor(
    private readonly clave: string,
    secreto: string,
    private readonly repo: RepositorioIdentidad,
  ) {
    if (clave.length < 8 || secreto.length < 32) throw new Error('AUTH_MODE=local pide DEV_PASSWORD (8+) y JWT_SECRET (32+)');
    this.llave = new TextEncoder().encode(secreto);
  }

  async ingresar(email: string, clave: string) {
    const u = await this.repo.usuarioPorEmail(email);
    if (!u?.activo || !igual(clave, this.clave)) return null;
    return { token: await new SignJWT().setProtectedHeader({ alg: 'HS256' }).setSubject(u.id).setExpirationTime('1h').sign(this.llave) };
  }

  async cambiarClave(): Promise<never> {
    throw new NotImplementedException('En local todos usan DEV_PASSWORD');
  }

  /** En local basta un id nuevo: entra con DEV_PASSWORD. */
  async crearCuenta() {
    return { id: randomUUID() };
  }

  async verificar(token: string) {
    try {
      return (await jwtVerify(token, this.llave, { algorithms: ['HS256'] })).payload.sub ?? null;
    } catch {
      return null;
    }
  }
}
