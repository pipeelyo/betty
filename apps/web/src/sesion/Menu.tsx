import type { MiCopropiedad, Perfil } from '@betty/contracts';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { usePendientes } from './usePendientes';

// Trazos de 24×24; evita una librería de iconos para unos pocos dibujos.
const ICONOS = {
  unidades: 'M4 21V5l8-2v18M12 8l8 2v11M3 21h18M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2',
  comunicados: 'M3 11v2a1 1 0 0 0 1 1h3l8 5V5l-8 5H4a1 1 0 0 0-1 1M19 9a4 4 0 0 1 0 6M7 14l1 6h3l-1-5',
  asambleas: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6',
  permisos: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-4',
  certificados: 'M6 3h9l4 4v7M14 3v5h5M6 3v18h6M17 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6M15 20v2l2-1 2 1v-2',
  cartera: 'M4 7h14a2 2 0 0 1 2 2v10H4a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3M16 13h4',
};
export type Seccion = keyof typeof ICONOS;
const NOMBRES: Record<Seccion, string> = { unidades: 'Unidades', comunicados: 'Comunicados', asambleas: 'Asambleas', permisos: 'Permisos', certificados: 'Certificados', cartera: 'Cartera' };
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
const SALIR = 'M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H9';
const RECOGER = 'M11 7l-5 5 5 5M18 7l-5 5 5 5';
const CLAVE_RECOGIDO = 'betty_menu_recogido';

const Icono = ({ trazo, className = '' }: { trazo: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`size-5 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={trazo} />
  </svg>
);

const Insignia = ({ n, className = '' }: { n?: number; className?: string }) =>
  n ? (
    <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-[var(--marca)] px-1 text-[11px] font-semibold text-white ${className}`}>
      {n > 99 ? '99+' : n}
      <span className="sr-only"> pendientes</span>
    </span>
  ) : null;

/** Barra lateral recogible en escritorio; en celular, barra superior y navegación abajo. */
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
  const pendientes = usePendientes(perfil.id, activa, secciones, actual);
  const [recogido, setRecogido] = useState(localStorage.getItem(CLAVE_RECOGIDO) === '1');
  const recoger = () => {
    localStorage.setItem(CLAVE_RECOGIDO, recogido ? '0' : '1');
    setRecogido(!recogido);
  };
  const rol = activa.roles.map((r) => ROLES[r] ?? r).join(' · ');
  const iniciales = perfil.nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  const ruta = (s: Seccion) => (s === 'unidades' ? `/c/${activa.id}` : `/c/${activa.id}/${s}`);
  const marca = <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--marca)] text-lg font-bold text-white shadow-sm">{activa.nombre[0]}</span>;
  const selector = (etiqueta: string, className: string) =>
    mias.length > 1 ? (
      <select aria-label="Cambiar de copropiedad" title={etiqueta} className={className} value={activa.id} onChange={(e) => ir(`/c/${e.target.value}`)}>
        {mias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </select>
    ) : (
      <p className={`truncate ${className}`}>{activa.nombre}</p>
    );
  const fila = `flex items-center gap-3 rounded-lg border-l-[3px] py-2.5 text-sm font-medium transition-colors ${recogido ? 'justify-center px-0' : 'px-3'}`;

  return (
    <div className="min-h-screen md:flex" style={{ '--marca': activa.color } as CSSProperties}>
      <aside className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen print:hidden ${recogido ? 'w-[4.5rem]' : 'w-64'}`}>
        <div className={`flex items-center gap-3 border-b border-slate-200 p-3 ${recogido ? 'justify-center' : ''}`}>
          {marca}
          {!recogido && (
            <div className="min-w-0 flex-1 leading-tight">
              {selector(activa.nombre, '-ml-1 w-full truncate rounded bg-transparent font-semibold text-slate-900')}
              <p className="truncate text-xs text-slate-500">Betty · {rol}</p>
            </div>
          )}
        </div>
        <nav aria-label="Principal" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {secciones.map((s) => (
            <NavLink
              key={s}
              to={ruta(s)}
              title={recogido ? NOMBRES[s] : undefined}
              aria-label={recogido ? `${NOMBRES[s]}${pendientes[s] ? `, ${pendientes[s]} pendientes` : ''}` : undefined}
              aria-current={s === actual ? 'page' : undefined}
              className={`relative ${fila} ${s === actual ? 'border-[var(--marca)] bg-[color-mix(in_srgb,var(--marca)_9%,white)] text-[var(--marca)] shadow-sm' : 'border-transparent text-slate-600 hover:bg-slate-100'}`}
            >
              <Icono trazo={ICONOS[s]} />
              {!recogido && <span className="flex-1">{NOMBRES[s]}</span>}
              <Insignia n={pendientes[s]} className={recogido ? 'absolute -top-1 right-0' : ''} />
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-slate-200 p-3">
          <div className={`flex items-center gap-3 pb-2 ${recogido ? 'justify-center' : 'px-1'}`} title={recogido ? `${perfil.nombre} · ${rol}` : undefined}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--marca)_15%,white)] text-sm font-semibold text-[var(--marca)]">{iniciales}</span>
            {!recogido && <span className="min-w-0 truncate text-sm font-medium text-slate-800">{perfil.nombre}</span>}
          </div>
          <button type="button" className={`w-full border-transparent text-slate-600 hover:bg-slate-100 ${fila}`} onClick={alSalir} aria-label="Salir" title={recogido ? 'Salir' : undefined}>
            <Icono trazo={SALIR} />
            {!recogido && 'Salir'}
          </button>
          <button type="button" className={`w-full border-transparent text-slate-500 hover:bg-slate-100 ${fila}`} onClick={recoger} aria-expanded={!recogido} aria-label={recogido ? 'Desplegar menú' : 'Recoger menú'} title={recogido ? 'Desplegar menú' : undefined}>
            <Icono trazo={RECOGER} className={recogido ? 'rotate-180' : ''} />
            {!recogido && 'Recoger'}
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
          <button type="button" className="ml-auto rounded-lg border border-white/40 px-3 py-1 text-sm" onClick={alSalir}>
            Salir
          </button>
        </div>
        {mias.length > 1 && selector(activa.nombre, 'w-full rounded-lg border border-white/30 bg-white/10 px-2 py-1.5 text-sm text-white [&>option]:text-slate-900')}
      </header>

      <main className="mx-auto w-full max-w-5xl p-4 pb-24 md:p-8">{children}</main>

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto border-t border-slate-200 bg-white md:hidden print:hidden">
        {secciones.map((s) => (
          <NavLink
            key={s}
            to={ruta(s)}
            aria-current={s === actual ? 'page' : undefined}
            className={`relative flex min-w-[4.75rem] flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${s === actual ? 'font-semibold text-[var(--marca)]' : 'text-slate-500'}`}
          >
            <Icono trazo={ICONOS[s]} />
            <span>{NOMBRES[s]}</span>
            <Insignia n={pendientes[s]} className="absolute top-0.5 left-1/2 ml-1.5" />
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
