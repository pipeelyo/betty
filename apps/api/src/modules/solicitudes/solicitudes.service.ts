import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { diaColombia, TIPOS_PERMISO, type CrearPermiso, type Decidir, type EstadoSolicitud, type Solicitud, type TipoCertificado, type UnidadPropia } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { CopropiedadService, Residencia } from '../copropiedad';
import { inicial, quienDecide, siguiente } from './domain/estados';
import { SolicitudesRepo } from './solicitudes.repo';

type Nueva = Omit<CrearPermiso, 'tipo'> & { tipo: Solicitud['tipo'] };
type Fila = NonNullable<Awaited<ReturnType<SolicitudesRepo['una']>>>;

export type Clase = 'permiso' | 'certificado' | 'reserva';
// Matriz de permisos del documento: quién ve todo lo de cada clase.
const VEN_TODO: Record<Clase, string[]> = { permiso: ['admin', 'consejo'], certificado: ['admin', 'revisor'], reserva: ['admin'] };
const TIPOS: Record<Clase, object> = { permiso: { in: [...TIPOS_PERMISO] }, certificado: { startsWith: 'certificado_' }, reserva: { equals: 'reserva' } };

@Injectable()
export class SolicitudesService {
  constructor(
    @Inject(SolicitudesRepo) private readonly repo: SolicitudesRepo,
    @Inject(CopropiedadService) private readonly copropiedad: CopropiedadService,
  ) {}

  async unidadesPropias(a: Peticion): Promise<UnidadPropia[]> {
    return (await this.copropiedad.residencias(a)).map(({ unidadId, unidad, tipo }) => ({ unidadId, unidad, tipo }));
  }

  async listar(a: Peticion, clase: Clase = 'permiso'): Promise<Solicitud[]> {
    const res = await this.copropiedad.residencias(a);
    const todo = a.roles.some((r) => VEN_TODO[clase].includes(r));
    const porteria = a.roles.includes('porteria');
    const visibles = todo
      ? {}
      : {
          OR: [
            { solicitanteId: a.usuarioId },
            // El propietario ve lo de su arrendatario, desde que es propietario.
            ...res.filter((r) => r.tipo === 'propietario').map((r) => ({ unidadId: r.unidadId, requierePropietario: true, creado: { gte: r.desde } })),
            ...(porteria && clase === 'permiso' ? [{ tipo: 'mudanza', estado: 'aprobado' }] : []),
            ...(porteria && clase === 'reserva' ? [{ estado: 'aprobado' }] : []),
          ],
        };
    return this.presentar(a, await this.repo.listar(a, { AND: [{ tipo: TIPOS[clase] }, visibles] }), res);
  }

  crear(a: Peticion, p: CrearPermiso): Promise<Solicitud> {
    return this.registrar(a, p);
  }

  /** Contrato para documentos. */
  crearCertificado(a: Peticion, unidadId: string, tipo: TipoCertificado | 'plantilla'): Promise<Solicitud> {
    return this.registrar(a, { unidadId, tipo: `certificado_${tipo}`, fecha: diaColombia(), descripcion: '' });
  }

  /** Contrato para operacion: la reserva la decide la administración, sin paso del propietario. */
  crearReserva(a: Peticion, unidadId: string, fecha: string, descripcion: string): Promise<Solicitud> {
    return this.registrar(a, { unidadId, tipo: 'reserva', fecha, descripcion }, false);
  }

  private async registrar(a: Peticion, p: Nueva, pideAlPropietario = true): Promise<Solicitud> {
    const res = await this.copropiedad.residencias(a);
    const suyas = res.filter((r) => r.unidadId === p.unidadId);
    if (!suyas.length) throw new NotFoundException('Esa unidad no es tuya');
    const requiere = pideAlPropietario && !suyas.some((r) => r.tipo === 'propietario');
    const fila = await this.repo.crear(a, p, requiere, inicial(requiere));
    return (await this.presentar(a, [fila], res))[0];
  }

  /** La solicitud con su unidad, para documentos. */
  async ficha(a: Peticion, id: string) {
    const s = await this.repo.una(a, id);
    return s && { id: s.id, unidadId: s.unidadId, solicitanteId: s.solicitanteId, tipo: s.tipo, estado: s.estado as EstadoSolicitud };
  }

  async decidir(a: Peticion, id: string, d: Decidir, desdeSuModulo = false): Promise<Solicitud> {
    const res = await this.copropiedad.residencias(a);
    const s = await this.repo.una(a, id);
    // Lo ajeno se responde igual que lo inexistente.
    if (!s || !(a.roles.includes('admin') || esSuUnidad(s, res))) throw new NotFoundException('Solicitud no encontrada');
    const estado = s.estado as EstadoSolicitud;
    const paso = quienDecide(estado);
    if (!paso) throw new ConflictException('La solicitud ya fue decidida');
    // Aprobar un certificado lo emite, y decidir una reserva libera o confirma la franja: entran por su módulo.
    if (paso === 'admin' && !desdeSuModulo && s.tipo.startsWith('certificado_')) throw new ConflictException('Se decide en Certificados');
    if (!desdeSuModulo && s.tipo === 'reserva') throw new ConflictException('Se decide en Reservas');
    if (!puede(a, s, res)) throw new ForbiddenException(paso === 'admin' ? 'Decide la administración' : 'Decide el propietario de la unidad');
    if (!(await this.repo.decidir(a, id, estado, siguiente(estado, d.aprueba), paso, d.aprueba, d.motivo)))
      throw new ConflictException('Alguien la decidió primero');
    return (await this.presentar(a, [(await this.repo.una(a, id))!], res))[0];
  }

  private async presentar(a: Peticion, filas: Fila[], res: Residencia[]): Promise<Solicitud[]> {
    const nombres = await this.copropiedad.etiquetas(a, filas.map((f) => f.unidadId));
    // La portería, sobre lo ajeno, solo necesita qué unidad y qué día.
    const soloPorteria = a.roles.every((r) => r === 'porteria');
    return filas.map((s) => {
      const no = s.decisiones.find((d) => !d.aprueba);
      return {
        id: s.id,
        radicado: s.radicado,
        tipo: s.tipo as Solicitud['tipo'],
        estado: s.estado as EstadoSolicitud,
        fecha: s.fecha.toISOString().slice(0, 10),
        ...(soloPorteria ? {} : { descripcion: s.descripcion }),
        unidad: nombres.get(s.unidadId) ?? '',
        mia: s.solicitanteId === a.usuarioId,
        puedeDecidir: puede(a, s, res),
        ...(no ? { rechazo: { paso: no.paso as 'propietario' | 'admin', motivo: no.motivo! } } : {}),
      };
    });
  }
}

const esSuUnidad = (s: Fila, res: Residencia[]) =>
  res.some((r) => r.tipo === 'propietario' && r.unidadId === s.unidadId && s.requierePropietario && s.creado >= r.desde);

function puede(a: Peticion, s: Fila, res: Residencia[]): boolean {
  const paso = quienDecide(s.estado as EstadoSolicitud);
  return paso === 'admin' ? a.roles.includes('admin') : paso === 'propietario' && esSuUnidad(s, res);
}
