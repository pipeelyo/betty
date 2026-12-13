import { Inject, Injectable } from '@nestjs/common';
import type { Rol } from '@betty/contracts';
import { Datos } from '../../../plataforma/datos';
import type { RepositorioIdentidad } from '../application/puertos';

@Injectable()
export class IdentidadPrismaRepo implements RepositorioIdentidad {
  constructor(@Inject(Datos) private readonly datos: Datos) {}

  usuario(id: string) {
    return this.datos.en({ usuarioId: id }, (tx) => tx.usuario.findUnique({ where: { id } }));
  }

  usuarioPorEmail(email: string) {
    return this.datos.en({}, (tx) => tx.usuario.findUnique({ where: { email: email.toLowerCase() } }));
  }

  async membresias(usuarioId: string) {
    const filas = await this.datos.en({ usuarioId }, (tx) => tx.membresia.findMany({ where: { usuarioId } }));
    return filas.map((f) => ({ copropiedadId: f.copropiedadId, rol: f.rol as Rol, desde: f.desde, hasta: f.hasta }));
  }
}
