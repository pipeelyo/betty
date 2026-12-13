import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { CrearUnidad, MiCopropiedad, Rol, Unidad } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { Identidad } from '../identidad';
import { CopropiedadRepo } from './copropiedad.repo';

const VEN_TODO: Rol[] = ['admin', 'consejo', 'revisor', 'contador', 'porteria'];

@Injectable()
export class CopropiedadService {
  constructor(
    @Inject(CopropiedadRepo) private readonly repo: CopropiedadRepo,
    @Inject(Identidad) private readonly identidad: Identidad,
  ) {}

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
