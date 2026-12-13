import { diaColombia } from '@betty/contracts';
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

const ingresar = (email: string) => api().post('/v1/sesion').send({ email: email.includes('@') ? email : `${email}@demo.betty`, clave: CLAVE });
async function como(email: string, copropiedad = A) {
  const r = await ingresar(email).expect(200);
  return { Authorization: `Bearer ${r.body.token}`, 'X-Copropiedad': copropiedad };
}
const get = async (email: string, ruta: string, c = A) => api().get(`/v1${ruta}`).set(await como(email, c));
const post = async (email: string, ruta: string, cuerpo: object = {}, c = A) => api().post(`/v1${ruta}`).set(await como(email, c)).send(cuerpo);

beforeAll(async () => {
  base = await baseLocal(5595);
  Object.assign(process.env, { DATABASE_URL: base.url, AUTH_MODE: 'local', DEV_PASSWORD: CLAVE, JWT_SECRET: 'x'.repeat(40) });
  const { crearApp } = await import('../src/app');
  app = await crearApp();
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await base?.cerrar();
});

describe('personas', () => {
  const nueva = { email: 'Laura@Demo.betty', nombre: 'Laura', rol: 'propietario', unidadId: U301, vota: true };

  it('la administración crea a quien luego puede entrar, y al retirarla deja de ver', async () => {
    const { usuarioId } = (await post('admin', '/usuarios', nueva)).body;
    expect((await get('laura', '/unidades')).body.map((u: { id: string }) => u.id)).toEqual([U301]);
    expect((await post('admin', '/usuarios', nueva)).status).toBe(409);
    const lista = (await get('admin', '/usuarios')).body;
    expect(lista.find((u: { email: string }) => u.email === 'laura@demo.betty').unidades).toEqual([{ unidad: 'Torre 1 · 301', vota: true }]);
    // Quien votaba por la unidad deja de hacerlo.
    expect(lista.find((u: { email: string }) => u.email === 'pedro@demo.betty').unidades[0].vota).toBe(false);
    expect((await post('admin', '/usuarios/retiro', { usuarioId, rol: 'propietario' })).status).toBe(204);
    expect((await get('laura', '/unidades')).status).toBe(403);
  });

  it('nadie más crea usuarios, ni se crean administradores, ni se toca otra copropiedad', async () => {
    expect((await post('maria', '/usuarios', nueva)).status).toBe(403);
    expect((await post('admin', '/usuarios', { email: 'x@demo.betty', nombre: 'X', rol: 'admin' })).status).toBe(400);
    expect((await post('admin', '/usuarios', nueva, B)).status).toBe(404); // unidad de otra copropiedad
    expect((await get('admin', '/usuarios', B)).body.map((u: { rol: string }) => u.rol)).toEqual(['admin']);
  });

  it('la marca se cambia como dato y exige un color legible', async () => {
    const put = async (email: string, cuerpo: object) => api().put('/v1/copropiedad').set(await como(email)).send(cuerpo);
    const ajustes = (await get('admin', '/copropiedad')).body;
    expect((await put('admin', { ...ajustes, color: '#ffe94a' })).status).toBe(400);
    expect((await put('maria', ajustes)).status).toBe(403);
    expect((await put('admin', { ...ajustes, nombre: 'Robles II', color: '#1d4ed8', maxPoderes: 3 })).body).toMatchObject({ nombre: 'Robles II', maxPoderes: 3 });
    const mias = (await get('maria', '/copropiedades')).body;
    expect(mias[0]).toMatchObject({ nombre: 'Robles II', color: '#1d4ed8' });
  });
});

describe('reservas', () => {
  let zonaId = '';
  const pedir = async (email: string, desde: string, hasta: string) => post(email, '/reservas', { zonaId, unidadId: U302, fecha: '2027-05-01', desde, hasta });

  it('no deja cruzar franjas, ni con dos pedidos a la vez', async () => {
    zonaId = (await get('maria', '/zonas')).body[0].id;
    const dos = await Promise.all([pedir('maria', '10:00', '12:00'), pedir('camilo', '11:00', '13:00')]);
    expect(dos.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await pedir('maria', '14:00', '15:00')).status).toBe(201);
  });

  it('solo decide la administración, por su ruta; rechazar libera la franja', async () => {
    const [r] = (await get('admin', '/reservas')).body.filter((x: { desde: string }) => x.desde === '14:00');
    expect((await post('admin', `/solicitudes/${r.id}/decision`, { aprueba: true })).status).toBe(409);
    expect((await get('admin', '/solicitudes')).body.map((x: { id: string }) => x.id)).not.toContain(r.id);
    expect((await get('porteria', '/reservas')).body).toEqual([]);
    expect((await post('admin', `/reservas/${r.id}/decision`, { aprueba: false, motivo: 'Mantenimiento' })).body.estado).toBe('rechazado');
    const otra = (await pedir('camilo', '14:00', '15:00')).body;
    expect(otra.estado).toBe('espera_admin');
    await post('admin', `/reservas/${otra.id}/decision`, { aprueba: true });
    expect((await get('porteria', '/reservas')).body).toHaveLength(1);
    expect((await post('maria', `/reservas/${otra.id}/cancelacion`)).status).toBe(404); // no es suya
    expect((await post('camilo', `/reservas/${otra.id}/cancelacion`)).body.cancelada).toBe(true);
    expect((await pedir('maria', '14:00', '15:00')).status).toBe(201);
  });
});

describe('portería', () => {
  const visita = { unidadId: U302, nombre: 'Visitante', fecha: diaColombia() };

  it('preautoriza el residente; entra y sale una sola vez', async () => {
    const { id } = (await post('maria', '/visitantes', visita)).body;
    expect((await post('maria', '/visitantes', { ...visita, unidadId: U301 })).status).toBe(404);
    expect((await post('porteria', `/visitantes/${id}/salida`)).status).toBe(409);
    expect((await post('porteria', `/visitantes/${id}/ingreso`)).status).toBe(200);
    expect((await post('porteria', `/visitantes/${id}/ingreso`)).status).toBe(409);
    expect((await api().delete(`/v1/visitantes/${id}`).set(await como('maria'))).status).toBe(404);
    expect((await post('porteria', `/visitantes/${id}/salida`)).status).toBe(200);
  });

  it('la autorización de otro día no deja entrar', async () => {
    const { id } = (await post('maria', '/visitantes', { ...visita, fecha: '2027-05-01' })).body;
    expect((await post('porteria', `/visitantes/${id}/ingreso`)).status).toBe(409);
    expect((await api().delete(`/v1/visitantes/${id}`).set(await como('maria'))).status).toBe(204);
  });

  it('cada residente ve solo sus paquetes y visitas', async () => {
    const { id } = (await post('porteria', '/paquetes', { unidadId: U301, descripcion: 'Caja' })).body;
    expect((await get('maria', '/porteria')).body.paquetes).toEqual([]);
    expect((await get('pedro', '/porteria')).body.paquetes).toHaveLength(1);
    expect((await post('porteria', `/paquetes/${id}/entrega`, { entregadoA: 'Pedro' })).status).toBe(200);
    expect((await post('porteria', `/paquetes/${id}/entrega`, { entregadoA: 'Pedro' })).status).toBe(409);
  });

  it('borra los datos de visitantes a los 90 días (SEG-4)', async () => {
    const { Datos } = await import('../src/plataforma/datos');
    const { PorteriaRepo } = await import('../src/modules/porteria/porteria.repo');
    const datos = app.get(Datos);
    await datos.en({ copropiedadId: A }, (tx) =>
      tx.visitante.create({ data: { copropiedadId: A, unidadId: U302, nombre: 'Antiguo', fecha: new Date('2020-01-01'), autorizadoPor: U302 } }),
    );
    await app.get(PorteriaRepo).purgar();
    const nombres = (await get('porteria', '/porteria')).body.visitantes.map((v: { nombre: string }) => v.nombre);
    expect(nombres).toEqual(['Visitante']);
  });
});
