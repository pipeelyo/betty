import type { CuentaUnidad, MiCopropiedad, Movimiento, PagoRegistrado } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, pesos } from '../../api/cliente';

export function Cartera({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const id = copropiedad.id;
  const admin = copropiedad.roles.includes('admin');
  const cache = useQueryClient();
  const cuentas = useQuery({ queryKey: ['cartera', id], queryFn: () => api<CuentaUnidad[]>('/cartera', { copropiedad: id }) });
  const cargar = useMutation({
    mutationFn: (d: FormData) =>
      api('/cartera/cargos', {
        copropiedad: id,
        cuerpo: { unidadId: d.get('unidadId') || undefined, concepto: d.get('concepto'), valor: Number(d.get('valor')), vence: d.get('vence') },
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['cartera', id] }),
  });

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Cartera</h2>
      {admin && !!cuentas.data?.length && (
        <form className="tarjeta grid gap-3 sm:grid-cols-4" action={(d) => cargar.mutate(d)}>
          <label>
            Unidad
            <select className="campo" name="unidadId">
              <option value="">Todas</option>
              {cuentas.data.map((c) => (
                <option key={c.unidadId} value={c.unidadId}>
                  {c.unidad}
                </option>
              ))}
            </select>
          </label>
          <label>
            Concepto
            <input className="campo" name="concepto" required maxLength={120} />
          </label>
          <label>
            Valor
            <input className="campo" name="valor" type="number" min="1" step="1" required />
          </label>
          <label>
            Vence
            <input className="campo" name="vence" type="date" required />
          </label>
          <button className="boton sm:col-start-4" disabled={cargar.isPending}>
            Registrar cargo
          </button>
          {cargar.error && (
            <p role="alert" className="text-sm text-red-700 sm:col-span-4">
              {cargar.error.message}
            </p>
          )}
        </form>
      )}
      {cuentas.isLoading && <p>Cargando…</p>}
      {cuentas.error && <p role="alert">{cuentas.error.message}</p>}
      {cuentas.data?.length === 0 && <p>No tienes cuentas visibles. Si arriendas, pide a tu propietario que habilite el pago.</p>}
      <ul className="space-y-3">
        {cuentas.data?.map((c) => (
          <Cuenta key={c.unidadId} cuenta={c} copropiedadId={id} admin={admin} />
        ))}
      </ul>
    </section>
  );
}

function Cuenta({ cuenta: c, copropiedadId, admin }: { cuenta: CuentaUnidad; copropiedadId: string; admin: boolean }) {
  const cache = useQueryClient();
  const [abierta, setAbierta] = useState(false);
  const refrescar = () => cache.invalidateQueries();
  const movimientos = useQuery({
    queryKey: ['movimientos', copropiedadId, c.unidadId],
    queryFn: () => api<Movimiento[]>(`/cartera/${c.unidadId}`, { copropiedad: copropiedadId }),
    enabled: abierta,
  });
  const pagar = useMutation({
    mutationFn: (d: FormData) =>
      api<PagoRegistrado>(`/cartera/${c.unidadId}/pagos`, { copropiedad: copropiedadId, cuerpo: { valor: Number(d.get('valor')), referencia: d.get('referencia') || undefined } }),
    onSuccess: refrescar,
  });
  const permitir = useMutation({
    mutationFn: (permite: boolean) => api(`/unidades/${c.unidadId}/pago-arrendatario`, { copropiedad: copropiedadId, metodo: 'PUT', cuerpo: { permite } }),
    onSettled: refrescar,
  });

  return (
    <li className="tarjeta space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{c.unidad}</strong>
        <span className={`ml-auto text-lg font-semibold ${c.saldo > 0 ? 'text-red-700' : 'text-green-700'}`}>{c.saldo > 0 ? pesos(c.saldo) : 'Al día'}</span>
      </div>
      {c.puedePagar && c.saldo > 0 && (
        // La clave reinicia el formulario cuando cambia el saldo.
        <form key={c.saldo} className="flex flex-wrap items-end gap-2" action={(d) => pagar.mutate(d)}>
          <label>
            Valor
            <input className="campo" name="valor" type="number" min="1" max={c.saldo} defaultValue={c.saldo} required />
          </label>
          {admin && (
            <label>
              Referencia del banco
              <input className="campo" name="referencia" maxLength={60} />
            </label>
          )}
          <button className="boton" disabled={pagar.isPending}>
            {admin ? 'Registrar pago' : 'Pagar (simulado)'}
          </button>
        </form>
      )}
      {pagar.data && <p className="text-sm text-green-800">Recibo {pagar.data.recibo} por {pesos(pagar.data.valor)}.</p>}
      {pagar.error && (
        <p role="alert" className="text-sm text-red-700">
          {pagar.error.message}
        </p>
      )}
      {c.esPropietario && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={c.arrendatarioPaga} disabled={permitir.isPending} onChange={(e) => permitir.mutate(e.target.checked)} /> Mi arrendatario puede ver y pagar esta cuenta
        </label>
      )}
      <button className="text-sm text-teal-700 underline" onClick={() => setAbierta(!abierta)} aria-expanded={abierta}>
        {abierta ? 'Ocultar movimientos' : 'Ver movimientos'}
      </button>
      {abierta && (
        <ul className="divide-y divide-slate-100 text-sm">
          {movimientos.data?.length === 0 && <li>Sin movimientos.</li>}
          {movimientos.data?.map((m) => (
            <li key={m.id} className="flex gap-2 py-1">
              <span>
                {m.fecha} · {m.concepto}
                {m.recibo && ` (recibo ${m.recibo})`}
              </span>
              <span className="ml-auto">
                {m.tipo === 'abono' ? '−' : ''}
                {pesos(m.valor)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
