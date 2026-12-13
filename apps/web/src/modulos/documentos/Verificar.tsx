import type { Verificacion } from '@betty/contracts';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { api } from '../../api/cliente';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Esqueleto } from '../../ui/Esqueleto';
import { TIPOS } from '../solicitudes/Tarjeta';

/** Pública: la abre cualquier tercero con el código. */
export function Verificar() {
  const { codigo = '' } = useParams();
  const v = useQuery({ queryKey: ['verificar', codigo], queryFn: () => api<Verificacion>(`/verificar/${encodeURIComponent(codigo)}`) });
  return (
    <main className="mx-auto mt-10 max-w-md space-y-4 px-4">
      {v.isLoading && <Esqueleto filas={1} />}
      {v.error && !v.data && <ErrorAmistoso titulo="No pudimos verificar el certificado" error={v.error} reintentar={v.refetch} />}
      {v.data && (
        <article className="tarjeta space-y-2">
          <p className="font-semibold text-green-800">Certificado válido</p>
          <h1 className="text-2xl font-bold">{v.data.titulo ?? TIPOS[`certificado_${v.data.tipo}`]}</h1>
          <p>
            {v.data.copropiedad} · {v.data.unidad}
          </p>
          <p className="text-sm text-slate-600">
            Emitido el {v.data.emitido} · código <span className="font-mono">{codigo.toUpperCase()}</span>
          </p>
          <button type="button" className="boton print:hidden" onClick={() => window.print()}>
            Imprimir
          </button>
        </article>
      )}
    </main>
  );
}
