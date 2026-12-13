import { TIPOS_PERMISO, type MiCopropiedad, type Solicitud, type UnidadPropia } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/cliente';

const TIPOS = { mudanza: 'Mudanza', obra: 'Obra', mascota: 'Mascota', salon: 'Salón social' } as const;
const ESTADOS = {
  espera_propietario: ['Espera al propietario', 'bg-amber-100 text-amber-900'],
  espera_admin: ['Espera a la administración', 'bg-sky-100 text-sky-900'],
  aprobado: ['Aprobado', 'bg-green-100 text-green-900'],
  rechazado: ['Rechazado', 'bg-red-100 text-red-900'],
} as const;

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
          <Tarjeta key={s.id} solicitud={s} copropiedadId={id} />
        ))}
      </ul>
    </section>
  );
}

function Tarjeta({ solicitud: s, copropiedadId }: { solicitud: Solicitud; copropiedadId: string }) {
  const cache = useQueryClient();
  const [motivo, setMotivo] = useState('');
  const decidir = useMutation({
    mutationFn: (aprueba: boolean) => api(`/solicitudes/${s.id}/decision`, { copropiedad: copropiedadId, cuerpo: { aprueba, ...(aprueba ? {} : { motivo }) } }),
    onSettled: () => cache.invalidateQueries({ queryKey: ['solicitudes', copropiedadId] }),
  });
  const [estado, color] = ESTADOS[s.estado];
  return (
    <li className="tarjeta space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <strong>
          {TIPOS[s.tipo]} · {s.unidad}
        </strong>
        <span className={`rounded-full px-2 py-0.5 text-sm ${color}`}>{estado}</span>
        <span className="ml-auto text-sm text-slate-500">{s.radicado}</span>
      </div>
      <p className="text-sm text-slate-600">
        Para el {s.fecha}
        {s.descripcion && ` · ${s.descripcion}`}
      </p>
      {s.rechazo && (
        <p className="text-sm text-red-700">
          Rechazó {s.rechazo.paso === 'admin' ? 'la administración' : 'el propietario'}: {s.rechazo.motivo}
        </p>
      )}
      {s.puedeDecidir && (
        <div className="flex flex-wrap gap-2">
          <button className="boton" disabled={decidir.isPending} onClick={() => decidir.mutate(true)}>
            Aprobar
          </button>
          <input className="campo min-w-0 sm:flex-1" aria-label="Motivo del rechazo" placeholder="Motivo del rechazo" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <button className="rounded-lg border border-red-700 px-4 py-2 text-red-700 disabled:opacity-50" disabled={decidir.isPending || !motivo.trim()} onClick={() => decidir.mutate(false)}>
            Rechazar
          </button>
        </div>
      )}
      {decidir.error && (
        <p role="alert" className="text-sm text-red-700">
          {decidir.error.message}
        </p>
      )}
    </li>
  );
}
