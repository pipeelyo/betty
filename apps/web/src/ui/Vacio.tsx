import type { ReactNode } from 'react';

const marca = 'var(--marca, #0f766e)';
const rayos = 'M178 40l6-14M190 52l15-9M194 68l17-1';

const Fondo = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 240 160" className="mx-auto w-full max-w-60" aria-hidden="true">
    <path d="M36 140C20 66 76 14 128 30c58 2 92 58 70 110z" fill={marca} opacity=".08" />
    <ellipse cx="120" cy="142" rx="100" ry="8" fill={marca} opacity=".12" />
    <path d="M52 140C24 128 14 106 18 86c24 8 40 28 34 54M188 140c4-28 16-44 34-46 0 24-12 40-34 46" fill={marca} opacity=".35" />
    {children}
  </svg>
);

export const DIBUJOS = {
  megafono: (
    <Fondo>
      <path d="M82 92l10 38a8 8 0 0 0 16-4l-8-32z" fill={marca} />
      <path d="M66 68l80-42v92l-80-24z" fill="#fff" stroke={marca} strokeWidth="6" strokeLinejoin="round" />
      <rect x="54" y="66" width="24" height="30" rx="10" fill={marca} />
      <ellipse cx="146" cy="72" rx="13" ry="48" fill={marca} />
      <path d={rayos} stroke="#fbbf24" strokeWidth="6" strokeLinecap="round" />
    </Fondo>
  ),
  edificios: (
    <Fondo>
      <rect x="66" y="36" width="56" height="104" rx="4" fill="#fff" stroke={marca} strokeWidth="5" />
      <rect x="126" y="54" width="46" height="86" rx="4" fill="#fff" stroke={marca} strokeWidth="5" />
      <path d="M78 52h12M98 52h12M78 70h12M98 70h12M78 88h12M98 88h12M78 106h12M138 70h22M138 88h22M138 106h22" stroke={marca} strokeWidth="8" opacity=".55" />
      <circle cx="132" cy="112" r="26" fill="#f0faf8" stroke={marca} strokeWidth="7" />
      <path d="M132 110v14M132 99v1" stroke={marca} strokeWidth="7" strokeLinecap="round" />
    </Fondo>
  ),
  documento: (
    <Fondo>
      <g transform="rotate(-7 112 80)">
        <rect x="76" y="26" width="76" height="108" rx="10" fill="#fff" stroke={marca} strokeWidth="6" />
        <rect x="96" y="17" width="36" height="17" rx="6" fill={marca} />
        <path d="M92 58h44M92 76h36M92 94h44M92 112h26" stroke="#cbd5d8" strokeWidth="6" strokeLinecap="round" />
      </g>
      <circle cx="152" cy="112" r="23" fill={marca} />
      <path d="M141 112l8 8 14-15" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={rayos} stroke="#fbbf24" strokeWidth="6" strokeLinecap="round" />
    </Fondo>
  ),
  billetera: (
    <Fondo>
      <rect x="82" y="34" width="72" height="40" rx="6" fill="#fbbf24" transform="rotate(-8 118 54)" />
      <rect x="62" y="56" width="116" height="80" rx="14" fill={marca} />
      <rect x="130" y="80" width="54" height="32" rx="10" fill="#fff" stroke={marca} strokeWidth="5" />
      <circle cx="146" cy="96" r="6" fill={marca} />
    </Fondo>
  ),
};

/** Lista sin elementos; `children` es la acción, solo para quien puede hacer algo. */
export function Vacio({ dibujo, titulo, texto, children }: { dibujo: keyof typeof DIBUJOS; titulo: string; texto: string; children?: ReactNode }) {
  return (
    <div role="status" className="tarjeta space-y-3 px-6 py-8 text-center">
      {DIBUJOS[dibujo]}
      <h3 className="text-2xl font-bold text-balance text-slate-800">{titulo}</h3>
      <p className="mx-auto max-w-md text-balance text-slate-600">{texto}</p>
      {children && <div className="flex justify-center pt-1">{children}</div>}
    </div>
  );
}

/** Lleva al campo donde empieza la acción. */
export const BotonIr = ({ a, children }: { a: string; children: ReactNode }) => (
  <button
    type="button"
    className="boton inline-flex items-center gap-2"
    onClick={() => {
      const campo = document.querySelector<HTMLElement>(a);
      campo?.closest('details')?.setAttribute('open', '');
      campo?.scrollIntoView({ block: 'center' });
      campo?.focus();
    }}
  >
    {children}
  </button>
);
