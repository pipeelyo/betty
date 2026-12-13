import { Icono, Titulo } from '../../ui/Icono';
import { BotonIr, Vacio } from '../../ui/Vacio';
import { MAYORIAS, TIPOS_ASAMBLEA, type Asamblea, type AsambleaDetalle, type MiCopropiedad } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router';
import { api } from '../../api/cliente';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Boton } from '../../ui/Boton';
import { Esqueleto } from '../../ui/Esqueleto';
import { TextoRico } from '../../ui/TextoRico';

const EditorRico = lazy(() => import('../../ui/EditorRico'));

const ESTADOS = { borrador: ['Borrador', 'bg-slate-100 text-slate-700'], convocada: ['Convocada', 'bg-amber-100 text-amber-900'], abierta: ['En curso', 'bg-green-100 text-green-900'], cerrada: ['Cerrada', 'bg-slate-200 text-slate-700'] } as const;
const NOMBRES_MAYORIA = { simple: 'Mayoría simple', calificada: 'Mayoría calificada' };

const Estado = ({ estado }: { estado: Asamblea['estado'] }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ESTADOS[estado][1]}`}>{ESTADOS[estado][0]}</span>;

export function Asambleas({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const [params, setParams] = useSearchParams();
  const elegida = params.get('a');
  if (elegida) return <Detalle key={elegida} id={elegida} copropiedad={copropiedad} volver={() => setParams({})} />;
  return <Lista copropiedad={copropiedad} abrir={(a) => setParams({ a })} />;
}

function Lista({ copropiedad, abrir }: { copropiedad: MiCopropiedad; abrir: (id: string) => void }) {
  const id = copropiedad.id;
  const cache = useQueryClient();
  const lista = useQuery({ queryKey: ['asambleas', id], queryFn: () => api<Asamblea[]>('/asambleas', { copropiedad: id }) });
  // El editor pesa: se carga al abrir el formulario. `vez` lo deja en blanco tras guardar.
  const [abierta, setAbierta] = useState(false);
  const [ordenDia, setOrdenDia] = useState('');
  const [vez, setVez] = useState(0);
  const crear = useMutation({
    meta: { ok: 'Asamblea creada en borrador' },
    mutationFn: (d: FormData) => api<{ id: string }>('/asambleas', { copropiedad: id, cuerpo: { ...Object.fromEntries(d), ordenDia } }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['asambleas', id] }),
  });
  const guardar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formulario = e.currentTarget;
    if (!ordenDia) return void toast.error('Escribe el orden del día');
    crear.mutate(new FormData(formulario), {
      onSuccess: () => {
        formulario.reset();
        setOrdenDia('');
        setVez((v) => v + 1);
      },
    });
  };

  return (
    <section className="space-y-4">
      <Titulo icono="asambleas">Asambleas</Titulo>
      {copropiedad.roles.includes('admin') && (
        <details className="tarjeta" onToggle={(e) => e.currentTarget.open && setAbierta(true)}>
          <summary className="cursor-pointer font-medium">Nueva asamblea</summary>
          <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={guardar}>
            <label>
              Tipo
              <select className="campo" name="tipo">
                {TIPOS_ASAMBLEA.map((t) => (
                  <option key={t} value={t}>
                    {t === 'ordinaria' ? 'Ordinaria' : 'Extraordinaria'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fecha
              <input className="campo" name="fecha" type="date" required />
            </label>
            <label>
              Título
              <input className="campo" name="titulo" required maxLength={120} />
            </label>
            <label>
              Lugar o enlace
              <input className="campo" name="lugar" required maxLength={200} />
            </label>
            <div className="sm:col-span-2">
              <p>Orden del día</p>
              {abierta && (
                <Suspense fallback={<Esqueleto />}>
                  <EditorRico key={vez} alCambiar={setOrdenDia} />
                </Suspense>
              )}
            </div>
            <Boton className="sm:col-start-2" cargando={crear.isPending}>
              Guardar borrador
            </Boton>
          </form>
        </details>
      )}
      {lista.isLoading && <Esqueleto />}
      {lista.error && !lista.data && <ErrorAmistoso error={lista.error} reintentar={lista.refetch} />}
      {lista.data?.length === 0 && (
        <Vacio dibujo="documento" titulo="Aún no hay asambleas" texto={copropiedad.roles.includes('admin') ? 'Crea la primera para convocar, registrar asistencia y votar.' : 'Cuando se convoque una, la verás aquí.'}>
          {copropiedad.roles.includes('admin') && (
            <BotonIr a="input[name=titulo]">
              <Icono nombre="mas" /> Nueva asamblea
            </BotonIr>
          )}
        </Vacio>
      )}
      <ul className="space-y-3">
        {lista.data?.map((a) => (
          <li key={a.id}>
            <button type="button" className="tarjeta flex w-full items-center gap-3 text-left hover:border-[var(--marca)]" onClick={() => abrir(a.id)}>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{a.titulo}</span>
                <span className="block text-sm text-slate-500">
                  {a.fecha} · {a.lugar}
                </span>
              </span>
              <Estado estado={a.estado} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Detalle({ id, copropiedad, volver }: { id: string; copropiedad: MiCopropiedad; volver: () => void }) {
  const c = copropiedad.id;
  const admin = copropiedad.roles.includes('admin');
  const cache = useQueryClient();
  const consulta = useQuery({
    queryKey: ['asamblea', c, id],
    queryFn: () => api<AsambleaDetalle>(`/asambleas/${id}`, { copropiedad: c }),
    // Quórum y votaciones en vivo (DES-1).
    refetchInterval: (q) => (q.state.data?.estado === 'abierta' ? 3000 : false),
  });
  const actuar = useMutation({
    meta: { ok: (_, v) => (v as Accion).ok },
    mutationFn: ({ ruta, cuerpo, metodo }: Accion) => api(ruta, { copropiedad: c, cuerpo, metodo }),
    onSettled: () => cache.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('asamblea') }),
  });
  const hacer = (ok: string, ruta: string, cuerpo: unknown = {}, metodo?: 'DELETE') => actuar.mutate({ ok, ruta, cuerpo: metodo ? undefined : cuerpo, metodo });

  const a = consulta.data;
  if (!a)
    return (
      <section className="space-y-4">
        {consulta.error ? <ErrorAmistoso error={consulta.error} reintentar={consulta.refetch} /> : <Esqueleto />}
        <button type="button" className="text-sm underline" onClick={volver}>
          Volver a las asambleas
        </button>
      </section>
    );

  const siguiente = { borrador: ['convocar', 'Convocar', 'Asamblea convocada'], convocada: ['abrir', 'Abrir asamblea', 'Asamblea abierta'], abierta: ['cerrar', 'Cerrar asamblea', 'Asamblea cerrada'], cerrada: null }[a.estado];

  return (
    <section className="space-y-4">
      <button type="button" className="text-sm text-[var(--marca)] underline print:hidden" onClick={volver}>
        ← Asambleas
      </button>
      <div className="tarjeta space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{a.estado === 'cerrada' ? `Acta · ${a.titulo}` : a.titulo}</h2>
          <Estado estado={a.estado} />
        </div>
        <p className="text-sm text-slate-500">
          {a.tipo === 'ordinaria' ? 'Ordinaria' : 'Extraordinaria'} · {a.fecha} · {a.lugar}
        </p>
        <TextoRico valor={a.ordenDia} />
        {admin && siguiente && (
          <Boton className="print:hidden" cargando={actuar.isPending && actuar.variables?.ruta.endsWith(siguiente[0])} onClick={() => hacer(siguiente[2], `/asambleas/${id}/${siguiente[0]}`)}>
            {siguiente[1]}
          </Boton>
        )}
      </div>

      {(a.estado === 'abierta' || a.estado === 'cerrada') && (
        <div className="tarjeta space-y-2">
          <div className="flex items-baseline gap-2">
            <h3 className="font-semibold">Quórum</h3>
            <span className={`ml-auto text-2xl font-bold ${a.quorum.hay ? 'text-green-700' : 'text-amber-700'}`}>{a.quorum.porcentaje}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-200" role="progressbar" aria-label="Coeficientes presentes" aria-valuenow={a.quorum.porcentaje} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-2 rounded-full bg-[var(--marca)] transition-all" style={{ width: `${Math.min(a.quorum.porcentaje, 100)}%` }} />
          </div>
          <p className="text-sm text-slate-500">
            {a.quorum.unidades} unidades presentes o representadas · {a.quorum.hay ? 'hay quórum' : `se necesita más del ${a.quorum.minimo}% y al menos dos unidades`}
          </p>
        </div>
      )}

      {!!a.unidades.length && a.estado !== 'borrador' && (
        <div className="tarjeta">
          <h3 className="mb-1 font-semibold">{a.estado === 'convocada' ? 'Unidades y poderes' : 'Asistencia'}</h3>
          <ul className="divide-y divide-slate-100">
            {a.unidades.map((u) => (
              <li key={u.unidadId} className="flex flex-wrap items-center gap-2 py-2">
                <span className="flex-1">
                  {u.unidad}
                  <span className="block text-sm text-slate-500">
                    {u.asistencia === 'presente' ? 'Presente' : u.asistencia === 'poder' ? `Representada por ${u.apoderado}` : u.apoderado ? `Poder a ${u.apoderado}` : 'Sin registrar'}
                  </span>
                </span>
                {u.puedeRegistrar && (
                  <button type="button" className="boton text-sm" disabled={actuar.isPending} onClick={() => hacer('Asistencia registrada', `/asambleas/${id}/asistencia`, { unidadId: u.unidadId })}>
                    Registrar asistencia
                  </button>
                )}
                {u.puedeRevocar && (
                  <button type="button" className="text-sm text-red-700 underline" disabled={actuar.isPending} onClick={() => hacer('Poder revocado', `/asambleas/${id}/poderes/${u.unidadId}`, undefined, 'DELETE')}>
                    Revocar poder
                  </button>
                )}
                {u.puedeDarPoder && (
                  <form className="flex w-full flex-wrap gap-2" action={(d) => hacer('Poder otorgado', `/asambleas/${id}/poderes`, { unidadId: u.unidadId, email: d.get('email') })}>
                    <input className="campo max-w-xs flex-1" name="email" type="email" placeholder="Correo de quien te representa" aria-label={`Correo del apoderado de ${u.unidad}`} required />
                    <button type="submit" className="rounded-lg border border-slate-300 px-3 text-sm" disabled={actuar.isPending}>
                      Dar poder
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.votaciones.map((v) => (
        <div key={v.id} className="tarjeta space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{v.pregunta}</h3>
            <span className="text-sm text-slate-500">
              {NOMBRES_MAYORIA[v.mayoria]} · {v.estado === 'abierta' ? 'votación abierta' : 'cerrada'}
            </span>
          </div>
          {v.resultado && (
            <ul className="space-y-1">
              {v.opciones.map((o, i) => (
                <li key={o}>
                  <div className="flex text-sm">
                    <span>{o}</span>
                    <span className="ml-auto">{v.resultado!.porcentajes[i]}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100">
                    <div className="h-1.5 rounded-full bg-[var(--marca)]" style={{ width: `${Math.min(v.resultado!.porcentajes[i], 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {v.estado === 'cerrada' && v.resultado && (
            <p className="font-medium">{v.resultado.ganadora ? `Aprobado: ${v.resultado.ganadora}` : 'Ninguna opción alcanzó la mayoría'} ({v.resultado.votos} votos)</p>
          )}
          {v.porVotar.map((u) => (
            <div key={u.unidadId} className="flex flex-wrap items-center gap-2 print:hidden">
              <span className="text-sm">Voto de {u.unidad}:</span>
              {v.opciones.map((o, i) => (
                <button type="button" key={o} className="boton" disabled={actuar.isPending} onClick={() => hacer('Voto registrado', `/votaciones/${v.id}/votos`, { unidadId: u.unidadId, opcion: i })}>
                  {o}
                </button>
              ))}
            </div>
          ))}
          {admin && v.estado === 'abierta' && (
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm print:hidden" disabled={actuar.isPending} onClick={() => hacer('Votación cerrada', `/votaciones/${v.id}/cierre`)}>
              Cerrar votación
            </button>
          )}
        </div>
      ))}

      {admin && a.estado === 'abierta' && (
        <form
          className="tarjeta grid gap-3 sm:grid-cols-2 print:hidden"
          action={(d) => hacer('Votación abierta', `/asambleas/${id}/votaciones`, { pregunta: d.get('pregunta'), mayoria: d.get('mayoria'), opciones: String(d.get('opciones')).split('\n').map((o) => o.trim()).filter(Boolean) })}
        >
          <label className="sm:col-span-2">
            Pregunta
            <input className="campo" name="pregunta" required maxLength={300} />
          </label>
          <label>
            Opciones (una por línea)
            <textarea className="campo" name="opciones" rows={3} defaultValue={'Sí\nNo'} required />
          </label>
          <label>
            Mayoría exigida
            <select className="campo" name="mayoria">
              {MAYORIAS.map((m) => (
                <option key={m} value={m}>
                  {NOMBRES_MAYORIA[m]}
                </option>
              ))}
            </select>
          </label>
          <Boton className="sm:col-start-2" disabled={actuar.isPending}>
            Abrir votación
          </Boton>
        </form>
      )}

      {a.estado === 'cerrada' && (
        <div className="space-y-8">
          <button type="button" className="boton print:hidden" onClick={() => window.print()}>
            Imprimir acta
          </button>
          <div className="hidden gap-16 pt-12 print:flex">
            <p className="flex-1 border-t border-black pt-1">Presidente</p>
            <p className="flex-1 border-t border-black pt-1">Secretario</p>
          </div>
        </div>
      )}
    </section>
  );
}

interface Accion {
  ok: string;
  ruta: string;
  cuerpo?: unknown;
  metodo?: 'DELETE';
}
