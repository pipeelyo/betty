import { Inject, Injectable } from '@nestjs/common';
import type { CrearPermiso, EstadoSolicitud, Solicitud } from '@betty/contracts';
import { randomBytes } from 'node:crypto';
import type { Peticion } from '../../plataforma/acceso';
import { Datos, Tx } from '../../plataforma/datos';
import type { Paso } from './domain/estados';

const incluir = { decisiones: true } as const;

@Injectable()
export class SolicitudesRepo {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  listar(a: Peticion, where: object) {
    // shortcut: sin paginación; agregarla cuando una copropiedad pase de 200 solicitudes visibles
    return this.datos.en(a, (tx) => tx.solicitud.findMany({ where, include: incluir, orderBy: { creado: 'desc' }, take: 200 }));
  }

  una(a: Peticion, id: string) {
    return this.datos.en(a, (tx) => tx.solicitud.findUnique({ where: { id }, include: incluir }));
  }

  crear(a: Peticion, p: Omit<CrearPermiso, 'tipo'> & { tipo: Solicitud['tipo'] }, requierePropietario: boolean, estado: EstadoSolicitud) {
    return this.datos.en(a, async (tx) => {
      const s = await tx.solicitud.create({
        data: {
          ...p,
          fecha: new Date(p.fecha),
          copropiedadId: a.copropiedadId,
          solicitanteId: a.usuarioId,
          requierePropietario,
          estado,
          radicado: `P-${randomBytes(4).toString('hex').toUpperCase()}`,
        },
        include: incluir,
      });
      await this.evento(tx, a, 'SolicitudCreada', s.id);
      return s;
    });
  }

  /** Cambia el estado solo si sigue en `desde`: dos decisiones simultáneas no se pisan. */
  decidir(a: Peticion, id: string, desde: EstadoSolicitud, hacia: EstadoSolicitud, paso: Paso, aprueba: boolean, motivo?: string) {
    return this.datos.en(a, async (tx) => {
      const { count } = await tx.solicitud.updateMany({ where: { id, estado: desde }, data: { estado: hacia } });
      if (!count) return false;
      await tx.decision.create({ data: { copropiedadId: a.copropiedadId, solicitudId: id, decisorId: a.usuarioId, paso, aprueba, motivo } });
      await this.datos.auditar(tx, a, aprueba ? 'solicitud_aprobada' : 'solicitud_rechazada', id);
      if (hacia === 'aprobado' || hacia === 'rechazado') await this.evento(tx, a, hacia === 'aprobado' ? 'SolicitudAprobada' : 'SolicitudRechazada', id);
      return true;
    });
  }

  private evento(tx: Tx, a: Peticion, tipo: string, solicitudId: string) {
    return this.datos.publicar(tx, a, 'solicitudes', tipo, { solicitudId });
  }
}
