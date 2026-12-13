import { diaColombia, type Asamblea, type AsambleaDetalle, type CrearAsamblea, type CrearVotacion, type OtorgarPoder, type Votar } from '@betty/contracts';
import { exigirAnticipacion, puedeVotar, quorum, ReglaIncumplida, reglas, resultado, siguiente, sumar, type Accion } from '../domain/asamblea';
import type { Actas, Expediente, Quien, Registro } from './puertos';

export class NoEncontrada extends Error {}

const VEN_TODO = ['admin', 'consejo', 'revisor', 'contador'];

const resumen = ({ id, tipo, titulo, fecha, lugar, estado }: Asamblea): Asamblea => ({ id, tipo, titulo, fecha, lugar, estado });

export class Asambleas {
  constructor(
    private readonly actas: Actas,
    private readonly registro: Registro,
  ) {}

  /** Administración ve los borradores; el arrendatario solo las asambleas donde tiene un poder. */
  private visible(q: Quien, estado: string, apoderados: string[]) {
    if (q.roles.includes('admin')) return true;
    if (estado === 'borrador') return false;
    return q.roles.some((r) => VEN_TODO.includes(r) || r === 'propietario') || apoderados.includes(q.usuarioId);
  }

  async listar(q: Quien): Promise<Asamblea[]> {
    return (await this.actas.listar(q)).filter((a) => this.visible(q, a.estado, a.apoderados)).map(resumen);
  }

  private async expediente(q: Quien, id: string): Promise<Expediente> {
    const e = await this.actas.expediente(q, id);
    if (!e || !this.visible(q, e.asamblea.estado, e.poderes.map((p) => p.apoderadoId))) throw new NoEncontrada('Asamblea no encontrada');
    return e;
  }

  /** Unidades de la copropiedad con quién puede actuar por cada una. */
  private async voces(q: Quien, e: Expediente) {
    const [unidades, residencias] = await Promise.all([this.registro.unidades(q), this.registro.residencias(q)]);
    return unidades.map((u) => ({
      ...u,
      unidadId: u.id,
      propietario: residencias.some((r) => r.unidadId === u.id && r.tipo === 'propietario' && r.vota),
      mia: residencias.some((r) => r.unidadId === u.id),
      poder: e.poderes.find((p) => p.unidadId === u.id),
      asistencia: e.asistencias.find((a) => a.unidadId === u.id),
    }));
  }

  async detalle(q: Quien, id: string): Promise<AsambleaDetalle> {
    const e = await this.expediente(q, id);
    const a = e.asamblea;
    const voces = await this.voces(q, e);
    const r = reglas(await this.registro.reglas(q));
    const total = a.coeficienteTotal ?? sumar(voces.map((v) => v.coeficiente));
    const minimo = a.quorumMinimo ?? r.quorumMinimo;
    const presentes = e.asistencias.map((x) => x.coeficiente);
    const admin = q.roles.includes('admin');
    const habla = (v: (typeof voces)[number]) => puedeVotar(q.usuarioId, { ...v, apoderado: v.poder?.apoderadoId });
    const vigente = a.estado === 'convocada' || a.estado === 'abierta';

    return {
      ...resumen(a),
      ordenDia: a.ordenDia,
      quorum: { ...quorum(presentes, total, minimo), minimo: minimo * 100 },
      unidades: voces
        .filter((v) => q.roles.some((rol) => VEN_TODO.includes(rol)) || v.mia || v.poder?.apoderadoId === q.usuarioId)
        .map((v) => ({
          unidadId: v.unidadId,
          unidad: v.unidad,
          ...(v.asistencia ? { asistencia: v.asistencia.forma } : {}),
          ...(v.poder ? { apoderado: v.poder.apoderadoNombre } : {}),
          puedeRegistrar: a.estado === 'abierta' && !v.asistencia && (admin || habla(v)),
          puedeDarPoder: vigente && !v.asistencia && !v.poder && v.propietario,
          puedeRevocar: vigente && !v.asistencia && !!v.poder && v.propietario,
        })),
      votaciones: e.votaciones.map((v) => {
        const cerrada = v.estado === 'cerrada';
        const presente = v.basePresente ?? sumar(presentes);
        return {
          id: v.id,
          pregunta: v.pregunta,
          opciones: v.opciones,
          mayoria: v.mayoria,
          estado: v.estado,
          // Mientras está abierta solo administración ve cómo va.
          ...(cerrada || admin ? { resultado: resultado(v.opciones, v.votos, { mayoria: v.mayoria, presente, total, calificada: a.calificada ?? r.calificada }) } : {}),
          porVotar: cerrada
            ? []
            : voces.filter((u) => u.asistencia && habla(u) && !v.votos.some((x) => x.unidadId === u.unidadId)).map((u) => ({ unidadId: u.unidadId, unidad: u.unidad })),
        };
      }),
    };
  }

  async crear(q: Quien, asamblea: CrearAsamblea) {
    return { id: await this.actas.crear(q, asamblea) };
  }

  async avanzar(q: Quien, id: string, accion: Accion) {
    const e = await this.expediente(q, id);
    const a = e.asamblea;
    const hasta = siguiente(a.estado, accion);
    const r = reglas(await this.registro.reglas(q));
    if (accion === 'convocar') exigirAnticipacion(a.tipo, a.fecha, diaColombia(), r.diasConvocatoria);
    if (accion === 'cerrar' && e.votaciones.some((v) => v.estado === 'abierta')) throw new ReglaIncumplida('Cierra primero las votaciones abiertas');
    const fijar =
      accion === 'abrir'
        ? { coeficienteTotal: sumar((await this.registro.unidades(q)).map((u) => u.coeficiente)), quorumMinimo: r.quorumMinimo, calificada: r.calificada }
        : undefined;
    if (!(await this.actas.avanzar(q, id, accion, a.estado, hasta, fijar))) throw new ReglaIncumplida('La asamblea cambió; vuelve a cargarla');
    return this.detalle(q, id);
  }

  /** La unidad del propietario que vota, mientras no haya registrado asistencia. */
  private async unidadPropia(q: Quien, id: string, unidadId: string) {
    const e = await this.expediente(q, id);
    if (e.asamblea.estado !== 'convocada' && e.asamblea.estado !== 'abierta') throw new ReglaIncumplida('La asamblea no admite poderes en este momento');
    const v = (await this.voces(q, e)).find((v) => v.unidadId === unidadId);
    if (!v?.propietario) throw new NoEncontrada('Esa unidad no es tuya');
    if (v.asistencia) throw new ReglaIncumplida('La unidad ya registró asistencia');
    return v;
  }

  async otorgar(q: Quien, id: string, p: OtorgarPoder) {
    const v = await this.unidadPropia(q, id, p.unidadId);
    if (v.poder) throw new ReglaIncumplida('La unidad ya tiene un poder');
    const persona = await this.registro.miembro(q, p.email);
    if (!persona || persona.id === q.usuarioId) throw new NoEncontrada('No hay otra persona de la copropiedad con ese correo');
    const { maxPoderes } = reglas(await this.registro.reglas(q));
    const poder = { unidadId: p.unidadId, apoderadoId: persona.id, apoderadoNombre: persona.nombre };
    if (!(await this.actas.otorgar(q, id, poder, maxPoderes))) throw new ReglaIncumplida(`${persona.nombre} ya tiene el máximo de ${maxPoderes} poderes`);
    return this.detalle(q, id);
  }

  async revocar(q: Quien, id: string, unidadId: string) {
    const v = await this.unidadPropia(q, id, unidadId);
    if (v.poder) await this.actas.revocar(q, id, unidadId);
    return this.detalle(q, id);
  }

  async asistir(q: Quien, id: string, unidadId: string) {
    const e = await this.expediente(q, id);
    if (e.asamblea.estado !== 'abierta') throw new ReglaIncumplida('La asamblea no está abierta');
    const v = (await this.voces(q, e)).find((v) => v.unidadId === unidadId);
    if (!v || !(q.roles.includes('admin') || puedeVotar(q.usuarioId, { ...v, apoderado: v.poder?.apoderadoId }))) throw new NoEncontrada('Unidad no encontrada');
    if (v.asistencia) throw new ReglaIncumplida('La unidad ya registró asistencia');
    await this.actas.asistir(q, id, { unidadId, coeficiente: v.coeficiente, forma: v.poder ? 'poder' : 'presente' });
    return this.detalle(q, id);
  }

  async abrirVotacion(q: Quien, id: string, votacion: CrearVotacion) {
    const e = await this.expediente(q, id);
    if (e.asamblea.estado !== 'abierta') throw new ReglaIncumplida('La asamblea no está abierta');
    if (!(await this.detalle(q, id)).quorum.hay) throw new ReglaIncumplida('No hay quórum para votar');
    await this.actas.abrirVotacion(q, id, votacion);
    return this.detalle(q, id);
  }

  private async deVotacion(q: Quien, votacionId: string) {
    const id = await this.actas.asambleaDeVotacion(q, votacionId);
    if (!id) throw new NoEncontrada('Votación no encontrada');
    const e = await this.expediente(q, id);
    return { id, e, votacion: e.votaciones.find((v) => v.id === votacionId)! };
  }

  async votar(q: Quien, votacionId: string, voto: Votar) {
    const { id, e, votacion } = await this.deVotacion(q, votacionId);
    const v = (await this.voces(q, e)).find((v) => v.unidadId === voto.unidadId);
    if (!v || !puedeVotar(q.usuarioId, { ...v, apoderado: v.poder?.apoderadoId })) throw new NoEncontrada('No puedes votar por esa unidad');
    if (!v.asistencia) throw new ReglaIncumplida('Registra primero la asistencia de la unidad');
    if (voto.opcion >= votacion.opciones.length) throw new ReglaIncumplida('Esa opción no existe');
    // El coeficiente es el que quedó registrado en la asistencia.
    if (!(await this.actas.votar(q, votacionId, { ...voto, coeficiente: v.asistencia.coeficiente }))) throw new ReglaIncumplida('La votación ya cerró');
    return this.detalle(q, id);
  }

  async cerrarVotacion(q: Quien, votacionId: string) {
    const { id, e } = await this.deVotacion(q, votacionId);
    if (!(await this.actas.cerrarVotacion(q, votacionId, sumar(e.asistencias.map((a) => a.coeficiente))))) throw new ReglaIncumplida('La votación ya cerró');
    return this.detalle(q, id);
  }
}
