import type { MiCopropiedad, Unidad } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/cliente';
import { ErrorAmistoso, SinDatos } from '../../ui/ErrorAmistoso';
import { Boton } from '../../ui/Boton';
import { Esqueleto } from '../../ui/Esqueleto';

export function Unidades({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const cache = useQueryClient();
  const unidades = useQuery({
    queryKey: ['unidades', copropiedad.id],
    queryFn: () => api<(Omit<Unidad, 'coeficiente'> & { coeficiente?: number })[]>('/unidades', { copropiedad: copropiedad.id }),
    enabled: copropiedad.roles.some((r) => r !== 'comite'),
  });
  const crear = useMutation({
    meta: { ok: 'Unidad agregada' },
    mutationFn: (d: FormData) =>
      api('/unidades', { copropiedad: copropiedad.id, cuerpo: { torre: d.get('torre'), apto: d.get('apto'), coeficiente: Number(d.get('coeficiente')) } }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['unidades', copropiedad.id] }),
  });

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Unidades</h2>
      {unidades.isLoading && <Esqueleto rejilla />}
      {unidades.error && !unidades.data && <ErrorAmistoso error={unidades.error} reintentar={unidades.refetch} />}
      {unidades.data?.length === 0 && <SinDatos que="unidades" texto="Todavía no hay unidades registradas en esta copropiedad." reintentar={unidades.refetch} />}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {unidades.data?.map((u) => (
          <li key={u.id} className="tarjeta">
            <p className="font-semibold">
              Torre {u.torre} · {u.apto}
            </p>
            {u.coeficiente !== undefined && <p className="text-sm text-slate-600">Coeficiente {u.coeficiente}</p>}
          </li>
        ))}
      </ul>
      {copropiedad.roles.includes('admin') && (
        <form className="tarjeta grid gap-3 sm:grid-cols-4" action={(d) => crear.mutate(d)}>
          <label>
            Torre
            <input className="campo" name="torre" required maxLength={20} />
          </label>
          <label>
            Apartamento
            <input className="campo" name="apto" required maxLength={20} />
          </label>
          <label>
            Coeficiente
            <input className="campo" name="coeficiente" type="number" step="0.0001" min="0.0001" max="100" required />
          </label>
          <Boton className="self-end" cargando={crear.isPending}>
            Agregar unidad
          </Boton>
        </form>
      )}
    </section>
  );
}
