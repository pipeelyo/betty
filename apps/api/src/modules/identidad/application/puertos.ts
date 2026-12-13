import type { Rol } from '@betty/contracts';
import type { Membresia } from '../domain/membresia';

/** Quién hace el cambio y en qué copropiedad. */
export interface Actor {
  usuarioId: string;
  copropiedadId: string;
}

export const PROVEEDOR_IDENTIDAD = Symbol('PROVEEDOR_IDENTIDAD');
export interface ProveedorIdentidad {
  /** null si las credenciales no sirven. */
  ingresar(email: string, clave: string): Promise<{ token: string; cambiarClave?: boolean } | null>;
  /** Pone la contraseña definitiva y quita la marca de temporal. */
  cambiarClave(id: string, nueva: string): Promise<void>;
  /** Id del usuario, o null si el token no es válido. */
  verificar(token: string): Promise<string | null>;
  /** Id con el que la persona podrá entrar. Si la cuenta es nueva y necesita clave, viene la temporal. */
  crearCuenta(email: string, clave?: string): Promise<{ id: string; claveTemporal?: string; cuentaExistente?: boolean }>;
}

export const REPOSITORIO_IDENTIDAD = Symbol('REPOSITORIO_IDENTIDAD');
export interface Usuario {
  id: string;
  email: string;
  nombre: string;
  activo: boolean;
}
export interface RepositorioIdentidad {
  usuario(id: string): Promise<Usuario | null>;
  usuarioPorEmail(email: string): Promise<Usuario | null>;
  membresias(usuarioId: string): Promise<Membresia[]>;
  crearUsuario(quien: Actor, usuario: { id: string; email: string; nombre: string }): Promise<void>;
  miembros(copropiedadId: string): Promise<(Membresia & { usuario: Usuario })[]>;
  agregarMembresia(quien: Actor, usuarioId: string, rol: Rol): Promise<void>;
  cerrarMembresias(quien: Actor, usuarioId: string, rol: Rol, hasta: Date): Promise<number>;
}
