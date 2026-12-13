import { Titulo } from '../../ui/Icono';
import { Vacio } from '../../ui/Vacio';
import { TIPOS_CERTIFICADO, type Certificado, type MiCopropiedad, type UnidadPropia } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api, pesos } from '../../api/cliente';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Boton } from '../../ui/Boton';
import { Esqueleto } from '../../ui/Esqueleto';
import { Tarjeta, TIPOS } from '../solicitudes/Tarjeta';

export function Certificados({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const cache = useQueryClient();
  const id = copropiedad.id;
  const pide = copropiedad.roles.some((r) => r === 'propietario' || r === 'arrendatario');
  const lista = useQuery({ queryKey: ['certificados', id], queryFn: () => api<Certificado[]>('/certificados', { copropiedad: id }) });
  const unidades = useQuery({ queryKey: ['mis-unidades', id], queryFn: () => api<UnidadPropia[]>('/solicitudes/unidades', { copropiedad: id }), enabled: pide });
  const pedir = useMutation({
    meta: { ok: 'Certificado solicitado' },
    mutationFn: (d: FormData) => api('/certificados', { copropiedad: id, cuerpo: Object.fromEntries(d) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['certificados', id] }),
  });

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
            <select className="campo" name="tipo">
              {TIPOS_CERTIFICADO.map((t) => (
                <option key={t} value={t}>
                  {TIPOS[`certificado_${t}`]}
                </option>
              ))}
            </select>
          </label>
          <Boton className="self-end" cargando={pedir.isPending}>
            Solicitar
          </Boton>
        </form>
      )}
      {lista.isLoading && <Esqueleto />}
      {lista.error && !lista.data && <ErrorAmistoso error={lista.error} reintentar={lista.refetch} />}
      {lista.data?.length === 0 && (
        <Vacio dibujo="documento" titulo="Aún no hay certificados" texto={pide ? 'Solicita el primero con el formulario de arriba.' : 'Aquí verás los que pidan los residentes.'} />
      )}
      <ul className="space-y-3">
        {lista.data?.map((c) => (
          <Tarjeta key={c.id} solicitud={c} copropiedadId={id} titulo={TIPOS[c.tipo]} detalle={`Pedido para ${c.unidad}`}>
            {c.codigo && (
              <p className="text-sm">
                Emitido el {c.emitido} a nombre de {c.nombre}
                {c.saldo !== undefined && ` · saldo ${pesos(c.saldo)}`} · código{' '}
                <Link className="font-mono font-semibold text-teal-700 underline" to={`/verificar/${c.codigo}`} target="_blank">
                  {c.codigo}
                </Link>
              </p>
            )}
          </Tarjeta>
        ))}
      </ul>
    </section>
  );
}
