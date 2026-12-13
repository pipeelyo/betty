import type { Asamblea, Certificado, Comunicado, CuentaUnidad, MiCopropiedad, Porteria, Reserva, Solicitud } from '@betty/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../api/cliente';
import { leidos } from '../modulos/comunicaciones/leidos';
import type { Seccion } from './Menu';

/** Cuántas cosas esperan al usuario en cada sección. Comparte la caché con las pantallas. */
export function usePendientes(usuarioId: string, copropiedad: MiCopropiedad, secciones: Seccion[], actual: Seccion): Partial<Record<Seccion, number>> {
  const id = copropiedad.id;
  const cache = useQueryClient();
  const esAdmin = copropiedad.roles.includes('admin');
  // Solo quien reside debe cuotas; a los demás el saldo ajeno no les es un pendiente.
  const reside = copropiedad.roles.some((r) => r === 'propietario' || r === 'arrendatario') && !esAdmin;
  const consulta = <T>(clave: string, ruta: string, activa: boolean) =>
    ({ queryKey: [clave, id], queryFn: () => api<T>(ruta, { copropiedad: id }), enabled: activa, refetchInterval: 30_000 }) as const;

  const solicitudes = useQuery(consulta<Solicitud[]>('solicitudes', '/solicitudes', secciones.includes('permisos')));
  const certificados = useQuery(consulta<Certificado[]>('certificados', '/certificados', secciones.includes('certificados')));
  const comunicados = useQuery(consulta<Comunicado[]>('comunicados', '/comunicados', secciones.includes('comunicados') && !esAdmin));
  const asambleas = useQuery(consulta<Asamblea[]>('asambleas', '/asambleas', secciones.includes('asambleas')));
  const cuentas = useQuery(consulta<CuentaUnidad[]>('cartera', '/cartera', reside));
  const reservas = useQuery(consulta<Reserva[]>('reservas', '/reservas', secciones.includes('reservas')));
  const porteria = useQuery(consulta<Porteria>('porteria', '/porteria', secciones.includes('porteria')));
  const vistos = useQuery({ queryKey: ['leidos', usuarioId, id], queryFn: () => leidos.de(usuarioId, id) });

  // Al entrar a Comunicados, todo lo que se ve queda leído.
  useEffect(() => {
    if (actual !== 'comunicados' || !comunicados.data) return;
    const ids = comunicados.data.map((c) => c.id);
    leidos.guardar(usuarioId, id, ids);
    cache.setQueryData(['leidos', usuarioId, id], ids);
  }, [actual, comunicados.data, usuarioId, id, cache]);

  return {
    reservas: reservas.data?.filter((r) => r.puedeDecidir).length,
    porteria: porteria.data?.paquetes.filter((p) => !p.entregado).length,
    permisos: solicitudes.data?.filter((s) => s.puedeDecidir).length,
    certificados: certificados.data?.filter((s) => s.puedeDecidir).length,
    comunicados: comunicados.data?.filter((c) => !vistos.data?.includes(c.id)).length,
    asambleas: asambleas.data?.filter((a) => a.estado === 'convocada' || a.estado === 'abierta').length,
    cartera: cuentas.data?.filter((c) => c.saldo > 0).length,
  };
}
