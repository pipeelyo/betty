import { Inject, Injectable } from '@nestjs/common';
import { diaColombia, type Rol } from '@betty/contracts';
import { Datos } from '../../../plataforma/datos';
import type { Actor, RepositorioIdentidad } from '../application/puertos';

@Injectable()
export class IdentidadPrismaRepo implements RepositorioIdentidad {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  usuario(id: string) {
    return this.datos.en({ usuarioId: id }, (tx) => tx.usuario.findUnique({ where: { id } }));
  }

  usuarioPorEmail(email: string) {
    return this.datos.en({}, (tx) => tx.usuario.findUnique({ where: { email: email.toLowerCase() } }));
  }

  async crearUsuario(q: Actor, u: { id: string; email: string; nombre: string }) {
    await this.datos.en(q, async (tx) => {
      await tx.usuario.createMany({ data: u });
      await this.datos.auditar(tx, q, 'usuario_creado', u.id);
    });
  }

  async miembros(copropiedadId: string) {
    const filas = await this.datos.en({ copropiedadId }, (tx) => tx.membresia.findMany({ where: { copropiedadId }, include: { usuario: true }, orderBy: { usuario: { nombre: 'asc' } } }));
    return filas.map((f) => ({ copropiedadId, rol: f.rol as Rol, desde: f.desde, hasta: f.hasta, usuario: f.usuario }));
  }

  async agregarMembresia(q: Actor, usuarioId: string, rol: Rol) {
    await this.datos.en(q, async (tx) => {
      await tx.membresia.createMany({ data: { copropiedadId: q.copropiedadId, usuarioId, rol, desde: new Date(diaColombia()) } });
      await this.datos.auditar(tx, q, 'rol_asignado', `${usuarioId}/${rol}`);
    });
  }

  cerrarMembresias(q: Actor, usuarioId: string, rol: Rol, hasta: Date) {
    return this.datos.en(q, async (tx) => {
      const { count } = await tx.membresia.updateMany({ where: { copropiedadId: q.copropiedadId, usuarioId, rol, OR: [{ hasta: null }, { hasta: { gt: hasta } }] }, data: { hasta } });
      if (count) await this.datos.auditar(tx, q, 'rol_retirado', `${usuarioId}/${rol}`);
      return count;
    });
  }

  async membresias(usuarioId: string) {
    const filas = await this.datos.en({ usuarioId }, (tx) => tx.membresia.findMany({ where: { usuarioId } }));
    return filas.map((f) => ({ copropiedadId: f.copropiedadId, rol: f.rol as Rol, desde: f.desde, hasta: f.hasta }));
  }
}
