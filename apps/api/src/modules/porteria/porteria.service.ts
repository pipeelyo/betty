import { ConflictException, Inject, Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { diaColombia, type CrearPaquete, type CrearVisitante, type Porteria } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { CopropiedadService } from '../copropiedad';
import { PorteriaRepo } from './porteria.repo';

const TURNO = ['admin', 'porteria'];
const hora = (d: Date) => d.toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' });

@Injectable()
export class PorteriaService implements OnModuleInit, OnModuleDestroy {
  private reloj?: NodeJS.Timeout;

  constructor(
    @Inject(PorteriaRepo) private readonly repo: PorteriaRepo,
    @Inject(CopropiedadService) private readonly copropiedad: CopropiedadService,
  ) {}

  // shortcut: el borrado corre al arrancar y una vez al día; en un despliegue sin proceso fijo, llamarlo desde un cron.
  async onModuleInit() {
    await this.repo.purgar();
    this.reloj = setInterval(() => this.repo.purgar().catch((e) => console.error(e)), 86_400_000).unref();
  }

  onModuleDestroy() {
    clearInterval(this.reloj);
  }

  private async propias(a: Peticion) {
    return (await this.copropiedad.residencias(a)).map((r) => r.unidadId);
  }

  async listar(a: Peticion): Promise<Porteria> {
    const todo = a.roles.some((r) => TURNO.includes(r));
    const { visitantes, paquetes } = await this.repo.listar(a, todo ? undefined : await this.propias(a));
    const nombres = await this.copropiedad.etiquetas(a, [...visitantes, ...paquetes].map((x) => x.unidadId));
    return {
      visitantes: visitantes.map((v) => ({
        id: v.id,
        unidad: nombres.get(v.unidadId) ?? '',
        nombre: v.nombre,
        ...(v.placa ? { placa: v.placa } : {}),
        fecha: v.fecha.toISOString().slice(0, 10),
        ...(v.ingreso ? { ingreso: hora(v.ingreso) } : {}),
        ...(v.salida ? { salida: hora(v.salida) } : {}),
      })),
      paquetes: paquetes.map((p) => ({
        id: p.id,
        unidad: nombres.get(p.unidadId) ?? '',
        descripcion: p.descripcion,
        recibido: hora(p.recibido),
        ...(p.entregado ? { entregado: hora(p.entregado), entregadoA: p.entregadoA! } : {}),
      })),
    };
  }

  private async existe(a: Peticion, unidadId: string) {
    if (!(await this.copropiedad.fichas(a, [unidadId])).length) throw new NotFoundException('Unidad no encontrada');
  }

  /** El residente preautoriza; la portería registra a quien llega sin anuncio, que entra de una vez. */
  async visitante(a: Peticion, v: CrearVisitante) {
    const enTurno = a.roles.includes('porteria');
    if (!enTurno && !(await this.propias(a)).includes(v.unidadId)) throw new NotFoundException('Esa unidad no es tuya');
    await this.existe(a, v.unidadId);
    if (!enTurno && v.fecha < diaColombia()) throw new ConflictException('La fecha ya pasó');
    const { id } = await this.repo.crearVisitante(a, enTurno ? { ...v, fecha: diaColombia() } : v, enTurno ? new Date() : null);
    return { id };
  }

  async paso(a: Peticion, id: string, paso: 'ingreso' | 'salida') {
    if (!(await this.repo.paso(a, id, paso, diaColombia()))) throw new ConflictException(`No se puede registrar la ${paso === 'ingreso' ? 'entrada' : 'salida'}`);
    return this.listar(a);
  }

  async retirar(a: Peticion, id: string) {
    if (!(await this.repo.borrarVisitante(a, id, await this.propias(a)))) throw new NotFoundException('No hay una autorización tuya sin usar');
  }

  async paquete(a: Peticion, p: CrearPaquete) {
    await this.existe(a, p.unidadId);
    return { id: (await this.repo.crearPaquete(a, p)).id };
  }

  async entregar(a: Peticion, id: string, entregadoA: string) {
    if (!(await this.repo.entregar(a, id, entregadoA))) throw new ConflictException('El paquete ya fue entregado');
    return this.listar(a);
  }
}
