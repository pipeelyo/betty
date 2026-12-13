import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { baseLocal } from '../scripts/base-local';

const A = '10000000-0000-4000-8000-00000000000a';
const B = '10000000-0000-4000-8000-00000000000b';
const U301 = '20000000-0000-4000-8000-000000000301';
const U302 = '20000000-0000-4000-8000-000000000302';
const CLAVE = 'clave-de-prueba';

let base: Awaited<ReturnType<typeof baseLocal>>;
let app: INestApplication;
const api = () => request(app.getHttpServer());

async function como(email: string, copropiedad = A) {
  const r = await api().post('/v1/sesion').send({ email, clave: CLAVE }).expect(200);
  return { Authorization: `Bearer ${r.body.token}`, 'X-Copropiedad': copropiedad };
}
const get = async (email: string, ruta: string, c = A) => api().get(`/v1${ruta}`).set(await como(email, c));
const post = async (email: string, ruta: string, cuerpo: object, c = A) => api().post(`/v1${ruta}`).set(await como(email, c)).send(cuerpo);
const saldo = async (unidadId: string) => (await get('admin@demo.betty', '/cartera')).body.find((c: { unidadId: string }) => c.unidadId === unidadId).saldo;
const permitir = async (email: string, permite: boolean) => api().put(`/v1/unidades/${U302}/pago-arrendatario`).set(await como(email)).send({ permite });

beforeAll(async () => {
  base = await baseLocal(5597);
  Object.assign(process.env, { DATABASE_URL: base.url, AUTH_MODE: 'local', DEV_PASSWORD: CLAVE, JWT_SECRET: 'x'.repeat(40) });
  const { crearApp } = await import('../src/app');
  app = await crearApp();
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await base?.cerrar();
});

describe('cartera', () => {
  it('cada quien ve lo que le toca', async () => {
    expect((await get('admin@demo.betty', '/cartera')).body).toHaveLength(2);
    expect((await get('maria@demo.betty', '/cartera')).body.map((c: { unidadId: string }) => c.unidadId)).toEqual([U302]);
    expect((await get('camilo@demo.betty', '/cartera')).body).toEqual([]);
    expect((await get('porteria@demo.betty', '/cartera')).status).toBe(403);
    expect((await get('maria@demo.betty', `/cartera/${U301}`)).status).toBe(404);
    expect((await get('admin@demo.betty', `/cartera/${U302}`, B)).status).toBe(404);
  });

  it('el arrendatario paga solo si el propietario lo habilita', async () => {
    expect((await post('camilo@demo.betty', `/cartera/${U302}/pagos`, { valor: 1000 })).status).toBe(404);
    expect((await permitir('camilo@demo.betty', true)).status).toBe(403);
    expect((await permitir('maria@demo.betty', true)).status).toBe(200);
    expect((await post('camilo@demo.betty', `/cartera/${U302}/pagos`, { valor: 50000 })).body).toEqual({ recibo: 1, valor: 50000 });
    expect(await saldo(U302)).toBe(300000);
    await permitir('maria@demo.betty', false);
  });

  it('no cobra dos veces la misma referencia ni más que la deuda', async () => {
    const pago = { valor: 100000, referencia: 'BANCO-1' };
    expect((await post('admin@demo.betty', `/cartera/${U302}/pagos`, pago)).status).toBe(201);
    expect((await post('admin@demo.betty', `/cartera/${U302}/pagos`, pago)).status).toBe(409);
    expect((await post('admin@demo.betty', `/cartera/${U302}/pagos`, { valor: 999999 })).status).toBe(409);
    expect(await saldo(U302)).toBe(200000);
  });

  it('dos pagos completos a la vez: entra uno', async () => {
    await post('admin@demo.betty', '/cartera/cargos', { unidadId: U301, concepto: 'Cuota', valor: 1000, vence: '2027-01-01' });
    const r = await Promise.all([1, 2].map(() => post('admin@demo.betty', `/cartera/${U301}/pagos`, { valor: 1000 })));
    expect(r.map((x) => x.status).sort()).toEqual([201, 409]);
    expect(await saldo(U301)).toBe(0);
  });

  it('el libro no se puede editar ni borrar', async () => {
    const { Datos } = await import('../src/plataforma/datos');
    const datos = app.get(Datos);
    await expect(datos.en({ copropiedadId: A }, (tx) => tx.movimiento.deleteMany())).rejects.toThrow();
    await expect(datos.en({ copropiedadId: A }, (tx) => tx.movimiento.updateMany({ data: { valor: 1 } }))).rejects.toThrow();
  });
});

describe('certificados', () => {
  it('no hay paz y salvo con saldo', async () => {
    expect((await post('maria@demo.betty', '/certificados', { unidadId: U302, tipo: 'paz_y_salvo' })).status).toBe(409);
  });

  it('arrendatario → propietario → administración, emite y se verifica sin datos personales', async () => {
    const s = (await post('camilo@demo.betty', '/certificados', { unidadId: U302, tipo: 'residencia' })).body;
    expect(s.estado).toBe('espera_propietario');
    expect((await post('maria@demo.betty', `/solicitudes/${s.id}/decision`, { aprueba: true })).body.estado).toBe('espera_admin');
    // El flujo genérico no puede aprobar un certificado sin emitirlo.
    expect((await post('admin@demo.betty', `/solicitudes/${s.id}/decision`, { aprueba: true })).status).toBe(409);
    const c = (await post('admin@demo.betty', `/certificados/${s.id}/decision`, { aprueba: true })).body;
    expect(c).toMatchObject({ estado: 'aprobado', nombre: 'Camilo Arrendatario' });
    expect(c.codigo).toMatch(/^[0-9A-F]{10}$/);
    const v = await api().get(`/v1/verificar/${c.codigo.toLowerCase()}`).expect(200);
    expect(Object.keys(v.body).sort()).toEqual(['copropiedad', 'emitido', 'tipo', 'unidad']);
    await api().get('/v1/verificar/0000000000').expect(404);
    // No aparece entre los permisos.
    expect((await get('admin@demo.betty', '/solicitudes')).body.map((x: { id: string }) => x.id)).not.toContain(s.id);
  });

  it('revisa el saldo otra vez al emitir', async () => {
    const s = (await post('maria@demo.betty', '/certificados', { unidadId: U302, tipo: 'estado_cuenta' })).body;
    await post('admin@demo.betty', `/cartera/${U302}/pagos`, { valor: await saldo(U302) });
    const paz = (await post('maria@demo.betty', '/certificados', { unidadId: U302, tipo: 'paz_y_salvo' })).body;
    await post('admin@demo.betty', '/cartera/cargos', { unidadId: U302, concepto: 'Cuota nueva', valor: 5000, vence: '2027-02-01' });
    expect((await post('admin@demo.betty', `/certificados/${paz.id}/decision`, { aprueba: true })).status).toBe(409);
    expect((await post('admin@demo.betty', `/certificados/${s.id}/decision`, { aprueba: true })).body.saldo).toBe(5000);
  });
});
