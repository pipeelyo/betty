import { diaColombia, type Comunicado, type CrearComunicado } from '@betty/contracts';
import { destinatarios } from '../domain/segmento';
import type { Buzon, Quien, Residentes } from './puertos';

export class SinDestinatarios extends Error {}

const VEN_TODO = ['admin', 'consejo', 'revisor', 'contador'];

export class Comunicados {
  constructor(
    private readonly buzon: Buzon,
    private readonly residentes: Residentes,
  ) {}

  // shortcut: solo se publica en la app; el correo entra como otro canal de `envio` cuando haya proveedor.
  async publicar(q: Quien, c: CrearComunicado) {
    const usuarios = destinatarios(await this.residentes.actuales(q), c.segmento, c.torre);
    if (!usuarios.length) throw new SinDestinatarios('Ese grupo no tiene a nadie registrado');
    await this.buzon.publicar(q, c, usuarios);
    return { destinatarios: usuarios.length };
  }

  async listar(q: Quien): Promise<Comunicado[]> {
    const todo = q.roles.some((r) => VEN_TODO.includes(r));
    // Portería no reside: ve lo dirigido a todos.
    const filas = await this.buzon.listar(q, todo ? undefined : { usuarioId: q.usuarioId, generales: q.roles.includes('porteria') });
    return filas.map(({ creado, torre, destinatarios, ...f }) => ({
      ...f,
      ...(torre ? { torre } : {}),
      fecha: diaColombia(creado),
      ...(q.roles.includes('admin') ? { destinatarios } : {}),
    }));
  }
}
