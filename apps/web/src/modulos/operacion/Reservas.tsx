import { diaColombia, type MiCopropiedad, type Reserva, type UnidadPropia, type Zona } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/cliente';
import { Boton } from '../../ui/Boton';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Esqueleto } from '../../ui/Esqueleto';
import { Icono, Titulo } from '../../ui/Icono';
import { Vacio } from '../../ui/Vacio';

const ESTADOS = {
  espera_propietario: ['Pendiente', 'bg-amber-100 text-amber-900'],
  espera_admin: ['Espera a la administración', 'bg-sky-100 text-sky-900'],
  aprobado: ['Aprobada', 'bg-green-100 text-green-900'],
  rechazado: ['Rechazada', 'bg-red-100 text-red-900'],
} as const;

export function Reservas({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const cache = useQueryClient();
  const id = copropiedad.id;
  const admin = copropiedad.roles.includes('admin');
  const pide = copropiedad.roles.some((r) => r === 'propietario' || r === 'arrendatario');
  const lista = useQuery({ queryKey: ['reservas', id], queryFn: () => api<Reserva[]>('/reservas', { copropiedad: id }) });
  const zonas = useQuery({ queryKey: ['zonas', id], queryFn: () => api<Zona[]>('/zonas', { copropiedad: id }) });
  const unidades = useQuery({ queryKey: ['mis-unidades', id], queryFn: () => api<UnidadPropia[]>('/solicitudes/unidades', { copropiedad: id }), enabled: pide });
  const pedir = useMutation({
    meta: { ok: 'Reserva enviada' },
    mutationFn: (d: FormData) => api('/reservas', { copropiedad: id, cuerpo: Object.fromEntries(d) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['reservas', id] }),
  });
  const crearZona = useMutation({
    meta: { ok: 'Zona creada' },
    mutationFn: (d: FormData) => api('/zonas', { copropiedad: id, cuerpo: Object.fromEntries(d) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['zonas', id] }),
  });

  return (
    <section className="space-y-4">
      <Titulo icono="reservas">Reservas</Titulo>

      {pide && !!zonas.data?.length && !!unidades.data?.length && (
        <form
          className="tarjeta grid gap-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            pedir.mutate(new FormData(e.currentTarget));
          }}
        >
          <label>
            Zona común
            <select className="campo" name="zonaId">
              {zonas.data.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.nombre}
                </option>
              ))}
            </select>
          </label>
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
            Fecha
            <input className="campo" name="fecha" type="date" min={diaColombia()} required />
          </label>
          <label>
            Desde
            <input className="campo" name="desde" type="time" required />
          </label>
          <label>
            Hasta
            <input className="campo" name="hasta" type="time" required />
          </label>
          <Boton className="self-end" cargando={pedir.isPending}>
            Reservar
          </Boton>
        </form>
      )}

      {admin && (
        <details className="tarjeta" open={zonas.data?.length === 0}>
          <summary className="cursor-pointer font-medium">Zonas comunes ({zonas.data?.length ?? 0})</summary>
          <ul className="mt-2 text-sm text-slate-600">
            {zonas.data?.map((z) => (
              <li key={z.id}>
                <strong>{z.nombre}</strong> {z.descripcion}
              </li>
            ))}
          </ul>
          <form className="mt-3 grid gap-3 sm:grid-cols-3" action={(d) => crearZona.mutate(d)}>
            <label>
              Nombre
              <input className="campo" name="nombre" required maxLength={80} />
            </label>
            <label>
              Descripción
              <input className="campo" name="descripcion" maxLength={300} />
            </label>
            <Boton className="self-end" cargando={crearZona.isPending}>
              Agregar zona
            </Boton>
          </form>
        </details>
      )}

      {lista.isLoading && <Esqueleto />}
      {lista.error && !lista.data && <ErrorAmistoso error={lista.error} reintentar={lista.refetch} />}
      {lista.data?.length === 0 && (
        <Vacio dibujo="documento" titulo="Aún no hay reservas" texto={pide ? 'Aparta una zona común con el formulario de arriba.' : 'Aquí verás las reservas de la comunidad.'} />
      )}
      <ul className="space-y-3">
        {lista.data?.map((r) => (
          <Fila key={r.id} reserva={r} copropiedadId={id} />
        ))}
      </ul>
    </section>
  );
}

function Fila({ reserva: r, copropiedadId }: { reserva: Reserva; copropiedadId: string }) {
  const cache = useQueryClient();
  const [motivo, setMotivo] = useState('');
  const refrescar = () => cache.invalidateQueries({ queryKey: ['reservas', copropiedadId] });
  const decidir = useMutation({
    meta: { ok: (_, aprueba) => (aprueba ? 'Reserva aprobada' : 'Reserva rechazada') },
    mutationFn: (aprueba: boolean) => api(`/reservas/${r.id}/decision`, { copropiedad: copropiedadId, cuerpo: { aprueba, ...(aprueba ? {} : { motivo }) } }),
    onSettled: refrescar,
  });
  const cancelar = useMutation({
    meta: { ok: 'Reserva cancelada' },
    mutationFn: () => api(`/reservas/${r.id}/cancelacion`, { copropiedad: copropiedadId, cuerpo: {} }),
    onSettled: refrescar,
  });
  const [estado, color] = r.cancelada ? ['Cancelada', 'bg-slate-200 text-slate-700'] : ESTADOS[r.estado];
  return (
    <li className="tarjeta space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="flex items-center gap-2">
          <Icono nombre="reservas" /> {r.zona} · {r.unidad}
        </strong>
        <span className={`rounded-full px-2 py-0.5 text-sm ${color}`}>{estado}</span>
      </div>
      <p className="text-sm text-slate-600">
        {r.fecha} de {r.desde} a {r.hasta}
      </p>
      {r.rechazo && <p className="text-sm text-red-700">Motivo: {r.rechazo.motivo}</p>}
      {r.puedeDecidir && (
        <div className="flex flex-wrap gap-2">
          <Boton cargando={decidir.isPending && decidir.variables === true} disabled={decidir.isPending} onClick={() => decidir.mutate(true)}>
            Aprobar
          </Boton>
          <input className="campo min-w-0 sm:flex-1" aria-label="Motivo del rechazo" placeholder="Motivo del rechazo" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <button type="button" className="rounded-lg border border-red-700 px-4 py-2 text-red-700 disabled:opacity-50" disabled={decidir.isPending || !motivo.trim()} onClick={() => decidir.mutate(false)}>
            Rechazar
          </button>
        </div>
      )}
      {r.puedeCancelar && (
        <button type="button" className="text-sm text-red-700 underline disabled:opacity-50" disabled={cancelar.isPending} onClick={() => confirm('¿Cancelar la reserva?') && cancelar.mutate()}>
          Cancelar reserva
        </button>
      )}
    </li>
  );
}
