import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { baseLocal } from '../scripts/base-local';

const A = '10000000-0000-4000-8000-00000000000a';
const B = '10000000-0000-4000-8000-00000000000b';
const CLAVE = 'clave-de-prueba';

let base: Awaited<ReturnType<typeof baseLocal>>;
let app: INestApplication;
const api = () => request(app.getHttpServer());

async function como(email: string, copropiedad = A) {
  const r = await api().post('/v1/sesion').send({ email, clave: CLAVE }).expect(200);
  return { Authorization: `Bearer ${r.body.token}`, 'X-Copropiedad': copropiedad };
}

beforeAll(async () => {
  base = await baseLocal(5599);
  Object.assign(process.env, { DATABASE_URL: base.url, AUTH_MODE: 'local', DEV_PASSWORD: CLAVE, JWT_SECRET: 'x'.repeat(40) });
  const { crearApp } = await import('../src/app');
  app = await crearApp();
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await base?.cerrar();
});

describe('sesión', () => {
  it('exige token y credenciales válidas', async () => {
    await api().get('/v1/me').expect(401);
    await api().get('/v1/me').set('Authorization', 'Bearer falso').expect(401);
    await api().post('/v1/sesion').send({ email: 'admin@demo.betty', clave: 'mala' }).expect(401);
    await api().post('/v1/sesion').send({ email: 'no-es-correo' }).expect(400);
  });

  it('un administrador ve sus dos copropiedades', async () => {
    const r = await api().get('/v1/copropiedades').set(await como('admin@demo.betty')).expect(200);
    expect(r.body.map((c: { id: string }) => c.id)).toEqual([A, B]);
  });
});

describe('aislamiento (SEG-1)', () => {
  it('cada copropiedad ve solo sus unidades', async () => {
    const a = await api().get('/v1/unidades').set(await como('admin@demo.betty', A)).expect(200);
    const b = await api().get('/v1/unidades').set(await como('admin@demo.betty', B)).expect(200);
    expect(a.body.map((u: { apto: string }) => u.apto)).toEqual(['301', '302']);
    expect(b.body.map((u: { apto: string }) => u.apto)).toEqual(['101']);
  });

  it('niega la copropiedad ajena, lo registra y no acepta peticiones sin copropiedad', async () => {
    await api().get('/v1/unidades').set(await como('maria@demo.betty', B)).expect(403);
    await api().post('/v1/unidades').set(await como('camilo@demo.betty', B)).send({ torre: '9', apto: '9', coeficiente: 1 }).expect(403);
    await api().get('/v1/unidades').set(await como('maria@demo.betty', 'x')).expect(403);
    const { Datos } = await import('../src/plataforma/datos');
    expect(await app.get(Datos).en({ copropiedadId: B }, (tx) => tx.auditoria.count({ where: { accion: 'acceso_negado' } }))).toBe(2);
  });

  it('el RLS filtra aunque la consulta no lo haga, y la auditoría no se puede alterar', async () => {
    const { Datos } = await import('../src/plataforma/datos');
    const datos = app.get(Datos);
    expect(await datos.en({ copropiedadId: B }, (tx) => tx.unidad.count())).toBe(1);
    expect(await datos.en({}, (tx) => tx.unidad.count())).toBe(0);
    await expect(datos.en({ copropiedadId: B }, (tx) => tx.unidad.create({ data: { copropiedadId: A, torre: '9', apto: '9', coeficiente: 1 } }))).rejects.toThrow();
    await expect(datos.en({ copropiedadId: B }, (tx) => tx.auditoria.deleteMany())).rejects.toThrow();
  });
});

describe('unidades por rol', () => {
  it('propietario solo ve la suya; portería no ve coeficientes', async () => {
    const m = await api().get('/v1/unidades').set(await como('maria@demo.betty')).expect(200);
    expect(m.body.map((u: { apto: string }) => u.apto)).toEqual(['302']);
    const p = await api().get('/v1/unidades').set(await como('porteria@demo.betty')).expect(200);
    expect(p.body).toHaveLength(2);
    expect(p.body[0]).not.toHaveProperty('coeficiente');
  });

  it('solo el administrador crea, sin duplicar', async () => {
    const nueva = { torre: '2', apto: '401', coeficiente: 0.25 };
    await api().post('/v1/unidades').set(await como('maria@demo.betty')).send(nueva).expect(403);
    const admin = await como('admin@demo.betty');
    await api().post('/v1/unidades').set(admin).send({ ...nueva, coeficiente: -1 }).expect(400);
    await api().post('/v1/unidades').set(admin).send(nueva).expect(201);
    await api().post('/v1/unidades').set(admin).send(nueva).expect(409);
  });

  it('publica el OpenAPI', async () => {
    const r = await api().get('/api/docs-json').expect(200);
    expect(Object.keys(r.body.paths)).toEqual(expect.arrayContaining(['/v1/sesion', '/v1/me', '/v1/unidades']));
  });
});
