import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Ajustes, CrearUnidad, CrearUsuario, MiCopropiedad, RetirarUsuario, Rol, Unidad, Usuario } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { Identidad } from '../identidad';
import { CopropiedadRepo } from './copropiedad.repo';

const VEN_TODO: Rol[] = ['admin', 'consejo', 'revisor', 'contador', 'porteria'];

const etiqueta = (u: { torre: string; apto: string }) => `Torre ${u.torre} · ${u.apto}`;

export interface Residencia {
  unidadId: string;
  unidad: string;
  tipo: 'propietario' | 'arrendatario';
  desde: Date;
  arrendatarioPaga: boolean;
  vota: boolean;
}

@Injectable()
export class CopropiedadService {
  constructor(
    @Inject(CopropiedadRepo) private readonly repo: CopropiedadRepo,
    @Inject(Identidad) private readonly identidad: Identidad,
  ) {}

  /** Unidades donde el usuario reside hoy en la copropiedad activa. */
  async residencias(a: Peticion): Promise<Residencia[]> {
    return (await this.repo.residencias(a)).map((r) => ({ unidadId: r.unidadId, unidad: etiqueta(r.unidad), tipo: r.tipo as Residencia['tipo'], desde: r.desde, arrendatarioPaga: r.unidad.arrendatarioPaga, vota: r.vota }));
  }

  /** Sin `ids`, todas las unidades de la copropiedad. */
  async fichas(a: Pick<Peticion, 'usuarioId' | 'copropiedadId'>, ids?: string[]) {
    return (await this.repo.porIds(a, ids)).map((u) => ({ id: u.id, unidad: etiqueta(u), arrendatarioPaga: u.arrendatarioPaga, coeficiente: Number(u.coeficiente) }));
  }

  async residentes(a: Peticion) {
    return (await this.repo.residentes(a)).map((r) => ({ usuarioId: r.usuarioId, tipo: r.tipo as Residencia['tipo'], torre: r.unidad.torre }));
  }

  /** Parámetros del reglamento de la copropiedad; lo que no esté configurado lo pone cada módulo. */
  async reglas(a: Peticion): Promise<Record<string, unknown>> {
    return ((await this.repo.reglas(a))?.reglas ?? {}) as Record<string, unknown>;
  }

  async usuarios(a: Peticion): Promise<Usuario[]> {
    const [miembros, residentes] = await Promise.all([this.identidad.miembros(a.copropiedadId), this.repo.residentes(a)]);
    const vistos = new Map<string, Usuario>();
    for (const m of miembros)
      vistos.set(`${m.usuarioId}/${m.rol}`, {
        ...m,
        unidades: residentes.filter((r) => r.usuarioId === m.usuarioId && r.tipo === m.rol).map((r) => ({ unidad: etiqueta(r.unidad), vota: r.vota })),
      });
    return [...vistos.values()];
  }

  async crearUsuario(a: Peticion, u: CrearUsuario) {
    if (u.unidadId && !(await this.repo.porIds(a, [u.unidadId])).length) throw new NotFoundException('Unidad no encontrada');
    const { id: usuarioId, ...cuenta } = await this.identidad.alta(a, u);
    if (u.unidadId && !(await this.repo.agregarResidente(a, { usuarioId, unidadId: u.unidadId, tipo: u.rol, vota: u.rol === 'propietario' && u.vota })))
      throw new ConflictException('Esa persona ya está registrada en la unidad');
    return { usuarioId, ...cuenta };
  }

  async retirarUsuario(a: Peticion, { usuarioId, rol }: RetirarUsuario) {
    if (!(await this.identidad.baja(a, usuarioId, rol))) throw new NotFoundException('Esa persona no tiene ese rol');
    if (rol === 'propietario' || rol === 'arrendatario') await this.repo.retirarResidente(a, usuarioId, rol);
  }

  async ajustes(a: Peticion): Promise<Ajustes> {
    const c = await this.repo.ajustes(a);
    const r = (c.reglas ?? {}) as Record<string, number>;
    return {
      nombre: c.nombre,
      color: c.color,
      quorumMinimo: Math.round((r.quorumMinimo ?? 0.5) * 100),
      calificada: Math.round((r.calificada ?? 0.7) * 100),
      maxPoderes: r.maxPoderes ?? 2,
      diasConvocatoria: r.diasConvocatoria ?? 15,
    };
  }

  async guardarAjustes(a: Peticion, { nombre, color, quorumMinimo, calificada, maxPoderes, diasConvocatoria }: Ajustes) {
    const reglas = { ...(await this.reglas(a)), quorumMinimo: quorumMinimo / 100, calificada: calificada / 100, maxPoderes, diasConvocatoria };
    await this.repo.guardarAjustes(a, { nombre, color, reglas });
    return this.ajustes(a);
  }

  async permitirPagoArrendatario(a: Peticion, unidadId: string, permite: boolean) {
    const propia = (await this.residencias(a)).some((r) => r.unidadId === unidadId && r.tipo === 'propietario');
    if (!propia) throw new NotFoundException('Esa unidad no es tuya');
    await this.repo.permitirPagoArrendatario(a, unidadId, permite);
    return { permite };
  }

  async etiquetas(a: Peticion, ids: string[]): Promise<Map<string, string>> {
    return new Map((await this.repo.porIds(a, ids)).map((u) => [u.id, etiqueta(u)]));
  }

  async nombre(copropiedadId: string): Promise<string> {
    return (await this.repo.copropiedad('', copropiedadId))?.nombre ?? '';
  }

  async mias(usuarioId: string): Promise<MiCopropiedad[]> {
    const roles = new Map<string, Rol[]>();
    for (const m of await this.identidad.membresiasVigentes(usuarioId)) roles.set(m.copropiedadId, [...(roles.get(m.copropiedadId) ?? []), m.rol]);
    const lista: MiCopropiedad[] = [];
    for (const [id, r] of roles) {
      const c = await this.repo.copropiedad(usuarioId, id);
      if (c) lista.push({ ...c, roles: r });
    }
    return lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  async unidades(a: Peticion): Promise<(Omit<Unidad, 'coeficiente'> & { coeficiente?: number })[]> {
    const filas = await this.repo.unidades(a, a.roles.some((r) => VEN_TODO.includes(r)) ? undefined : a.usuarioId);
    // La portería solo necesita saber qué unidad es.
    const soloPorteria = a.roles.every((r) => r === 'porteria');
    return filas.map(({ id, torre, apto, coeficiente }) => ({ id, torre, apto, ...(soloPorteria ? {} : { coeficiente: Number(coeficiente) }) }));
  }

  async crear(a: Peticion, datos: CrearUnidad): Promise<Unidad> {
    try {
      const u = await this.repo.crear(a, datos);
      return { id: u.id, torre: u.torre, apto: u.apto, coeficiente: Number(u.coeficiente) };
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Esa unidad ya existe');
      throw e;
    }
  }
}
