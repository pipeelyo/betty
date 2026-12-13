const CLAVE = 'betty_token';

// shortcut: token en sessionStorage; al conectar Supabase la sesión la maneja su cliente.
export const sesion = {
  token: () => sessionStorage.getItem(CLAVE),
  guardar: (t: string) => sessionStorage.setItem(CLAVE, t),
  borrar: () => sessionStorage.removeItem(CLAVE),
};

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export async function api<T>(ruta: string, { copropiedad, cuerpo }: { copropiedad?: string; cuerpo?: unknown } = {}): Promise<T> {
  const token = sesion.token();
  const r = await fetch(`/v1${ruta}`, {
    method: cuerpo ? 'POST' : 'GET',
    headers: {
      ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(copropiedad ? { 'X-Copropiedad': copropiedad } : {}),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await r.json().catch(() => null);
  if (!r.ok) throw new ErrorApi(r.status, datos?.message ?? (r.status === 400 ? 'Revisa los datos' : 'No se pudo completar'));
  return datos as T;
}
