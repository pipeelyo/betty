import { Inject, Injectable } from '@nestjs/common';
import type { CrearAsamblea, CrearVotacion } from '@betty/contracts';
import { Datos, type Tx } from '../../../plataforma/datos';
import type { Actas, Asistencia, FichaAsamblea, Poder, Quien, VotacionGuardada } from '../application/puertos';
import { ReglaIncumplida, type Accion, type Estado, type Mayoria } from '../domain/asamblea';

const HECHO: Record<Accion, string> = { convocar: 'asamblea_convocada', abrir: 'asamblea_abierta', cerrar: 'asamblea_cerrada' };

interface Fila {
  id: string;
  tipo: string;
  titulo: string;
  fecha: Date;
  lugar: string;
  ordenDia: string;
  estado: string;
  coeficienteTotal: unknown;
  quorumMinimo: unknown;
  calificada: unknown;
}
const numero = (n: unknown) => (n === null ? undefined : Number(n));
const ficha = (f: Fila): FichaAsamblea => ({
  id: f.id,
  tipo: f.tipo as FichaAsamblea['tipo'],
  titulo: f.titulo,
  fecha: f.fecha.toISOString().slice(0, 10),
  lugar: f.lugar,
  ordenDia: f.ordenDia,
  estado: f.estado as Estado,
  coeficienteTotal: numero(f.coeficienteTotal),
  quorumMinimo: numero(f.quorumMinimo),
  calificada: numero(f.calificada),
});

/** Traduce el choque de unicidad: dos clics o dos dispositivos a la vez. */
const unaVez = (mensaje: string) => (e: unknown) => {
  if ((e as { code?: string }).code === 'P2002') throw new ReglaIncumplida(mensaje);
  throw e;
};

@Injectable()
export class ActasPrisma implements Actas {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  async listar(q: Quien) {
    const [filas, poderes] = await this.datos.en(q, async (tx) => [
      await tx.asamblea.findMany({ orderBy: [{ fecha: 'desc' }, { creado: 'desc' }], take: 50 }),
      await tx.poder.findMany({ where: { apoderadoId: q.usuarioId } }),
    ]);
    return filas.map((f) => ({ ...ficha(f), apoderados: poderes.some((p) => p.asambleaId === f.id) ? [q.usuarioId] : [] }));
  }

  expediente(q: Quien, id: string) {
    return this.datos.en(q, async (tx) => {
      const a = await tx.asamblea.findUnique({ where: { id } });
      if (!a) return null;
      const donde = { where: { asambleaId: id } };
      const votaciones = await tx.votacion.findMany({ ...donde, include: { votos: true }, orderBy: { creado: 'asc' } });
      return {
        asamblea: ficha(a),
        poderes: await tx.poder.findMany(donde),
        asistencias: (await tx.asistencia.findMany(donde)).map((x) => ({ unidadId: x.unidadId, coeficiente: Number(x.coeficiente), forma: x.forma as Asistencia['forma'] })),
        votaciones: votaciones.map(
          (v): VotacionGuardada => ({
            id: v.id,
            pregunta: v.pregunta,
            opciones: v.opciones,
            mayoria: v.mayoria as Mayoria,
            estado: v.estado as VotacionGuardada['estado'],
            basePresente: numero(v.basePresente),
            votos: v.votos.map((x) => ({ unidadId: x.unidadId, opcion: x.opcion, coeficiente: Number(x.coeficiente) })),
          }),
        ),
      };
    });
  }

  async asambleaDeVotacion(q: Quien, votacionId: string) {
    return (await this.datos.en(q, (tx) => tx.votacion.findUnique({ where: { id: votacionId }, select: { asambleaId: true } })))?.asambleaId ?? null;
  }

  async crear(q: Quien, a: CrearAsamblea) {
    return this.datos.en(q, async (tx) => {
      const { id } = await tx.asamblea.create({ data: { ...a, fecha: new Date(a.fecha), copropiedadId: q.copropiedadId } });
      await this.datos.auditar(tx, q, 'asamblea_creada', id);
      return id;
    });
  }

  avanzar(q: Quien, id: string, accion: Accion, de: Estado, a: Estado, fijar?: { coeficienteTotal: number; quorumMinimo: number; calificada: number }) {
    return this.datos.en(q, async (tx) => {
      const { count } = await tx.asamblea.updateMany({ where: { id, estado: de }, data: { estado: a, ...fijar } });
      if (!count) return false;
      await this.datos.auditar(tx, q, HECHO[accion], id);
      if (accion === 'convocar') await this.datos.publicar(tx, q, 'gobierno', 'AsambleaConvocada', { asambleaId: id });
      return true;
    });
  }

  /** Bloquea la fila: quien cambie esta asamblea o votación espera a que termine la transacción. */
  private bloquear(tx: Tx, tabla: 'asamblea' | 'votacion', id: string) {
    return tabla === 'asamblea'
      ? tx.$queryRaw<{ estado: string }[]>`SELECT estado FROM gobierno.asamblea WHERE id = ${id}::uuid FOR UPDATE`
      : tx.$queryRaw<{ estado: string }[]>`SELECT estado FROM gobierno.votacion WHERE id = ${id}::uuid FOR UPDATE`;
  }

  otorgar(q: Quien, asambleaId: string, poder: Poder, maximo: number) {
    return this.datos
      .en(q, async (tx) => {
        await this.bloquear(tx, 'asamblea', asambleaId);
        if ((await tx.poder.count({ where: { asambleaId, apoderadoId: poder.apoderadoId } })) >= maximo) return false;
        await tx.poder.create({ data: { ...poder, asambleaId, copropiedadId: q.copropiedadId, otorgadoPor: q.usuarioId } });
        await this.datos.auditar(tx, q, 'poder_otorgado', `${asambleaId}/${poder.unidadId}`);
        return true;
      })
      .catch(unaVez('La unidad ya tiene un poder'));
  }

  async revocar(q: Quien, asambleaId: string, unidadId: string) {
    await this.datos.en(q, async (tx) => {
      await tx.poder.deleteMany({ where: { asambleaId, unidadId } });
      await this.datos.auditar(tx, q, 'poder_revocado', `${asambleaId}/${unidadId}`);
    });
  }

  async asistir(q: Quien, asambleaId: string, a: Asistencia) {
    await this.datos
      .en(q, async (tx) => {
        await tx.asistencia.create({ data: { ...a, asambleaId, copropiedadId: q.copropiedadId, registradaPor: q.usuarioId } });
        await this.datos.auditar(tx, q, 'asistencia_registrada', `${asambleaId}/${a.unidadId}`);
      })
      .catch(unaVez('La unidad ya registró asistencia'));
  }

  async abrirVotacion(q: Quien, asambleaId: string, v: CrearVotacion) {
    await this.datos.en(q, async (tx) => {
      const { id } = await tx.votacion.create({ data: { ...v, asambleaId, copropiedadId: q.copropiedadId } });
      await this.datos.auditar(tx, q, 'votacion_abierta', id);
    });
  }

  votar(q: Quien, votacionId: string, voto: { unidadId: string; opcion: number; coeficiente: number }) {
    return this.datos
      .en(q, async (tx) => {
        const [v] = await this.bloquear(tx, 'votacion', votacionId);
        if (v?.estado !== 'abierta') return false;
        await tx.voto.create({ data: { ...voto, votacionId, copropiedadId: q.copropiedadId, usuarioId: q.usuarioId } });
        await this.datos.auditar(tx, q, 'voto_registrado', `${votacionId}/${voto.unidadId}`);
        return true;
      })
      .catch(unaVez('Esa unidad ya votó'));
  }

  cerrarVotacion(q: Quien, votacionId: string, basePresente: number) {
    return this.datos.en(q, async (tx) => {
      const { count } = await tx.votacion.updateMany({ where: { id: votacionId, estado: 'abierta' }, data: { estado: 'cerrada', basePresente } });
      if (!count) return false;
      await this.datos.auditar(tx, q, 'votacion_cerrada', votacionId);
      await this.datos.publicar(tx, q, 'gobierno', 'VotacionCerrada', { votacionId });
      return true;
    });
  }
}
