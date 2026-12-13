import type { MiCopropiedad, Perfil } from '@betty/contracts';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { Hoja, Icono } from '../ui/Icono';
import { usePendientes } from './usePendientes';

export type Seccion = 'unidades' | 'comunicados' | 'asambleas' | 'permisos' | 'certificados' | 'cartera';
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
const CLAVE_RECOGIDO = 'betty_menu_recogido';

const Insignia = ({ n, className = '' }: { n?: number; className?: string }) =>
  n ? (
    <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-semibold text-slate-900 ${className}`}>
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
  const fila = `flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition-colors ${recogido ? 'justify-center px-0' : 'px-3'}`;
  const apagada = 'text-white/90 hover:bg-white/15';

  return (
    <div className="relative isolate min-h-screen md:flex" style={{ '--marca': activa.color } as CSSProperties}>
      <Hoja className="pointer-events-none fixed -top-10 -right-10 -z-10 size-72 text-[var(--marca)] opacity-[.07] print:hidden" />
      <aside
        className={`relative isolate hidden shrink-0 flex-col overflow-hidden text-white transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen print:hidden ${recogido ? 'w-[4.5rem]' : 'w-64'}`}
        style={{ background: `linear-gradient(170deg, ${activa.color}, color-mix(in srgb, ${activa.color} 80%, black))` }}
      >
        <Hoja className="pointer-events-none absolute bottom-36 -left-8 -z-10 size-44 text-white opacity-10" />
        <div className="space-y-3 p-3">
          <p className={`flex items-center gap-1 px-1 pt-1 text-2xl font-bold ${recogido ? 'justify-center' : ''}`}>
            {!recogido && 'Betty'}
            <Hoja className="size-6 text-lime-300" />
          </p>
          {!recogido && selector(activa.nombre, 'w-full truncate rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-sm font-medium [&>option]:text-slate-900')}
        </div>
        <nav aria-label="Principal" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {secciones.map((s) => (
            <NavLink
              key={s}
              to={ruta(s)}
              title={recogido ? NOMBRES[s] : undefined}
              aria-label={recogido ? `${NOMBRES[s]}${pendientes[s] ? `, ${pendientes[s]} pendientes` : ''}` : undefined}
              aria-current={s === actual ? 'page' : undefined}
              className={`relative ${fila} ${s === actual ? 'bg-[color-mix(in_srgb,var(--marca)_14%,white)] text-[var(--marca)] shadow' : apagada}`}
            >
              <Icono nombre={s} />
              {!recogido && <span className="flex-1">{NOMBRES[s]}</span>}
              <Insignia n={pendientes[s]} className={recogido ? 'absolute -top-1 right-0' : ''} />
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/20 p-3">
          <div className={`flex items-center gap-3 ${recogido ? 'justify-center' : 'px-1'}`} title={recogido ? `${perfil.nombre} · ${rol}` : undefined}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/20 text-sm font-semibold">{iniciales}</span>
            {!recogido && (
              <span className="min-w-0 text-sm leading-tight">
                <span className="block truncate font-medium">{perfil.nombre}</span>
                <span className="block truncate text-white/75">{rol}</span>
              </span>
            )}
          </div>
          <button type="button" className={`w-full justify-center border border-white/40 ${fila} ${apagada}`} onClick={alSalir} aria-label="Salir" title={recogido ? 'Salir' : undefined}>
            <Icono nombre="salir" />
            {!recogido && 'Salir'}
          </button>
          <button type="button" className={`w-full ${fila} ${apagada}`} onClick={recoger} aria-expanded={!recogido} aria-label={recogido ? 'Desplegar menú' : 'Recoger menú'} title={recogido ? 'Desplegar menú' : undefined}>
            <Icono nombre="recoger" className={`size-5 ${recogido ? 'rotate-180' : ''}`} />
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
            <Icono nombre={s} />
            <span>{NOMBRES[s]}</span>
            <Insignia n={pendientes[s]} className="absolute top-0.5 left-1/2 ml-1.5" />
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
