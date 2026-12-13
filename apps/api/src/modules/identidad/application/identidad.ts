import { diaColombia, type Perfil, type Rol } from '@betty/contracts';
import { vigente } from '../domain/membresia';
import type { Actor, ProveedorIdentidad, RepositorioIdentidad } from './puertos';

export class Identidad {
  constructor(
    private readonly proveedor: ProveedorIdentidad,
    private readonly repo: RepositorioIdentidad,
  ) {}

  /** null: clave mala. 'sin-acceso': la cuenta existe en el proveedor pero nadie la registró en Betty. */
  async ingresar(email: string, clave: string) {
    const token = await this.proveedor.ingresar(email, clave);
    if (!token) return null;
    return (await this.usuarioDeToken(token)) ? { token } : ('sin-acceso' as const);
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

  /** Crea la persona si no existe y le da el rol en la copropiedad. */
  async alta(q: Actor, { email, nombre, rol }: { email: string; nombre: string; rol: Rol }) {
    const correo = email.toLowerCase();
    const registrada = await this.repo.usuarioPorEmail(correo);
    const cuenta = registrada ? { id: registrada.id, cuentaExistente: true } : await this.proveedor.crearCuenta(correo);
    if (!registrada) await this.repo.crearUsuario(q, { id: cuenta.id, email: correo, nombre });
    if (!(await this.rolesEn(cuenta.id, q.copropiedadId)).includes(rol)) await this.repo.agregarMembresia(q, cuenta.id, rol);
    return cuenta;
  }

  /** Personas con una membresía vigente en la copropiedad. */
  async miembros(copropiedadId: string) {
    const ahora = new Date();
    return (await this.repo.miembros(copropiedadId)).filter((m) => vigente(m, ahora)).map((m) => ({ usuarioId: m.usuario.id, nombre: m.usuario.nombre, email: m.usuario.email, rol: m.rol }));
  }

  /** Cierra la membresía desde ya; la historia se conserva. */
  baja(q: Actor, usuarioId: string, rol: Rol) {
    return this.repo.cerrarMembresias(q, usuarioId, rol, new Date(Date.parse(diaColombia()) - 86_400_000));
  }

  async perfil(usuarioId: string): Promise<Perfil | null> {
    const u = await this.repo.usuario(usuarioId);
    if (!u) return null;
    const membresias = (await this.membresiasVigentes(usuarioId)).map(({ copropiedadId, rol }) => ({ copropiedadId, rol }));
    return { id: u.id, email: u.email, nombre: u.nombre, membresias };
  }
}
