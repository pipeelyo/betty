import type { CuentaUnidad, MiCopropiedad, Movimiento, PagoRegistrado } from '@betty/contracts';
import { Titulo } from '../../ui/Icono';
import { Vacio } from '../../ui/Vacio';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, pesos } from '../../api/cliente';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Boton } from '../../ui/Boton';
import { Esqueleto } from '../../ui/Esqueleto';

export function Cartera({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const id = copropiedad.id;
  const admin = copropiedad.roles.includes('admin');
  const cache = useQueryClient();
  const cuentas = useQuery({ queryKey: ['cartera', id], queryFn: () => api<CuentaUnidad[]>('/cartera', { copropiedad: id }) });
  const cargar = useMutation({
    meta: { ok: 'Cargo registrado' },
    mutationFn: (d: FormData) =>
      api('/cartera/cargos', {
        copropiedad: id,
        cuerpo: { unidadId: d.get('unidadId') || undefined, concepto: d.get('concepto'), valor: Number(d.get('valor')), vence: d.get('vence') },
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['cartera', id] }),
  });

  return (
    <section className="space-y-4">
      <Titulo icono="cartera">Cartera</Titulo>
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
          <Boton className="sm:col-start-4" cargando={cargar.isPending}>
            Registrar cargo
          </Boton>
        </form>
      )}
      {cuentas.isLoading && <Esqueleto />}
      {cuentas.error && !cuentas.data && <ErrorAmistoso error={cuentas.error} reintentar={cuentas.refetch} />}
      {cuentas.data?.length === 0 && (
        <Vacio dibujo="billetera" titulo="No tienes cuentas visibles" texto="Si arriendas, pide a tu propietario que habilite el pago." />
      )}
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
    meta: { ok: (d) => `Recibo ${(d as PagoRegistrado).recibo} por ${pesos((d as PagoRegistrado).valor)}` },
    mutationFn: (d: FormData) =>
      api<PagoRegistrado>(`/cartera/${c.unidadId}/pagos`, { copropiedad: copropiedadId, cuerpo: { valor: Number(d.get('valor')), referencia: d.get('referencia') || undefined } }),
    onSuccess: refrescar,
  });
  const permitir = useMutation({
    meta: { ok: (_, permite) => (permite ? 'Tu arrendatario ya puede pagar' : 'Pago del arrendatario desactivado') },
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
          <Boton cargando={pagar.isPending}>
            {admin ? 'Registrar pago' : 'Pagar (simulado)'}
          </Boton>
        </form>
      )}
      {c.esPropietario && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={c.arrendatarioPaga} disabled={permitir.isPending} onChange={(e) => permitir.mutate(e.target.checked)} /> Mi arrendatario puede ver y pagar esta cuenta
        </label>
      )}
      <button type="button" className="text-sm text-teal-700 underline" onClick={() => setAbierta(!abierta)} aria-expanded={abierta}>
        {abierta ? 'Ocultar movimientos' : 'Ver movimientos'}
      </button>
      {abierta && (
        <ul className="divide-y divide-slate-100 text-sm">
          {movimientos.isLoading && <li className="py-2"><Esqueleto filas={1} /></li>}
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
