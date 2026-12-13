import { afterEach, describe, expect, it, vi } from 'vitest';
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
