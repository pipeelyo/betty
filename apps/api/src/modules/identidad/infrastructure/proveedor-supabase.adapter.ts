import { randomBytes } from 'node:crypto';
import { BadRequestException, HttpException, NotImplementedException, ServiceUnavailableException } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { ProveedorIdentidad } from '../application/puertos';

/** Supabase Auth guarda las contraseñas; aquí se pide el token y se verifica con las llaves públicas del proyecto. */
export class ProveedorSupabase implements ProveedorIdentidad {
  private readonly llaves;
  private readonly llavePublica: string;
  private readonly emisor: string;

  constructor(
    url: string,
    llavePublica: string,
    private readonly llaveSecreta?: string,
  ) {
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
    const s = (await r.json()) as { access_token: string; user?: { app_metadata?: { cambiar_clave?: boolean } } };
    return { token: s.access_token, cambiarClave: s.user?.app_metadata?.cambiar_clave === true };
  }

  /** La administración entrega la clave temporal; a una cuenta que ya existe no se le toca la suya. */
  async crearCuenta(email: string, clave?: string) {
    if (!this.llaveSecreta) throw new NotImplementedException('No agregamos a la persona: falta activar la creación de cuentas. Pide a quien administra el sistema que configure la llave secreta de Supabase.');
    const claveTemporal = clave ?? randomBytes(9).toString('base64url');
    const r = await this.admin('', { method: 'POST', body: JSON.stringify({ email, password: claveTemporal, email_confirm: true, app_metadata: { cambiar_clave: true } }) });
    if (r.ok) return { id: ((await r.json()) as { id: string }).id, claveTemporal };
    const error = r.status === 422 ? ((await r.json()) as { error_code?: string }).error_code : undefined;
    if (error === 'email_exists') return { id: await this.buscar(email), cuentaExistente: true };
    if (error === 'weak_password') throw new BadRequestException('Supabase no aceptó esa contraseña; usa una más larga o menos común.');
    throw new ServiceUnavailableException('No pudimos crear la cuenta; inténtalo de nuevo');
  }

  async cambiarClave(id: string, nueva: string) {
    if (!this.llaveSecreta) throw new NotImplementedException('Falta configurar la llave secreta de Supabase para cambiar la contraseña.');
    const r = await this.admin(`/${id}`, { method: 'PUT', body: JSON.stringify({ password: nueva, app_metadata: { cambiar_clave: false } }) });
    if (r.status === 422) throw new BadRequestException('Supabase no aceptó esa contraseña; usa una más larga o menos común.');
    if (!r.ok) throw new ServiceUnavailableException('No pudimos cambiar la contraseña; inténtalo de nuevo');
  }

  // shortcut: recorre las cuentas de a 1000; guardar el id por correo si el proyecto crece a decenas de miles.
  private async buscar(email: string) {
    for (let pagina = 1; ; pagina++) {
      const r = await this.admin(`?page=${pagina}&per_page=1000`);
      if (!r.ok) break;
      const { users } = (await r.json()) as { users: { id: string; email?: string }[] };
      const u = users.find((x) => x.email?.toLowerCase() === email);
      if (u) return u.id;
      if (users.length < 1000) break;
    }
    throw new ServiceUnavailableException('No pudimos encontrar la cuenta; inténtalo de nuevo');
  }

  private admin(sufijo: string, init: RequestInit = {}) {
    const llave = this.llaveSecreta!;
    return fetch(`${this.emisor}/admin/users${sufijo}`, {
      ...init,
      headers: { apikey: llave, Authorization: `Bearer ${llave}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
  }

  async verificar(token: string) {
    try {
      return (await jwtVerify(token, this.llaves, { issuer: this.emisor, audience: 'authenticated' })).payload.sub ?? null;
    } catch {
      return null;
    }
  }
}
