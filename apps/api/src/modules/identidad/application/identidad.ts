import type { Perfil, Rol } from '@betty/contracts';
import { vigente } from '../domain/membresia';
import type { ProveedorIdentidad, RepositorioIdentidad } from './puertos';

export class Identidad {
  constructor(
    private readonly proveedor: ProveedorIdentidad,
    private readonly repo: RepositorioIdentidad,
  ) {}

  ingresar(email: string, clave: string) {
    return this.proveedor.ingresar(email, clave);
  }

  async usuarioDeToken(token: string): Promise<string | null> {
    const id = await this.proveedor.verificar(token);
    return id && (await this.repo.usuario(id))?.activo ? id : null;
  }

  async membresiasVigentes(usuarioId: string) {
    const ahora = new Date();
    return (await this.repo.membresias(usuarioId)).filter((m) => vigente(m, ahora));
  }

  async rolesEn(usuarioId: string, copropiedadId: string): Promise<Rol[]> {
    return (await this.membresiasVigentes(usuarioId)).filter((m) => m.copropiedadId === copropiedadId).map((m) => m.rol);
  }

  async perfil(usuarioId: string): Promise<Perfil | null> {
    const u = await this.repo.usuario(usuarioId);
    if (!u) return null;
    const membresias = (await this.membresiasVigentes(usuarioId)).map(({ copropiedadId, rol }) => ({ copropiedadId, rol }));
    return { id: u.id, email: u.email, nombre: u.nombre, membresias };
  }
}
