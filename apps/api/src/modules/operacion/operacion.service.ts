import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { diaColombia, type CrearReserva, type CrearZona, type Decidir, type Reserva, type Zona } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { SolicitudesService } from '../solicitudes';
import { OperacionRepo } from './operacion.repo';

@Injectable()
export class OperacionService {
  constructor(
    @Inject(OperacionRepo) private readonly repo: OperacionRepo,
    @Inject(SolicitudesService) private readonly solicitudes: SolicitudesService,
  ) {}

  async zonas(a: Peticion): Promise<Zona[]> {
    return (await this.repo.zonas(a)).map(({ id, nombre, descripcion }) => ({ id, nombre, descripcion }));
  }

  async crearZona(a: Peticion, z: CrearZona): Promise<Zona> {
    const { id, nombre, descripcion } = await this.repo.crearZona(a, z);
    return { id, nombre, descripcion };
  }

  async listar(a: Peticion): Promise<Reserva[]> {
    const solicitudes = await this.solicitudes.listar(a, 'reserva');
    const [filas, zonas] = await Promise.all([this.repo.porSolicitudes(a, solicitudes.map((s) => s.id)), this.repo.zonas(a)]);
    const hoy = diaColombia();
    return solicitudes.flatMap((s) => {
      const r = filas.find((f) => f.solicitudId === s.id);
      if (!r) return [];
      const viva = !r.cancelada && s.estado !== 'rechazado' && s.fecha >= hoy;
      return [
        {
          ...s,
          zona: zonas.find((z) => z.id === r.zonaId)?.nombre ?? '',
          desde: r.desde,
          hasta: r.hasta,
          cancelada: r.cancelada,
          puedeDecidir: s.puedeDecidir && !r.cancelada,
          puedeCancelar: viva && (s.mia || a.roles.includes('admin')),
        },
      ];
    });
  }

  async pedir(a: Peticion, p: CrearReserva) {
    if (p.fecha < diaColombia()) throw new ConflictException('La fecha ya pasó');
    const propia = (await this.solicitudes.unidadesPropias(a)).some((u) => u.unidadId === p.unidadId);
    if (!propia) throw new NotFoundException('Esa unidad no es tuya');
    const { id, zona } = await this.repo.apartar(a, p);
    try {
      const s = await this.solicitudes.crearReserva(a, p.unidadId, p.fecha, `${zona} de ${p.desde} a ${p.hasta}`);
      await this.repo.cambiar(a, id, { solicitudId: s.id });
      return (await this.una(a, s.id))!;
    } catch (e) {
      await this.repo.cambiar(a, id, { activa: false }); // no dejar la franja tomada por una solicitud que no existe
      throw e;
    }
  }

  private async una(a: Peticion, solicitudId: string) {
    return (await this.listar(a)).find((r) => r.id === solicitudId);
  }

  async decidir(a: Peticion, solicitudId: string, d: Decidir) {
    const [r] = await this.repo.porSolicitudes(a, [solicitudId]);
    if (!r) throw new NotFoundException('Reserva no encontrada');
    if (r.cancelada) throw new ConflictException('La reserva fue cancelada');
    await this.solicitudes.decidir(a, solicitudId, d, true);
    if (!d.aprueba) await this.repo.cambiar(a, r.id, { activa: false });
    return this.una(a, solicitudId);
  }

  async cancelar(a: Peticion, solicitudId: string) {
    const actual = await this.una(a, solicitudId);
    const [r] = await this.repo.porSolicitudes(a, [solicitudId]);
    if (!actual?.puedeCancelar || !r) throw new NotFoundException('No hay una reserva tuya para cancelar');
    await this.repo.cambiar(a, r.id, { activa: false, cancelada: true });
    return this.una(a, solicitudId);
  }
}
