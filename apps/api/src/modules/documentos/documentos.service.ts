import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CAMPOS_PLANTILLA, diaColombia, type Campo, type Certificado, type CrearCampo, type CrearPlantilla, type Decidir, type PedirCertificado, type Plantilla, type TipoCertificado, type Verificacion } from '@betty/contracts';
import type { Peticion } from '../../plataforma/acceso';
import { CopropiedadService } from '../copropiedad';
import { Cartera } from '../finanzas';
import { Identidad } from '../identidad';
import { SolicitudesService } from '../solicitudes';
import { DocumentosRepo } from './documentos.repo';
import { claveDe, rellenar, usa } from './plantilla';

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

  async campos(a: Peticion): Promise<Campo[]> {
    return (await this.repo.campos(a)).map(({ clave, etiqueta, valor }) => ({ clave, etiqueta, ...(valor ? { valor } : {}) }));
  }

  async guardarCampo(a: Peticion, c: CrearCampo): Promise<Campo> {
    const clave = claveDe(c.etiqueta);
    if (!clave) throw new BadRequestException('El nombre del campo necesita letras o números');
    if ((CAMPOS_PLANTILLA as readonly string[]).includes(clave)) throw new ConflictException(`{{${clave}}} ya existe y se llena solo`);
    await this.repo.guardarCampo(a, { clave, etiqueta: c.etiqueta, valor: c.valor || null });
    return { clave, etiqueta: c.etiqueta, ...(c.valor ? { valor: c.valor } : {}) };
  }

  async quitarCampo(a: Peticion, clave: string) {
    if (!(await this.repo.quitarCampo(a, clave))) throw new NotFoundException('Campo no encontrado');
  }

  async plantillas(a: Peticion): Promise<Plantilla[]> {
    const [filas, campos] = await Promise.all([this.repo.plantillas(a), this.campos(a)]);
    return filas.filter((p) => p.activa).map(({ id, nombre, cuerpo }) => ({ id, nombre, cuerpo, pide: campos.filter((c) => !c.valor && usa(cuerpo, c.clave)) }));
  }

  async crearPlantilla(a: Peticion, p: CrearPlantilla): Promise<Plantilla> {
    const { id } = await this.repo.crearPlantilla(a, p);
    return (await this.plantillas(a)).find((x) => x.id === id)!;
  }

  async cambiarPlantilla(a: Peticion, id: string, data: Partial<CrearPlantilla> & { activa?: boolean }) {
    if (!(await this.repo.cambiarPlantilla(a, id, data))) throw new NotFoundException('Plantilla no encontrada');
  }

  async listar(a: Peticion): Promise<Certificado[]> {
    const solicitudes = await this.solicitudes.listar(a, 'certificado');
    const ids = solicitudes.map((s) => s.id);
    const [docs, pedidos, plantillas, campos] = await Promise.all([this.repo.porSolicitudes(a, ids), this.repo.pedidos(a, ids), this.repo.plantillas(a), this.repo.campos(a)]);
    return solicitudes.map((s) => {
      const d = docs.find((d) => d.solicitudId === s.id);
      const pedida = pedidos.find((p) => p.solicitudId === s.id);
      const titulo = d?.titulo ?? plantillas.find((p) => p.id === pedida?.plantillaId)?.nombre;
      return {
        ...s,
        ...(titulo ? { titulo } : {}),
        // Lo que escribió el residente: la administración lo revisa antes de aprobar.
        ...(pedida && Object.keys(pedida.datos as object).length
          ? { datos: Object.entries(pedida.datos as Record<string, string>).map(([clave, valor]) => ({ etiqueta: campos.find((c) => c.clave === clave)?.etiqueta ?? clave, valor })) }
          : {}),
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
    const datos: Record<string, string> = {};
    for (const c of plantilla.pide) {
      const valor = p.datos?.[c.clave];
      if (!valor) throw new BadRequestException(`Falta: ${c.etiqueta}`);
      datos[c.clave] = valor;
    }
    const s = await this.solicitudes.crearCertificado(a, p.unidadId, 'plantilla');
    // shortcut: no es atómico; si falla, la solicitud queda sin plantilla y solo se puede rechazar.
    await this.repo.anotarPedido(a, s.id, plantilla.id, datos);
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
    // La plantilla pudo cambiar después de pedirla: no se emite con campos sin llenar.
    const datos = pedido.datos as Record<string, string>;
    const falta = (await this.campos(a)).find((c) => !c.valor && !datos[c.clave] && usa(plantilla.cuerpo, c.clave));
    if (falta) throw new ConflictException(`A la solicitud le falta «${falta.etiqueta}»; recházala y pide que la hagan de nuevo`);
    return { ...plantilla, datos };
  }

  private async redactar(a: Peticion, plantilla: { nombre: string; cuerpo: string; datos: Record<string, string> }, nombre: string, unidadId: string) {
    const [ficha] = await this.copropiedad.fichas(a, [unidadId]);
    const fijos = Object.fromEntries((await this.campos(a)).flatMap((c) => (c.valor ? [[c.clave, c.valor]] : [])));
    const datos = {
      ...plantilla.datos,
      ...fijos,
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
