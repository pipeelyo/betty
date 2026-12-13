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
  const r = await api().post('/v1/sesion').send({ email: `${email}@demo.betty`, clave: CLAVE }).expect(200);
  return { Authorization: `Bearer ${r.body.token}`, 'X-Copropiedad': copropiedad };
}
const get = async (email: string, ruta: string, c = A) => api().get(`/v1${ruta}`).set(await como(email, c));
const post = async (email: string, ruta: string, cuerpo: object = {}, c = A) => api().post(`/v1${ruta}`).set(await como(email, c)).send(cuerpo);

beforeAll(async () => {
  base = await baseLocal(5596);
  Object.assign(process.env, { DATABASE_URL: base.url, AUTH_MODE: 'local', DEV_PASSWORD: CLAVE, JWT_SECRET: 'x'.repeat(40) });
  const { crearApp } = await import('../src/app');
  app = await crearApp();
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await base?.cerrar();
});

describe('comunicados', () => {
  const titulos = async (email: string, c = A) => (await get(email, '/comunicados', c)).body.map((x: { titulo: string }) => x.titulo).sort();

  it('cada quien lee solo lo que le enviaron', async () => {
    const nuevo = (titulo: string, segmento: string, torre?: string) => post('admin', '/comunicados', { titulo, cuerpo: 'Texto', segmento, torre });
    expect((await nuevo('Corte de agua', 'todos')).body).toEqual({ destinatarios: 3 });
    expect((await nuevo('Cuota extra', 'propietarios')).body).toEqual({ destinatarios: 2 });
    expect((await nuevo('Ascensor', 'torre', '9')).status).toBe(409);
    expect((await nuevo('Sin torre', 'torre')).status).toBe(400);
    expect(await titulos('camilo')).toEqual(['Corte de agua']);
    expect(await titulos('maria')).toEqual(['Corte de agua', 'Cuota extra']);
    expect(await titulos('porteria')).toEqual(['Corte de agua']);
    expect((await get('maria', '/comunicados')).body[0].destinatarios).toBeUndefined();
    expect(await titulos('admin', B)).toEqual([]);
    expect((await post('maria', '/comunicados', { titulo: 'x', cuerpo: 'y', segmento: 'todos' })).status).toBe(403);
  });
});

describe('asamblea', () => {
  const datos = { tipo: 'extraordinaria', titulo: 'Fachada', fecha: '2027-03-01', lugar: 'Salón', ordenDia: '1. Fachada' };
  let id = '';
  const paso = (accion: string) => post('admin', `/asambleas/${id}/${accion}`);
  const ver = async (email: string) => (await get(email, `/asambleas/${id}`)).body;

  it('se convoca con la anticipación debida', async () => {
    const corta = (await post('admin', '/asambleas', { ...datos, tipo: 'ordinaria', fecha: '2020-01-01' })).body.id;
    expect((await post('admin', `/asambleas/${corta}/convocar`)).status).toBe(409);
    id = (await post('admin', '/asambleas', datos)).body.id;
    expect((await get('maria', `/asambleas/${id}`)).status).toBe(404); // borrador
    expect((await paso('abrir')).status).toBe(409);
    expect((await paso('convocar')).body.estado).toBe('convocada');
    expect((await get('camilo', '/asambleas')).body).toEqual([]);
    expect((await get('porteria', '/asambleas')).status).toBe(403);
    expect((await get('admin', `/asambleas/${id}`, B)).status).toBe(404);
  });

  it('el arrendatario entra solo con poder, y entonces el propietario ya no vota por la unidad', async () => {
    const poder = { unidadId: U302, email: 'camilo@demo.betty' };
    expect((await post('pedro', `/asambleas/${id}/poderes`, poder)).status).toBe(404); // no es su unidad
    expect((await post('maria', `/asambleas/${id}/poderes`, poder)).body.unidades[0].apoderado).toBe('Camilo Arrendatario');
    expect((await get('camilo', '/asambleas')).body).toHaveLength(1);
    await paso('abrir');
    expect((await post('maria', `/asambleas/${id}/asistencia`, { unidadId: U302 })).status).toBe(404);
    expect((await post('camilo', `/asambleas/${id}/asistencia`, { unidadId: U302 })).body.quorum).toMatchObject({ porcentaje: 50, hay: false });
    expect((await api().delete(`/v1/asambleas/${id}/poderes/${U302}`).set(await como('maria'))).status).toBe(409);
  });

  it('sin quórum no se vota', async () => {
    const votacion = { pregunta: '¿Pintar?', opciones: ['Sí', 'No'], mayoria: 'simple' };
    expect((await post('admin', `/asambleas/${id}/votaciones`, votacion)).status).toBe(409);
    expect((await post('pedro', `/asambleas/${id}/asistencia`, { unidadId: U301 })).body.quorum).toMatchObject({ porcentaje: 100, hay: true });
    expect((await post('admin', `/asambleas/${id}/votaciones`, votacion)).status).toBe(201);
  });

  it('un voto por unidad, aun con dos envíos a la vez, y ninguno tras el cierre', async () => {
    const v = (await ver('camilo')).votaciones[0];
    expect(v.porVotar.map((u: { unidadId: string }) => u.unidadId)).toEqual([U302]);
    expect(v.resultado).toBeUndefined();
    expect((await post('maria', `/votaciones/${v.id}/votos`, { unidadId: U302, opcion: 0 })).status).toBe(404);
    const dos = await Promise.all([0, 1].map(() => post('camilo', `/votaciones/${v.id}/votos`, { unidadId: U302, opcion: 0 })));
    expect(dos.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await paso('cerrar')).status).toBe(409); // votación abierta
    const cerrada = (await post('admin', `/votaciones/${v.id}/cierre`)).body.votaciones[0];
    // 50 % de 100 % presente no es más de la mitad: no hay decisión.
    expect(cerrada.resultado).toEqual({ porcentajes: [50, 0], votos: 1, ganadora: null });
    expect((await post('pedro', `/votaciones/${v.id}/votos`, { unidadId: U301, opcion: 0 })).status).toBe(409);
    expect((await paso('cerrar')).body.estado).toBe('cerrada');
  });

  it('el voto no se puede cambiar ni borrar', async () => {
    const { Datos } = await import('../src/plataforma/datos');
    const datos = app.get(Datos);
    await expect(datos.en({ copropiedadId: A }, (tx) => tx.voto.deleteMany())).rejects.toThrow();
    await expect(datos.en({ copropiedadId: A }, (tx) => tx.voto.updateMany({ data: { opcion: 1 } }))).rejects.toThrow();
  });
});
