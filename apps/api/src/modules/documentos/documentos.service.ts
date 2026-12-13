import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { diaColombia, type Certificado, type CrearPlantilla, type Decidir, type PedirCertificado, type Plantilla, type TipoCertificado, type Verificacion } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { CopropiedadService } from '../copropiedad';
import { Cartera } from '../finanzas';
import { Identidad } from '../identidad';
import { SolicitudesService } from '../solicitudes';
import { DocumentosRepo } from './documentos.repo';
import { rellenar } from './plantilla';

const tipoDe = (t: string) => t.replace('certificado_', '') as TipoCertificado | 'plantilla';
const CON_SALDO = 'La unidad tiene saldo pendiente: no se puede emitir paz y salvo';

@Injectable()
export class DocumentosService {
  constructor(
    @Inject(DocumentosRepo) private readonly repo: DocumentosRepo,
    @Inject(SolicitudesService) private readonly solicitudes: SolicitudesService,
    @Inject(Cartera) private readonly cartera: Cartera,
    @Inject(CopropiedadService) private readonly copropiedad: CopropiedadService,
    @Inject(Identidad) private readonly identidad: Identidad,
  ) {}

  async plantillas(a: Peticion): Promise<Plantilla[]> {
    return (await this.repo.plantillas(a)).filter((p) => p.activa).map(({ id, nombre, cuerpo }) => ({ id, nombre, cuerpo }));
  }

  async crearPlantilla(a: Peticion, p: CrearPlantilla): Promise<Plantilla> {
    const { id, nombre, cuerpo } = await this.repo.crearPlantilla(a, p);
    return { id, nombre, cuerpo };
  }

  async cambiarPlantilla(a: Peticion, id: string, data: Partial<CrearPlantilla> & { activa?: boolean }) {
    if (!(await this.repo.cambiarPlantilla(a, id, data))) throw new NotFoundException('Plantilla no encontrada');
  }

  async listar(a: Peticion): Promise<Certificado[]> {
    const solicitudes = await this.solicitudes.listar(a, 'certificado');
    const ids = solicitudes.map((s) => s.id);
    const [docs, pedidos, plantillas] = await Promise.all([this.repo.porSolicitudes(a, ids), this.repo.pedidos(a, ids), this.repo.plantillas(a)]);
    return solicitudes.map((s) => {
      const d = docs.find((d) => d.solicitudId === s.id);
      const pedida = pedidos.find((p) => p.solicitudId === s.id);
      const titulo = d?.titulo ?? plantillas.find((p) => p.id === pedida?.plantillaId)?.nombre;
      return {
        ...s,
        ...(titulo ? { titulo } : {}),
        ...(d ? { codigo: d.codigo, emitido: diaColombia(d.emitido), nombre: d.nombre, saldo: d.saldo === null ? undefined : Number(d.saldo), cuerpo: d.cuerpo ?? undefined } : {}),
      };
    });
  }

  async pedir(a: Peticion, p: PedirCertificado) {
    const propia = (await this.copropiedad.residencias(a)).some((r) => r.unidadId === p.unidadId);
    if (!propia) throw new NotFoundException('Esa unidad no es tuya');
    if (p.tipo) {
      await this.exigirPazYSalvo(a, p.tipo, p.unidadId);
      return this.solicitudes.crearCertificado(a, p.unidadId, p.tipo);
    }
    const plantilla = (await this.plantillas(a)).find((x) => x.id === p.plantillaId);
    if (!plantilla) throw new NotFoundException('Ese certificado ya no está disponible');
    const s = await this.solicitudes.crearCertificado(a, p.unidadId, 'plantilla');
    // shortcut: no es atómico; si falla, la solicitud queda sin plantilla y solo se puede rechazar.
    await this.repo.anotarPedido(a, s.id, plantilla.id);
    return s;
  }

  /** Aprueba (o rechaza) y emite. El saldo se vuelve a revisar al emitir. */
  async decidir(a: Peticion, solicitudId: string, d: Decidir): Promise<Certificado> {
    const s = await this.solicitudes.ficha(a, solicitudId);
    if (!s || !s.tipo.startsWith('certificado_')) throw new NotFoundException('Certificado no encontrado');
    const tipo = tipoDe(s.tipo);
    if (d.aprueba && tipo !== 'plantilla') await this.exigirPazYSalvo(a, tipo, s.unidadId);
    // La plantilla se busca antes de decidir: si falta, la solicitud no queda aprobada y sin documento.
    const plantilla = d.aprueba && tipo === 'plantilla' ? await this.plantillaPedida(a, solicitudId) : undefined;
    // Si ya quedó aprobado pero la emisión falló, se reintenta solo la emisión.
    if (!(s.estado === 'aprobado' && d.aprueba)) await this.solicitudes.decidir(a, solicitudId, d, true);
    if (d.aprueba) {
      const nombre = (await this.identidad.perfil(s.solicitanteId))?.nombre ?? '';
      const saldo = tipo === 'residencia' || tipo === 'plantilla' ? null : await this.cartera.saldoDe(a, s.unidadId);
      await this.repo.emitir(a, { unidadId: s.unidadId, solicitudId, tipo, nombre, saldo, ...(plantilla ? await this.redactar(a, plantilla, nombre, s.unidadId) : {}) });
    }
    return (await this.listar(a)).find((c) => c.id === solicitudId)!;
  }

  private async plantillaPedida(a: Peticion, solicitudId: string) {
    const [[pedido], plantillas] = await Promise.all([this.repo.pedidos(a, [solicitudId]), this.repo.plantillas(a)]);
    const plantilla = plantillas.find((p) => p.id === pedido?.plantillaId);
    if (!plantilla) throw new ConflictException('La solicitud no tiene plantilla; recházala y pide que la hagan de nuevo');
    return plantilla;
  }

  private async redactar(a: Peticion, plantilla: { nombre: string; cuerpo: string }, nombre: string, unidadId: string) {
    const [ficha] = await this.copropiedad.fichas(a, [unidadId]);
    const datos = {
      nombre,
      unidad: ficha?.unidad ?? '',
      copropiedad: await this.copropiedad.nombre(a.copropiedadId),
      fecha: new Date().toLocaleDateString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long' }),
    };
    return { titulo: plantilla.nombre, cuerpo: rellenar(plantilla.cuerpo, datos) };
  }

  async verificar(codigo: string): Promise<Verificacion> {
    const d = await this.repo.verificar(codigo);
    if (!d) throw new NotFoundException('No existe un certificado con ese código');
    const ctx = { usuarioId: '', copropiedadId: d.copropiedad_id };
    const [ficha] = await this.copropiedad.fichas(ctx, [d.unidad_id]);
    const nombre = await this.copropiedad.nombre(d.copropiedad_id);
    return { tipo: d.tipo, ...(d.titulo ? { titulo: d.titulo } : {}), copropiedad: nombre, unidad: ficha?.unidad ?? '', emitido: diaColombia(d.emitido) };
  }

  private async exigirPazYSalvo(a: Peticion, tipo: TipoCertificado, unidadId: string) {
    if (tipo === 'paz_y_salvo' && (await this.cartera.saldoDe(a, unidadId)) > 0) throw new ConflictException(CON_SALDO);
  }
}
