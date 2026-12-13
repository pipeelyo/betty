import type { MiCopropiedad, Perfil } from '@betty/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router';

// Trazos de 24×24; evita una librería de iconos para cuatro dibujos.
const ICONOS = {
  unidades: 'M4 21V5l8-2v18M12 8l8 2v11M3 21h18M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2',
  permisos: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-4',
  certificados: 'M6 3h9l4 4v7M14 3v5h5M6 3v18h6M17 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6M15 20v2l2-1 2 1v-2',
  cartera: 'M4 7h14a2 2 0 0 1 2 2v10H4a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3M16 13h4',
};
export type Seccion = keyof typeof ICONOS;
const NOMBRES: Record<Seccion, string> = { unidades: 'Unidades', permisos: 'Permisos', certificados: 'Certificados', cartera: 'Cartera' };
const ROLES: Record<string, string> = {
  admin: 'Administración',
  consejo: 'Consejo',
  revisor: 'Revisoría fiscal',
  contador: 'Contabilidad',
  comite: 'Comité de convivencia',
  propietario: 'Propietario',
  arrendatario: 'Arrendatario',
  porteria: 'Portería',
};

const Icono = ({ seccion }: { seccion: Seccion }) => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONOS[seccion]} />
  </svg>
);

/** Barra lateral en escritorio; en celular, barra superior y navegación abajo. */
export function Menu({ perfil, mias, activa, secciones, actual, alSalir, children }: {
  perfil: Perfil;
  mias: MiCopropiedad[];
  activa: MiCopropiedad;
  secciones: Seccion[];
  actual: Seccion;
  alSalir: () => void;
  children: ReactNode;
}) {
  const ir = useNavigate();
  const rol = activa.roles.map((r) => ROLES[r] ?? r).join(' · ');
  const iniciales = perfil.nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  const enlaces = (clase: (activo: boolean) => string) =>
    secciones.map((s) => (
      <NavLink key={s} to={s === 'unidades' ? `/c/${activa.id}` : `/c/${activa.id}/${s}`} className={clase(s === actual)} aria-current={s === actual ? 'page' : undefined}>
        <Icono seccion={s} />
        <span>{NOMBRES[s]}</span>
      </NavLink>
    ));
  const selector = mias.length > 1 && (
    <select
      aria-label="Cambiar de copropiedad"
      className="w-full rounded-lg border border-white/30 bg-white/10 px-2 py-1.5 text-sm text-white [&>option]:text-slate-900"
      value={activa.id}
      onChange={(e) => ir(`/c/${e.target.value}`)}
    >
      {mias.map((c) => (
        <option key={c.id} value={c.id}>
          {c.nombre}
        </option>
      ))}
    </select>
  );

  return (
    <div className="min-h-screen md:flex" style={{ '--marca': activa.color } as CSSProperties}>
      <aside className="hidden w-64 shrink-0 flex-col gap-6 p-4 text-white md:sticky md:top-0 md:flex md:h-screen print:hidden" style={{ background: activa.color }}>
        <div className="space-y-3">
          <p className="text-2xl font-bold tracking-tight">Betty</p>
          {selector || <p className="font-medium leading-tight">{activa.nombre}</p>}
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {enlaces((activo) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${activo ? 'bg-white text-slate-900 shadow' : 'text-white/90 hover:bg-white/15'}`)}
        </nav>
        <div className="mt-auto space-y-3 border-t border-white/20 pt-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-white/20 text-sm font-semibold">{iniciales}</span>
            <span className="min-w-0 text-sm leading-tight">
              <span className="block truncate font-medium">{perfil.nombre}</span>
              <span className="block truncate text-white/75">{rol}</span>
            </span>
          </div>
          <button className="w-full rounded-lg border border-white/40 py-1.5 text-sm hover:bg-white/15" onClick={alSalir}>
            Salir
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-10 space-y-2 px-4 py-3 text-white md:hidden print:hidden" style={{ background: activa.color }}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 leading-tight">
            <p className="truncate font-semibold">{activa.nombre}</p>
            <p className="truncate text-xs text-white/75">
              {perfil.nombre} · {rol}
            </p>
          </div>
          <button className="ml-auto rounded-lg border border-white/40 px-3 py-1 text-sm" onClick={alSalir}>
            Salir
          </button>
        </div>
        {selector}
      </header>

      <main className="mx-auto w-full max-w-5xl p-4 pb-24 md:p-8">{children}</main>

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white md:hidden print:hidden">
        {enlaces((activo) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${activo ? 'font-semibold text-slate-900' : 'text-slate-500'}`)}
      </nav>
    </div>
  );
}
