import type { MiCopropiedad, Perfil } from '@betty/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';
import { api, ErrorApi } from '../api/cliente';
import { EsqueletoPagina } from '../ui/Esqueleto';
import { Certificados } from '../modulos/documentos/Certificados';
import { Cartera } from '../modulos/finanzas/Cartera';
import { Permisos } from '../modulos/solicitudes/Permisos';
import { Unidades } from '../modulos/copropiedad/Unidades';
import { Menu, type Seccion } from './Menu';

export function Panel({ alSalir }: { alSalir: () => void }) {
  const perfil = useQuery({ queryKey: ['me'], queryFn: () => api<Perfil>('/me') });
  const mias = useQuery({ queryKey: ['copropiedades'], queryFn: () => api<MiCopropiedad[]>('/copropiedades') });
  const error = perfil.error ?? mias.error;
  const vencida = error instanceof ErrorApi && error.estado === 401;
  useEffect(() => {
    if (vencida) alSalir();
  }, [vencida, alSalir]);

  if (error) return <p role="alert" className="p-4">{error.message}</p>;
  if (!perfil.data || !mias.data) return <EsqueletoPagina />;
  if (!mias.data.length) return <p className="p-4">Tu usuario no tiene copropiedades asignadas.</p>;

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
    permisos: tiene('admin', 'consejo', 'propietario', 'arrendatario', 'porteria'),
    certificados: tiene('admin', 'revisor', 'propietario', 'arrendatario'),
    cartera: tiene('admin', 'consejo', 'revisor', 'contador', 'propietario', 'arrendatario'),
  };
  const secciones = (Object.keys(ve) as Seccion[]).filter((s) => ve[s]);
  const actual = secciones.find((s) => s === seccion) ?? 'unidades';
  const Pantalla = { unidades: Unidades, permisos: Permisos, certificados: Certificados, cartera: Cartera }[actual];
  return (
    <Menu perfil={perfil} mias={mias} activa={activa} secciones={secciones} actual={actual} alSalir={alSalir}>
      <Pantalla key={activa.id} copropiedad={activa} />
    </Menu>
  );
}
