import type { MiCopropiedad, Unidad } from '@betty/contracts';
import { Icono, Titulo } from '../../ui/Icono';
import { BotonIr, Vacio } from '../../ui/Vacio';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/cliente';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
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
      <Titulo icono="unidades">Unidades</Titulo>
      {unidades.isLoading && <Esqueleto rejilla />}
      {unidades.error && !unidades.data && <ErrorAmistoso error={unidades.error} reintentar={unidades.refetch} />}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {unidades.data?.map((u) => (
          <li key={u.id} className="tarjeta flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--marca)_10%,white)] text-[var(--marca)]">
              <Icono nombre="unidades" className="size-6" />
            </span>
            <div>
            <p className="font-semibold">
              Torre {u.torre} · {u.apto}
            </p>
            {u.coeficiente !== undefined && <p className="text-sm text-slate-600">Coeficiente {u.coeficiente}</p>}
            </div>
          </li>
        ))}
      </ul>
      {copropiedad.roles.includes('admin') && (
        <form className="tarjeta grid gap-3 sm:grid-cols-4" action={(d) => crear.mutate(d)}>
          <label>
            Torre
            <input className="campo" name="torre" list="torres" required maxLength={20} />
            <datalist id="torres">
              {[...new Set(unidades.data?.map((u) => u.torre))].map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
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
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <Icono nombre="mas" /> Agregar unidad
            </span>
          </Boton>
        </form>
      )}
      {unidades.data?.length === 0 && (
        <Vacio dibujo="edificios" titulo="No hay unidades registradas" texto={copropiedad.roles.includes('admin') ? 'Agrega las unidades de tu conjunto para comenzar a administrarlas.' : 'La administración todavía no ha registrado tu unidad.'}>
          {copropiedad.roles.includes('admin') && (
            <BotonIr a="input[name=torre]">
              <Icono nombre="mas" /> Agregar unidad
            </BotonIr>
          )}
        </Vacio>
      )}
    </section>
  );
}
