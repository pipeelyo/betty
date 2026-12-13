import { Titulo } from '../../ui/Icono';
import { Vacio } from '../../ui/Vacio';
import { TIPOS_CERTIFICADO, type Certificado, type MiCopropiedad, type Plantilla, type UnidadPropia } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, pesos } from '../../api/cliente';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Boton } from '../../ui/Boton';
import { Esqueleto } from '../../ui/Esqueleto';
import { TextoRico } from '../../ui/TextoRico';
import { Plantillas } from './Plantillas';
import { Tarjeta, TIPOS } from '../solicitudes/Tarjeta';

export function Certificados({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const cache = useQueryClient();
  const id = copropiedad.id;
  const pide = copropiedad.roles.some((r) => r === 'propietario' || r === 'arrendatario');
  const lista = useQuery({ queryKey: ['certificados', id], queryFn: () => api<Certificado[]>('/certificados', { copropiedad: id }) });
  const unidades = useQuery({ queryKey: ['mis-unidades', id], queryFn: () => api<UnidadPropia[]>('/solicitudes/unidades', { copropiedad: id }), enabled: pide });
  const admin = copropiedad.roles.includes('admin');
  const [params, setParams] = useSearchParams();
  const plantillas = useQuery({ queryKey: ['plantillas', id], queryFn: () => api<Plantilla[]>('/plantillas', { copropiedad: id }), enabled: pide || admin });
  const [que, setQue] = useState(`tipo:${TIPOS_CERTIFICADO[0]}`);
  const pideCampos = plantillas.data?.find((p) => `plantillaId:${p.id}` === que)?.pide ?? [];
  const pedir = useMutation({
    meta: { ok: 'Certificado solicitado' },
    mutationFn: (d: FormData) => {
      // El valor es «tipo:paz_y_salvo» o «plantillaId:<id>».
      const [campo, valor] = String(d.get('que')).split(':');
      const datos = Object.fromEntries(pideCampos.map((c) => [c.clave, d.get(`dato:${c.clave}`)]));
      return api('/certificados', { copropiedad: id, cuerpo: { unidadId: d.get('unidadId'), [campo]: valor, datos } });
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['certificados', id] }),
  });

  const abierto = lista.data?.find((c) => c.id === params.get('c') && c.cuerpo);
  if (abierto)
    return (
      <section className="space-y-4">
        <button type="button" className="text-sm text-[var(--marca)] underline print:hidden" onClick={() => setParams({})}>
          ← Certificados
        </button>
        <article className="tarjeta space-y-4 px-8 py-10 print:border-0 print:shadow-none">
          <h1 className="text-center text-2xl font-bold">{abierto.titulo}</h1>
          <TextoRico valor={abierto.cuerpo!} />
          <p className="border-t border-slate-200 pt-4 text-sm text-slate-500">
            {copropiedad.nombre} · emitido el {abierto.emitido} · código de verificación <span className="font-mono font-semibold">{abierto.codigo}</span>
          </p>
        </article>
        <button type="button" className="boton print:hidden" onClick={() => window.print()}>
          Imprimir
        </button>
      </section>
    );

  return (
    <section className="space-y-4">
      <Titulo icono="certificados">Certificados</Titulo>
      {pide && !!unidades.data?.length && (
        <form className="tarjeta grid gap-3 sm:grid-cols-3" action={(d) => pedir.mutate(d)}>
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
            Certificado
            <select className="campo" name="que" value={que} onChange={(e) => setQue(e.target.value)}>
              {TIPOS_CERTIFICADO.map((t) => (
                <option key={t} value={`tipo:${t}`}>
                  {TIPOS[`certificado_${t}`]}
                </option>
              ))}
              {plantillas.data?.map((p) => (
                <option key={p.id} value={`plantillaId:${p.id}`}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
          {pideCampos.map((c) => (
            <label key={c.clave} className="sm:col-span-3">
              {c.etiqueta}
              <input className="campo" name={`dato:${c.clave}`} required maxLength={200} />
            </label>
          ))}
          <Boton className="self-end sm:col-start-3" cargando={pedir.isPending}>
            Solicitar
          </Boton>
        </form>
      )}
      {admin && <Plantillas copropiedadId={id} plantillas={plantillas.data ?? []} />}
      {lista.isLoading && <Esqueleto />}
      {lista.error && !lista.data && <ErrorAmistoso error={lista.error} reintentar={lista.refetch} />}
      {lista.data?.length === 0 && (
        <Vacio dibujo="documento" titulo="Aún no hay certificados" texto={pide ? 'Solicita el primero con el formulario de arriba.' : 'Aquí verás los que pidan los residentes.'} />
      )}
      <ul className="space-y-3">
        {lista.data?.map((c) => (
          <Tarjeta key={c.id} solicitud={c} copropiedadId={id} titulo={c.titulo ?? TIPOS[c.tipo]} detalle={`Pedido para ${c.unidad}`}>
            {c.codigo && (
              <p className="text-sm">
                Emitido el {c.emitido} a nombre de {c.nombre}
                {c.saldo !== undefined && ` · saldo ${pesos(c.saldo)}`} · código{' '}
                <Link className="font-mono font-semibold text-teal-700 underline" to={`/verificar/${c.codigo}`} target="_blank">
                  {c.codigo}
                </Link>
              </p>
            )}
            {c.datos?.map((d) => (
              <p key={d.etiqueta} className="text-sm">
                <span className="text-slate-500">{d.etiqueta}:</span> {d.valor}
              </p>
            ))}
            {c.cuerpo && (
              <button type="button" className="boton" onClick={() => setParams({ c: c.id })}>
                Ver e imprimir
              </button>
            )}
          </Tarjeta>
        ))}
      </ul>
    </section>
  );
}
