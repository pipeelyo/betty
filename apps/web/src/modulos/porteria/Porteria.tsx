import { diaColombia, type MiCopropiedad, type Porteria as Datos, type Unidad, type UnidadPropia } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/cliente';
import { Boton } from '../../ui/Boton';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Esqueleto } from '../../ui/Esqueleto';
import { Titulo } from '../../ui/Icono';
import { Vacio } from '../../ui/Vacio';

type Envio = { ruta: string; cuerpo?: object; metodo?: 'DELETE' };
const chico = 'rounded-lg border border-[var(--marca)] px-3 py-1.5 text-sm font-medium text-[var(--marca)] disabled:opacity-50';
/** El formulario se limpia solo si se guardó: un error no borra lo escrito. */
const alEnviar = (hacer: (cuerpo: object, limpiar: () => void) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const formulario = e.currentTarget;
  const datos = Object.fromEntries(new FormData(formulario));
  hacer(Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== '')), () => formulario.reset());
};

export function Porteria({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const cache = useQueryClient();
  const id = copropiedad.id;
  const enTurno = copropiedad.roles.includes('porteria');
  const reside = copropiedad.roles.some((r) => r === 'propietario' || r === 'arrendatario');
  const datos = useQuery({ queryKey: ['porteria', id], queryFn: () => api<Datos>('/porteria', { copropiedad: id }), refetchInterval: 30_000 });
  const todas = useQuery({ queryKey: ['unidades', id], queryFn: () => api<Unidad[]>('/unidades', { copropiedad: id }), enabled: enTurno });
  const propias = useQuery({ queryKey: ['mis-unidades', id], queryFn: () => api<UnidadPropia[]>('/solicitudes/unidades', { copropiedad: id }), enabled: reside && !enTurno });
  const unidades = enTurno ? todas.data?.map((u) => [u.id, `Torre ${u.torre} · ${u.apto}`]) : propias.data?.map((u) => [u.unidadId, u.unidad]);
  const enviar = useMutation({
    meta: { ok: 'Registrado' },
    mutationFn: ({ ruta, cuerpo = {}, metodo }: Envio) => api(ruta, { copropiedad: id, metodo, ...(metodo === 'DELETE' ? {} : { cuerpo }) }),
    onSettled: () => cache.invalidateQueries({ queryKey: ['porteria', id] }),
  });

  const selector = (
    <label>
      Unidad
      <select className="campo" name="unidadId" required>
        {unidades?.map(([valor, nombre]) => (
          <option key={valor} value={valor}>
            {nombre}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="space-y-4">
      <Titulo icono="porteria">Portería</Titulo>

      {(enTurno || reside) && !!unidades?.length && (
        <form className="tarjeta grid gap-3 sm:grid-cols-3" onSubmit={alEnviar((cuerpo, limpiar) => enviar.mutate({ ruta: '/visitantes', cuerpo }, { onSuccess: limpiar }))}>
          <h3 className="font-semibold sm:col-span-3">{enTurno ? 'Llegó un visitante' : 'Autorizar una visita'}</h3>
          {selector}
          <label>
            Nombre del visitante
            <input className="campo" name="nombre" required maxLength={120} />
          </label>
          <label>
            Placa (si trae carro)
            <input className="campo" name="placa" maxLength={10} />
          </label>
          {/* La portería registra la entrada de ahora; la fecha la pone el servidor. */}
          <label className={enTurno ? 'hidden' : ''}>
            Fecha
            <input className="campo" name="fecha" type="date" min={diaColombia()} defaultValue={diaColombia()} required />
          </label>
          <Boton className="self-end sm:col-start-3" cargando={enviar.isPending}>
            {enTurno ? 'Registrar entrada' : 'Autorizar'}
          </Boton>
        </form>
      )}

      {enTurno && !!unidades?.length && (
        <form className="tarjeta grid gap-3 sm:grid-cols-3" onSubmit={alEnviar((cuerpo, limpiar) => enviar.mutate({ ruta: '/paquetes', cuerpo }, { onSuccess: limpiar }))}>
          <h3 className="font-semibold sm:col-span-3">Llegó un paquete</h3>
          {selector}
          <label>
            Descripción
            <input className="campo" name="descripcion" required maxLength={200} />
          </label>
          <Boton className="self-end" cargando={enviar.isPending}>
            Registrar paquete
          </Boton>
        </form>
      )}

      {datos.isLoading && <Esqueleto />}
      {datos.error && !datos.data && <ErrorAmistoso error={datos.error} reintentar={datos.refetch} />}
      {datos.data && !datos.data.visitantes.length && !datos.data.paquetes.length && (
        <Vacio dibujo="documento" titulo="Sin visitas ni paquetes" texto="Cuando se registre alguno, lo verás aquí." />
      )}

      {!!datos.data?.visitantes.length && (
        <div className="tarjeta">
          <h3 className="mb-2 font-semibold">Visitantes</h3>
          <ul className="divide-y divide-slate-100">
            {datos.data.visitantes.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2 py-2">
                <div className="mr-auto">
                  <p className="font-medium">
                    {v.nombre} {v.placa && <span className="text-sm text-slate-500">· {v.placa}</span>}
                  </p>
                  <p className="text-sm text-slate-600">
                    {v.unidad} · {v.salida ? `Salió ${v.salida}` : v.ingreso ? `Entró ${v.ingreso}` : `Autorizado para el ${v.fecha}`}
                  </p>
                </div>
                {enTurno && !v.salida && (v.ingreso || v.fecha === diaColombia()) && (
                  <button type="button" className={chico} disabled={enviar.isPending} onClick={() => enviar.mutate({ ruta: `/visitantes/${v.id}/${v.ingreso ? 'salida' : 'ingreso'}` })}>
                    {v.ingreso ? 'Registrar salida' : 'Registrar entrada'}
                  </button>
                )}
                {!enTurno && reside && !v.ingreso && (
                  <button type="button" className={chico} disabled={enviar.isPending} onClick={() => enviar.mutate({ ruta: `/visitantes/${v.id}`, metodo: 'DELETE' })}>
                    Retirar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!!datos.data?.paquetes.length && (
        <div className="tarjeta">
          <h3 className="mb-2 font-semibold">Paquetes</h3>
          <ul className="divide-y divide-slate-100">
            {datos.data.paquetes.map((p) => (
              <Paquete key={p.id} paquete={p} entrega={enTurno && !p.entregado} ocupado={enviar.isPending} entregar={(entregadoA) => enviar.mutate({ ruta: `/paquetes/${p.id}/entrega`, cuerpo: { entregadoA } })} />
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-slate-500">Los datos de portería se borran a los 90 días.</p>
    </section>
  );
}

function Paquete({ paquete: p, entrega, ocupado, entregar }: { paquete: Datos['paquetes'][number]; entrega: boolean; ocupado: boolean; entregar: (a: string) => void }) {
  const [a, setA] = useState('');
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <div className="mr-auto">
        <p className="font-medium">{p.descripcion}</p>
        <p className="text-sm text-slate-600">
          {p.unidad} · {p.entregado ? `Entregado a ${p.entregadoA} el ${p.entregado}` : `En portería desde ${p.recibido}`}
        </p>
      </div>
      {entrega && (
        <>
          <input className="campo w-40" aria-label="Quién recibe" placeholder="Quién recibe" maxLength={120} value={a} onChange={(e) => setA(e.target.value)} />
          <button type="button" className={chico} disabled={ocupado || !a.trim()} onClick={() => entregar(a)}>
            Entregar
          </button>
        </>
      )}
    </li>
  );
}
