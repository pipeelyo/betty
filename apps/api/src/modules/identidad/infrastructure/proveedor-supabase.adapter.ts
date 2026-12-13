import { HttpException, NotImplementedException, ServiceUnavailableException } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { ProveedorIdentidad } from '../application/puertos';

/** Supabase Auth guarda las contraseñas; aquí se pide el token y se verifica con las llaves públicas del proyecto. */
export class ProveedorSupabase implements ProveedorIdentidad {
  private readonly llaves;
  private readonly llavePublica: string;
  private readonly emisor: string;

  constructor(url: string, llavePublica: string) {
    this.llavePublica = llavePublica;
    this.emisor = `${url.replace(/\/$/, '')}/auth/v1`;
    this.llaves = createRemoteJWKSet(new URL(`${this.emisor}/.well-known/jwks.json`));
  }

  async ingresar(email: string, clave: string) {
    const r = await fetch(`${this.emisor}/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: this.llavePublica, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: clave }),
      signal: AbortSignal.timeout(10_000),
    });
    if (r.status === 400) return null; // credenciales incorrectas o correo sin confirmar
    if (r.status === 429) throw new HttpException('Demasiados intentos; espera un momento', 429);
    if (!r.ok) throw new ServiceUnavailableException('No se pudo ingresar; inténtalo de nuevo');
    return ((await r.json()) as { access_token: string }).access_token;
  }

  async crearCuenta(): Promise<never> {
    throw new NotImplementedException('No agregamos a la persona: Betty todavía no puede crear cuentas nuevas. Por ahora solo se puede agregar a quien ya está registrado en Betty.');
  }

  async verificar(token: string) {
    try {
      return (await jwtVerify(token, this.llaves, { issuer: this.emisor, audience: 'authenticated' })).payload.sub ?? null;
    } catch {
      return null;
    }
  }
}
