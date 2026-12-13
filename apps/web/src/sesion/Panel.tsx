import type { MiCopropiedad, Perfil } from '@betty/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import { api, ErrorApi } from '../api/cliente';
import { Unidades } from '../modulos/copropiedad/Unidades';

export function Panel({ alSalir }: { alSalir: () => void }) {
  const perfil = useQuery({ queryKey: ['me'], queryFn: () => api<Perfil>('/me') });
  const mias = useQuery({ queryKey: ['copropiedades'], queryFn: () => api<MiCopropiedad[]>('/copropiedades') });
  const error = perfil.error ?? mias.error;
  const vencida = error instanceof ErrorApi && error.estado === 401;
  useEffect(() => {
    if (vencida) alSalir();
  }, [vencida, alSalir]);

  if (error) return <p role="alert" className="p-4">{error.message}</p>;
  if (!perfil.data || !mias.data) return <p className="p-4">Cargando…</p>;
  if (!mias.data.length) return <p className="p-4">Tu usuario no tiene copropiedades asignadas.</p>;

  return (
    <Routes>
      <Route path="/c/:id" element={<Activa perfil={perfil.data} mias={mias.data} alSalir={alSalir} />} />
      <Route path="*" element={<Navigate to={`/c/${mias.data[0].id}`} replace />} />
    </Routes>
  );
}

/** La copropiedad activa vive en la URL: recargar o compartir el enlace conserva el contexto. */
function Activa({ perfil, mias, alSalir }: { perfil: Perfil; mias: MiCopropiedad[]; alSalir: () => void }) {
  const ir = useNavigate();
  const { id } = useParams();
  const activa = mias.find((c) => c.id === id);
  if (!activa) return <Navigate to={`/c/${mias[0].id}`} replace />;
  return (
    <>
      <header className="text-white" style={{ background: activa.color }}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 p-4">
          <strong className="text-lg">{activa.nombre}</strong>
          {mias.length > 1 && (
            <select aria-label="Cambiar de copropiedad" className="rounded-lg bg-white px-2 py-1 text-slate-900" value={activa.id} onChange={(e) => ir(`/c/${e.target.value}`)}>
              {mias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}
          <span className="ml-auto text-sm">
            {perfil.nombre} · {activa.roles.join(', ')}
          </span>
          <button className="rounded-lg border border-white px-3 py-1 text-sm" onClick={alSalir}>
            Salir
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4">
        <Unidades key={activa.id} copropiedad={activa} />
      </main>
    </>
  );
}
