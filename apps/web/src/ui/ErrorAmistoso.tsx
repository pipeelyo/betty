import { Component, type ReactNode } from 'react';
import { ErrorApi } from '../api/cliente';

const verde = 'var(--marca, #0f766e)';

const Robot = () => (
  <svg viewBox="0 0 240 170" className="mx-auto w-full max-w-64" aria-hidden="true">
    <ellipse cx="120" cy="156" rx="92" ry="8" fill={verde} opacity=".12" />
    <path d="M38 150C14 132 14 100 24 84c22 16 30 40 14 66M204 150c24-10 30-34 24-48-20 8-32 26-24 48" fill={verde} opacity=".18" />
    <path d="M112 30V16" stroke={verde} strokeWidth="4" />
    <circle cx="112" cy="13" r="7" fill={verde} />
    <rect x="78" y="102" width="68" height="50" rx="22" fill="#e6f4f1" />
    <rect x="58" y="48" width="14" height="30" rx="7" fill={verde} />
    <rect x="152" y="48" width="14" height="30" rx="7" fill={verde} />
    <rect x="66" y="28" width="92" height="76" rx="34" fill="#e6f4f1" />
    <rect x="77" y="41" width="70" height="50" rx="22" fill="#0b2e33" />
    <path d="M91 62q7 7 14 0M121 62q7 7 14 0M104 80q8-7 16 0" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M165 90l34 58h-68z" fill="#fbbf24" stroke="#fbbf24" strokeWidth="10" strokeLinejoin="round" />
    <path d="M165 108v20M165 139v1" stroke="#0b2e33" strokeWidth="7" strokeLinecap="round" />
    <rect x="112" y="120" width="30" height="15" rx="7.5" fill="#fff" stroke="#cfe8e3" strokeWidth="2" />
    <path d="M196 80l3-14M208 90l11-10M212 104l14-3" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

/** Un 4xx trae un motivo que sirve; lo demás (red, servidor) se explica en palabras. */
function explicar(error: unknown) {
  if (error instanceof ErrorApi && error.estado < 500) return error.message;
  return 'No pudimos cargar esta información. Revisa tu conexión; puede ser algo momentáneo.';
}

const PRINCIPAL = 'boton';
const SECUNDARIO = 'rounded-lg border border-[var(--marca,#0f766e)] px-4 py-2 font-medium text-[var(--marca,#0f766e)] hover:bg-slate-50';

/** Marco común de las pantallas de error y de lista vacía. */
function Aviso({ rol, dibujo, titulo, texto, children }: { rol: 'alert' | 'status'; dibujo: ReactNode; titulo: string; texto: string; children: ReactNode }) {
  return (
    <div role={rol} className="tarjeta mx-auto max-w-2xl space-y-4 px-6 py-8 text-center">
      {dibujo}
      <h3 className="text-2xl font-bold text-balance text-slate-800">{titulo}</h3>
      <p className="text-balance text-slate-600">{texto}</p>
      <div className="flex flex-wrap justify-center gap-3">{children}</div>
      <p className="border-t border-slate-200 pt-4 text-sm text-slate-500">Si el problema persiste, contacta con la administración.</p>
    </div>
  );
}

// Enlace normal: recargar también limpia una pantalla que se rompió.
const Inicio = ({ className }: { className: string }) => (
  <a className={className} href="/">
    Volver al inicio
  </a>
);

export function ErrorAmistoso({ error, titulo = '¡Ups! Algo salió mal', reintentar }: { error?: unknown; titulo?: string; reintentar?: () => void }) {
  return (
    <Aviso rol="alert" dibujo={<Robot />} titulo={titulo} texto={explicar(error)}>
      <Inicio className={PRINCIPAL} />
      <button type="button" className={SECUNDARIO} onClick={reintentar ?? (() => location.reload())}>
        Intentar de nuevo
      </button>
    </Aviso>
  );
}

export function SinCopropiedades({ reintentar, alSalir }: { reintentar: () => void; alSalir: () => void }) {
  return (
    <Aviso rol="status" dibujo={<Robot />} titulo="Aún no tienes una copropiedad" texto="Tu cuenta entró bien, pero todavía no está asignada a ninguna. Cuando te asignen, vuelve a intentarlo.">
      <button type="button" className={PRINCIPAL} onClick={reintentar}>
        Intentar de nuevo
      </button>
      <button type="button" className={SECUNDARIO} onClick={alSalir}>
        Cerrar sesión
      </button>
    </Aviso>
  );
}

/** Atrapa fallos al pintar, que si no dejan la pantalla en blanco. */
export class Barrera extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() {
    return { fallo: true };
  }
  render() {
    return this.state.fallo ? <ErrorAmistoso /> : this.props.children;
  }
}
