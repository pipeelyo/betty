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

export async function api<T>(ruta: string, { copropiedad, cuerpo, metodo }: { copropiedad?: string; cuerpo?: unknown; metodo?: 'PUT' | 'DELETE' } = {}): Promise<T> {
  const token = sesion.token();
  const r = await fetch(`/v1${ruta}`, {
    method: metodo ?? (cuerpo ? 'POST' : 'GET'),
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

export const pesos = (n: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
