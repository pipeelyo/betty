import type { Membresia } from '../domain/membresia';

export const PROVEEDOR_IDENTIDAD = Symbol('PROVEEDOR_IDENTIDAD');
export interface ProveedorIdentidad {
  /** null si las credenciales no sirven. */
  ingresar(email: string, clave: string): Promise<string | null>;
  /** Id del usuario, o null si el token no es válido. */
  verificar(token: string): Promise<string | null>;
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
}
