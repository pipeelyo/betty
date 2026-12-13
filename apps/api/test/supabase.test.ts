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
    const proveedor = { ingresar: async () => 'token', verificar: async () => 'id', crearCuenta: async () => ({ id: 'id' }) };
    const con = (usuario: unknown) => new Identidad(proveedor, { usuario: async () => usuario } as unknown as RepositorioIdentidad);
    expect(await con(null).ingresar('a@b.co', 'x')).toBe('sin-acceso');
    expect(await con({ activo: true }).ingresar('a@b.co', 'x')).toEqual({ token: 'token' });
  });
});

describe('crear cuentas', () => {
  const conLlave = new ProveedorSupabase('https://x.supabase.co', 'publica', 'secreta');

  it('sin la llave secreta lo dice en vez de fallar a medias', async () => {
    await expect(proveedor.crearCuenta('a@b.co')).rejects.toMatchObject({ status: 501 });
  });

  it('a una cuenta nueva le pone clave temporal', async () => {
    const fetch = responde(200, { id: 'nuevo' });
    const r = await conLlave.crearCuenta('a@b.co');
    expect(r).toEqual({ id: 'nuevo', claveTemporal: expect.stringMatching(/^[\w-]{12}$/) });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({ password: r.claveTemporal, email_confirm: true });
  });

  it('a una cuenta que ya existe no le cambia la clave', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error_code: 'email_exists' }), { status: 422 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ users: [{ id: 'viejo', email: 'A@B.co' }] })));
    expect(await conLlave.crearCuenta('a@b.co')).toEqual({ id: 'viejo', cuentaExistente: true });
    expect(fetch.mock.calls[1][1]?.method).toBeUndefined();
  });
});
