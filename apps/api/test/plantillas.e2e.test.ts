import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rellenar } from '../src/modules/documentos/plantilla';
import { baseLocal } from '../scripts/base-local';

const A = '10000000-0000-4000-8000-00000000000a';
const B = '10000000-0000-4000-8000-00000000000b';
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
const post = async (email: string, ruta: string, cuerpo: object = {}) => api().post(`/v1${ruta}`).set(await como(email)).send(cuerpo);

beforeAll(async () => {
  base = await baseLocal(5610);
  Object.assign(process.env, { DATABASE_URL: base.url, AUTH_MODE: 'local', DEV_PASSWORD: CLAVE, JWT_SECRET: 'x'.repeat(40) });
  const { crearApp } = await import('../src/app');
  app = await crearApp();
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await base?.cerrar();
});

describe('plantillas de certificado', () => {
  const plantilla = { nombre: 'Buena conducta', cuerpo: '<p>{{nombre}} vive en {{ unidad }} de {{copropiedad}}. {{otro}}</p>' };

  it('los datos se escapan y lo desconocido queda a la vista', () => {
    expect(rellenar('<p>{{nombre}} {{constructor}}</p>', { nombre: '<img onerror=x>' })).toBe('<p>&#60;img onerror=x&#62; {{constructor}}</p>');
  });

  it('la administración la crea, el residente la pide y al aprobar queda emitida tal como estaba', async () => {
    expect((await post('maria', '/plantillas', plantilla)).status).toBe(403);
    const { id } = (await post('admin', '/plantillas', plantilla)).body;
    expect((await get('maria', '/plantillas')).body).toHaveLength(1);
    expect((await get('admin', '/plantillas', B)).body).toEqual([]);

    expect((await post('maria', '/certificados', { unidadId: U302, plantillaId: id, tipo: 'residencia' })).status).toBe(400);
    const pedido = (await post('maria', '/certificados', { unidadId: U302, plantillaId: id })).body;
    expect((await get('admin', '/certificados')).body[0].titulo).toBe('Buena conducta');
    const emitido = (await post('admin', `/certificados/${pedido.id}/decision`, { aprueba: true })).body;
    expect(emitido.cuerpo).toBe('<p>María Propietaria vive en Torre 1 · 302 de Conjunto Los Robles. {{otro}}</p>');

    await api().put(`/v1/plantillas/${id}`).set(await como('admin')).send({ ...plantilla, cuerpo: '<p>Otro</p>' }).expect(204);
    expect((await get('maria', '/certificados')).body[0].cuerpo).toBe(emitido.cuerpo);
    expect((await api().get(`/v1/verificar/${emitido.codigo}`)).body).toMatchObject({ tipo: 'plantilla', titulo: 'Buena conducta' });

    await api().delete(`/v1/plantillas/${id}`).set(await como('admin')).expect(204);
    expect((await get('maria', '/plantillas')).body).toEqual([]);
    expect((await post('maria', '/certificados', { unidadId: U302, plantillaId: id })).status).toBe(404);
  });

  it('campos propios: el fijo se llena solo y el otro lo escribe el residente', async () => {
    expect((await post('maria', '/campos', { etiqueta: 'NIT' })).status).toBe(403);
    expect((await post('admin', '/campos', { etiqueta: 'Nombre' })).status).toBe(409);
    await post('admin', '/campos', { etiqueta: 'NIT', valor: '900.1' });
    expect((await post('admin', '/campos', { etiqueta: 'Número de documento' })).body.clave).toBe('numero_de_documento');
    const p = (await post('admin', '/plantillas', { nombre: 'Laboral', cuerpo: '<p>{{nit}} {{numero_de_documento}}</p>' })).body;
    expect(p.pide.map((c: { clave: string }) => c.clave)).toEqual(['numero_de_documento']);

    expect((await post('maria', '/certificados', { unidadId: U302, plantillaId: p.id })).status).toBe(400);
    const pedido = (await post('maria', '/certificados', { unidadId: U302, plantillaId: p.id, datos: { numero_de_documento: '<b>52</b>', nit: 'falso' } })).body;
    const visto = (await get('admin', '/certificados')).body.find((c: { id: string }) => c.id === pedido.id);
    expect(visto.datos).toEqual([{ etiqueta: 'Número de documento', valor: '<b>52</b>' }]);
    const emitido = (await post('admin', `/certificados/${pedido.id}/decision`, { aprueba: true })).body;
    expect(emitido.cuerpo).toBe('<p>900.1 &#60;b&#62;52&#60;/b&#62;</p>');

    await api().delete('/v1/campos/nit').set(await como('admin')).expect(204);
    expect((await get('admin', '/campos')).body).toHaveLength(1);
  });
});
