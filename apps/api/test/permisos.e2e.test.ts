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
const permiso = { unidadId: U302, tipo: 'obra', fecha: '2027-01-15', descripcion: 'Pintar la sala' };
const pedir = async (email: string) => (await api().post('/v1/solicitudes').set(await como(email)).send(permiso).expect(201)).body;
const decidir = async (email: string, id: string, cuerpo: object) => api().post(`/v1/solicitudes/${id}/decision`).set(await como(email)).send(cuerpo);
const listar = async (email: string, copropiedad = A) => (await api().get('/v1/solicitudes').set(await como(email, copropiedad)).expect(200)).body as { id: string; estado: string; descripcion?: string; puedeDecidir: boolean }[];

beforeAll(async () => {
  base = await baseLocal(5598);
  Object.assign(process.env, { DATABASE_URL: base.url, AUTH_MODE: 'local', DEV_PASSWORD: CLAVE, JWT_SECRET: 'x'.repeat(40) });
  const { crearApp } = await import('../src/app');
  app = await crearApp();
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await base?.cerrar();
});

describe('doble aprobación', () => {
  it('arrendatario → propietario → administración', async () => {
    const s = await pedir('camilo@demo.betty');
    expect(s.estado).toBe('espera_propietario');
    // La administración todavía no puede.
    expect((await decidir('admin@demo.betty', s.id, { aprueba: true })).status).toBe(403);
    expect((await decidir('maria@demo.betty', s.id, { aprueba: true })).body.estado).toBe('espera_admin');
    expect((await decidir('maria@demo.betty', s.id, { aprueba: true })).status).toBe(403);
    expect((await decidir('admin@demo.betty', s.id, { aprueba: true })).body.estado).toBe('aprobado');
    expect((await decidir('admin@demo.betty', s.id, { aprueba: false, motivo: 'tarde' })).status).toBe(409);
  });

  it('si el propietario rechaza, exige motivo y no llega a la administración', async () => {
    const s = await pedir('camilo@demo.betty');
    expect((await decidir('maria@demo.betty', s.id, { aprueba: false })).status).toBe(400);
    const r = await decidir('maria@demo.betty', s.id, { aprueba: false, motivo: 'Falta el plano' });
    expect(r.body).toMatchObject({ estado: 'rechazado', rechazo: { paso: 'propietario', motivo: 'Falta el plano' } });
    expect((await decidir('admin@demo.betty', s.id, { aprueba: true })).status).toBe(409);
  });

  it('lo que pide el propietario va directo a la administración', async () => {
    expect((await pedir('maria@demo.betty')).estado).toBe('espera_admin');
  });

  it('dos decisiones a la vez: solo una vale', async () => {
    const s = await pedir('maria@demo.betty');
    const r = await Promise.all([decidir('admin@demo.betty', s.id, { aprueba: true }), decidir('admin@demo.betty', s.id, { aprueba: false, motivo: 'no' })]);
    expect(r.map((x) => x.status).sort()).toEqual([200, 409]);
  });
});

describe('quién ve y quién pide', () => {
  it('nadie pide por una unidad ajena ni decide desde otra copropiedad', async () => {
    await api().post('/v1/solicitudes').set(await como('camilo@demo.betty')).send({ ...permiso, unidadId: U301 }).expect(404);
    await api().post('/v1/solicitudes').set(await como('admin@demo.betty')).send(permiso).expect(403);
    const s = await pedir('maria@demo.betty');
    await api().post(`/v1/solicitudes/${s.id}/decision`).set(await como('admin@demo.betty', B)).send({ aprueba: true }).expect(404);
    expect(await listar('admin@demo.betty', B)).toEqual([]);
  });

  it('el arrendatario ve solo lo suyo y la portería solo mudanzas aprobadas, sin detalle', async () => {
    const deMaria = await pedir('maria@demo.betty');
    expect((await listar('camilo@demo.betty')).map((s) => s.id)).not.toContain(deMaria.id);
    expect(await listar('porteria@demo.betty')).toEqual([]);
    const mudanza = (await api().post('/v1/solicitudes').set(await como('maria@demo.betty')).send({ ...permiso, tipo: 'mudanza' }).expect(201)).body;
    await decidir('admin@demo.betty', mudanza.id, { aprueba: true });
    const vista = await listar('porteria@demo.betty');
    expect(vista.map((s) => s.id)).toEqual([mudanza.id]);
    expect(vista[0]).not.toHaveProperty('descripcion');
  });

  it('cada cambio deja evento y auditoría', async () => {
    const { Datos } = await import('../src/plataforma/datos');
    const datos = app.get(Datos);
    const eventos = await datos.en({ copropiedadId: A }, (tx) => tx.outbox.groupBy({ by: ['tipo'], _count: true }));
    expect(eventos.map((e) => e.tipo).sort()).toEqual(['SolicitudAprobada', 'SolicitudCreada', 'SolicitudRechazada']);
    expect(await datos.en({ copropiedadId: A }, (tx) => tx.auditoria.count({ where: { accion: 'solicitud_rechazada' } }))).toBeGreaterThan(0);
  });
});
