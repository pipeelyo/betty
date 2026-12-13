import { Icono, Titulo } from '../../ui/Icono';
import { BotonIr, Vacio } from '../../ui/Vacio';
import { SEGMENTOS, type Comunicado, type MiCopropiedad, type Unidad } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/cliente';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Boton } from '../../ui/Boton';
import { Esqueleto } from '../../ui/Esqueleto';

const GRUPOS: Record<(typeof SEGMENTOS)[number], string> = { todos: 'Todos', propietarios: 'Propietarios', arrendatarios: 'Arrendatarios', torre: 'Una torre' };

export function Comunicados({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const id = copropiedad.id;
  const admin = copropiedad.roles.includes('admin');
  const cache = useQueryClient();
  const [segmento, setSegmento] = useState('todos');
  const lista = useQuery({ queryKey: ['comunicados', id], queryFn: () => api<Comunicado[]>('/comunicados', { copropiedad: id }) });
  const unidades = useQuery({ queryKey: ['unidades', id], queryFn: () => api<Unidad[]>('/unidades', { copropiedad: id }), enabled: admin });
  const publicar = useMutation({
    meta: { ok: (d) => `Enviado a ${(d as { destinatarios: number }).destinatarios} personas` },
    mutationFn: (d: FormData) => api<{ destinatarios: number }>('/comunicados', { copropiedad: id, cuerpo: Object.fromEntries(d) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['comunicados', id] }),
  });

  return (
    <section className="space-y-4">
      <Titulo icono="comunicados">Comunicados</Titulo>
      {admin && (
        <form className="tarjeta grid gap-3 sm:grid-cols-3" action={(d) => publicar.mutate(d)}>
          <label className="sm:col-span-3">
            Título
            <input className="campo" name="titulo" required maxLength={120} />
          </label>
          <label className="sm:col-span-3">
            Mensaje
            <textarea className="campo" name="cuerpo" rows={4} required maxLength={4000} />
          </label>
          <label>
            Para
            <select className="campo" name="segmento" value={segmento} onChange={(e) => setSegmento(e.target.value)}>
              {SEGMENTOS.map((s) => (
                <option key={s} value={s}>
                  {GRUPOS[s]}
                </option>
              ))}
            </select>
          </label>
          {segmento === 'torre' && (
            <label>
              Torre
              <select className="campo" name="torre">
                {[...new Set(unidades.data?.map((u) => u.torre))].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          )}
          <Boton className="self-end sm:col-start-3" cargando={publicar.isPending}>
            <span className="inline-flex items-center gap-2">
              <Icono nombre="enviar" /> Publicar
            </span>
          </Boton>
        </form>
      )}
      {lista.isLoading && <Esqueleto />}
      {lista.error && !lista.data && <ErrorAmistoso error={lista.error} reintentar={lista.refetch} />}
      {lista.data?.length === 0 && (
        <Vacio dibujo="megafono" titulo="Aún no hay comunicados" texto={admin ? 'Publica tu primer comunicado para mantener informada a la comunidad.' : 'Cuando la administración publique uno para ti, lo verás aquí.'}>
          {admin && (
            <BotonIr a="input[name=titulo]">
              <Icono nombre="enviar" /> Crear comunicado
            </BotonIr>
          )}
        </Vacio>
      )}
      <ul className="space-y-3">
        {lista.data?.map((c) => (
          <li key={c.id} className="tarjeta space-y-2">
            <h3 className="font-semibold">{c.titulo}</h3>
            <p className="whitespace-pre-line">{c.cuerpo}</p>
            <p className="text-sm text-slate-500">
              {c.fecha} · {c.segmento === 'torre' ? `Torre ${c.torre}` : GRUPOS[c.segmento]}
              {c.destinatarios !== undefined && ` · ${c.destinatarios} personas`}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
