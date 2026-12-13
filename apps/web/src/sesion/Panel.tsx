import type { MiCopropiedad, Perfil } from '@betty/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';
import { api, ErrorApi } from '../api/cliente';
import { Barrera, ErrorAmistoso, SinCopropiedades } from '../ui/ErrorAmistoso';
import { EsqueletoPagina } from '../ui/Esqueleto';
import { Certificados } from '../modulos/documentos/Certificados';
import { Cartera } from '../modulos/finanzas/Cartera';
import { Permisos } from '../modulos/solicitudes/Permisos';
import { Comunicados } from '../modulos/comunicaciones/Comunicados';
import { Ajustes } from '../modulos/copropiedad/Ajustes';
import { Residentes } from '../modulos/copropiedad/Residentes';
import { Reservas } from '../modulos/operacion/Reservas';
import { Porteria } from '../modulos/porteria/Porteria';
import { Unidades } from '../modulos/copropiedad/Unidades';
import { Asambleas } from '../modulos/gobierno/Asambleas';
import { Menu, type Seccion } from './Menu';

export function Panel({ alSalir }: { alSalir: () => void }) {
  // Si la API se estaba reiniciando, la pantalla de error se recupera sola.
  const alFallar = (q: { state: { status: string } }) => (q.state.status === 'error' ? 5000 : false);
  const perfil = useQuery({ queryKey: ['me'], queryFn: () => api<Perfil>('/me'), refetchInterval: alFallar });
  const mias = useQuery({ queryKey: ['copropiedades'], queryFn: () => api<MiCopropiedad[]>('/copropiedades'), refetchInterval: alFallar });
  const error = perfil.error ?? mias.error;
  const vencida = error instanceof ErrorApi && error.estado === 401;
  useEffect(() => {
    if (vencida) alSalir();
  }, [vencida, alSalir]);

  if (error && !(perfil.data && mias.data))
    return (
      <main className="grid min-h-screen place-items-center p-4">
        <ErrorAmistoso error={error} reintentar={() => Promise.all([perfil.refetch(), mias.refetch()])} />
      </main>
    );
  if (!perfil.data || !mias.data) return <EsqueletoPagina />;
  if (!mias.data.length)
    return (
      <main className="grid min-h-screen place-items-center p-4">
        <SinCopropiedades reintentar={() => mias.refetch()} alSalir={alSalir} />
      </main>
    );

  return (
    <Routes>
      <Route path="/c/:id/:seccion?" element={<Activa perfil={perfil.data} mias={mias.data} alSalir={alSalir} />} />
      <Route path="*" element={<Navigate to={`/c/${mias.data[0].id}`} replace />} />
    </Routes>
  );
}

/** La copropiedad activa vive en la URL: recargar o compartir el enlace conserva el contexto. */
function Activa({ perfil, mias, alSalir }: { perfil: Perfil; mias: MiCopropiedad[]; alSalir: () => void }) {
  const { id, seccion } = useParams();
  const activa = mias.find((c) => c.id === id);
  if (!activa) return <Navigate to={`/c/${mias[0].id}`} replace />;

  const tiene = (...roles: string[]) => activa.roles.some((r) => roles.includes(r));
  // La API decide el acceso; esto solo oculta lo que respondería 403.
  const ve: Record<Seccion, boolean> = {
    unidades: activa.roles.some((r) => r !== 'comite'),
    residentes: tiene('admin'),
    comunicados: activa.roles.some((r) => r !== 'comite'),
    asambleas: tiene('admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario'),
    reservas: tiene('admin', 'propietario', 'arrendatario', 'porteria'),
    porteria: tiene('admin', 'porteria', 'propietario', 'arrendatario'),
    permisos: tiene('admin', 'consejo', 'propietario', 'arrendatario', 'porteria'),
    certificados: tiene('admin', 'revisor', 'propietario', 'arrendatario'),
    cartera: tiene('admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario'),
    ajustes: tiene('admin'),
  };
  const secciones = (Object.keys(ve) as Seccion[]).filter((s) => ve[s]);
  const actual = secciones.find((s) => s === seccion) ?? 'unidades';
  const Pantalla = { unidades: Unidades, comunicados: Comunicados, asambleas: Asambleas, permisos: Permisos, certificados: Certificados, cartera: Cartera, residentes: Residentes, reservas: Reservas, porteria: Porteria, ajustes: Ajustes }[actual];
  return (
    <Menu perfil={perfil} mias={mias} activa={activa} secciones={secciones} actual={actual} alSalir={alSalir}>
      <Barrera key={`${activa.id}/${actual}`}>
        <Pantalla key={activa.id} copropiedad={activa} />
      </Barrera>
    </Menu>
  );
}
