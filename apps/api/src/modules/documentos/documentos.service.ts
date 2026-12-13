import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { diaColombia, type Certificado, type Decidir, type PedirCertificado, type TipoCertificado, type Verificacion } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { CopropiedadService } from '../copropiedad';
import { Cartera } from '../finanzas';
import { Identidad } from '../identidad';
import { SolicitudesService } from '../solicitudes';
import { DocumentosRepo } from './documentos.repo';

const tipoDe = (t: string) => t.replace('certificado_', '') as TipoCertificado;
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

  async listar(a: Peticion): Promise<Certificado[]> {
    const solicitudes = await this.solicitudes.listar(a, 'certificado');
    const docs = await this.repo.porSolicitudes(a, solicitudes.map((s) => s.id));
    return solicitudes.map((s) => {
      const d = docs.find((d) => d.solicitudId === s.id);
      return d ? { ...s, codigo: d.codigo, emitido: diaColombia(d.emitido), nombre: d.nombre, saldo: d.saldo === null ? undefined : Number(d.saldo) } : s;
    });
  }

  async pedir(a: Peticion, p: PedirCertificado) {
    const propia = (await this.copropiedad.residencias(a)).some((r) => r.unidadId === p.unidadId);
    if (!propia) throw new NotFoundException('Esa unidad no es tuya');
    await this.exigirPazYSalvo(a, p.tipo, p.unidadId);
    return this.solicitudes.crearCertificado(a, p.unidadId, p.tipo);
  }

  /** Aprueba (o rechaza) y emite. El saldo se vuelve a revisar al emitir. */
  async decidir(a: Peticion, solicitudId: string, d: Decidir): Promise<Certificado> {
    const s = await this.solicitudes.ficha(a, solicitudId);
    if (!s || !s.tipo.startsWith('certificado_')) throw new NotFoundException('Certificado no encontrado');
    const tipo = tipoDe(s.tipo);
    if (d.aprueba) await this.exigirPazYSalvo(a, tipo, s.unidadId);
    // Si ya quedó aprobado pero la emisión falló, se reintenta solo la emisión.
    if (!(s.estado === 'aprobado' && d.aprueba)) await this.solicitudes.decidir(a, solicitudId, d, true);
    if (d.aprueba) {
      const nombre = (await this.identidad.perfil(s.solicitanteId))?.nombre ?? '';
      const saldo = tipo === 'residencia' ? null : await this.cartera.saldoDe(a, s.unidadId);
      await this.repo.emitir(a, { unidadId: s.unidadId, solicitudId, tipo, nombre, saldo });
    }
    return (await this.listar(a)).find((c) => c.id === solicitudId)!;
  }

  async verificar(codigo: string): Promise<Verificacion> {
    const d = await this.repo.verificar(codigo);
    if (!d) throw new NotFoundException('No existe un certificado con ese código');
    const ctx = { usuarioId: '', copropiedadId: d.copropiedad_id };
    const [ficha] = await this.copropiedad.fichas(ctx, [d.unidad_id]);
    const nombre = await this.copropiedad.nombre(d.copropiedad_id);
    return { tipo: d.tipo, copropiedad: nombre, unidad: ficha?.unidad ?? '', emitido: diaColombia(d.emitido) };
  }

  private async exigirPazYSalvo(a: Peticion, tipo: TipoCertificado, unidadId: string) {
    if (tipo === 'paz_y_salvo' && (await this.cartera.saldoDe(a, unidadId)) > 0) throw new ConflictException(CON_SALDO);
  }
}
