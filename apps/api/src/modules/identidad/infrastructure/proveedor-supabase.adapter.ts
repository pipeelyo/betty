import { NotImplementedException } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { ProveedorIdentidad } from '../application/puertos';

/** Verifica con las llaves públicas del proyecto. El ingreso lo hace la web contra Supabase (pendiente). */
export class ProveedorSupabase implements ProveedorIdentidad {
  private readonly llaves;
  private readonly emisor: string;

  constructor(url: string) {
    this.emisor = `${url.replace(/\/$/, '')}/auth/v1`;
    this.llaves = createRemoteJWKSet(new URL(`${this.emisor}/.well-known/jwks.json`));
  }

  async ingresar(): Promise<never> {
    throw new NotImplementedException('El ingreso se hace en Supabase Auth');
  }

  async crearCuenta(): Promise<never> {
    throw new NotImplementedException('Falta conectar la invitación de Supabase Auth');
  }

  async verificar(token: string) {
    try {
      return (await jwtVerify(token, this.llaves, { issuer: this.emisor, audience: 'authenticated' })).payload.sub ?? null;
    } catch {
      return null;
    }
  }
}
