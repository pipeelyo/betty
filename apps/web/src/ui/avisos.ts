import { MutationCache, QueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ErrorApi } from '../api/cliente';

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { ok?: string | ((datos: unknown, variables: unknown) => string) };
  }
}

/** Toda acción avisa igual: su `meta.ok` si sale bien y el mensaje de la API si falla. */
export const cache = new QueryClient({
  // Reintenta solo fallos del servidor o de red; un 4xx no cambia por insistir.
  defaultOptions: { queries: { retry: (n, e) => n < 3 && !(e instanceof ErrorApi && e.estado < 500) } },
  mutationCache: new MutationCache({
    onSuccess: (datos, variables, _contexto, mutacion) => {
      const ok = mutacion.meta?.ok;
      if (ok) toast.success(typeof ok === 'function' ? ok(datos, variables) : ok);
    },
    onError: (e) => void toast.error(e.message),
  }),
});
