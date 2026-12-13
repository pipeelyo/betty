import { TIPOS_PERMISO, type MiCopropiedad, type Solicitud, type UnidadPropia } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/cliente';
import { Tarjeta, TIPOS } from './Tarjeta';

export function Permisos({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const cache = useQueryClient();
  const id = copropiedad.id;
  const pide = copropiedad.roles.some((r) => r === 'propietario' || r === 'arrendatario');
  const lista = useQuery({ queryKey: ['solicitudes', id], queryFn: () => api<Solicitud[]>('/solicitudes', { copropiedad: id }) });
  const unidades = useQuery({ queryKey: ['mis-unidades', id], queryFn: () => api<UnidadPropia[]>('/solicitudes/unidades', { copropiedad: id }), enabled: pide });
  const crear = useMutation({
    mutationFn: (d: FormData) => api('/solicitudes', { copropiedad: id, cuerpo: Object.fromEntries(d) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['solicitudes', id] }),
  });

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Permisos</h2>
      {pide && !!unidades.data?.length && (
        <form className="tarjeta grid gap-3 sm:grid-cols-3" action={(d) => crear.mutate(d)}>
          <label>
            Unidad
            <select className="campo" name="unidadId">
              {unidades.data.map((u) => (
                <option key={u.unidadId} value={u.unidadId}>
                  {u.unidad}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tipo
            <select className="campo" name="tipo">
              {TIPOS_PERMISO.map((t) => (
                <option key={t} value={t}>
                  {TIPOS[t]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Fecha
            <input className="campo" name="fecha" type="date" required />
          </label>
          <label className="sm:col-span-3">
            Descripción
            <textarea className="campo" name="descripcion" required maxLength={500} />
          </label>
          <button className="boton sm:col-start-3" disabled={crear.isPending}>
            Enviar solicitud
          </button>
          {crear.error && (
            <p role="alert" className="text-sm text-red-700 sm:col-span-3">
              {crear.error.message}
            </p>
          )}
        </form>
      )}
      {lista.isLoading && <p>Cargando…</p>}
      {lista.error && <p role="alert">{lista.error.message}</p>}
      {lista.data?.length === 0 && <p>No hay solicitudes.</p>}
      <ul className="space-y-3">
        {lista.data?.map((s) => (
          <Tarjeta key={s.id} solicitud={s} copropiedadId={id} titulo={TIPOS[s.tipo]} detalle={`Para el ${s.fecha}${s.descripcion ? ` · ${s.descripcion}` : ''}`} />
        ))}
      </ul>
    </section>
  );
}
