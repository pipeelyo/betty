import { afterEach, describe, expect, it, vi } from 'vitest';
import { Identidad } from '../src/modules/identidad/application/identidad';
import type { RepositorioIdentidad } from '../src/modules/identidad/application/puertos';
import { ProveedorSupabase } from '../src/modules/identidad/infrastructure/proveedor-supabase.adapter';

const proveedor = new ProveedorSupabase('https://x.supabase.co/', 'llave-publica');
const responde = (status: number, cuerpo: object = {}) => vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));
afterEach(() => vi.restoreAllMocks());

describe('ingreso con Supabase', () => {
  it('pide el token con la llave pública', async () => {
    const fetch = responde(200, { access_token: 'token' });
    expect(await proveedor.ingresar('a@b.co', 'clave')).toBe('token');
    expect(fetch).toHaveBeenCalledWith('https://x.supabase.co/auth/v1/token?grant_type=password', expect.objectContaining({ headers: expect.objectContaining({ apikey: 'llave-publica' }) }));
  });

  it('credenciales malas no dan token; una falla del servicio no se disfraza de clave mala', async () => {
    responde(400);
    expect(await proveedor.ingresar('a@b.co', 'mala')).toBeNull();
    responde(429);
    await expect(proveedor.ingresar('a@b.co', 'x')).rejects.toMatchObject({ status: 429 });
    responde(500);
    await expect(proveedor.ingresar('a@b.co', 'x')).rejects.toMatchObject({ status: 503 });
  });
});

describe('cuenta sin registrar en Betty', () => {
  it('avisa al ingresar en vez de dar una sesión que se cae sola', async () => {
    const proveedor = { ingresar: async () => 'token', verificar: async () => 'id', crearCuenta: async () => 'id' };
    const con = (usuario: unknown) => new Identidad(proveedor, { usuario: async () => usuario } as unknown as RepositorioIdentidad);
    expect(await con(null).ingresar('a@b.co', 'x')).toBe('sin-acceso');
    expect(await con({ activo: true }).ingresar('a@b.co', 'x')).toEqual({ token: 'token' });
  });
});
