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

  /** La persona con ese correo, solo si pertenece a la copropiedad. */
  async miembro(email: string, copropiedadId: string): Promise<{ id: string; nombre: string } | null> {
    const u = await this.repo.usuarioPorEmail(email);
    if (!u?.activo || !(await this.rolesEn(u.id, copropiedadId)).length) return null;
    return { id: u.id, nombre: u.nombre };
  }

  async perfil(usuarioId: string): Promise<Perfil | null> {
    const u = await this.repo.usuario(usuarioId);
    if (!u) return null;
    const membresias = (await this.membresiasVigentes(usuarioId)).map(({ copropiedadId, rol }) => ({ copropiedadId, rol }));
    return { id: u.id, email: u.email, nombre: u.nombre, membresias };
  }
}
